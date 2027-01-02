// The music of a channel while it is being changed: the whole piece, which part of it plays, and how loud. Nothing here touches the page.
// M: { tune: { channels, rate, n }, from, start, end, loop, fadeIn, fadeOut, volume }. Places are samples, fades seconds.
// It begins at "from", ends at "end" and, if it loops, goes on at "start"
(() => {
const W = globalThis.W, BLOCK = 14, MAX = 38, LEAST = .05; // samples in one block of the console's sound format; seconds: the longest piece found in a real channel, the shortest that can be set
const KEYS = ['tune', 'from', 'start', 'end', 'loop', 'fadeIn', 'fadeOut', 'volume'];
const between = (lo, x, hi) => Math.max(lo, Math.min(hi, x));

// s: the sound a file holds
const musicOf = s => { const n = Math.max(1, Math.min(s.samples, s.channels[0].length)); return { tune: { channels: s.channels, rate: s.rate, n }, from: 0, start: s.loop ? s.loopStart : 0, end: n, loop: s.loop, fadeIn: 0, fadeOut: 0, volume: 1 }; };
const takeMusic = M => Object.fromEntries(KEYS.map(k => [k, M[k]]));
const sameMusic = (a, b, keys = KEYS) => keys.every(k => a[k] === b[k]);
// The samples of the part that plays, with volume and fades worked in
function cutMusic(M) {
  const { tune, from, end, volume } = M, n = end - from, a = M.fadeIn * tune.rate, b = M.fadeOut * tune.rate;
  return tune.channels.map(c => { const d = c.slice(from, end); if (volume !== 1 || a || b) for (let i = 0; i < d.length; i++) d[i] = between(-1, d[i] * volume * (i < a ? i / a : 1) * (n - i < b ? (n - i) / b : 1), 1); return d; });
}
// Puts a marker (from, start or end) somewhere and keeps the others in order. If as much plays as is possible, the whole part moves along a longer piece. The jump goes to the beginning of a block, counted from “from”
function moveMark(M, which, to) {
  const { rate, n } = M.tune, least = Math.min(n, Math.round(rate * LEAST)), most = Math.max(Math.floor(MAX * rate), M.end - M.from); let { from, start, end } = M; to = Math.round(to);
  if (which === 'from') { const full = end - from >= Math.floor(MAX * rate), by = start - from; from = between(0, to, n - least); if (full) end = Math.min(n, from + most); if (full || !by) start = from + by; end = between(from + least, end, from + most); } // begin and jump stay together if they were
  else if (which === 'end') { end = between(least, to, n); from = between(end - most, from, end - least); }
  else start = to;
  start = between(from, start, end - least); return { from, start: start - (start - from) % BLOCK, end };
}
const loudest = M => { let top = 0; for (const c of M.tune.channels) for (let i = M.from; i < M.end; i++) if (Math.abs(c[i]) > top) top = Math.abs(c[i]); return top; };
// The file for the console
const packMusic = M => W.packPart(W.bns(cutMusic(M), M.tune.rate, M.loop, M.start - M.from), false);
Object.assign(W, { musicOf, takeMusic, sameMusic, cutMusic, moveMark, loudest, packMusic, MUSIC_MAX: MAX, LOOP_BLOCK: BLOCK });
})();
