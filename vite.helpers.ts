import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

export const CSP_NONCE_PLACEHOLDER = '__KULV_CSP_NONCE__';
export const SESSION_COOKIE_NAME = 'kulv_csp_session';
export const SESSION_NONCE_TTL_MS = 5 * 60 * 1000;
export const MAX_SESSION_NONCE_ENTRIES = 500;

export const MODULE_MIME_BY_EXT: Record<string, string> = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.ts': 'application/javascript; charset=utf-8',
  '.tsx': 'application/javascript; charset=utf-8',
  '.mts': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

export const SRC_MODULE_CANDIDATE_SUFFIXES = [
  '',
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.mjs',
  '/index.ts',
  '/index.tsx',
  '/index.mts',
  '/index.js',
  '/index.mjs'
];

export function buildDevNonceCsp(nonce: string): string {
  return `default-src 'self' https: data: blob:; script-src 'self' 'nonce-${nonce}' blob: data:; style-src 'self' 'unsafe-inline' https: data:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https: wss: ws: data: blob:; worker-src 'self' blob:;`;
}

export function injectNonceIntoHtml(html: string, nonce: string): string {
  const withPlaceholderReplaced = html.split(CSP_NONCE_PLACEHOLDER).join(nonce);
  return withPlaceholderReplaced.replace(
    /<script(?![^>]*\bnonce=)([^>]*)>/gi,
    `<script nonce="${nonce}"$1>`
  );
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const parsed: Record<string, string> = {};
  if (!cookieHeader) return parsed;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      parsed[key] = val;
    }
  }
  return parsed;
}

function appendSetCookie(res: ServerResponse, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

export interface RequestSessionNonceStore {
  getOrCreate: (
    req: IncomingMessage,
    res?: ServerResponse,
    options?: { isDocumentRequest?: boolean; nowMs?: number }
  ) => string;
  hasCachedRequest: (req: IncomingMessage) => boolean;
}

export function createRequestSessionNonceStore(): RequestSessionNonceStore {
  const requestNonceCache = new WeakMap<IncomingMessage, string>();
  const sessionNonceCache = new Map<string, { nonce: string; expiresAt: number }>();

  const pruneExpiredSessions = (nowMs: number) => {
    if (sessionNonceCache.size < MAX_SESSION_NONCE_ENTRIES) return;
    for (const [sid, entry] of sessionNonceCache.entries()) {
      if (entry.expiresAt <= nowMs) {
        sessionNonceCache.delete(sid);
      }
    }
    if (sessionNonceCache.size >= MAX_SESSION_NONCE_ENTRIES) {
      const oldestKey = sessionNonceCache.keys().next().value;
      if (oldestKey) {
        sessionNonceCache.delete(oldestKey);
      }
    }
  };

  return {
    hasCachedRequest(req: IncomingMessage): boolean {
      return requestNonceCache.has(req);
    },
    getOrCreate(
      req: IncomingMessage,
      res?: ServerResponse,
      options: { isDocumentRequest?: boolean; nowMs?: number } = {}
    ): string {
      const cachedForReq = requestNonceCache.get(req);
      if (cachedForReq) {
        return cachedForReq;
      }

      const nowMs = options.nowMs ?? Date.now();
      const isDocumentRequest = Boolean(options.isDocumentRequest);
      const cookies = parseCookieHeader(
        typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined
      );
      const headerSession =
        typeof req.headers['x-kulv-csp-session'] === 'string'
          ? req.headers['x-kulv-csp-session'].trim()
          : undefined;
      const cookieSessionId = cookies[SESSION_COOKIE_NAME] || headerSession;

      if (!isDocumentRequest && cookieSessionId) {
        const sessionEntry = sessionNonceCache.get(cookieSessionId);
        if (sessionEntry && sessionEntry.expiresAt > nowMs) {
          requestNonceCache.set(req, sessionEntry.nonce);
          return sessionEntry.nonce;
        }
      }

      const freshNonce = crypto.randomBytes(16).toString('base64');
      requestNonceCache.set(req, freshNonce);

      if (isDocumentRequest) {
        pruneExpiredSessions(nowMs);
        const sessionId =
          cookieSessionId && /^[a-f0-9]{16,64}$/i.test(cookieSessionId)
            ? cookieSessionId
            : crypto.randomBytes(16).toString('hex');
        sessionNonceCache.set(sessionId, {
          nonce: freshNonce,
          expiresAt: nowMs + SESSION_NONCE_TTL_MS
        });

        if (res && !res.headersSent && !cookies[SESSION_COOKIE_NAME]) {
          const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
          const socketEncrypted = Boolean(
            (req.socket as { encrypted?: boolean } | undefined)?.encrypted
          );
          const isHttps = forwardedProto === 'https' || socketEncrypted;
          const cookieAttributes = isHttps
            ? 'Path=/; HttpOnly; SameSite=None; Secure; Partitioned'
            : 'Path=/; HttpOnly; SameSite=Lax';
          appendSetCookie(res, `${SESSION_COOKIE_NAME}=${sessionId}; ${cookieAttributes}`);
        }
      }

      return freshNonce;
    }
  };
}

export function getModuleMimeType(pathname: string): string | undefined {
  const lower = pathname.toLowerCase();
  for (const [ext, mime] of Object.entries(MODULE_MIME_BY_EXT)) {
    if (lower.endsWith(ext)) {
      return mime;
    }
  }
  return undefined;
}

export function isNonHtmlModuleOrAsset(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  if (
    lower.startsWith('/assets/') ||
    lower.startsWith('/src/') ||
    lower.startsWith('/node_modules/') ||
    lower.startsWith('/@') ||
    lower.startsWith('/fonts/') ||
    lower.startsWith('/icons/')
  ) {
    return true;
  }
  return Boolean(getModuleMimeType(pathname));
}

export function resolveSrcModulePath(
  srcRoot: string,
  pathname: string
): { status: 'ok'; resolvedPathname: string } | { status: 'malformed' } | { status: 'missing' } {
  let decodedRel = '';
  try {
    decodedRel = decodeURIComponent(pathname.slice('/src/'.length));
  } catch {
    return { status: 'malformed' };
  }

  const normalizedRel = decodedRel.replace(/^\/+/, '');
  if (!normalizedRel) {
    return { status: 'missing' };
  }

  const baseTarget = path.resolve(srcRoot, normalizedRel);
  if (!baseTarget.startsWith(`${srcRoot}${path.sep}`)) {
    return { status: 'missing' };
  }

  for (const suffix of SRC_MODULE_CANDIDATE_SUFFIXES) {
    const candidate = path.resolve(`${baseTarget}${suffix}`);
    if (!candidate.startsWith(`${srcRoot}${path.sep}`)) {
      continue;
    }
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const relFromSrc = path.relative(srcRoot, candidate).split(path.sep).join('/');
        return {
          status: 'ok',
          resolvedPathname: `/src/${relFromSrc}`
        };
      }
    } catch {
      // Ignore stat errors and continue candidate checks
    }
  }

  return { status: 'missing' };
}
