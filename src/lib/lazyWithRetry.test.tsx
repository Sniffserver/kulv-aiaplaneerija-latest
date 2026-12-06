import React, { Suspense } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { importWithRetry, isDynamicImportError, lazyWithRetry } from './lazyWithRetry';
import { ScreenErrorBoundary } from '../components/common/ScreenErrorBoundary';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('lazyWithRetry & ScreenErrorBoundary', () => {
  it('recognizes Firefox, Chrome, Safari, and Webpack dynamic import error strings', () => {
    expect(
      isDynamicImportError(
        new TypeError(
          'error loading dynamically imported module: https://example.com/src/logic/planner/geometryValidation.ts'
        )
      )
    ).toBe(true);
    expect(isDynamicImportError(new TypeError('Failed to fetch dynamically imported module'))).toBe(
      true
    );
    expect(isDynamicImportError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isDynamicImportError(new Error('Regular runtime bug'))).toBe(false);
  });

  it('retries transient dynamic import errors and succeeds when the next attempt resolves', async () => {
    let calls = 0;
    const importer = vi.fn(async () => {
      calls += 1;
      if (calls < 2) {
        throw new TypeError(
          'error loading dynamically imported module: https://example.com/src/logic/planner/geometryValidation.ts'
        );
      }
      return { ok: true };
    });

    const result = await importWithRetry(importer, { retries: 2, retryDelayMs: 5 });
    expect(result).toEqual({ ok: true });
    expect(importer).toHaveBeenCalledTimes(2);
  });

  it('catches persistent lazy import failures in ScreenErrorBoundary and recovers on Retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    let shouldFail = true;
    const LazyTestScreen = lazyWithRetry(
      async () => {
        if (shouldFail) {
          throw new TypeError(
            'error loading dynamically imported module: https://example.com/src/logic/planner/geometryValidation.ts'
          );
        }
        return {
          default: () => <div data-testid="recovered_screen">Loaded successfully</div>
        };
      },
      { retries: 0, retryDelayMs: 0 }
    );

    render(
      <ScreenErrorBoundary language="en" resetKey="garden">
        <Suspense fallback={<div>Loading...</div>}>
          <LazyTestScreen />
        </Suspense>
      </ScreenErrorBoundary>
    );

    await waitFor(() => {
      expect(screen.getByTestId('screen_error_boundary')).toBeInTheDocument();
    });
    expect(screen.getByText('Could not load this view')).toBeInTheDocument();

    shouldFail = false;
    fireEvent.click(screen.getByTestId('error_boundary_retry_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('recovered_screen')).toBeInTheDocument();
    });
  });

  it('resets automatically when resetKey changes to another screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const ThrowingChild: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
      if (shouldThrow) {
        throw new Error('Boom');
      }
      return <div data-testid="healthy_screen">Healthy</div>;
    };

    const { rerender } = render(
      <ScreenErrorBoundary language="en" resetKey="garden">
        <ThrowingChild shouldThrow={true} />
      </ScreenErrorBoundary>
    );

    expect(screen.getByTestId('screen_error_boundary')).toBeInTheDocument();

    rerender(
      <ScreenErrorBoundary language="en" resetKey="home">
        <ThrowingChild shouldThrow={false} />
      </ScreenErrorBoundary>
    );

    expect(screen.getByTestId('healthy_screen')).toBeInTheDocument();
  });
});
