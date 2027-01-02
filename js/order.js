// Moving the open channels around, like in the Wii Menu: hold one and drag it to another place.
// With a finger it has to be held for a moment first, because a quick swipe scrolls.
(() => {
const W = globalThis.W, HOLD = 330, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, slide = (e, x, y) => { if (!calm() && (x || y)) e.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 170, easing: 'ease-out' }); };
// nav: the box with the list; done(from, to): both numbers of channels; busy(on): while something is held
W.sortable = (nav, { done, busy }) => {
  let D = null, moved = false; const items = ul => [...ul.querySelectorAll('.cell[data-act=item]')].map(b => b.parentElement), mid = e => [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2];
  const lift = () => { const { li } = D; D.on = true; busy(true); D.x0 = li.offsetLeft - D.ul.scrollLeft; D.y0 = li.offsetTop - D.ul.scrollTop; li.classList.add('held'); D.ul.classList.add('moving'); D.timer = setInterval(scroll, 16); follow(); };
  const follow = () => { const { li, ul } = D; li.style.translate = `${D.x0 + D.x - D.sx - (li.offsetLeft - ul.scrollLeft)}px ${D.y0 + D.y - D.sy - (li.offsetTop - ul.scrollTop)}px`; };
  const place = () => { // the place whose middle is closest to the middle of the held channel
    const { li, ul } = D, L = items(ul), x = D.x0 + D.x - D.sx + li.offsetWidth / 2 + ul.scrollLeft, y = D.y0 + D.y - D.sy + li.offsetHeight / 2 + ul.scrollTop, far = L.map(e => { const m = mid(e); return Math.hypot(m[0] - x, m[1] - y); }), from = L.indexOf(li), to = far.indexOf(Math.min(...far)); if (to === from || far[to] > far[from] * .8) return;
    const was = new Map(L.map(e => [e, [e.offsetLeft, e.offsetTop]])); L[to][to > from ? 'after' : 'before'](li); for (const e of L) if (e !== li) { const [a, b] = was.get(e); slide(e, a - e.offsetLeft, b - e.offsetTop); }
  };
  const scroll = () => { const r = D.ul.getBoundingClientRect(), pull = (p, a, b) => p < a + 40 ? Math.max(-14, (p - a - 40) / 4) : p > b - 40 ? Math.min(14, (p - b + 40) / 4) : 0, side = D.ul.scrollWidth > D.ul.clientWidth + 1; if (side) D.ul.scrollLeft += pull(D.x, r.left, r.right); else D.ul.scrollTop += pull(D.y, r.top, r.bottom); place(); follow(); };
  const end = keep => {
    if (!D) return; const { li, ul, on, from } = D; clearTimeout(D.wait); clearInterval(D.timer); D = null; if (!on) return; moved = true; setTimeout(() => { moved = false; }); const a = li.getBoundingClientRect(); li.classList.remove('held'); li.style.translate = ''; ul.classList.remove('moving'); const to = items(ul).indexOf(li); busy(false);
    if (keep) done(from, to); else done(from, from); const now = items(nav.querySelector('ul'))[keep ? to : from]; if (now) { const b = now.getBoundingClientRect(); slide(now, a.left - b.left, a.top - b.top); }
  };
  nav.addEventListener('pointerdown', e => {
    const b = e.target.closest('.cell[data-act=item]'); if (D || !b || e.button || !e.isPrimary) return; const li = b.parentElement, ul = li.parentElement, L = items(ul); if (L.length < 2) return; D = { id: e.pointerId, li, ul, from: L.indexOf(li), sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; D.wait = setTimeout(lift, HOLD);
  });
  addEventListener('pointermove', e => {
    if (!D || e.pointerId !== D.id) return; D.x = e.clientX; D.y = e.clientY; if (!D.on) { if (Math.hypot(D.x - D.sx, D.y - D.sy) < 6) return; if (D.touch) return end(false); clearTimeout(D.wait); lift(); } place(); follow();
  });
  addEventListener('pointerup', e => { if (e.pointerId === D?.id) end(true); }); addEventListener('pointercancel', e => { if (e.pointerId === D?.id) end(false); }); addEventListener('blur', () => end(false));
  addEventListener('keydown', e => { if (D?.on && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(false); } }, true);
  nav.addEventListener('touchmove', e => { if (D?.on) e.preventDefault(); }, { passive: false }); nav.addEventListener('contextmenu', e => { if (D?.on || D?.touch) e.preventDefault(); }); nav.addEventListener('dragstart', e => e.preventDefault());
  nav.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // letting go is not a click
  nav.addEventListener('keydown', e => { // the same with the keyboard: Alt and an arrow key
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], li = e.altKey && by && e.target.closest('.cell[data-act=item]')?.parentElement; if (!li) return; e.preventDefault(); const L = items(li.parentElement), from = L.indexOf(li), to = from + by; if (L[to]) { done(from, to); items(nav.querySelector('ul'))[to]?.querySelector('.cell').focus(); }
  });
};
})();
