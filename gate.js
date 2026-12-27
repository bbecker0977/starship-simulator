// Options that can't be used right now: grayed out, and a press says why. The one place for this, for every tab
// gate.add(id, () => reason): '' = it can be used, a sentence = grayed out, and the sentence is what a press shows. Works for a button and for a label with a select or slider in it
// Never "disabled": a disabled button swallows the press, so it could not say why
export function createGate(bubble) {
  const all = new Map(), find = e => typeof e === 'string' ? document.getElementById(e) : e; let shown = null, timer = 0;
  const why = e => all.get(find(e))?.() || '', hush = () => { clearTimeout(timer); shown = null; bubble.classList.remove('on'); };
  const mark = e => { const w = why(e), off = !!w; if ((e.getAttribute('aria-disabled') === 'true') !== off) { if (off) e.setAttribute('aria-disabled', 'true'); else e.removeAttribute('aria-disabled'); if (e.tagName !== 'BUTTON') for (const c of e.querySelectorAll('select,input')) c.inert = off; /* then the press lands on the label */ } if (shown === e) if (!off) hush(); else if (bubble.textContent !== w) bubble.textContent = w; return w; };
  // beside the menu if there is room, else under the option
  const show = (e, w) => { clearTimeout(timer); shown = e; bubble.textContent = w; const r = e.getBoundingClientRect(), p = e.closest('.pane'), left = p ? p.offsetLeft + (p.offsetParent?.getBoundingClientRect().left || 0) : r.left, /* not its rectangle: that still moves while the menu springs open */ W = bubble.offsetWidth, H = bubble.offsetHeight, side = left >= W + 24, x = side ? left - W - 12 : r.left, y = side ? r.top + (r.height - H) / 2 : r.bottom + 8 + H > innerHeight ? r.top - H - 8 : r.bottom + 8; bubble.style.left = Math.max(12, Math.min(innerWidth - W - 12, x)) + 'px'; bubble.style.top = Math.max(12, Math.min(innerHeight - H - 12, y)) + 'px'; bubble.classList.add('on'); timer = setTimeout(hush, 7000); };
  // heard before any handler of the option itself, some of which already act on pointerdown
  for (const n of ['pointerdown', 'mousedown', 'click']) document.addEventListener(n, ev => { const e = ev.target.closest?.('[data-gate]'), w = e ? mark(e) : ''; if (!w) { if (n === 'pointerdown') hush(); return; } ev.preventDefault(); ev.stopPropagation(); if (n === 'click') show(e, w); }, true);
  return { why, hush, add(e, f) { e = find(e); e.dataset.gate = ''; all.set(e, f); mark(e); }, step() { for (const e of all.keys()) if (e.isConnected) mark(e); else all.delete(e); } };
}
