// @vitest-environment node
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from '../../../server.ts';
import {
  injectAbsoluteSeoUrls,
  resolvePublicOrigin
} from '../seoService.ts';

describe('Estonian SEO Routes & Absolute OpenGraph HTML Injection', () => {
  it('serves /robots.txt with API disallow and absolute sitemap URL', async () => {
    const app = createApp();
    const expectedOrigin = resolvePublicOrigin(process.env, {
      headers: { host: 'kulv.ee', 'x-forwarded-proto': 'https' }
    });
    const res = await request(app)
      .get('/robots.txt')
      .set('Host', 'kulv.ee')
      .set('X-Forwarded-Proto', 'https');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('User-agent: *');
    expect(res.text).toContain('Disallow: /api/');
    expect(res.text).toContain(`Sitemap: ${expectedOrigin}/sitemap.xml`);
  });

  it('serves valid bilingual /sitemap.xml with et and en hreflang alternates', async () => {
    const app = createApp();
    const expectedOrigin = resolvePublicOrigin(process.env, {
      headers: { host: 'kulv.ee', 'x-forwarded-proto': 'https' }
    });
    const res = await request(app)
      .get('/sitemap.xml')
      .set('Host', 'kulv.ee')
      .set('X-Forwarded-Proto', 'https');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/xml');
    expect(res.text).toContain(`<loc>${expectedOrigin}/</loc>`);
    expect(res.text).toContain('hreflang="et"');
    expect(res.text).toContain('hreflang="en"');
    expect(res.text).toContain('hreflang="x-default"');
  });

  it('resolves validated origins and rejects unsafe host header injection', () => {
    expect(resolvePublicOrigin({ APP_URL: 'https://kulv.ee/' })).toBe('https://kulv.ee');
    expect(
      resolvePublicOrigin({}, { headers: { host: 'evil.com"><script>alert(1)</script>' } })
    ).toBe('https://kulv.ee');
    expect(resolvePublicOrigin({}, { headers: { host: '..evil.com' } })).toBe('https://kulv.ee');
    expect(resolvePublicOrigin({}, { headers: { host: 'evil.com:99999' } })).toBe('https://kulv.ee');
    expect(resolvePublicOrigin({}, { headers: { host: 'evil.com:443:80' } })).toBe('https://kulv.ee');
    expect(
      resolvePublicOrigin({}, { headers: { host: 'localhost:3000' } })
    ).toBe('http://localhost:3000');
  });

  it('injects absolute canonical, hreflang, OpenGraph, Twitter, and JSON-LD URLs into index.html', () => {
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const upgraded = injectAbsoluteSeoUrls(indexHtml, 'https://kulv.ee');

    expect(upgraded).toContain('<link rel="canonical" href="https://kulv.ee/" />');
    expect(upgraded).toContain('<link rel="alternate" hreflang="et" href="https://kulv.ee/" />');
    expect(upgraded).toContain('<link rel="alternate" hreflang="en" href="https://kulv.ee/?lang=en" />');
    expect(upgraded).toContain('<link rel="alternate" hreflang="x-default" href="https://kulv.ee/" />');
    expect(upgraded).toContain('<meta property="og:url" content="https://kulv.ee/" />');
    expect(upgraded).toContain('<meta property="og:image" content="https://kulv.ee/og-share-card.jpg" />');
    expect(upgraded).toContain('<meta name="twitter:image" content="https://kulv.ee/og-share-card.jpg" />');
    expect(upgraded).toContain('"image": "https://kulv.ee/og-share-card.jpg"');
    expect(upgraded).toContain('"screenshot": "https://kulv.ee/og-share-card.jpg"');
    expect(upgraded).toContain('"url": "https://kulv.ee/"');
  });

  it('includes English alternate loc in /sitemap.xml and enforces webhook rate limiting', async () => {
    const strictLimiter = (
      _req: unknown,
      res: { status: (code: number) => { json: (body: unknown) => void } }
    ) => {
      res.status(429).json({ error: 'Too many webhook requests', code: 'RATE_LIMITED' });
    };
    const app = createApp({ webhookLimiter: strictLimiter as never });

    const sitemapRes = await request(app)
      .get('/sitemap.xml')
      .set('Host', 'kulv.ee')
      .set('X-Forwarded-Proto', 'https');
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.text).toContain('?lang=en</loc>');

    const montonioRes = await request(app)
      .post('/api/webhooks/montonio')
      .send({ orderToken: 'dummy' });
    expect(montonioRes.status).toBe(429);

    const mcRes = await request(app)
      .post('/api/webhooks/makecommerce')
      .type('form')
      .send({ json: '{}', mac: 'abc' });
    expect(mcRes.status).toBe(429);
  });
});
