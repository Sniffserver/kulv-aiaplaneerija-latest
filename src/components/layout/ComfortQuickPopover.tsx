import React, { useEffect, useRef, useState } from 'react';
import { Focus, Type, Wind, Check, SlidersHorizontal } from 'lucide-react';
import type { ComfortPreferences } from '../../logic/comfortPreferences';

export interface ComfortQuickPopoverProps {
  language: 'et' | 'en';
  comfortPrefs: ComfortPreferences;
  onToggle: (key: 'calmFocusMode' | 'easyReadMode' | 'reducedMotion') => void;
}

export const ComfortQuickPopover: React.FC<ComfortQuickPopoverProps> = ({
  language,
  comfortPrefs,
  onToggle
}) => {
  const isEn = language === 'en';
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const activeCount =
    (comfortPrefs.calmFocusMode ? 1 : 0) +
    (comfortPrefs.easyReadMode ? 1 : 0) +
    (comfortPrefs.reducedMotion ? 1 : 0);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const items: Array<{
    key: 'calmFocusMode' | 'easyReadMode' | 'reducedMotion';
    testId: string;
    icon: React.ReactNode;
    label: string;
    hint: string;
    checked: boolean;
  }> = [
    {
      key: 'calmFocusMode',
      testId: 'comfort_popover_calm_focus',
      icon: <Focus size={15} aria-hidden="true" />,
      label: isEn ? 'Calm Focus' : 'Rahulik fookus',
      hint: isEn ? 'Show one step at a time' : 'Üks samm korraga, vähem müra',
      checked: comfortPrefs.calmFocusMode
    },
    {
      key: 'easyReadMode',
      testId: 'comfort_popover_easy_read',
      icon: <Type size={15} aria-hidden="true" />,
      label: isEn ? 'Easy-Read' : 'Lihtne lugeda',
      hint: isEn ? 'Larger text and airy spacing' : 'Suurem kiri ja õhulisem reavahe',
      checked: comfortPrefs.easyReadMode
    },
    {
      key: 'reducedMotion',
      testId: 'comfort_popover_reduced_motion',
      icon: <Wind size={15} aria-hidden="true" />,
      label: isEn ? 'Reduced Motion' : 'Vähem liikumist',
      hint: isEn ? 'Turn off animations' : 'Peata animatsioonid',
      checked: comfortPrefs.reducedMotion
    }
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-testid="sidebar_comfort_trigger_btn"
        aria-expanded={isOpen}
        aria-controls="sidebar-comfort-popover"
        aria-haspopup="true"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`kulv-spring-press w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
          activeCount > 0 || isOpen
            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <SlidersHorizontal size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span className="truncate">{isEn ? 'Focus & Comfort' : 'Fookus ja mugavus'}</span>
        </span>
        {activeCount > 0 && (
          <span
            data-testid="sidebar_comfort_active_count"
            className="font-mono tabular-nums text-[11px] font-bold shrink-0"
          >
            {activeCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id="sidebar-comfort-popover"
          data-testid="sidebar_comfort_popover"
          role="region"
          aria-label={isEn ? 'Focus and sensory comfort settings' : 'Fookuse ja mugavuse seaded'}
          className="kulv-organic-enter absolute left-0 bottom-[calc(100%+8px)] w-[256px] z-50 rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xl p-3 flex flex-col gap-2"
        >
          <div className="px-1 pb-1.5 border-b border-[var(--kulv-border,#C9BFA9)]/70">
            <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Calm & readable view' : 'Rahulik ja selge vaade'}
            </div>
            <p className="m-0 mt-0.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
              {isEn
                ? 'Applies across every screen right away.'
                : 'Kehtib kohe igas vaates — ei pea seadetesse minema.'}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={item.checked}
                data-testid={item.testId}
                onClick={() => onToggle(item.key)}
                className={`kulv-spring-press w-full min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  item.checked
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/80 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#F5F2EB)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60'
                }`}
              >
                <span className="flex items-start gap-2 min-w-0">
                  <span className="mt-0.5 text-[var(--kulv-primary,#4F6B45)] shrink-0">
                    {item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold leading-tight">{item.label}</span>
                    <span className="block text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug mt-0.5">
                      {item.hint}
                    </span>
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors ${
                    item.checked
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]'
                  }`}
                >
                  {item.checked && <Check size={12} />}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
