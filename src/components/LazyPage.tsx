import { useEffect, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';

/**
 * Code-split page loader: the page's chunk is only downloaded when first rendered.
 * Keeps admin / landing / auth code out of the main bundle that every Mini App user loads.
 */
export function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  let cached: ComponentType<P> | null = null;
  return function LazyPage(props: P) {
    const [Comp, setComp] = useState<ComponentType<P> | null>(() => cached);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (Comp) return;
      let alive = true;
      load()
        .then((c) => {
          cached = c;
          if (alive) setComp(() => c);
        })
        .catch(() => alive && setFailed(true));
      return () => {
        alive = false;
      };
    }, [Comp]);
    if (failed) {
      return (
        <div class="card" style={{ margin: '24px auto', maxWidth: '380px', textAlign: 'center' }} role="alert">
          <button type="button" class="btn btn-navy" onClick={() => window.location.reload()}>
            ↻
          </button>
        </div>
      );
    }
    if (!Comp) {
      return <div class="skeleton" style={{ height: '220px', margin: '16px', borderRadius: '16px' }} aria-busy="true" />;
    }
    return <Comp {...props} />;
  };
}
