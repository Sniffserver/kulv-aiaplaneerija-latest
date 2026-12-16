// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  createApp,
  createWeatherLimiter,
  getHost,
  getPort,
  isModuleOrAssetPath,
  sanitizeRequestId,
  setWeatherCache,
  setupGracefulShutdown,
  shouldAutoStartServer,
  startServer,
  type CacheEntry
} from './server';
import { GardenAdvisorServiceError } from './src/server/gardenAdvisorService';

const weatherResponse = {
  main: {
    temp: 12.4,
    humidity: 78
  },
  weather: [
    {
      main: 'Rain',
      description: 'light rain'
    }
  ]
};

describe('KÜLV server', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.NODE_ENV = 'test';
    process.env.OPENWEATHER_API_KEY = 'test-key';
    process.env.CORS_ORIGINS = 'https://app.example.com';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it('returns health status with security headers', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.version).toBe('1.0.0');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['permissions-policy']).toBe(
      'camera=(self), microphone=(), geolocation=(self)'
    );
  });

  it('verifies /readyz status when configuration is valid', async () => {
    process.env.OPENWEATHER_API_KEY = 'valid-token';

    const response = await request(createApp()).get('/readyz');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body.status).toBe('ready');
    expect(response.body.checks.server).toBe('ok');
    expect(response.body.checks.weatherConfigured).toBe(true);
    expect(typeof response.body.checks.geminiConfigured).toBe('boolean');
    expect(typeof response.body.checks.billingConfigured).toBe('boolean');
    expect(typeof response.body.checks.appUrlHttps).toBe('boolean');
    // Crucial: assert no secrets are leaked in response
    expect(JSON.stringify(response.body)).not.toContain('valid-token');
  });

  it('returns 503 on /readyz when required weather configuration is missing', async () => {
    delete process.env.OPENWEATHER_API_KEY;

    const response = await request(createApp()).get('/readyz');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('not_ready');
    expect(response.body.checks.weatherConfigured).toBe(false);
  });

  it('rejects missing coordinates', async () => {
    const response = await request(createApp()).get('/api/weather');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/Invalid coordinates/i);
  });

  it('rejects invalid latitude', async () => {
    const response = await request(createApp())
      .get('/api/weather')
      .query({ lat: '91', lon: '24.7' });

    expect(response.status).toBe(400);
  });

  it('rejects invalid longitude', async () => {
    const response = await request(createApp())
      .get('/api/weather')
      .query({ lat: '59.4', lon: '181' });

    expect(response.status).toBe(400);
  });

  it('returns 500 when API key is missing', async () => {
    delete process.env.OPENWEATHER_API_KEY;

    const response = await request(createApp())
      .get('/api/weather')
      .query({ lat: '59.437', lon: '24.754' });

    expect(response.status).toBe(500);
    expect(response.body.error).toMatch(/API key not configured/i);
  });

  it('returns 502 when upstream provider fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('upstream error', { status: 502 }))
    );

    const response = await request(createApp())
      .get('/api/weather')
      .query({ lat: '59.437', lon: '24.754' });

    expect(response.status).toBe(502);
    expect(response.body.error).toMatch(/Weather provider unavailable/i);
  });

  it('returns 504 when upstream request times out', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => {
        return new Promise((_resolve, reject) => {
          const error = new Error('Aborted');
          error.name = 'AbortError';
          reject(error);
        });
      })
    );

    const response = await request(createApp())
      .get('/api/weather')
      .query({ lat: '59.437', lon: '24.754' });

    expect(response.status).toBe(504);
    expect(response.body.error).toMatch(/timed out/i);
  });

  it('caches successful weather responses within an isolated app instance', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(weatherResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    vi.stubGlobal('fetch', fetchMock);

    const app = createApp();
    const query = { lat: '59.437', lon: '24.754' };

    const first = await request(app).get('/api/weather').query(query);
    const second = await request(app).get('/api/weather').query(query);

    expect(first.status).toBe(200);
    expect(first.headers['x-cache']).toBe('MISS');
    expect(second.status).toBe(200);
    expect(second.headers['x-cache']).toBe('HIT');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('guarantees two createApp() instances do not share weather cache state', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(weatherResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const cacheA = new Map<string, CacheEntry>();
    const cacheB = new Map<string, CacheEntry>();

    const appA = createApp({ weatherCache: cacheA });
    const appB = createApp({ weatherCache: cacheB });

    const query = { lat: '59.437', lon: '24.754' };

    // Request on App A
    const resA1 = await request(appA).get('/api/weather').query(query);
    expect(resA1.status).toBe(200);
    expect(resA1.headers['x-cache']).toBe('MISS');
    expect(cacheA.size).toBe(1);
    expect(cacheB.size).toBe(0);

    // Request on App B must be a MISS and populate its own cache
    const resB1 = await request(appB).get('/api/weather').query(query);
    expect(resB1.status).toBe(200);
    expect(resB1.headers['x-cache']).toBe('MISS');
    expect(cacheB.size).toBe(1);

    // Second request on App A is a HIT
    const resA2 = await request(appA).get('/api/weather').query(query);
    expect(resA2.headers['x-cache']).toBe('HIT');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('guarantees rate limit counters are isolated per injected limiter on uncached misses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify(weatherResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          })
        )
      )
    );

    const limiterA = createWeatherLimiter();
    const limiterB = createWeatherLimiter();

    const appA = createApp({ weatherLimiter: limiterA });
    const appB = createApp({ weatherLimiter: limiterB });

    // Exhaust quota on limiter A (30 distinct uncached coordinate requests)
    for (let index = 0; index < 30; index += 1) {
      const res = await request(appA)
        .get('/api/weather')
        .query({ lat: '58.378', lon: (26.0 + index * 0.01).toFixed(3) });
      expect(res.status).toBe(200);
    }

    // Next uncached request on appA must be blocked
    const blockedA = await request(appA)
      .get('/api/weather')
      .query({ lat: '58.378', lon: '26.999' });
    expect(blockedA.status).toBe(429);
    expect(blockedA.headers['retry-after']).toBeDefined();

    // AppB with isolated limiterB must still accept requests
    const allowedB = await request(appB)
      .get('/api/weather')
      .query({ lat: '58.378', lon: '26.999' });
    expect(allowedB.status).toBe(200);
  });

  it('does not consume rate-limit quota on fresh cache hits', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(weatherResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const app = createApp();
    const query = { lat: '58.378', lon: '26.729' };

    for (let index = 0; index < 45; index += 1) {
      const res = await request(app).get('/api/weather').query(query);
      expect(res.status).toBe(200);
      expect(res.headers['x-cache']).toBe(index === 0 ? 'MISS' : 'HIT');
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent cache-miss requests for identical coordinates into one upstream fetch', async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    const fetchMock = vi.fn().mockReturnValue(fetchPromise);
    vi.stubGlobal('fetch', fetchMock);

    const app = createApp();
    const query = { lat: '59.100', lon: '24.500' };

    const pending = Promise.all([
      request(app).get('/api/weather').query(query),
      request(app).get('/api/weather').query(query),
      request(app).get('/api/weather').query(query)
    ]);

    await new Promise((r) => setTimeout(r, 20));
    resolveFetch(
      new Response(JSON.stringify(weatherResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    const responses = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const res of responses) {
      expect(res.status).toBe(200);
    }
  });

  it('honors upstream 429 Retry-After cooldown and serves stale cache when available', async () => {
    let currentNow = 1_000_000;
    const cache = new Map<string, CacheEntry>();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(weatherResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response('Rate limited', {
          status: 429,
          headers: { 'Retry-After': '30' }
        })
      );

    vi.stubGlobal('fetch', fetchMock);
    const app = createApp({ weatherCache: cache, now: () => currentNow });
    const query = { lat: '59.222', lon: '24.333' };

    const initial = await request(app).get('/api/weather').query(query);
    expect(initial.status).toBe(200);
    expect(initial.headers['x-cache']).toBe('MISS');

    // Expire fresh TTL (5m) while remaining inside stale fallback TTL (60m)
    currentNow += 6 * 60 * 1000;

    const duringUpstream429 = await request(app).get('/api/weather').query(query);
    expect(duringUpstream429.status).toBe(200);
    expect(duringUpstream429.headers['x-cache']).toBe('STALE');
    expect(duringUpstream429.headers['retry-after']).toBe('30');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Subsequent uncached lookup during active upstream cooldown returns 429 without calling upstream
    const uncachedDuringCooldown = await request(app)
      .get('/api/weather')
      .query({ lat: '59.555', lon: '24.666' });
    expect(uncachedDuringCooldown.status).toBe(429);
    expect(uncachedDuringCooldown.headers['retry-after']).toBeDefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('evicts expired entries and oldest entries when MAX_WEATHER_CACHE_SIZE is reached', () => {
    const testCache = new Map<string, CacheEntry>();
    const baseTime = 1000000;

    // Insert 2 entries, one expiring early
    setWeatherCache(testCache, 'key1', { val: 1 }, 3, 500, baseTime); // expires 1000500
    setWeatherCache(testCache, 'key2', { val: 2 }, 3, 2000, baseTime); // expires 1002000
    setWeatherCache(testCache, 'key3', { val: 3 }, 3, 2000, baseTime); // expires 1002000

    expect(testCache.size).toBe(3);

    // Insert 4th entry at baseTime + 600 (key1 is now expired)
    setWeatherCache(testCache, 'key4', { val: 4 }, 3, 2000, baseTime + 600);

    // key1 should be evicted because it expired
    expect(testCache.has('key1')).toBe(false);
    expect(testCache.has('key4')).toBe(true);
    expect(testCache.size).toBe(3);

    // Now insert a 5th entry at baseTime + 700 with all remaining active (key2 oldest)
    setWeatherCache(testCache, 'key5', { val: 5 }, 3, 2000, baseTime + 700);

    // None expired, so FIFO eviction removes oldest remaining (key2)
    expect(testCache.has('key2')).toBe(false);
    expect(testCache.has('key3')).toBe(true);
    expect(testCache.has('key4')).toBe(true);
    expect(testCache.has('key5')).toBe(true);
    expect(testCache.size).toBe(3);
  });

  it('rate limits excessive uncached weather requests on default limiter', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify(weatherResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          })
        )
      )
    );

    const app = createApp();

    for (let index = 0; index < 30; index += 1) {
      const response = await request(app)
        .get('/api/weather')
        .query({ lat: '58.378', lon: (26.0 + index * 0.01).toFixed(3) });
      expect(response.status).toBe(200);
    }

    const limited = await request(app)
      .get('/api/weather')
      .query({ lat: '58.378', lon: '26.999' });

    expect(limited.status).toBe(429);
    expect(limited.body.error).toMatch(/Too many weather requests/i);
  });

  it('does not allow unknown CORS origins', async () => {
    const response = await request(createApp())
      .get('/health')
      .set('Origin', 'https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows configured CORS origins', async () => {
    const response = await request(createApp())
      .get('/health')
      .set('Origin', 'https://app.example.com');

    expect(response.headers['access-control-allow-origin']).toBe(
      'https://app.example.com'
    );
  });

  it('sets strict baseline security headers in production', async () => {
    process.env.NODE_ENV = 'production';

    const response = await request(createApp()).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(response.headers['strict-transport-security']).toBe('max-age=63072000; includeSubDomains');

    const csp = response.headers['content-security-policy'];
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    // Strict requirement: script-src must NOT contain unsafe-inline
    const scriptSrcDirective = csp.split(';').find((d: string) => d.trim().startsWith('script-src'));
    expect(scriptSrcDirective).not.toContain("'unsafe-inline'");
  });

  it('disables Helmet CSP in development mode', async () => {
    process.env.NODE_ENV = 'development';

    const response = await request(createApp()).get('/health');

    expect(response.headers['content-security-policy']).toBeUndefined();
  });

  it('handles graceful shutdown cleanly without hanging', async () => {
    const app = createApp();
    const server = http.createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    expect(server.listening).toBe(true);

    const shutdown = setupGracefulShutdown(server, 2000);
    await shutdown('TEST_SIGNAL');

    expect(server.listening).toBe(false);
  });

  it('handles X-Forwarded-For and Forwarded headers without express-rate-limit validation errors', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(weatherResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );

    const app = createApp();
    const response = await request(app)
      .get('/api/weather')
      .query({ lat: '59.437', lon: '24.754' })
      .set('X-Forwarded-For', '203.0.113.10')
      .set('Forwarded', 'for="203.0.113.10";proto=https');

    expect(response.status).toBe(200);
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('isolates rate-limit buckets per trusted Forwarded client IP and ignores spoofed leftmost hops', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify(weatherResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          })
        )
      )
    );

    const app = createApp();

    for (let index = 0; index < 30; index += 1) {
      const spoofedLeftHop = `198.51.100.${(index % 20) + 1}`;
      const response = await request(app)
        .get('/api/weather')
        .query({ lat: '59.437', lon: (24.0 + index * 0.01).toFixed(3) })
        .set('Forwarded', `for=${spoofedLeftHop}, for="[2001:db8:1::1]:443";proto=https`);

      expect(response.status).toBe(200);
    }

    const limited = await request(app)
      .get('/api/weather')
      .query({ lat: '59.437', lon: '24.999' })
      .set('Forwarded', 'for=198.51.100.99, for="[2001:db8:1::2]:8443";proto=https');

    expect(limited.status).toBe(429);

    const otherClient = await request(app)
      .get('/api/weather')
      .query({ lat: '59.437', lon: '24.999' })
      .set('Forwarded', 'for=203.0.113.55;proto=https');

    expect(otherClient.status).toBe(200);
  });

  it('classifies dev modules, deps, and static assets so SPA fallback never returns text/html', () => {
    expect(isModuleOrAssetPath('/src/logic/storageDb.ts')).toBe(true);
    expect(isModuleOrAssetPath('/node_modules/.vite/deps/zustand.js')).toBe(true);
    expect(isModuleOrAssetPath('/@vite/client')).toBe(true);
    expect(isModuleOrAssetPath('/assets/index-abc123.js')).toBe(true);
    expect(isModuleOrAssetPath('/icons/icon-192.png')).toBe(true);
    expect(isModuleOrAssetPath('/manifest.json')).toBe(true);

    expect(isModuleOrAssetPath('/')).toBe(false);
    expect(isModuleOrAssetPath('/garden')).toBe(false);
    expect(isModuleOrAssetPath('/plants')).toBe(false);
  });

  it('sanitizes malformed or oversized x-request-id headers while preserving safe request IDs', async () => {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    expect(sanitizeRequestId('req-123.abc_9')).toBe('req-123.abc_9');
    expect(sanitizeRequestId('bad\r\nX-Injected: true')).toMatch(uuidPattern);
    expect(sanitizeRequestId('has spaces and ; semicolons')).toMatch(uuidPattern);
    expect(sanitizeRequestId('a'.repeat(65))).toMatch(uuidPattern);

    const app = createApp();

    const safeRes = await request(app).get('/health').set('X-Request-Id', 'req-123.abc');
    expect(safeRes.status).toBe(200);
    expect(safeRes.headers['x-request-id']).toBe('req-123.abc');

    const badRes = await request(app).get('/health').set('X-Request-Id', 'evil value; injected=1');
    expect(badRes.status).toBe(200);
    expect(badRes.headers['x-request-id']).toMatch(uuidPattern);

    const oversizedRes = await request(app).get('/health').set('X-Request-Id', 'x'.repeat(120));
    expect(oversizedRes.status).toBe(200);
    expect(oversizedRes.headers['x-request-id']).toMatch(uuidPattern);
  });

  it('validates and serves POST /api/garden-advisor with no-store caching and structured errors', async () => {
    const adviseGardenMock = vi.fn().mockResolvedValue({
      summary: 'Water tomatoes at soil level in the morning.',
      actions: [
        {
          title: 'Ventilate greenhouse after 09:00',
          rationale: 'Prevents condensation and fungal leaf mold.',
          category: 'general',
          dueInDays: 0,
          bedName: 'Greenhouse'
        }
      ],
      cautions: ['Keep leaves dry overnight.'],
      followUpSuggestions: ['When should I prune side shoots?'],
      analyzedAt: '2026-05-14T08:00:00.000Z'
    });

    const app = createApp({ adviseGarden: adviseGardenMock });

    const invalidRes = await request(app)
      .post('/api/garden-advisor')
      .send({ question: 'hi', language: 'en' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.code).toBe('INVALID_INPUT');
    expect(adviseGardenMock).not.toHaveBeenCalled();

    const validRes = await request(app)
      .post('/api/garden-advisor')
      .send({
        question: 'How should I care for greenhouse tomatoes this week?',
        language: 'en',
        locationName: 'Tallinn',
        beds: [{ name: 'Greenhouse', environment: 'greenhouse', crops: ['Tomato'] }]
      });
    expect(validRes.status).toBe(200);
    expect(validRes.headers['cache-control']).toBe('no-store');
    expect(validRes.body.summary).toContain('Water tomatoes');
    expect(adviseGardenMock).toHaveBeenCalledTimes(1);

    const failingApp = createApp({
      adviseGarden: vi
        .fn()
        .mockRejectedValue(
          new GardenAdvisorServiceError('Missing GEMINI_API_KEY', 503, 'API_KEY_MISSING')
        )
    });
    const missingKeyRes = await request(failingApp)
      .post('/api/garden-advisor')
      .send({ question: 'What can I sow in May?', language: 'en' });
    expect(missingKeyRes.status).toBe(503);
    expect(missingKeyRes.body.code).toBe('API_KEY_MISSING');
  });

  it('auto-starts when server.ts is executed directly even if NODE_ENV=test, but never inside test runners', () => {
    const serverPath = path.resolve(process.cwd(), 'server.ts');
    const serverUrl = pathToFileURL(serverPath).href;

    expect(shouldAutoStartServer(serverPath, serverUrl, { NODE_ENV: 'test' })).toBe(true);
    expect(shouldAutoStartServer('./server.ts', serverUrl, { NODE_ENV: 'production' })).toBe(true);
    expect(shouldAutoStartServer(serverPath, serverUrl, {})).toBe(true);

    expect(shouldAutoStartServer(serverPath, serverUrl, { VITEST: 'true' })).toBe(false);
    expect(shouldAutoStartServer(serverPath, serverUrl, { JEST_WORKER_ID: '1' })).toBe(false);
    expect(shouldAutoStartServer(undefined, serverUrl, { NODE_ENV: 'production' })).toBe(false);
    expect(
      shouldAutoStartServer(
        path.resolve(process.cwd(), 'server.test.ts'),
        serverUrl,
        { NODE_ENV: 'production' }
      )
    ).toBe(false);
  });

  it('always binds to 0.0.0.0 on Cloud Run and rejects invalid HOST placeholders everywhere', () => {
    expect(getHost({ HOST: '-', K_SERVICE: 'kulv-aiaplaneerija' })).toBe('0.0.0.0');
    expect(getHost({ HOST: '127.0.0.1', K_SERVICE: 'kulv-aiaplaneerija' })).toBe('0.0.0.0');
    expect(getHost({ HOST: 'localhost', K_REVISION: 'kulv-00002' })).toBe('0.0.0.0');

    expect(getHost({ HOST: '-' })).toBe('0.0.0.0');
    expect(getHost({ HOST: 'das' })).toBe('0.0.0.0');
    expect(getHost({ HOST: 'not-a-valid-host' })).toBe('0.0.0.0');
    expect(getHost({ HOST: '' })).toBe('0.0.0.0');
    expect(getHost({})).toBe('0.0.0.0');

    expect(getHost({ HOST: '127.0.0.1' })).toBe('127.0.0.1');
    expect(getHost({ HOST: 'localhost' })).toBe('localhost');
    expect(getHost({ HOST: '::' })).toBe('::');
  });

  it('validates PORT values and falls back to 3000 on invalid placeholders', () => {
    expect(getPort({ PORT: '3000' })).toBe(3000);
    expect(getPort({ PORT: '8080' })).toBe(8080);
    expect(getPort({ PORT: '0' })).toBe(0);
    expect(getPort({ PORT: '-' })).toBe(3000);
    expect(getPort({ PORT: 'abc' })).toBe(3000);
    expect(getPort({ PORT: '-1' })).toBe(3000);
    expect(getPort({ PORT: '70000' })).toBe(3000);
    expect(getPort({})).toBe(3000);
  });

  it('starts listening on Cloud Run even with HOST=- and rejects cleanly on bind errors', async () => {
    process.env.NODE_ENV = 'production';
    process.env.K_SERVICE = 'kulv-aiaplaneerija';
    process.env.HOST = '-';
    process.env.PORT = '0';

    const server = await startServer();
    try {
      expect(server.listening).toBe(true);
      const address = server.address();
      expect(address && typeof address === 'object').toBe(true);
      const boundPort = address && typeof address === 'object' ? address.port : 0;
      expect(boundPort).toBeGreaterThan(0);

      const healthRes = await fetch(`http://127.0.0.1:${boundPort}/health`);
      expect(healthRes.status).toBe(200);
      const payload = (await healthRes.json()) as { ok: boolean };
      expect(payload.ok).toBe(true);

      // Attempting to start a second server on the same port must reject rather than swallow EADDRINUSE
      process.env.PORT = String(boundPort);
      await expect(startServer()).rejects.toThrow();
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
