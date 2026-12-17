import { useCallback, type KeyboardEvent } from 'react';

/**
 * Returns an onKeyDown handler for WAI-ARIA role="tablist" containers
 * supporting ArrowLeft, ArrowRight, Home, and End navigation.
 */
export function useTablistNavigation<T extends string>(
  tabs: readonly T[],
  activeTab: T,
  onSelect: (tab: T) => void
) {
  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const currentIdx = tabs.indexOf(activeTab);
      if (currentIdx === -1 || tabs.length === 0) return;

      let nextIdx: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIdx = (currentIdx + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft') {
        nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        nextIdx = 0;
      } else if (event.key === 'End') {
        nextIdx = tabs.length - 1;
      }

      if (nextIdx === null) return;
      event.preventDefault();
      const nextTab = tabs[nextIdx];
      onSelect(nextTab);

      const currentTarget = event.currentTarget;
      if (currentTarget) {
        window.requestAnimationFrame(() => {
          const buttons = Array.from(currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
          buttons[nextIdx!]?.focus();
        });
      }
    },
    [tabs, activeTab, onSelect]
  );
}
