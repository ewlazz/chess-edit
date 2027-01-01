/* ---------- 2c. Throws: every piece comes down in its own way ---------- */
/* rise: beats in the air, drop: seconds of the fall, col: light while it hangs, hit: light where it lands, shape: squares that light runs along */
const STYLE = {
  q: { rise: 3, height: 1.75, drop: .17, col: 'gold', hit: 'teal', shake: 1.7, shape: 'all' },
  r: { rise: 2, height: 1.2, drop: .12, col: 'red', hit: 'gold', shake: 3, shape: 'cross' },
  b: { rise: 2, height: .9, drop: .2, col: 'teal', hit: 'blue', shake: 1.6, shape: 'diag' },
  n: { rise: 3, height: 1.3, drop: .17, col: 'pink', hit: 'pink', shake: 2, shape: 'jump' }
};
const air = card => card === 'launch' || card === 'trap' || card === 'promo' || card === 'alien';             // all hang in the air and land on the beat
const led = card => card === 'reveal' || card === 'mate' || card === 'smother' || card === 'grab';   // the light goes out first, then the blow
const under = m => !!m.promo && m.promo !== 'q';
const styleOf = m => STYLE[m.sacType] || STYLE.q, riseOf = (m, o) => o?.rise ?? (o?.card === 'alien' ? STYLE.a.rise : o?.card === 'promo' ? under(m) ? 4 : 3 : styleOf(m).rise);
/* Where the thrown piece c is at second t while the move m runs; null once it has landed for good */
function throwAt(c, m, t, beat, flip) {
  const S = c.style, h = m.h, q0 = h - c.rise, q1 = h - S.drop, a = m.a, b = m.b, n = hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n, sg = (dx < 0 ? -1 : 1) * (flip ? -1 : 1), w = t - h, tr = clamp((t - q0 + c.eve) / .6);
  const r = { x: a[0], y: a[1], z: 0, rot: 0, sq: 0, act: .25 * tr }, shiver = k => { r.x += .012 * tr * k * sin(t * 97); r.y += .012 * tr * k * sin(t * 83); };
  if (t < h) for (let i = 1; i <= 4; i++) { const e = i * beat * .5, v = t - q0 + e; if (e <= c.eve + .5 * beat && v >= 0 && v < .4) r.sq += .4 * dcos(9, v, 24); }
  if (c.kind === 'a') return abductAt(c, r, t, a, b, tr, shiver);
  if (c.kind === 'p') {                                              // a pawn gathers light and becomes something else
    const R = q1 - q0, form = c.m.promo, g = ss((t - q0) / (R * .5)), w1 = q0 + (c.trick ? .5 : R * .36), w2 = c.trick ? c.call : w1; r.type = 'p'; r.gs = 1;
    r.x = lerp(a[0], b[0], g); r.y = lerp(a[1], b[1] + .1, g); r.z = c.height * ss((t - q0) / (R * .6)); r.act = max(r.act, clamp((t - q0) / .3)); shiver(1);
    const pop = u => 1 + .42 * exp(-7 * u) * cos(14 * u);
    if (t < w1) { r.white = .95 * clamp((t - w1 + .4) / .4); r.gs = 1 + .12 * r.white; }
    else if (t < w2) { const u = t - w1; r.type = 'q'; r.gs = 1.12 * pop(u); r.white = exp(-9 * u); r.rot = 5 * sin(u * 4.5); }                       // everybody believes in the queen
    else if (t < q1) {                                               // shapes race past, faster and faster
      const u = (t - w2) / max(.1, q1 - w2), n = floor(3 * u + 11 * u * u), cyc = c.trick ? ['q', form] : ['n', 'b', 'r', 'q']; r.type = cyc[n % cyc.length]; r.white = .88; r.gs = 1.08 + .10 * sin(t * 60); r.x += .03 * u * sin(t * 131); r.y += .03 * u * sin(t * 117); r.rot = (4 + 9 * u) * sin(t * 47) * (c.trick ? 1 : .5);
    } else if (t < h) { const v = (t - q1) / S.drop; r.type = form; r.x = b[0]; r.y = lerp(b[1] + .1, b[1], v); r.z = c.height * (1 - v ** 2.4) + .3 * sin(PI * v); r.gs = lerp(1.45, 1.2, v); r.white = .5 * (1 - v); }
    else { r.type = form; r.x = b[0]; r.y = b[1]; r.z = 0; r.gs = 1 + .3 * exp(-5 * w); r.white = exp(-10 * w); if (w < 1) r.sq = 1.6 * dcos(7, w, 22); r.act = exp(-1.6 * w); }
  } else if (c.kind === 'r') {                                              // pops up, hangs dead still, and falls like a weight
    const u = clamp((t - q0) / (q1 - q0));
    if (t < q1) { const g = ss((u - .12) / .55); r.x = lerp(a[0], b[0], g); r.y = lerp(a[1], b[1] + .12, g); r.z = c.height * back(u / .32, 1.5) + .28 * ss((u - .72) / .28); r.act = max(r.act, clamp(u / .2)); shiver(u < .72 ? 1 : 2.2); }
    else if (t < h) { const v = (t - q1) / S.drop; r.x = b[0]; r.y = lerp(b[1] + .12, b[1], v); r.z = (c.height + .28) * (1 - v ** 3); r.act = 1; }
    else { r.x = b[0]; r.y = b[1]; if (w < .24) r.z = .5 * (w / .24) * (1 - w / .24); if (w < 1.1) r.sq = 1.9 * dcos(7, w, 20); r.act = exp(-2 * w); }
  } else if (c.kind === 'b') {                                       // draws back along its diagonal and shoots
    const u = ss((t - q0) / (q1 - q0));
    if (t < q1) { r.x = a[0] - dx * .6 * u; r.y = a[1] - dy * .6 * u; r.z = c.height * .55 * u; r.rot = -13 * sg * u; r.act = max(r.act, u); shiver(1 + u); }
    else if (t < h) { const v = (t - q1) / S.drop, g = v ** 2.2; r.x = lerp(a[0] - dx * .6, b[0], g); r.y = lerp(a[1] - dy * .6, b[1], g); r.z = c.height * .55 * (1 - v) + .35 * sin(PI * v); r.rot = 20 * sg * (1 - v); r.act = 1; }
    else { const k = w < 1 ? .2 * dcos(9, w, 24) : 0; r.x = b[0] + dx * k; r.y = b[1] + dy * k; r.rot = 30 * k * sg; if (w < 1) r.sq = .9 * dcos(8, w, 24); r.act = exp(-2 * w); }
  } else if (c.kind === 'n') {                                       // two bounces on the spot, then a somersault
    const R = c.rise / 3, v = t - q0;
    if (v < 0) shiver(1); else if (v < 2 * R) { const i = v < R ? 0 : 1, u = (v - i * R) / R; r.z = [.6, 1.05][i] * 4 * u * (1 - u); r.rot = (i ? 7 : -7) * sin(PI * u); if (u < .25 && i) r.sq = .8 * dcos(9, u * R, 26); r.act = .5 + .3 * i; }
    else if (t < h) { const u = (v - 2 * R) / R; r.x = lerp(a[0], b[0], u); r.y = lerp(a[1], b[1], u); r.z = c.height * 1.75 * 4 * u * (1 - u); r.rot = 360 * sg * ss(u); r.act = 1; }
    else { r.x = b[0]; r.y = b[1]; if (w < 1) r.sq = 1.4 * dcos(8, w, 24); r.act = exp(-2 * w); }
  } else {                                                           // floats up slowly in all its glory
    const hx = b[0] - .12, hy = b[1] + .25, u = ss((t - q0) / (q1 - q0)), g = ss((t - q0 - .15) / (q1 - q0 - .15));
    if (t < q1) { r.x = lerp(a[0], hx, g); r.y = lerp(a[1], hy, g); r.z = c.height * u; r.rot = -9 * u * sin((t - q0) * 4.2); r.act = max(u, r.act); shiver(1); }
    else if (t < h) { const v = (t - q1) / S.drop; r.z = c.height * (1 - v ** 2.2) + .25 * sin(PI * v); r.x = lerp(hx, b[0], v); r.y = lerp(hy, b[1], v); r.rot = 10 * (1 - v); r.act = 1; }
    else { r.x = b[0]; r.y = b[1]; if (w < 1) r.sq = 1.15 * dcos(8, w, 24); r.act = exp(-2 * w); }
  }
  return r;
}
/* A rook lands so hard that its neighbours hop */
function thud(sc, p, x, y, t) { let z = 0; for (const c of sc.L) if (c.kind === 'r' && p.id !== c.pid && p.id !== c.kingPid) { const d = hypot(x - c.to[0], y - c.to[1]), v = (t - c.h - d * .035) / .3; if (v > 0 && v < 1) z += 2.6 * v * (1 - v) * exp(-d * .32); } return z; }
/* Light runs only where the piece itself could go */
const LANE = { all: () => true, cross: (x, y) => min(abs(x), abs(y)) < .5, diag: (x, y) => abs(abs(x) - abs(y)) < .4, jump: (x, y) => { const i = Math.round(abs(x)), j = Math.round(abs(y)); return (i === 1 && j === 2) || (i === 2 && j === 1); } };
