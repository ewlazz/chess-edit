/* ---------- 2e. Moments: slow motion before the drop, the closing walls, the blunder, and the way back to the first frame ---------- */
/* Slow motion. The clock of the picture nearly stops while the piece hangs, then catches up exactly on the hit. The song keeps its own time. */
function slowKnots(x, beats, beat) {                                 // [real, shown] seconds, counted from the hit
  if (x.card !== 'launch' || !beats) return null;
  if (x.kind === 'n') { const R = x.rise / 3, g = min(beats * beat, .5 * R); return [[-R, -R], [-.28 * R - g, -.5 * R - .035], [-.28 * R, -.5 * R + .035], [0, 0]]; }   // upside down, halfway through the somersault
  const f = x.style.drop + .02, g = min(beats * beat, .4 * x.rise); return [[-x.rise, -x.rise], [-f - g, -f - .07], [-f, -f], [0, 0]];
}
function warp(sc, t) {
  const x = sc.L.find(x => x.slow && t > x.h + x.slow[0][0] && t < x.h); if (!x) return t; const K = x.slow, u = t - x.h; let i = 0; while (i < K.length - 2 && u >= K[i + 1][0]) i++;
  const s = K.slice(1).map((k, j) => (k[1] - K[j][1]) / (k[0] - K[j][0])), m = K.map((k, j) => !j ? min(1, 3 * s[0]) : j === K.length - 1 ? s[j - 1] : 2 * s[j - 1] * s[j] / (s[j - 1] + s[j]));   // smooth and never backwards
  const w = K[i + 1][0] - K[i][0], v = (u - K[i][0]) / w, v2 = v * v, v3 = v2 * v; return x.h + K[i][1] * (2 * v3 - 3 * v2 + 1) + w * m[i] * (v3 - 2 * v2 + v) + K[i + 1][1] * (3 * v2 - 2 * v3) + w * m[i + 1] * (v3 - v2);
}
function hanging(sc, t) {                                            // 0 to 1 through the slow stretch, gone just after the hit
  for (const x of sc.L) if (x.slow) { const a = x.h + x.slow[1][0], b = x.h; if (t > a && t < b) return ss((t - a) / (b - a) * 1.25); if (t >= b && t < b + .14) return 1 - (t - b) / .14; } return 0;
}
/* Smothered mate: the king's own army closes in like walls, step by step, and the knight jumps over them */
const LEAP = .5, wallSteps = (h, beat) => [2.5, 2, 1.5].map(b => h - b * beat);
function squeeze(x, t) { let k = 0; if (x.walls) for (const s of x.steps) k += clamp((t - s + .07) / .07) ** 2; return k / 3; }
const wallSize = (x, t) => 3.3 - .3 * clamp((t - x.lead) / .3) - x.steps.reduce((n, s) => n + .49 * clamp((t - s + .1) / .1) ** 2.4, 0);
function pressed(sc, p, r, t) {                                      // moves r, the place of piece p, while the walls are up
  for (const x of sc.L) {
    if (!x.walls || t < x.lead) continue; const k = squeeze(x, t), w = t - x.h, i = x.walls.findIndex(q => q.pid === p.id), last = x.steps.findLast(s => t >= s), v = last != null ? t - last : 9, jolt = v < .3 ? 1.1 * (v / .3) * (1 - v / .3) : 0;
    if (i >= 0) { const q = x.walls[i].sq, dx = x.check[0] - q[0], dy = x.check[1] - q[1], n = hypot(dx, dy); r.x += dx / n * .17 * k; r.y += dy / n * .17 * k; r.z += jolt; if (w > 0 && w < .34) r.z += 2 * (w / .34) * (1 - w / .34); r.sq += v < .6 ? .5 * dcos(9, v, 30) : 0; }
    if (p.id === x.kingPid) { r.sq -= 1.15 * k; r.x += .012 * k * sin(t * 92); if (v < .35) r.sq -= .8 * dcos(9, v, 26); if (w > 0) { r.sq -= .35; r.rot += 7 * sin(t * 2.1) * clamp((w - x.fall[0]) / .3); } }
  }
}
function drawWalls(sc, x, t, P3, c, G, front) {                      // a frame of stone seen from above
  const s = wallSize(x, t), blown = max(0, t - x.h), al = clamp((t - x.lead) / .3) * clamp(1 - blown / .06), [kx, ky] = x.check, Z = .5, T = .46, hot = x.steps.reduce((n, q) => n + (t >= q ? exp(-7 * (t - q)) : 0), 0) + (t >= x.h ? exp(-4 * (t - x.h)) : 0), fl = sc.S.side === 'b' ? -1 : 1;
  const poly = (g, pts, f) => { g.beginPath(); pts.forEach((p, i) => { const q = P3(...p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fillStyle = f; g.fill(); };
  const rot = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  rot.forEach(([a, b]) => {                                          // outward direction of each side
    if (blown > 1.1 || (b * fl < 0) !== front) return; const at = (o, q, z) => [kx + a * o - b * q, ky + b * o + a * q, z], n = 6, e = s + T;
    poly(c, [at(s, -e, 0), at(s, e, 0), at(s, e, Z), at(s, -e, Z)], css(mixc([44, 34, 32], [255, 96, 58], .22 + .5 * clamp(hot)), al)); poly(G, [at(s, -e, 0), at(s, e, 0), at(s, e, Z), at(s, -e, Z)], css(COL.red, .5 * clamp(.25 + hot) * al));
    poly(c, [at(s, -e, Z), at(s, e, Z), at(e, e, Z), at(e, -e, Z)], css([26, 24, 25], al));
    for (let row = 0; row < 2; row++) for (let i = -1; i < n; i++) { const g = .022, q0 = max(-e, -e + (i + (row ? .5 : 0)) * 2 * e / n) + g, q1 = min(e, -e + (i + 1 + (row ? .5 : 0)) * 2 * e / n) - g; if (q1 <= q0 + .02) continue; const o0 = s + row * T / 2 + g, o1 = s + (row + 1) * T / 2 - g, r5 = ((i * 7 + row * 3) % 5 + 5) % 5, sh = .85 + .15 * r5 / 4;
      if (!blown) { poly(c, [at(o0, q0, Z), at(o0, q1, Z), at(o1, q1, Z), at(o1, q0, Z)], css(mixc([126 * sh, 118 * sh, 112 * sh], [255, 150, 110], .10 + .45 * clamp(hot)), al)); continue; }
      const go = 1 - exp(-3.2 * blown), om = (o0 + o1) / 2 + (1.6 + .7 * r5) * go, qm = (q0 + q1) / 2 * (1 + .55 * go), zz = max(.05, Z + (3.4 + .5 * r5) * blown - 6.5 * blown * blown), an = (r5 - 2) * 3.4 * blown, hw = (o1 - o0) / 2, hl = (q1 - q0) / 2, k = clamp((1.05 - blown) / .35);   // the knight's landing blows it apart
      poly(c, [[-hw, -hl], [-hw, hl], [hw, hl], [hw, -hl]].map(([u, v]) => at(om + u * cos(an) - v * sin(an), qm + u * sin(an) + v * cos(an), zz)), css(mixc([126 * sh, 118 * sh, 112 * sh], [255, 170, 120], clamp(hot)), k)); }
  });
}
/* Blunder: colour and music stop dead; the king admires its move, then slowly understands */
const blunderNow = (sc, t) => sc.L.find(x => x.cut && t >= x.h && t < x.cut) || null, silent = (sc, t) => sc.L.some(x => x.cut && t >= x.h && t < x.cut);
function realise(sc, x, t, f, gaze) {
  const w = (t - x.h) / sc.beat, nx = sc.L[x.k + 1], toMove = [...gaze(x.to)], u = ss((w - .9) / .8), v = ss((w - 2.1) / .35), thr = nx ? gaze(nx.from) : [0, 0];
  f.px = lerp(lerp(toMove[0], 0, u), thr[0], v); f.py = lerp(lerp(toMove[1], .04, u), thr[1], v); f.o = lerp(w < .9 ? .62 : 1, 1, u); f.ps = lerp(.92, .34, u); f.es = lerp(1.08, 1.4, u); f.br = lerp(-.8, .9, u); f.sm = .9 * (1 - u); f.mo = .5 * v; f.ld = 0; f.sw = v > .5 ? 2 : w > 1.6 ? 1 : 0; f.tr = f.tg = 0;
}
/* The way back: everybody hops home so that the last frame is the first one again */
function planSeam(sc, need) {
  const { beat, align } = sc, bar = 4 * beat; let n = Math.ceil(need / bar), end, a; do { end = n++ * bar; a = align.h + floor((end - 1.75 * beat - align.h) / beat + 1e-6) * beat; } while (a < need - .01); return { a, end, from: {} };   // whole bars, so the beat runs on when it starts over
}
const seamU = (sc, t) => clamp((t - sc.seam.a) / (sc.end - sc.seam.a));
function homeAt(sc, p, t) {
  const S = sc.seam; if (!(p.id in S.from)) S.from[p.id] = pieceAt(sc, p, S.a - .001); const f = S.from[p.id], g = pieceCore(sc, p, 0), u = seamU(sc, t), d = .2 * ((p.id * 7) % 10) / 10, v = clamp((u - d) / .72), w = (u - d - .72) * (sc.end - S.a); if (!g) return null;
  const settle = w > 0 ? .7 * dcos(9, w, 26) * (1 - u) * 3 : 0;
  if (!f) return v <= 0 ? null : { ...g, z: g.z + 5 * (1 - v ** 1.8), rot: g.rot + 14 * (1 - v) * (p.id % 2 ? 1 : -1), al: clamp(v / .2), sq: g.sq + clamp(settle, -1, 1), act: 0 };
  const far = hypot(g.x - f.x, g.y - f.y), r0 = ((f.rot + 180) % 360 + 360) % 360 - 180, moved = far > .05 || abs(r0) > 4, e = ss(v), flip = f.type !== g.type;
  return { p, type: v < .5 ? f.type : g.type, x: lerp(f.x, g.x, e), y: lerp(f.y, g.y, e), z: lerp(f.z, g.z, e) + (moved ? (.35 + .2 * min(4, far)) * 4 * v * (1 - v) : 0), rot: lerp(r0, g.rot, e), sq: lerp(f.sq, g.sq, clamp(v * 2)) + (moved ? clamp(settle, -1, 1) : 0), gs: lerp(f.gs || 1, g.gs || 1, e), al: lerp(f.al, g.al, e), act: 0, white: flip ? clamp(1 - abs(v - .5) * 5) : 0 };
}
