import { useEffect } from 'preact/hooks';

let locks = 0;

/**
 * Locks page scrolling while `active` (modals / sheets). Nested locks are reference-counted.
 * On desktop the vanished scrollbar's width is compensated so the layout doesn't shift.
 */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const body = document.body;
    if (locks === 0) {
      const gap = window.innerWidth - document.documentElement.clientWidth;
      if (gap > 0) body.style.paddingInlineEnd = `${gap}px`;
      body.classList.add('scroll-locked');
    }
    locks += 1;
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0) {
        body.classList.remove('scroll-locked');
        body.style.paddingInlineEnd = '';
      }
    };
  }, [active]);
}
