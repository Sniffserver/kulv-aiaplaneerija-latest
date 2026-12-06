import React from 'react';

const DYNAMIC_IMPORT_ERROR_PATTERNS = [
  'error loading dynamically imported module',
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'chunkloaderror',
  'loading chunk',
  'unable to preload css'
];

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : String(error ?? '');
  const lower = message.toLowerCase();
  return DYNAMIC_IMPORT_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

export interface LazyRetryOptions {
  retries?: number;
  retryDelayMs?: number;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Retries transient dynamic ES module import failures (e.g., dev server restarts,
 * HTTP/2 stream resets, or brief network drops) before surfacing the error.
 */
export async function importWithRetry<T>(
  importer: () => Promise<T>,
  options: LazyRetryOptions = {}
): Promise<T> {
  const retries = options.retries ?? 2;
  const retryDelayMs = options.retryDelayMs ?? 300;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await importer();
    } catch (error) {
      lastError = error;
      const shouldRetry = attempt < retries && isDynamicImportError(error);
      if (!shouldRetry) {
        throw error;
      }
      await wait(retryDelayMs * (attempt + 1));
    }
  }

  throw lastError;
}

const rejectedResetHandlers = new Set<() => void>();

/**
 * Resets any retryable lazy components whose dynamic import previously rejected,
 * allowing an ErrorBoundary retry to create a fresh React.lazy handle.
 */
export function resetFailedLazyModules(): void {
  const handlers = Array.from(rejectedResetHandlers);
  rejectedResetHandlers.clear();
  for (const reset of handlers) {
    reset();
  }
}

export type RetryableLazyComponent<T extends React.ComponentType<any>> = React.FC<
  React.ComponentProps<T>
> & {
  reset: () => void;
};

/**
 * Creates a retryable React.lazy wrapper that:
 * 1. Automatically retries transient dynamic import errors with linear backoff.
 * 2. Allows ErrorBoundary recovery to instantiate a fresh React.lazy handle
 *    instead of remaining permanently stuck on React.lazy's cached rejection.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options?: LazyRetryOptions
): RetryableLazyComponent<T> {
  const buildLazy = (): React.LazyExoticComponent<T> =>
    React.lazy<T>(async () => {
      try {
        return await importWithRetry(importer, options);
      } catch (error) {
        rejectedResetHandlers.add(reset);
        throw error;
      }
    });

  let LazyComponent = buildLazy();

  const reset = () => {
    LazyComponent = buildLazy();
  };

  const Wrapper: RetryableLazyComponent<T> = (props) => {
    const Target = LazyComponent as React.ComponentType<React.ComponentProps<T>>;
    return React.createElement(Target, props);
  };

  Wrapper.reset = reset;
  return Wrapper;
}
