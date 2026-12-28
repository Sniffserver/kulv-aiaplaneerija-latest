import { useEffect, useState } from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  }
  return window.innerWidth < 768;
}

/**
 * Reactive viewport check aligned with Tailwind's `md:` breakpoint (< 768px).
 * Works safely in SSR and jsdom environments.
 */
export function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobileViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setIsMobile(isMobileViewport());
    };
    handleResize();

    if (typeof window.matchMedia === 'function') {
      const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
      const onChange = () => setIsMobile(mql.matches);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
        window.addEventListener('resize', handleResize);
        return () => {
          mql.removeEventListener('change', onChange);
          window.removeEventListener('resize', handleResize);
        };
      }
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isMobile;
}
