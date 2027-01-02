// The focus and half-typed text stay when a part of the page is drawn anew
const keyOf = e =>
  ['in', 'act', 'part', 'tab', 'k', 'typed'].map(k => e.dataset?.[k] ?? '').join('|') +
  (['radio', 'checkbox'].includes(e.type) ? e.value : '');
export function focusOf(box) {
  const a = document.activeElement;
  if (!box.contains(a) || !a.dataset || keyOf(a) === '|||||') return null;
  return { key: keyOf(a), typed: a.type === 'text' && a.value !== a.defaultValue ? a.value : null };
}
export function focusBack(box, was) {
  if (!was) return;
  const n = [...box.querySelectorAll('button,input,select,textarea')].find(e => keyOf(e) === was.key);
  if (!n) return;
  n.focus({ preventScroll: true });
  if (was.typed !== null) n.value = was.typed;
}
