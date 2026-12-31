// Small helpers the screens are built from: elements, sheets, toasts, drag-painting.
import { ICON } from './art.js';

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'html') n.innerHTML = v;                 // only ever our own drawings
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(n.dataset, v);
    else if (k in n && k !== 'list' && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
}
export const icon = (name, cls = '') => el('span', { cls: `ico ${cls}`, html: ICON[name] || name });

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function pop(node, to = 1.1, ms = 220) {
  if (!node || !node.animate || calm()) return;
  node.animate([{ transform: `scale(${to})` }, { transform: 'scale(1)' }], { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });
}

// ---------------------------------------------------------------- sheets
let open = null;
export const sheetOpen = () => !!open;
export function closeSheet() {
  if (!open) return; const { wrap, onclose, back } = open; open = null;
  wrap.classList.add('out'); setTimeout(() => wrap.remove(), calm() ? 0 : 180);
  if (onclose) onclose(); if (back && back.isConnected) back.focus({ preventScroll: true });
}
export function sheet(title, body, { onclose, wide } = {}) {
  const prev = open; if (prev) { open = null; prev.wrap.remove(); if (prev.onclose) prev.onclose(); }
  const head = el('div', { cls: 'sheet-head' }, el('h2', {}, title), el('button', { cls: 'round', 'aria-label': 'Close', onclick: closeSheet }, icon('close')));
  const card = el('div', { cls: `sheet${wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabIndex: -1 }, head, el('div', { cls: 'sheet-body' }, body));
  const wrap = el('div', { cls: 'veil', onpointerdown: e => { if (e.target === wrap) closeSheet(); } }, card);
  open = { wrap, onclose, back: document.activeElement };
  document.body.append(wrap); card.focus({ preventScroll: true });
  return card;
}

export function confirmSheet(title, line, yes, go) {
  sheet(title, [el('p', {}, line), el('div', { cls: 'row end' },
    el('button', { cls: 'pill', onclick: closeSheet }, 'Keep it'),
    el('button', { cls: 'pill danger', onclick: () => { closeSheet(); go(); } }, yes))]);
}

// ---------------------------------------------------------------- a little list that drops down from a button
let dropped = null;
export const menuOpen = () => !!dropped;
export function closeMenu() { if (!dropped) return; const { box, btn, off } = dropped; dropped = null; off(); box.remove(); btn.setAttribute('aria-expanded', 'false'); }
export function menu(btn, items) { // items: { head } or { body, go }
  const again = dropped && dropped.btn === btn; closeMenu(); if (again) return;
  const box = el('div', { cls: 'menu', role: 'menu', style: 'visibility:hidden' }, items.map(it => (it.head ? el('b', { cls: 'menu-head' }, it.head) : el('button', { role: 'menuitem', onclick: () => { closeMenu(); it.go(); } }, it.body))));
  document.body.append(box); const r = btn.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, below = innerHeight - r.bottom - 14, above = r.top - 14, down = below >= h || below >= above, high = Math.min(h, down ? below : above);
  box.style.cssText = `left:${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px;top:${down ? r.bottom + 6 : r.top - 6 - high}px;max-height:${high}px`;
  const away = e => { if (!box.contains(e.target) && !btn.contains(e.target)) closeMenu(); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); btn.focus(); } };
  document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true); addEventListener('resize', closeMenu);
  dropped = { box, btn, off: () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); removeEventListener('resize', closeMenu); } };
  btn.setAttribute('aria-expanded', 'true'); const first = box.querySelector('button'); if (first) first.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- toasts
const queue = []; let showing = null;
export function toast(content, ms = 2600) { queue.push([content, ms]); if (!showing) nextToast(); }
function nextToast() {
  const job = queue.shift(); if (!job) return;
  const done = () => { if (showing !== t) return; clearTimeout(timer); t.classList.add('out'); showing = null; setTimeout(() => { t.remove(); nextToast(); }, 200); };
  const t = el('div', { cls: 'toast', role: 'status', onclick: done }, job[0]); showing = t; document.body.append(t);
  const timer = setTimeout(done, job[1]);
}

export function slider(label, value, min, max, on, say = v => v, ends) {
  const out = el('output', {}, say(value));
  const inp = el('input', { type: 'range', min: String(min), max: String(max), value: String(value), 'aria-label': label });
  const fill = () => inp.style.setProperty('--at', `${(inp.value - min) / (max - min) * 100}%`);
  inp.addEventListener('input', () => { out.textContent = say(+inp.value); fill(); on(+inp.value, false); });
  inp.addEventListener('change', () => on(+inp.value, true)); fill();
  return el('label', { cls: 'slider' }, el('span', { cls: 'slider-top' }, el('b', {}, label), out), inp, ends && el('span', { cls: 'slider-ends' }, el('span', {}, ends[0]), el('span', {}, ends[1])));
}
export function choice(options, value, on, label) { // a row of either/or buttons
  const row = el('div', { cls: 'choice', role: 'group', 'aria-label': label });
  const draw = v => row.replaceChildren(...options.map(([id, name, extra]) => el('button', { 'aria-pressed': String(id === v), onclick: () => { draw(id); on(id); } }, extra, el('span', {}, name))));
  draw(value); return row;
}

/* Finger painting. `spot(x, y, box)` says what's under the finger, `begin` decides
   whether this stroke draws or rubs out, `paint` applies it to each new spot. */
export function paintable(node, spot, begin, paint, end) {
  let mode = null, last = null, id = null, before = null;
  // Otherwise a quick stroke counts as flicking the page, and the browser swallows the next tap somewhere else.
  node.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  const where = e => { const r = node.getBoundingClientRect(); return spot((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r); };
  node.addEventListener('pointerdown', e => {
    if (id !== null || (e.pointerType === 'mouse' && e.button)) return;
    const s = where(e); if (!s) return;
    e.preventDefault(); id = e.pointerId; try { node.setPointerCapture(id); } catch { /* fine without */ }
    mode = begin(s); if (mode === null || mode === undefined) { id = null; return; }
    last = s.key; before = s; paint(s, mode, null);
  });
  node.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const s = where(e); if (!s || s.key === last) return;
    last = s.key; paint(s, mode, before); before = s;
  });
  const stop = e => { if (e.pointerId !== id) return; id = null; last = null; if (end) end(mode, e.type === 'pointercancel'); };
  node.addEventListener('pointerup', stop); node.addEventListener('pointercancel', stop);
}

// Press and hold. A short press is still an ordinary tap, and scrolling isn't a hold.
export const HOLD = 520;
export const buzz = () => { try { navigator.vibrate(14); } catch { /* not every device can */ } };
export function hold(node, act) {
  let timer = 0, from = null, held = false;
  const off = () => { clearTimeout(timer); from = null; node.classList.remove('holding'); };
  node.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; held = false; from = [e.clientX, e.clientY]; node.classList.add('holding'); clearTimeout(timer); timer = setTimeout(() => { off(); held = true; buzz(); act(); }, HOLD); });
  node.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 12) off(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(ev, off);
  node.addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  return node;
}
