/**
 * Shared server-side URL, CORS origin, and trusted public hostname validation helpers.
 * Centralizes origin parsing across Express CORS, startup env validation, SEO canonical URLs,
 * and billing callback base-URL resolution so security rules stay consistent.
 */

export interface ParsedCorsOrigins {
  origins: URL[];
  hasWildcard: boolean;
  invalidEntries: string[];
}

export function isValidHttpUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Accepts only exact `scheme://host[:port]` HTTP(S) origins (no path, query, hash, or wildcard).
 */
export function isValidExactHttpOrigin(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '*') {
    return null;
  }
  const parsed = isValidHttpUrl(trimmed);
  if (!parsed || parsed.origin !== trimmed) {
    return null;
  }
  return parsed;
}

export function parseConfiguredCorsOrigins(raw: string | undefined): ParsedCorsOrigins {
  const result: ParsedCorsOrigins = {
    origins: [],
    hasWildcard: false,
    invalidEntries: []
  };
  if (typeof raw !== 'string') {
    return result;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return result;
  }
  for (const part of trimmed.split(',')) {
    const entry = part.trim();
    if (!entry) {
      continue;
    }
    if (entry === '*') {
      result.hasWildcard = true;
      continue;
    }
    const parsed = isValidExactHttpOrigin(entry);
    if (!parsed) {
      result.invalidEntries.push(entry);
      continue;
    }
    result.origins.push(parsed);
  }
  return result;
}

export function getAllowedCorsOrigins(raw: string | undefined): string[] {
  return parseConfiguredCorsOrigins(raw).origins.map((entry) => entry.origin);
}

export function getAllowedCorsHostnames(env: NodeJS.ProcessEnv): Set<string> {
  const hosts = new Set<string>();
  for (const parsed of parseConfiguredCorsOrigins(env.CORS_ORIGINS).origins) {
    if (parsed.hostname) {
      hosts.add(parsed.hostname.toLowerCase());
    }
  }
  return hosts;
}

export function isTrustedPublicHostname(
  hostname: string,
  env: NodeJS.ProcessEnv,
  options: { includeAppUrl?: boolean } = {}
): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  if (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === 'kulv.ee' ||
    normalized.endsWith('.kulv.ee')
  ) {
    return true;
  }
  if (options.includeAppUrl) {
    const appUrl = env.APP_URL ? isValidHttpUrl(env.APP_URL) : null;
    if (appUrl && appUrl.hostname.toLowerCase() === normalized) {
      return true;
    }
  }
  return getAllowedCorsHostnames(env).has(normalized);
}
