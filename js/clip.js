// Pictures and the clipboard of the computer: Ctrl+C, Ctrl+V and the menu of the right mouse button.
(() => {
const W = globalThis.W, t = W.t; let last = [innerWidth / 2, innerHeight / 2], box = null; addEventListener('pointermove', e => { last = [e.clientX, e.clientY]; }, { passive: true }); addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; }, true);
// A small menu at the pointer: [pictogram, text, action, off, key]
W.menu = (items, at = last, title = '') => {
  box?.remove(); const back = document.activeElement, m = box = document.createElement('div'); m.id = 'menu'; m.popover = 'auto'; m.setAttribute('role', 'menu'); if (title) { const p = document.createElement('p'); p.textContent = title; m.append(p); }
  for (const [pen, text, act, off, key] of items.filter(Boolean)) { const b = document.createElement('button'); b.type = 'button'; b.role = 'menuitem'; b.innerHTML = W.ic(pen); const s = document.createElement('span'); s.textContent = text; b.append(s); if (key) { const k = document.createElement('kbd'); k.textContent = key; b.append(k); } b.disabled = !!off; b.onclick = () => { m.hidePopover(); act(); }; m.append(b); }
  const L = [...m.querySelectorAll('button:enabled')]; m.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); L[(L.indexOf(document.activeElement) + d + L.length) % L.length].focus(); } }; m.oncontextmenu = e => e.preventDefault();
  m.ontoggle = e => { if (e.newState === 'closed') { if (m.contains(document.activeElement) || document.activeElement === document.body) back?.focus?.({ preventScroll: true }); m.remove(); if (box === m) box = null; } };
  document.body.append(m); m.showPopover(); const r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(at[0], innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(at[1], innerHeight - r.height - 8)) + 'px'; L[0]?.focus({ preventScroll: true });
};
const png = T => new Promise((ok, no) => W.toCanvas(T.rgba, T.w, T.h).toBlob(b => b ? ok(b) : no(new Error('PNG')), 'image/png'));
W.savePicture = async (T, name, save) => save(name + '.png', await png(T));
W.copyPicture = async T => { if (!navigator.clipboard?.write) throw new Error(t`the browser does not let this page use the clipboard`); await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(T) })]); };
// The picture on the clipboard, asked for from the menu. The browser may want a permission for it
W.readPicture = async () => {
  let L; try { L = await navigator.clipboard.read(); } catch { throw new Error(t`the browser does not let this page read the clipboard. Press Ctrl+V instead`); }
  for (const x of L) { const type = x.types.find(k => k.startsWith('image/')); if (type) return new File([await x.getType(type)], 'image.png', { type }); } throw new Error(t`there is no picture on the clipboard`);
};
const typing = e => e.target.matches?.('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=color])');
W.clipKeys = ({ copy, paste }) => {
  document.addEventListener('copy', e => { if (!typing(e) && !String(getSelection()) && copy()) e.preventDefault(); });
  document.addEventListener('paste', e => { const f = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith('image/')); if (!f || typing(e) && e.clipboardData.getData('text/plain')) return; e.preventDefault(); paste(f); });
};
})();
