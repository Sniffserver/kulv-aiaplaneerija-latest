import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw, Home } from 'lucide-react';
import { isDynamicImportError, resetFailedLazyModules } from '../../lib/lazyWithRetry';
import { persistenceCoordinator } from '../../services/persistenceCoordinator';

export interface ScreenErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string | number;
  language?: 'et' | 'en';
  fullScreen?: boolean;
  onRetry?: () => void;
  onGoHome?: () => void;
}

interface ScreenErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  retryCount: number;
  isReloading: boolean;
}

export class ScreenErrorBoundary extends React.Component<
  ScreenErrorBoundaryProps,
  ScreenErrorBoundaryState
> {
  constructor(props: ScreenErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      retryCount: 0,
      isReloading: false
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ScreenErrorBoundaryState> {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[KÜLV] Caught render/module error in ScreenErrorBoundary:', error, info.componentStack);

    // Firefox and Chromium cache rejected ES module fetches in the page's Module Map.
    // When a transient dev-server restart or proxy reset drops a sub-module (e.g. Sheet.tsx),
    // perform at most one bounded reload per 12s window so the browser fetches a clean graph.
    if (
      isDynamicImportError(error) &&
      typeof window !== 'undefined' &&
      import.meta.env?.MODE !== 'test'
    ) {
      try {
        const key = 'kulv_boundary_module_reload_ts';
        const lastTs = Number(window.sessionStorage.getItem(key) || '0');
        const now = Date.now();
        if (!lastTs || now - lastTs > 12_000) {
          window.sessionStorage.setItem(key, String(now));
          this.handleReload();
        }
      } catch {
        // Ignore restricted sessionStorage contexts and keep the fallback UI usable
      }
    }
  }

  componentDidUpdate(prevProps: ScreenErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      resetFailedLazyModules();
      this.setState({
        hasError: false,
        error: null,
        retryCount: 0,
        isReloading: false
      });
    }
  }

  private handleRetry = (): void => {
    resetFailedLazyModules();
    this.props.onRetry?.();
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1
    }));
  };

  private handleReload = (): void => {
    if (this.state.isReloading) return;
    this.setState({ isReloading: true });

    const triggerReload = () => {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    };

    Promise.race([
      persistenceCoordinator.flushAll().catch(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 1500))
    ]).finally(triggerReload);
  };

  private handleGoHome = (): void => {
    resetFailedLazyModules();
    this.setState({
      hasError: false,
      error: null,
      retryCount: 0,
      isReloading: false
    });
    this.props.onGoHome?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isEn = this.props.language === 'en';
    const isModuleError = isDynamicImportError(this.state.error);
    const errorDetail = this.state.error?.message || '';

    const title = isModuleError
      ? isEn
        ? 'Could not load this view'
        : 'Vaate laadimine katkes'
      : isEn
        ? 'Something went wrong in this view'
        : 'Vaate kuvamisel tekkis ootamatu viga';

    const description = isModuleError
      ? isEn
        ? 'A required app module did not finish loading. Try again or reload the page — your garden data stays safely saved offline.'
        : 'Üks vaate jaoks vajalik moodul ei laadinud lõpuni. Proovi uuesti või värskenda lehte — sinu aia andmed on turvaliselt salvestatud.'
      : isEn
        ? 'An unexpected error interrupted this screen. You can retry without losing your saved garden data.'
        : 'Ootamatu viga katkestas selle vaate kuvamise. Saad proovida uuesti ilma salvestatud aiaandmeid kaotamata.';

    return (
      <div
        role="alert"
        data-testid="screen_error_boundary"
        className={`flex items-center justify-center p-6 ${
          this.props.fullScreen ? 'min-h-screen' : 'min-h-[50vh]'
        }`}
        style={{
          backgroundColor: 'var(--kulv-bg, #F7F1E8)',
          color: 'var(--kulv-text, #2A2E24)'
        }}
      >
        <div
          className="max-w-md w-full rounded-2xl p-6 flex flex-col gap-4"
          style={{
            backgroundColor: 'var(--kulv-surface, #FFFDF8)',
            border: '1px solid var(--kulv-border, #C9BFA9)',
            boxShadow: 'var(--kulv-shadow-card, 0 2px 8px rgba(0, 0, 0, 0.06))'
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--kulv-accent-soft, #F3D8C2)',
                color: 'var(--kulv-accent-strong, #8F3E14)'
              }}
              aria-hidden="true"
            >
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                className="font-serif-display text-lg font-bold m-0"
                style={{ color: 'var(--kulv-text, #2A2E24)' }}
              >
                {title}
              </h2>
              <p
                className="text-sm m-0 mt-1.5 leading-relaxed"
                style={{ color: 'var(--kulv-text-muted, #5F675A)' }}
              >
                {description}
              </p>
            </div>
          </div>

          {errorDetail && (
            <p
              className="text-xs font-mono m-0 p-3 rounded-xl break-words"
              style={{
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text-muted, #5F675A)'
              }}
            >
              {errorDetail}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="error_boundary_retry_btn"
              onClick={this.handleRetry}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--kulv-primary, #4F6B45)',
                color: 'var(--kulv-button-text, #FFFFFF)',
                border: '1px solid transparent'
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>{isEn ? 'Try again' : 'Proovi uuesti'}</span>
            </button>

            <button
              type="button"
              data-testid="error_boundary_reload_btn"
              onClick={this.handleReload}
              disabled={this.state.isReloading}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text, #2A2E24)',
                border: '1px solid var(--kulv-border, #C9BFA9)'
              }}
            >
              <RefreshCw
                size={15}
                className={this.state.isReloading ? 'spin-animation' : undefined}
                aria-hidden="true"
              />
              <span>
                {this.state.isReloading
                  ? isEn
                    ? 'Reloading...'
                    : 'Värskendan...'
                  : isEn
                    ? 'Reload page'
                    : 'Värskenda leht'}
              </span>
            </button>

            {this.props.onGoHome && (
              <button
                type="button"
                data-testid="error_boundary_home_btn"
                onClick={this.handleGoHome}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'transparent',
                  color: 'var(--kulv-primary, #4F6B45)',
                  border: '1px solid transparent'
                }}
              >
                <Home size={15} aria-hidden="true" />
                <span>{isEn ? 'Home' : 'Avalehele'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
