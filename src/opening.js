/* ---------- 2b. Opening: the first seconds, before the first staged move ---------- */
const CALM = .5;                                                      // beats: the short stop before a sacrifice rises
/* How many earlier moves can be rushed through before ply a */
const openOf = (S, a) => { const n = min(S.rush || 0, a); return { n, any: n > 0 }; };
const openTail = (card, rise) => air(card) ? rise + CALM : led(card) ? 2 : CALM + .5;
const openBeats = (op, card, rise) => openTail(card, rise) + (op.n <= 6 ? op.n * .5 - .25 * min(4, floor(op.n / 2)) : max(2.5, op.n * .25));   // a long run-up goes by in quarter beats
const openMin = (op, card, rise) => openTail(card, rise) + 1;
/* Gaps between the rushed moves, in beats: they start even and halve from the end until everything fits */
function rushGaps(room, n) {
  const g = Array(n).fill(1), sum = () => g.reduce((s, v) => s + v, 0);
  for (const [to, most] of [[.5, n], [.25, n], [.125, 4]]) for (let i = g.length - 1, k = 0; i >= 0 && k < most && sum() > room + .01; i--, k++) g[i] = to;
  while (g.length && sum() > room + .01) g.shift(); return g;
}
/* Play the moves before ply a in quick time. Fills in the pieces' early squares and returns the list of moves. */
function planRush(g, a, P, at, count, from, to, beat) {
  const gaps = rushGaps((to - from) / beat, count), n = gaps.length, out = []; let T = to; const hits = []; for (let i = n - 1; i >= 0; i--) { hits[i] = T; T -= gaps[i] * beat; }
  for (let i = 0; i < n; i++) {
    const m = g.plies[a - n + i], h = hits[i], d = min(.14, gaps[i] * beat * .85), capSq = m.captured ? (m.ep ? m.to[0] + m.from[1] : m.to) : null, A = sqC(m.from), B = sqC(m.to);
    if (capSq) { P[at[capSq]].gone = { t: h, dx: B[0] - A[0], dy: B[1] - A[1], s: i % 2 ? -1 : 1 }; delete at[capSq]; }
    const go = (f, t, w) => { const id = at[f]; delete at[f]; at[t] = id; (P[id].rush = P[id].rush || []).push({ a: sqC(f), b: sqC(t), h: w, d }); P[id].sq = sqC(t); return id; };
    const pid = go(m.from, m.to, h); if (m.promo) P[pid].turn.push({ t: h, type: m.promo }); if (m.castle) { const r = m.from[1]; m.castle === 'k' ? go('h' + r, 'f' + r, h) : go('a' + r, 'd' + r, h); }
    out.push({ i: a - n + i, h, d, pid, from: A, to: B, u: n > 1 ? i / (n - 1) : 1 });
  }
  return out;
}
function rushAt(p, t) {                                              // where a piece is while the early moves fly by
  if (p.gone && t >= p.gone.t) { const w = t - p.gone.t, n = hypot(p.gone.dx, p.gone.dy) || 1; return w > .55 ? null : { x: p.sq[0] + p.gone.dx / n * 7 * w, y: p.sq[1] + p.gone.dy / n * 7 * w, z: 6 * w - 5 * w * w, rot: 900 * w * p.gone.s, sq: 0, al: clamp((.55 - w) / .2) }; }
  let [x, y] = p.rush ? p.rush[0].a : p.sq, z = 0, sq = 0;
  for (const m of p.rush || []) { const u = (t - m.h + m.d) / m.d; if (u <= 0) break; if (u < 1) { const q = u ** 1.6; x = lerp(m.a[0], m.b[0], q); y = lerp(m.a[1], m.b[1], q); z = 1.1 * u * (1 - u); sq = 0; break; } [x, y] = m.b; const w = t - m.h; sq = w < .5 ? .5 * dcos(11, w, 32) : 0; }
  return { x, y, z, rot: 0, sq, al: 1 };
}
