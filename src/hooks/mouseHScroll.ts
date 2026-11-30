/**
 * Mouse support for horizontal lists (chip rows, tab strips, wide tables).
 *
 * Touchpads and phones scroll these natively, but a mouse wheel only sends vertical deltas, and
 * Telegram Desktop's webview has no shift+wheel affordance users know about. Installed once, globally:
 *  - Wheel: over a horizontally scrollable element, vertical wheel movement scrolls it sideways until it
 *    reaches its end; then the page scrolls as usual (no scroll trap).
 *  - Drag: press and drag with the mouse to pan the list; a drag never triggers the click underneath.
 * Engine-independent: works with every RTL scrollLeft model (Chromium, WebKit/Telegram macOS, WebView2).
 */

const scrolls = (v: string) => v === 'auto' || v === 'scroll';

/**
 * Nearest ancestor (inclusive) that is a *horizontal* list. A vertical scroller met first wins: CSS turns
 * `overflow-x` into `auto` whenever `overflow-y` is set, so vertical lists often report a sliver of
 * horizontal overflow — those must keep native vertical wheel scrolling.
 */
function findHScroller(target: EventTarget | null): HTMLElement | null {
  let el = target instanceof Element ? (target as HTMLElement) : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const cs = getComputedStyle(el);
    // Has room to scroll vertically → a vertical list: leave the wheel to the browser.
    if (scrolls(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) return null;
    // Overflows only sideways → a horizontal list (chip row, tab strip, wide table).
    if (scrolls(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) return el;
    el = el.parentElement;
  }
  return null;
}

let installed = false;

export function installMouseHScroll() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return; // pinch-zoom
      // Trackpads already scroll sideways (deltaX); only translate mostly-vertical wheel input.
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const el = findHScroller(e.target);
      if (!el) return;
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1;
      // Wheel down = toward the end of the reading direction: right in LTR, left in RTL. Moving left always
      // lowers scrollLeft in every engine's RTL model, so the sign is engine-independent.
      const rtl = getComputedStyle(el).direction === 'rtl';
      const before = el.scrollLeft;
      el.scrollLeft = before + e.deltaY * unit * (rtl ? -1 : 1);
      // Moved → we handled it. Didn't move (list at its end) → let the page/sheet scroll natively.
      if (el.scrollLeft !== before) e.preventDefault();
    },
    { passive: false },
  );

  // Drag-to-pan with a mouse (touch and pen already pan natively).
  let drag: { el: HTMLElement; x: number; left: number; moved: boolean; id: number } | null = null;

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const t = e.target as HTMLElement | null;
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
