/**
 * Mouse support for horizontal lists (chip rows, tab strips, wide tables).
 *
 * Touchpads and phones scroll these natively, but a mouse wheel only sends vertical deltas, and
 * Telegram Desktop's webview has no shift+wheel affordance users know about. Installed once, globally:
 *  - Wheel: over a horizontally scrollable element, vertical wheel movement scrolls it sideways until it
 *    reaches its end; then the page scrolls as usual (no scroll trap).
 *  - Drag: press and drag with the mouse to pan the list; a drag never triggers the click underneath.
 * Works in RTL (Chromium/WebKit report negative scrollLeft there).
 */

function canScrollX(el: HTMLElement): boolean {
  if (el.scrollWidth <= el.clientWidth + 1) return false;
  const ox = getComputedStyle(el).overflowX;
  return ox === 'auto' || ox === 'scroll';
}

/** Nearest ancestor (inclusive) that scrolls horizontally, stopping at sheets/menus that scroll vertically. */
function findHScroller(target: EventTarget | null): HTMLElement | null {
  let el = target instanceof Element ? (target as HTMLElement) : null;
  while (el && el !== document.body) {
    if (canScrollX(el)) return el;
    el = el.parentElement;
  }
  return null;
}

/** Room left to scroll toward the visual end (+1) or start (-1) of the reading direction. */
function hasRoom(el: HTMLElement, dir: 1 | -1): boolean {
  const max = el.scrollWidth - el.clientWidth;
  const pos = Math.abs(el.scrollLeft); // RTL: 0 … -max
  return dir > 0 ? pos < max - 1 : pos > 1;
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
      const dir: 1 | -1 = e.deltaY > 0 ? 1 : -1;
      if (!hasRoom(el, dir)) return; // at the end → let the page scroll
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1;
      const rtl = getComputedStyle(el).direction === 'rtl';
      el.scrollBy({ left: e.deltaY * unit * (rtl ? -1 : 1), behavior: 'auto' });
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
    if (moved) {
      // Swallow the click that follows a drag so a chip isn't selected by accident.
      const stop = (ev: Event) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
