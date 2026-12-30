/* ---------- 2b. Opening: the first seconds, before the first staged move ---------- */
const OPEN = { none: '없음', rush: '몰아치기', flash: '결과 먼저', both: '결과 먼저 + 몰아치기' };
const FLASH = 1.5, CALM = .9;                                        // beats: result and rewind; the stop before a sacrifice rises
/* What can really be shown: rushing needs earlier moves, a result needs something after the first move */
const openOf = (S, a, b) => { const o = S.open || 'none', rush = (o === 'rush' || o === 'both') && a > 0, flash = (o === 'flash' || o === 'both') && b > a; return { rush, flash, any: rush || flash }; };
const openTail = (card, rise) => card === 'launch' ? rise + CALM : card === 'reveal' || card === 'mate' ? 2 : CALM;
const openBeats = (op, card, rise) => Math.ceil((openTail(card, rise) + (op.flash ? FLASH : 0) + (op.rush ? 2.6 : .6)) * 2 - .3) / 2;
const openMin = (op, card, rise) => openTail(card, rise) + (op.flash ? FLASH : 0) + (op.rush ? 1 : 0);
/* Gaps between the rushed moves, in beats: half a beat each, then twice and four times as fast towards the end */
function rushGaps(room, n) {
  const g = Array(min(n, 40)).fill(.5), sum = () => g.reduce((s, v) => s + v, 0);
  for (const [to, most] of [[.25, 8], [.125, 4]]) for (let i = g.length - 1, k = 0; i >= 0 && k < most && sum() > room; i--, k++) g[i] = to;
  while (g.length && sum() > room) g.shift(); return g;
}
/* Play the moves before ply a in quick time. Fills in the pieces' early squares and returns the list of moves. */
function planRush(g, a, P, at, from, to, beat) {
  const gaps = rushGaps((to - from) / beat, a), n = gaps.length, out = []; let T = to; const hits = []; for (let i = n - 1; i >= 0; i--) { hits[i] = T; T -= gaps[i] * beat; }
  for (let i = 0; i < n; i++) {
    const m = g.plies[a - n + i], h = hits[i], d = min(.14, gaps[i] * beat * .85), capSq = m.captured ? (m.ep ? m.to[0] + m.from[1] : m.to) : null, A = sqC(m.from), B = sqC(m.to);
    if (capSq) { P[at[capSq]].gone = { t: h, dx: B[0] - A[0], dy: B[1] - A[1], s: i % 2 ? -1 : 1 }; delete at[capSq]; }
    const go = (f, t, w) => { const id = at[f]; delete at[f]; at[t] = id; (P[id].rush = P[id].rush || []).push({ a: sqC(f), b: sqC(t), h: w, d }); P[id].sq = sqC(t); return id; };
    const pid = go(m.from, m.to, h); if (m.promo) P[pid].turn.push({ t: h, type: m.promo }); if (m.castle) { const r = m.from[1]; m.castle === 'k' ? go('h' + r, 'f' + r, h) : go('a' + r, 'd' + r, h); }
    out.push({ h, d, pid, from: A, to: B, u: n > 1 ? i / (n - 1) : 1 });
  }
  return out;
}
function rushAt(p, t) {                                              // where a piece is while the early moves fly by
  if (p.gone && t >= p.gone.t) { const w = t - p.gone.t, n = hypot(p.gone.dx, p.gone.dy) || 1; return w > .55 ? null : { x: p.sq[0] + p.gone.dx / n * 7 * w, y: p.sq[1] + p.gone.dy / n * 7 * w, z: 6 * w - 5 * w * w, rot: 900 * w * p.gone.s, sq: 0, al: clamp((.55 - w) / .2) }; }
  let [x, y] = p.rush ? p.rush[0].a : p.sq, z = 0, sq = 0;
  for (const m of p.rush || []) { const u = (t - m.h + m.d) / m.d; if (u <= 0) break; if (u < 1) { const q = u ** 1.6; x = lerp(m.a[0], m.b[0], q); y = lerp(m.a[1], m.b[1], q); z = 1.1 * u * (1 - u); sq = 0; break; } [x, y] = m.b; const w = t - m.h; sq = w < .5 ? .5 * dcos(11, w, 32) : 0; }
  return { x, y, z, rot: 0, sq, al: 1 };
}
/* The result is shown close up: the king fills the frame, then the film tears back */
const closeUp = (sc, t) => sc.flash && t < sc.flash.hold + .06 ? clamp((sc.flash.hold + .06 - t) / .06) : 0;
/* The picture at second t of the film may come from another moment of the scene */
function sceneTime(sc, t) {
  if (!sc.flash || t >= sc.flash.end) return t; const f = sc.flash;
  return t < f.hold ? f.at + t : lerp(f.at + f.hold, f.end, ss((t - f.hold) / (f.end - f.hold)));
}
function rewindLook(c, cv, sc, t) {                                  // torn lines while the film runs backwards, and a blink at the cut
  const f = sc.flash; if (!f || t > f.end + .25) return; const S = cv.width / W;
  if (t >= f.hold && t < f.end) {
    const u = (t - f.hold) / (f.end - f.hold), a = sin(PI * clamp(u * .9 + .1)), fr = floor(t * 60); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 12; i++) { const y = floor((i * 137 + fr * 61) % 1900 * S), h = floor((24 + (i * 53 + fr * 17) % 130) * S), dx = sin(i * 5.1 + fr * 1.7) * 90 * a * S; if (y + h < cv.height) c.drawImage(cv, 0, y, cv.width, h, dx, y, cv.width, h); }
    c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = `rgba(205,228,255,${.12 * a})`; c.fillRect(0, 0, W, H); c.fillStyle = `rgba(0,0,0,${.30 * a})`; for (let y = fr * 7 % 12; y < H; y += 12) c.fillRect(0, y, W, 5); const by = (1 - u) * (H + 300) - 200; c.fillStyle = `rgba(255,255,255,${.16 * a})`; c.fillRect(0, by, W, 130);
  }
  const w = t - f.end, k = w >= 0 ? .55 * exp(-16 * w) : 0; if (k > .01) { c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = `rgba(255,255,255,${k})`; c.fillRect(0, 0, W, H); }
}
