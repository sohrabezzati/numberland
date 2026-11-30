import { useEffect } from 'preact/hooks';

let locks = 0;

/** Locks page scrolling while `active` (modals / sheets). Nested locks are reference-counted. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    locks += 1;
    document.body.classList.add('scroll-locked');
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0) document.body.classList.remove('scroll-locked');
    };
  }, [active]);
}
