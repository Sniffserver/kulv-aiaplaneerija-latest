/**
 * Server-side Estonian SEO & OpenGraph metadata utilities for KÜLV.
 * Resolves validated public origins from APP_URL or request headers,
 * upgrades relative canonical/OG/Twitter/JSON-LD URLs to absolute URLs
 * for social crawlers, and generates dynamic robots.txt and sitemap.xml.
 */

export interface SeoOriginRequestLike {
  headers?: {
    host?: string;
    'x-forwarded-host'?: string | string[];
    'x-forwarded-proto'?: string | string[];
  };
  protocol?: string;
}

const SAFE_HOST_PATTERN =
  /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*)(?::(\d{1,5}))?$/i;

function isSafeHostHeader(rawHost: string): boolean {
  const match = SAFE_HOST_PATTERN.exec(rawHost);
  if (!match) return false;
  if (!match[2]) return true;
  const port = Number(match[2]);
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function pickHeaderValue(value: string | string[] | undefined, fromRight: boolean = false): string {
  if (!value) return '';
  const first = Array.isArray(value) ? value[0] : value;
  const parts = (first || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  return fromRight ? parts[parts.length - 1] : parts[0];
}

export interface ResolvePublicOriginOptions {
  trustForwardedHeaders?: boolean;
}

function getAllowedCorsHostnames(env: NodeJS.ProcessEnv): Set<string> {
  const hosts = new Set<string>();
  const raw = env.CORS_ORIGINS?.trim();
  if (!raw) return hosts;
  for (const entry of raw.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname) {
        hosts.add(parsed.hostname.toLowerCase());
      }
    } catch {
      // Ignore malformed CORS_ORIGINS entries
    }
  }
  return hosts;
}

export function isTrustedPublicHostname(hostname: string, env: NodeJS.ProcessEnv): boolean {
  const normalized = hostname.toLowerCase();
  if (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === 'kulv.ee' ||
    normalized.endsWith('.kulv.ee')
  ) {
    return true;
  }
  return getAllowedCorsHostnames(env).has(normalized);
}

export function resolvePublicOrigin(
  env: NodeJS.ProcessEnv = process.env,
  req?: SeoOriginRequestLike,
  options: ResolvePublicOriginOptions = {}
): string {
  const configuredAppUrl = env.APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to request host resolution
    }
  }

  const trustForwarded = Boolean(options.trustForwardedHeaders);
  const rawHost =
    (trustForwarded ? pickHeaderValue(req?.headers?.['x-forwarded-host'], true) : '') ||
    pickHeaderValue(req?.headers?.host);

  if (rawHost && isSafeHostHeader(rawHost)) {
    const hostname = rawHost.split(':')[0].toLowerCase();
    if (isTrustedPublicHostname(hostname, env)) {
      const forwardedProto = trustForwarded
        ? pickHeaderValue(req?.headers?.['x-forwarded-proto']).toLowerCase()
        : '';
      const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
      const protocol =
        forwardedProto === 'http' || forwardedProto === 'https'
          ? forwardedProto
          : isLocalHost
            ? 'http'
            : 'https';
      return `${protocol}://${rawHost}`;
    }
  }

  return 'https://kulv.ee';
}

/**
 * Upgrades relative canonical, OpenGraph, Twitter, and JSON-LD URLs in index.html
 * to absolute origin URLs required by Facebook, WhatsApp, X, Slack, and Google crawlers.
 */
export function injectAbsoluteSeoUrls(html: string, rawOrigin: string): string {
  const origin = rawOrigin.replace(/\/+$/, '');
  return html
    .replace(
      /<link\s+rel="canonical"\s+href="\/"\s*\/>/gi,
      `<link rel="canonical" href="${origin}/" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="(et|x-default)"\s+href="\/"\s*\/>/gi,
      `<link rel="alternate" hreflang="$1" href="${origin}/" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="en"\s+href="\/\?lang=en"\s*\/>/gi,
      `<link rel="alternate" hreflang="en" href="${origin}/?lang=en" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="\/"\s*\/>/gi,
      `<meta property="og:url" content="${origin}/" />`
    )
    .replace(
      /content="\/og-share-card\.jpg"/gi,
      `content="${origin}/og-share-card.jpg"`
    )
    .replace(
      /"image":\s*"\/og-share-card\.jpg"/gi,
      `"image": "${origin}/og-share-card.jpg"`
    )
    .replace(
      /"screenshot":\s*"\/og-share-card\.jpg"/gi,
      `"screenshot": "${origin}/og-share-card.jpg"`
    )
    .replace(
      /"url":\s*"\/"/gi,
      `"url": "${origin}/"`
    );
}

export function buildRobotsTxt(rawOrigin: string): string {
  const origin = rawOrigin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    ''
  ].join('\n');
}

export function buildSitemapXml(
  rawOrigin: string,
  lastModIso: string = new Date().toISOString().slice(0, 10)
): string {
  const origin = rawOrigin.replace(/\/+$/, '');
  const safeLastMod = /^\d{4}-\d{2}-\d{2}$/.test(lastModIso)
    ? lastModIso
    : new Date().toISOString().slice(0, 10);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    '  <url>',
    `    <loc>${origin}/</loc>`,
    `    <lastmod>${safeLastMod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    `    <xhtml:link rel="alternate" hreflang="et" href="${origin}/" />`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${origin}/?lang=en" />`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}/" />`,
    '  </url>',
    '  <url>',
    `    <loc>${origin}/?lang=en</loc>`,
    `    <lastmod>${safeLastMod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>0.9</priority>',
    `    <xhtml:link rel="alternate" hreflang="et" href="${origin}/" />`,
    `    <xhtml:link rel="alternate" hreflang="en" href="${origin}/?lang=en" />`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}/" />`,
    '  </url>',
    '</urlset>',
    ''
  ].join('\n');
}
