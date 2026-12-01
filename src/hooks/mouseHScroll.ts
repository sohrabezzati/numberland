/**
 * Mouse support for scrolling in desktop webviews (especially Telegram Desktop):
 *  - Horizontal lists (chip rows, tab strips, wide tables):
 *    - Wheel: scoped `{ passive: false }` listener on each horizontal container translates vertical wheel
 *      movement sideways until the list reaches its end; then vertical scrolling takes over (no scroll trap).
 *      Never registers `{ passive: false }` on `window`, so native compositor vertical scrolling stays unblocked.
 *    - Drag: press and drag with the mouse to pan the list; a drag never triggers the click underneath.
 *  - Vertical lists & page (passive fallback):
 *    - A `{ passive: true }` window wheel listener detects desktop webviews that dispatch `wheel` events
 *      without natively advancing `scrollTop`, and scrolls the nearest vertical scroller (respecting
 *      `scroll-locked` modals and `overscroll-behavior`). When native scrolling works, it cancels itself
 *      before running so native momentum/smoothness is untouched.
 * Engine-independent: works with every RTL scrollLeft model (Chromium, WebKit/Telegram macOS, WebView2).
 */

const scrolls = (v: string) => v === 'auto' || v === 'scroll';

function asElement(target: EventTarget | null): HTMLElement | null {
  if (target instanceof HTMLElement) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

const wheelPx = (delta: number, mode: number, pageSize: number) =>
  delta * (mode === 1 ? 32 : mode === 2 ? pageSize : 1);

/**
 * Nearest ancestor (inclusive) that is a *horizontal* list. A vertical scroller met first wins: CSS turns
 * `overflow-x` into `auto` whenever `overflow-y` is set, so vertical lists often report a sliver of
 * horizontal overflow — those must keep vertical wheel scrolling.
 */
function findHScroller(target: EventTarget | null): HTMLElement | null {
  let el = asElement(target);
  while (el && el !== document.body && el !== document.documentElement) {
    const cs = getComputedStyle(el);
    // Has room to scroll vertically → a vertical list: leave the wheel to vertical scrolling.
    if (scrolls(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) return null;
    // Overflows only sideways → a horizontal list (chip row, tab strip, wide table).
    if (scrolls(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) return el;
    el = el.parentElement;
  }
  return null;
}

function canScrollY(el: Element, dy: number): boolean {
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  return dy > 0 ? el.scrollTop < el.scrollHeight - el.clientHeight - 1 : el.scrollTop > 1;
}

/** Nearest ancestor (or the document) that can scroll vertically in `dy`'s direction. */
function findVScroller(target: EventTarget | null, dy: number): HTMLElement | null {
  let el = asElement(target);
  while (el && el !== document.body && el !== document.documentElement) {
    const cs = getComputedStyle(el);
    if (scrolls(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if (canScrollY(el, dy)) return el;
      if (cs.overscrollBehaviorY === 'contain' || cs.overscrollBehaviorY === 'none') return null;
    }
    el = el.parentElement;
  }
  const bodyOv = getComputedStyle(document.body).overflowY;
  const htmlOv = getComputedStyle(document.documentElement).overflowY;
  if (bodyOv === 'hidden' || bodyOv === 'clip' || htmlOv === 'hidden' || htmlOv === 'clip') return null;
  const doc = (document.scrollingElement || document.documentElement) as HTMLElement | null;
  return doc && canScrollY(doc, dy) ? doc : null;
}

function scrollHorizontally(el: HTMLElement, e: WheelEvent): boolean {
  // Wheel down = toward the end of the reading direction: right in LTR, left in RTL. Moving left always
  // lowers scrollLeft in every engine's RTL model, so the sign is engine-independent.
  const rtl = getComputedStyle(el).direction === 'rtl';
  const before = el.scrollLeft;
  el.scrollLeft = before + wheelPx(e.deltaY, e.deltaMode, el.clientWidth) * (rtl ? -1 : 1);
  return el.scrollLeft !== before;
}

let installed = false;

export function installMouseHScroll() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  // Bind `{ passive: false }` wheel listeners only on horizontal scrollers themselves — never on `window`.
  const boundH = new WeakSet<HTMLElement>();
  function onHWheel(this: HTMLElement, e: WheelEvent) {
    if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    // Moved → we handled it. Didn't move (list at its end) → let the page/sheet scroll vertically.
    if (scrollHorizontally(this, e)) e.preventDefault();
  }
  const bindH = (el: HTMLElement) => {
    if (boundH.has(el)) return;
    boundH.add(el);
    el.addEventListener('wheel', onHWheel, { passive: false });
  };

  window.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType === 'touch') return;
      const el = findHScroller(e.target);
      if (el) bindH(el);
    },
    { passive: true },
  );

  // Passive vertical wheel fallback: only activates if a desktop webview fails to scroll natively.
  const lastProgrammaticTop = new WeakMap<Element, number>();
  let fallbackHot = false;
  let pendingV: { el: HTMLElement; before: number; delta: number; raf1: number; raf2: number } | null = null;

  const cancelPendingV = () => {
    if (!pendingV) return;
    cancelAnimationFrame(pendingV.raf1);
    cancelAnimationFrame(pendingV.raf2);
    pendingV = null;
  };

  window.addEventListener(
    'scroll',
    (e) => {
      const el =
        e.target === document || e.target === window
          ? document.scrollingElement || document.documentElement
          : e.target instanceof Element
            ? e.target
            : null;
      if (!el) return;
      const prog = lastProgrammaticTop.get(el);
      if (prog !== undefined) {
        lastProgrammaticTop.delete(el);
        if (Math.abs(el.scrollTop - prog) < 1) return;
      }
      if (pendingV && pendingV.el === el) {
        fallbackHot = false;
        cancelPendingV();
      }
    },
    { capture: true, passive: true },
  );

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.defaultPrevented || e.ctrlKey) return;
      // Trackpads already scroll sideways (deltaX); only handle mostly-vertical wheel input.
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;

      // Catch horizontal scrollers that mounted under a stationary cursor before pointerover fired.
      const hEl = findHScroller(e.target);
      if (hEl && !boundH.has(hEl)) {
        bindH(hEl);
        if (scrollHorizontally(hEl, e)) return;
      }

      const vEl = findVScroller(e.target, e.deltaY);
      if (!vEl) return;
      const dy = wheelPx(e.deltaY, e.deltaMode, vEl.clientHeight);
      if (Math.abs(dy) < 0.5) return;

      if (pendingV && pendingV.el === vEl) {
        pendingV.delta += dy;
        return;
      }
      cancelPendingV();

      const state = { el: vEl, before: vEl.scrollTop, delta: dy, raf1: 0, raf2: 0 };
      pendingV = state;

      const applyFallback = () => {
        if (pendingV !== state) return;
        pendingV = null;
        if (Math.abs(state.el.scrollTop - state.before) >= 1) {
          fallbackHot = false;
          return;
        }
        const before = state.el.scrollTop;
        state.el.scrollTop = before + state.delta;
        if (state.el.scrollTop !== before) {
          fallbackHot = true;
          lastProgrammaticTop.set(state.el, state.el.scrollTop);
        }
      };

      // First tick waits 2 frames so compositor-threaded native scrolling commits first; once we know
      // native scrolling isn't moving the webview, 1 frame keeps wheel ticks responsive at 60fps.
      if (fallbackHot) {
        state.raf1 = requestAnimationFrame(applyFallback);
      } else {
        state.raf1 = requestAnimationFrame(() => {
          state.raf2 = requestAnimationFrame(applyFallback);
        });
      }
    },
    { passive: true },
  );

  // Drag-to-pan with a mouse (touch and pen already pan natively).
  let drag: { el: HTMLElement; x: number; left: number; moved: boolean; id: number } | null = null;

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const t = asElement(e.target);
    if (t?.closest('input, textarea, select, [contenteditable="true"]')) return;
    const el = findHScroller(t);
    if (el) drag = { el, x: e.clientX, left: el.scrollLeft, moved: false, id: e.pointerId };
  });

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.el.classList.add('is-dragging');
    }
    drag.el.scrollLeft = drag.left - dx;
  });

  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { el, moved } = drag;
    drag = null;
    el.classList.remove('is-dragging');
    if (moved) suppressClickUntil = performance.now() + 400;
  };
  // Swallow the click that follows a drag so a chip isn't selected by accident. A time window (not a
  // one-shot timer) works whether the engine fires that click in the same task or a later one.
  let suppressClickUntil = 0;
  window.addEventListener(
    'click',
    (e) => {
      if (performance.now() < suppressClickUntil) {
        suppressClickUntil = 0;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    { capture: true },
  );
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
