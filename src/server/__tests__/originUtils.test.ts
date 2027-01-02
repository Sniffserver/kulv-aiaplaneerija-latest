import { describe, expect, it } from 'vitest';
import {
  getAllowedCorsHostnames,
  getAllowedCorsOrigins,
  isTrustedPublicHostname,
  isValidExactHttpOrigin,
  isValidHttpUrl,
  parseConfiguredCorsOrigins
} from '../originUtils.ts';

describe('originUtils', () => {
  it('validates HTTP(S) URLs and rejects unsafe schemes', () => {
    expect(isValidHttpUrl('https://kulv.ee/path?a=1')?.hostname).toBe('kulv.ee');
    expect(isValidHttpUrl('http://localhost:3000')?.origin).toBe('http://localhost:3000');
    expect(isValidHttpUrl('javascript:alert(1)')).toBeNull();
    expect(isValidHttpUrl('data:text/html,hi')).toBeNull();
    expect(isValidHttpUrl('')).toBeNull();
    expect(isValidHttpUrl('-')).toBeNull();
  });

  it('accepts only exact origins without paths, wildcards, or trailing slashes', () => {
    expect(isValidExactHttpOrigin('https://kulv.ee')?.origin).toBe('https://kulv.ee');
    expect(isValidExactHttpOrigin('https://app.kulv.ee:8443')?.origin).toBe('https://app.kulv.ee:8443');
    expect(isValidExactHttpOrigin('https://kulv.ee/')).toBeNull();
    expect(isValidExactHttpOrigin('https://kulv.ee/api')).toBeNull();
    expect(isValidExactHttpOrigin('*')).toBeNull();
    expect(isValidExactHttpOrigin('ftp://kulv.ee')).toBeNull();
  });

  it('parses CORS_ORIGINS safely, surfacing wildcards and malformed entries', () => {
    const parsed = parseConfiguredCorsOrigins(
      'https://kulv.ee, *, https://bad.example/path, -, http://localhost:3000'
    );
    expect(parsed.hasWildcard).toBe(true);
    expect(parsed.invalidEntries).toEqual(['https://bad.example/path', '-']);
    expect(parsed.origins.map((u) => u.origin)).toEqual(['https://kulv.ee', 'http://localhost:3000']);

    expect(getAllowedCorsOrigins('https://kulv.ee, -, https://bad/path')).toEqual(['https://kulv.ee']);
    expect(
      getAllowedCorsHostnames({ CORS_ORIGINS: 'https://kulv.ee, https://preview.example.com:8080, *' })
    ).toEqual(new Set(['kulv.ee', 'preview.example.com']));
  });

  it('evaluates trusted public hostnames consistently with optional APP_URL inclusion', () => {
    const env = {
      APP_URL: 'https://my-app.run.app',
      CORS_ORIGINS: 'https://partner.example.ee, invalid'
    };
    expect(isTrustedPublicHostname('kulv.ee', env)).toBe(true);
    expect(isTrustedPublicHostname('sub.kulv.ee', env)).toBe(true);
    expect(isTrustedPublicHostname('localhost', env)).toBe(true);
    expect(isTrustedPublicHostname('partner.example.ee', env)).toBe(true);
    expect(isTrustedPublicHostname('my-app.run.app', env)).toBe(false);
    expect(isTrustedPublicHostname('my-app.run.app', env, { includeAppUrl: true })).toBe(true);
    expect(isTrustedPublicHostname('evil.example', env, { includeAppUrl: true })).toBe(false);
  });
});
