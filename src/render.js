/* ---------- 3. Render: draw the scene at any moment t ---------- */
const W = 1080, H = 1920, F = 1700, GW = 270, GH = 480;
const COL = { teal: [34, 201, 189], gold: [255, 199, 92], red: [255, 77, 51], pink: [237, 84, 158], blue: [112, 170, 255], warm: [255, 242, 204], white: [255, 253, 244], mint: [191, 255, 242], yel: [245, 246, 130] };
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a)})`, mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const IMG = {}, SIL = {}, TINT = {};
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function loadPieces(data) {
  return Promise.all(Object.entries(data).map(([k, src]) => new Promise(r => {
    const im = new Image(); im.onload = () => {
      const c = mk(600, 600), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 600, 600); IMG[k] = c;
      const small = mk(95, 95), y = small.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(im, 10, 10, 75, 75); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#000'; y.fillRect(0, 0, 95, 95);
      const s = mk(190, 190), z = s.getContext('2d'); z.imageSmoothingQuality = 'high'; z.globalAlpha = .125; for (let i = 0; i < 12; i++) z.drawImage(small, 5 * cos(i * PI / 6), 5 * sin(i * PI / 6), 190, 190); SIL[k] = s; r();
    }; im.onerror = r; im.src = src;
  })));
}
function tint(k, col) { const id = k + col; if (!TINT[id]) { const c = mk(360, 360), x = c.getContext('2d'); x.drawImage(IMG[k], 0, 0, 360, 360); x.globalCompositeOperation = 'source-in'; x.fillStyle = col === 'black' ? '#000' : css(COL[col]); x.fillRect(0, 0, 360, 360); TINT[id] = c; } return TINT[id]; }
const RND = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const PART = Array.from({ length: 56 }, () => [RND() * 2 * PI, 1.5 + RND() * 6.5, 2 + RND() * 6, .02 + RND() * .04, .5 + RND() * .7]);
const DUST = Array.from({ length: 46 }, () => [RND() * 14 - 3, RND() * 14 - 3, RND() * 3, .3 + RND() * .7]);
const glowC = mk(GW, GH), G = glowC.getContext('2d'), g2 = mk(68, 120), g3 = mk(34, 60), G2 = g2.getContext('2d'), G3 = g3.getContext('2d');
let VIG = null;
function vignette() { const c = mk(270, 480), x = c.getContext('2d'), g = x.createRadialGradient(135, 235, 110, 135, 235, 330); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,4,4,.62)'); x.fillStyle = g; x.fillRect(0, 0, 270, 480); return c; }

function punch(sc, t, dec = 8) {                                    // how hard the music is hitting right now
  const soft = dazed(sc, t) ? .3 : 1, s = t + sc.songAt, K = sc.S.kicks; if (K && K.length) { let lo = 0, hi = K.length - 1, j = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (K[m].t <= s) { j = m; lo = m + 1; } else hi = m - 1; } return j < 0 ? 0 : soft * K[j].v * exp(-dec * (s - K[j].t)); }
  const u = ((t - sc.align.h) / sc.beat % 1 + 1) % 1 * sc.beat; return soft * .7 * exp(-dec * u);
}
function camAt(sc, t, hang = 0) {
  const ks = sc.keys; let i = 0; while (i < ks.length - 2 && t >= ks[i + 1].t) i++;
  const a = ks[i], b = ks[i + 1], u0 = clamp((t - a.t) / max(1e-3, b.t - a.t)), u = b.e === 'in' ? u0 ** 2.4 : b.e === 'out' ? eout(u0, 3.4) : ss(u0), v = a.v.map((q, j) => lerp(q, b.v[j], u));
  let home = 0; if (sc.seam && t >= sc.seam.a) { home = seamU(sc, t); const e = ss(home), z = ks[0].v; v.forEach((q, j) => { v[j] = j === 2 ? q * (z[2] / q) ** e : lerp(q, z[j], e); }); }
  v[2] *= (1 - .022 * punch(sc, t)) * (1 - .05 * hang); let sx = 4 * sin(t * 1.7) * (1 - home), sy = 5 * sin(t * 1.3) * (1 - home), sr = 0;
  sc.L.forEach(x => { const w = x.kind ? x.style.shake : x.dbl ? 1 : x.strike && x.strike.length > 1 ? 1.8 : x.strike ? 1.1 : x.lead != null ? 2 : x.m.mate ? 1.4 : .5, d = t - x.h; if (d >= 0 && d < .9) { const q = w * exp(-6.5 * d); sx += q * sin(d * 70) * 15; sy += q * sin(d * 82) * 20; sr += q * sin(d * 57) * .8; }
    if (x.dbl) { const e = t - x.h - DOUBLE.second * sc.beat - .05; if (e >= 0 && e < .9) { const q = 2.4 * exp(-6 * e); sx += q * sin(e * 74) * 15; sy += q * sin(e * 88) * 20; } }
    if (!x.k) sc.rush.forEach(r => { const e = t - r.h; if (e >= 0 && e < .3) { const q = (3 + 9 * r.u) * exp(-12 * e); sx += q * sin(e * 90 + r.h * 9); sy += q * sin(e * 110); } });
    if (x.walls) x.steps.forEach((s, i) => { const e = t - s; if (e >= 0 && e < .4) { const q = (9 + 4 * i) * exp(-9 * e); sx += q * sin(e * 84); sy += q * sin(e * 97); } });
    x.runs.forEach(r => { const e = t - r.t; if (e >= 0 && e < .4) { sx += 6 * exp(-9 * e) * sin(e * 80); sy += 6 * exp(-9 * e) * sin(e * 95); } });
    if (air(x.card) && t > x.h - x.rise && t < x.h) { const r = clamp((t - x.h + x.rise) / .9); sx += r * 3.2 * sin(t * 91); sy += r * 3.2 * sin(t * 77); } });
  const ph = v[3] * PI / 180, an = (v[4] + sr) * PI / 180, cp = cos(ph), sp = sin(ph), ca = cos(an), sa = sin(an), fl = sc.S.side === 'b', D = v[2], ox = W / 2 + sx, oy = H * .49 + sy;
  const p = (x, y, z = 0) => { if (fl) { x = 8 - x; y = 8 - y; } const X = x - v[0], Y = y - v[1], d = max(.05, D + Y * sp - z * cp), A = X * F / d, B = -(Y * cp + z * sp) * F / d; return [A * ca - B * sa + ox, A * sa + B * ca + oy, d]; };
  return { p, an, ca, sa, ph, fl, L: ss(ph / (55 * PI / 180)) };
}
function pieceCore(sc, p, t) { const s = pieceBase(sc, p, t); if (!s || (sc.party && t >= sc.party)) return s; p.at = [s.x, s.y]; const f = fidget(sc, p, t); s.x += f.x; s.y += f.y; s.z += f.z; s.rot += f.rot; s.sq += f.sq; s.act = max(s.act, f.act); return s; }
const m0 = p => p.spot || p.sq;                                      // where a piece stands right now, set just before its effects run
function pieceBase(sc, p, t) {
  let [x, y] = p.sq, z = 0, rot = 0, sq = 0, al = 1, act = 0, gs = 1, white = 0, ship = 0; const { beat, L } = sc;
  if (p.gone && t > sc.rushEnd + .5) return null; if (sc.rush.length && t < sc.rushEnd + .5) { const r = rushAt(p, t); if (!r) return null; ({ x, y, z, rot, sq, al } = r); }
  let type = p.type; p.turn.forEach(q => { if (t >= q.t) type = q.type; });
  for (const m of p.moves) {
    const c = L[m.k], h = m.h;
    if (air(c.card) && c.pid === p.id) {
      if (t < h - c.rise - (c.eve > 1.4 * beat ? 2 * beat : c.eve)) break;
      const r = throwAt(c, m, t, beat, sc.S.side === 'b'); ({ x, y, z, rot, act } = r); sq += r.sq; if (r.ship != null) { ship = r.ship; al = r.al ?? 1; gs = r.gs ?? 1; white = r.white || 0; } else if (c.kind === 'a') { gs = r.gs ?? 1; white = r.white || 0; } if (r.type) { type = r.type; gs = r.gs; white = r.white || 0; } if (t < h) break; continue;
    }
    if (c.lead != null && c.pid === p.id) {                            // leans back trembling, then jumps
      if (t < c.lead) break; const T1 = h - c.leap, u0 = ss((t - c.lead) / max(.1, T1 - c.lead)), n = hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1, bx = -(m.b[0] - m.a[0]) / n * .12, by = -(m.b[1] - m.a[1]) / n * .12;
      if (t < T1) { x = m.a[0] + bx * u0 + .012 * u0 * sin(t * 70); y = m.a[1] + by * u0; z = .55 * u0; rot = -7 * u0; act = .8 * u0; break; }
      if (t < h) { const v = (t - T1) / c.leap, q = c.walls ? v ** 1.25 : v ** 1.8; x = lerp(m.a[0] + bx, m.b[0], q); y = lerp(m.a[1] + by, m.b[1], q); z = .55 * (1 - v) + (c.walls ? 8.8 : 4.4) * v * (1 - v); rot = -7 * (1 - v) + (c.walls ? -16 * sin(2 * PI * v) : 0); act = 1; break; }
      [x, y] = m.b; const w = t - h; if (w < 1.2) sq += 1.4 * dcos(7, w, 23); act = exp(-3 * w); continue;
    }
    const u = (t - h + m.d) / m.d; if (u <= 0) break;
    if (u < 1) { const q = u ** 2.2; x = lerp(m.a[0], m.b[0], q); y = lerp(m.a[1], m.b[1], q); z = .9 * q * (1 - q) * (type === 'n' ? 2.4 : 1.1); act = .6; break; }
    [x, y] = m.b; const w = t - h; if (w < 1) sq += .6 * dcos(8, w, 26);
  }
  if (p.cap != null && L[p.cap].grab) {                              // the prey: pale and shaking, then off past the camera
    const c = L[p.cap], w = t - c.h, v = w - .12;
    if (w >= 0) { if (v > .85) return null; if (v < 0) return { p, type, x: x + .05 * sin(t * 160), y, z: 0, rot: 6 * sin(t * 120), sq: 2.6, al: 1, act: 1, gs: 1.08, white: .8 }; const s = c.k % 2 ? -1 : 1; return { p, type, x: x + s * 1.1 * v, y: y - .5 * v * (sc.S.side === 'b' ? -1 : 1), z: min(2.6, 5.5 * v), rot: 520 * v * s, sq: 0, al: clamp((.85 - v) / .25), act: 1, gs: 1.05 + 4.2 * v ** 1.3, white: .5 * exp(-8 * v) }; }
    if (t > c.lead) { const u = clamp((t - c.lead) / .15), k = clamp((t - c.lead) / (c.h - c.lead)); x += (.014 + .03 * k) * u * sin(t * 104); y += .012 * u * sin(t * 91); sq += .28 * u * (1 + sin(t * 23) * .3); gs = 1 - .07 * u; white = .30 * u + .12 * k; const j = t - c.lead; if (j < .3) z += 1.5 * (j / .3) * (1 - j / .3); act = .5 * u; return { p, type, x, y, z, rot: 3 * sin(t * 61) * k, sq, al, act, gs, white }; }
  }
  if (p.cap != null && L[p.cap].m.swap && !L[p.cap].grab && t >= L[p.cap].h) {   // traded off: it just goes
    const c = L[p.cap], v = (t - c.h) / .34; if (v >= 1) return null; const n = hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]) || 1; return { p, type, x: x + (c.to[0] - c.from[0]) / n * .75 * eout(v), y: y + (c.to[1] - c.from[1]) / n * .75 * eout(v), z: 0, rot: 0, sq: 0, al: 1 - v, act: 0, gs: 1 - .25 * v };
  }
  if (p.cap != null && t >= L[p.cap].h) {
    const c = L[p.cap], w = t - c.h; if (w > 1.25) return null; const n = hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]) || 1, side = c.k % 2 ? -1 : 1, dx = (c.to[0] - c.from[0]) / n, dy = (c.to[1] - c.from[1]) / n;
    return { p, type, x: x + (dx * 4.2 + dy * side * 1.3) * w, y: y + (dy * 4.2 - dx * side * 1.3) * w, z: 5 * w - 3.2 * w * w, rot: 540 * w * side, sq: 0, al: clamp((1.15 - w) / .3), act: 0 };
  }
  if (p.type === 'k') {
    const Fs = sc.faces[p.color];
    for (const f of Fs) if (f.hop) { const w = t - f.t; if (w >= 0 && w < .4) z += 1.3 * (w / .4) * (1 - w / .4); else if (w >= .4 && w < .8) sq += .6 * dcos(10, w - .4, 26); }
    const cur = faceName(Fs, t); if (cur === 'sleep') sq += .1 * sin(t * 3.2); if (cur === 'smug' && !(p.color === sc.foe && blunderNow(sc, t))) rot += 5 * sin(t * 11);
  }
  p.spot = p.sq; for (const m of p.moves) if (t >= m.h) p.spot = m.b;
  for (const c of L) {
    const w = t - c.h, nx = L[c.k + 1], until = nx ? nx.h - nx.d : sc.end + 9; if (w < 0 || t > until) continue;
    if (p.id === c.kingPid && (c.check || air(c.card)) && !c.m.mate) { if (w < .32) { z += 1.9 * (w / .32) * (1 - w / .32) * (air(c.card) ? 1.6 : 1); rot -= air(c.card) ? 10 * sin(PI * w / .32) : 0; } else if (w < .9) sq += .7 * dcos(8, w - .32, 25); x += .016 * exp(-1.1 * w) * sin(t * 88); }
    if (c.trap && p.id === c.trap.pid) {                                // it jumps, runs for every square and is thrown back
      if (w < .34) z += 2 * (w / .34) * (1 - w / .34); x += .014 * clamp(w / .4) * sin(t * 86); act = max(act, .35 * clamp(w / .3)); const e = t - c.trap.end;
      for (const r of c.trap.runs) { const v = t - r.t; let u; if (v > -.2 && v < 0) u = .86 * ss((v + .2) / .2); else if (v >= 0 && v < .26) u = v < .16 ? .86 * (1 - ss(v / .16)) : -.1 * sin(PI * (v - .16) / .1); else continue; x += (r.sq[0] - c.trap.sq[0]) * u; y += (r.sq[1] - c.trap.sq[1]) * u; z += v < 0 ? .9 * sin(PI * (v + .2) / .2) : .5 * sin(PI * v / .26); if (v >= 0) sq += .9 * exp(-10 * v) * cos(38 * v); }
      if (e > 0) { x += .03 * sin(t * 97); y += .012 * sin(t * 83); sq += -.35 * (1 - exp(-8 * e)) + .8 * dcos(8, e, 26); }
    }
    if (p.id === c.kingPid) for (const r of c.runs) {                  // runs at a closed square and is thrown back
      const v = t - r.t; let u; if (v > -.13 && v < 0) u = ((v + .13) / .13) ** 2; else if (v >= 0 && v < .24) u = v < .09 ? 1 - v / .09 : -.22 * sin(PI * (v - .09) / .15); else continue;
      x += (r.sq[0] - c.check[0]) * .5 * u; y += (r.sq[1] - c.check[1]) * .5 * u; rot += (r.sq[0] - c.check[0]) * 16 * u * (sc.S.side === 'b' ? -1 : 1); if (v >= 0) { x += .035 * exp(-9 * v) * sin(v * 150); sq += .8 * exp(-12 * v) * cos(40 * v); }
    }
    if (p.id === c.kingPid && (c.m.mate || c.quit)) {
      if (c.flag) { if (w < .36) z += 2.4 * (w / .36) * (1 - w / .36); const v = w - c.flag; x += .03 * exp(-2 * w) * sin(w * 110); if (v > 0) { sq += .5 * dcos(7, v, 20) + .22 * (1 - exp(-6 * v)); rot += -7 * (1 - exp(-5 * v)) * (sc.S.side === 'b' ? -1 : 1); } continue; }   // it gives up with a sigh, and stays where it is
      const [a, b] = c.fall; if (w < .36) z += 2.4 * (w / .36) * (1 - w / .36); if (w < a) x += .03 * exp(-2 * w) * sin(w * 110); if (c.walls || c.taken) continue; const u = clamp((w - a) / (b - a)), s = (c.to[0] > x ? -1 : 1) * (sc.S.side === 'b' ? -1 : 1); rot += 7 * sin(u * 9) * (1 - u) + s * 88 * u ** 2.6; if (w > b) { rot = s * (88 - 10 * exp(-6 * (w - b)) * abs(sin(13 * (w - b)))); sq += .8 * dcos(8, w - b, 25); }
    }
    if (c.dbl) { const j = c.dbl.findIndex(q => q.pid === p.id), v = w - DOUBLE.second * beat; if (j === 1 && v > -.35 * beat && v < .3) { const u = (v + .35 * beat) / (.35 * beat); if (u < 1) z += .9 * u * (1 - u) * 4 * .4; else sq += .9 * dcos(8, v, 26); } if (j >= 0 && w < DOUBLE.end * beat) act = max(act, j ? clamp((v + .3) / .2) : .8); if (p.id === c.kingPid && v >= 0) { if (v < .32) { z += 2.4 * (v / .32) * (1 - v / .32); rot += 9 * sin(PI * v / .32); } else if (v < .9) sq += .8 * dcos(8, v - .32, 25); } }
    if (c.fork) { const j = c.fork.findIndex(q => q.pid === p.id); if (j >= 0) { const v = w - .10 - j * beat * .5; if (v > 0) { if (v < .3) z += 1.7 * (v / .3) * (1 - v / .3); x += .022 * sin(t * 84 + j) * exp(-.5 * v); } } if (p.id === c.pid) { act = max(act, .55 + .3 * sin(w / beat * PI) ** 2); } }
    if (c.brink && p.id === c.brink.king && t > c.brink.a) { const v = clamp((t - c.brink.a) / beat); x += .018 * v * sin(t * 92); sq -= .25 * v; }
    if (c.threat) c.threat.forEach((q, j) => { const v = t - q.t - .14; if (q.pid === p.id && v > 0) { if (v < .3) z += (j ? 1.1 : 1.7) * (v / .3) * (1 - v / .3); if (!j) x += .024 * sin(t * 88) * exp(-.4 * v); } if (q.a[0] === m0(p)[0] && q.a[1] === m0(p)[1]) act = max(act, .6 * clamp(v / .1)); });
    if (c.pin) {
      if (p.id === c.pin.a.pid && w > beat * .75) {                    // it tries to leave on every beat and the chain pulls it back
        const v = (w - beat * .75) % beat, n = floor((w - beat * .75) / beat), s = n % 2 ? 1 : -1, dx = c.pin.b.sq[0] - c.pin.a.sq[0], dy = c.pin.b.sq[1] - c.pin.a.sq[1], l = hypot(dx, dy), u = v < .13 ? (v / .13) ** 2 : v < .24 ? 1 - (v - .13) / .11 : 0;
        x += -dy / l * s * .30 * u; y += dx / l * s * .30 * u; rot += s * 11 * u; if (v >= .24) sq += .5 * dcos(11, v - .24, 30);
      }
      if (p.id === c.pin.b.pid && w > .2) x += .018 * sin(t * 80); if (p.id === c.pid) act = max(act, .6);
    }
  }
  z += thud(sc, p, x, y, t); sq += .12 * punch(sc, t, 11);
  const out = { p, type, x, y, z, rot, sq, al, act, gs, white, ship }; pressed(sc, p, out, t); const last = L.at(-1); return last.taken && p.id === last.kingPid ? takenAt(last.taken, out, t) : out;
}
const faceName = (Fs, t) => { let r = Fs[0].f; for (const f of Fs) if (f.t <= t) r = f.f; return r; };
function faceAt(sc, c, t, pos) {
  const Fs = sc.faces[c]; let i = 0; while (i < Fs.length - 1 && Fs[i + 1].t <= t) i++;
  const cur = Fs[i], pr = Fs[max(0, i - 1)], u = ss((t - cur.t) / .13), A = faceVec(pr.f), B = faceVec(cur.f), f = {}; FK.forEach(k => f[k] = lerp(A[k], B[k], u)); f.xx = B.xx && u > .5; f.bub = B.bub;
  const w = t - cur.t; if (cur.f === 'fear' || cur.f === 'surprise') f.es += .26 * exp(-6 * w); if (f.tg > .5 && !f.xx) { f.mo += .2 * sin(t * 18); f.ld += .06 * sin(t * 13); }
  f.px = 0; f.py = 0; let look = null; const run = t < sc.rushEnd && sc.rush.find(r => t < r.h + .02); if (run && run.pid !== pos.me.p.id) look = run.pid; for (let j = i; j >= 0 && !look; j--) if (Fs[j].look != null) look = Fs[j].look;
  if (look != null && !['blank', 'smug', 'sleep', 'ko'].includes(cur.f)) { const q = pos[look] || null; if (q) { let dx = q.x - pos.me.x, dy = pos.me.y - q.y - q.z * .55; if (sc.S.side === 'b') { dx = -dx; dy = -(pos.me.y - q.y) - q.z * .55; } const n = hypot(dx, dy) || 1; f.px = dx / n * .76; f.py = dy / n * .76; } }
  const ck = sc.L.find(x => x.fire.length && x.check && x.kingPid === pos.me.p.id && t >= x.h && t < (sc.L[x.k + 1] ? sc.L[x.k + 1].h - sc.L[x.k + 1].d : sc.end + 9));
  if (ck && !f.xx) {
    const at = (q, g) => { const dx = q[0] - ck.check[0], dy = ck.check[1] - q[1], n = hypot(dx, dy) || 1, s = sc.S.side === 'b' ? -1 : 1; f.px = dx / n * g * s; f.py = dy / n * g * s; };
    if (ck.runs.length) ck.runs.forEach(r => { const e = t - r.t; if (e > -.22 && e < 0) at(r.sq, .82); else if (e >= 0 && e < .17) { f.o = .22; f.mo = max(f.mo, 1); f.br = 1.2; } });
    else if (t > ck.fire[0].t - .15 && !(ck.fall && t > ck.h + ck.fall[1])) { const i = clamp((t - ck.fire[0].t) / max(.01, ck.fire.at(-1).t - ck.fire[0].t)) * (ck.fire.length - 1), a = ck.fire[floor(i)].sq, b = ck.fire[min(ck.fire.length - 1, floor(i) + 1)].sq, u = i % 1; at([lerp(a[0], b[0], u), lerp(a[1], b[1], u)], .8); f.ps = min(f.ps, .36); f.mo = max(f.mo, .8); }
    if (ck.flight && t > ck.flight.t) { at(ck.flight.sq, .8); }
  }
  const gaze = q => { const dx = q[0] - pos.me.x, dy = pos.me.y - q[1], n = hypot(dx, dy) || 1, s = sc.S.side === 'b' ? -1 : 1; f.px = dx / n * .8 * s; f.py = dy / n * .8 * s; };
  const id = idleNow(sc, t); if (id && !f.xx && !f.bub && c === sc.foe) { if (id.kind === 'think') { if (id.pid === pos.me.p.id) { gaze(id.list[min(id.list.length - 1, floor((t - id.from) / id.step))]); f.o = max(f.o, .9); f.ld *= .4; } } else if (pos[id.pid] && id.pid !== pos.me.p.id) gaze([pos[id.pid].x, pos[id.pid].y]); }
  const bl = blunderNow(sc, t); if (bl && c === sc.foe && !(bl.o.face && bl.o.face !== 'auto')) realise(sc, bl, t, f, q => { const a = [f.px, f.py]; gaze(q); const r = [f.px, f.py]; [f.px, f.py] = a; return r; });
  const dc = sc.L.find(x => x.dbl && x.kingPid === pos.me.p.id && t >= x.h && t < x.h + DOUBLE.end * sc.beat); if (dc) { const w = (t - dc.h) / sc.beat; gaze(dc.dbl[w < DOUBLE.second - .3 ? 0 : w < DOUBLE.second + .7 ? 1 : floor(w * 2) % 2].sq); }
  if (f.o > .5 && !f.xx && !(bl && c === sc.foe)) { const b = (t * .37 + (c === 'w' ? .5 : 0)) % 1; if (b < .035) f.o *= abs(b / .0175 - 1); }
  return f;
}
/* A king's face, in a 900-unit box. The two holes of the king drawing become its eyes. */
function drawFace(g, f, t, white) {
  const skin = white ? '#f8f8f8' : '#555250', ink = white ? '#3e3e3e' : '#1a1a1a', E = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, max(.1, a), max(.1, b), 0, 0, 7); };
  const line = (w, c) => { g.lineWidth = w; g.strokeStyle = c || ink; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  [327, 574].forEach((cx, i) => {
    const s = i ? 1 : -1, cy = 452, es = f.es; let x = cx + s * 40 * max(0, es - 1), rx = 74 * es, ry = 88 * es;
    g.fillStyle = skin; g.beginPath(); g.roundRect(cx - 82, cy - 90, 164, 206, 30); g.fill();
    if (f.xx) { g.fillStyle = '#fbfbf7'; E(cx, cy, 70, 84); g.fill(); line(16); g.beginPath(); g.moveTo(cx - 34, cy - 38); g.lineTo(cx + 34, cy + 38); g.moveTo(cx + 34, cy - 38); g.lineTo(cx - 34, cy + 38); line(22); return; }
    if (f.o < .12) { g.beginPath(); g.moveTo(cx - 52, cy + 4); g.quadraticCurveTo(cx, cy + 52, cx + 52, cy + 4); line(17); return; }
    const o = max(.12, f.o); g.save(); E(x, cy, rx, ry * o); line(26); g.fillStyle = '#fbfbf7'; g.fill(); g.clip();
    const pr = 43 * f.ps, X = x + f.px * (rx - pr * .9), Y = cy + f.py * (ry - pr * .9); g.fillStyle = '#101012'; E(X, Y, pr, pr); g.fill(); g.fillStyle = '#fff'; E(X - pr * .32, Y - pr * .36, pr * .32, pr * .32); g.fill();
    if (f.ld > .02) { const yl = cy - ry * o + 2 * ry * o * f.ld; g.fillStyle = skin; g.fillRect(x - rx - 2, cy - ry * o - 6, 2 * rx + 4, yl - cy + ry * o + 6); g.beginPath(); g.moveTo(x - rx, yl); g.lineTo(x + rx, yl); line(15); } g.restore();
    if (f.tr > .02) { const a = f.tr, y = cy + ry * o * .8, w = 6 * sin(t * 21 + i); g.beginPath(); g.moveTo(x - 24 * a, y); g.bezierCurveTo(x - 30 * a + w, y + 60, x - 20 * a - w, y + 120 * a, x - 26 * a, y + 185 * a); g.lineTo(x + 26 * a, y + 185 * a); g.bezierCurveTo(x + 20 * a - w, y + 120 * a, x + 30 * a + w, y + 60, x + 24 * a, y); g.fillStyle = 'rgba(107,199,255,.9)'; g.fill(); g.beginPath(); g.moveTo(x - 7, y + 12); g.lineTo(x - 7 + w, y + 150 * a); line(8, 'rgba(224,247,255,.85)'); }
    if (abs(f.br) > .1) { const yb = cy - ry - 26, k = 30 * f.br * -s; g.beginPath(); g.moveTo(x - 62, yb + k); g.quadraticCurveTo(x, yb - 14, x + 62, yb - k); line(20); }
  });
  if (f.mo > .05) { const m = clamp(f.mo, 0, 1.2), w = 30 + 26 * m, h = 8 + 44 * m * m; g.fillStyle = '#140f0f'; g.beginPath(); g.roundRect(450 - w, 590 - h / 2, 2 * w, h, min(w, h / 2)); g.fill(); if (f.tg > .5) { g.fillStyle = '#eb6b70'; g.beginPath(); g.roundRect(444, 594, 42, 58 + 10 * sin(t * 20), 21); g.fill(); } }
  if (f.sm > .05 && f.mo < .3) { const w = 92 * f.sm; g.beginPath(); g.moveTo(450 - w, 572); g.quadraticCurveTo(464, 572 + 92 * f.sm, 450 + w, 550); line(20); }
  if (f.bub) { const r = 46 + 30 * sin(t * 3.2 + 1.2), x = 512 + r * .7, y = 560 + r * .35; g.fillStyle = 'rgba(158,219,255,.42)'; E(x, y, r, r); g.fill(); line(7, 'rgba(219,245,255,.9)'); g.fillStyle = '#fff'; E(x - r * .25, y - r * .3, r * .18, r * .18); g.fill(); }
}
function dropShape(g, r, a) { g.beginPath(); g.moveTo(0, -r * 1.9); g.bezierCurveTo(r * .5, -r, r, -r * .5, r, r * .1); g.bezierCurveTo(r, r * 1.3, -r, r * 1.3, -r, r * .1); g.bezierCurveTo(-r, -r * .5, -r * .5, -r, 0, -r * 1.9); g.fillStyle = `rgba(115,204,255,${a})`; g.fill(); g.lineWidth = r * .22; g.strokeStyle = `rgba(30,64,97,${a * .9})`; g.stroke(); }

function paint(cv, sc, real) {
  const t = warp(sc, real), hang = hanging(sc, real), home = sc.seam && t >= sc.seam.a;
  const c = cv.getContext('2d'), S = cv.width / W, set = sc.S, cam = camAt(sc, t, hang), P3 = cam.p, kk = punch(sc, t, 7), { L, beat } = sc;
  c.setTransform(S, 0, 0, S, 0, 0); G.setTransform(GW / W, 0, 0, GW / W, 0, 0); G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; G.fillStyle = '#000'; G.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high';
  const party = sc.party && t >= sc.party && !home, dancing = sc.party && t >= sc.party - 1.25 * beat && !(home && t > sc.seam.a + .6 * beat), dazeX = blunderNow(sc, t), gone = dazeX && dazeX.full ? dazeX : null; let brill = -1, cur = -1; if (!party && !home) L.forEach(x => { if (x.h <= t) cur = x.k; }); const now = L[cur], next = L[cur + 1], nl = L.find(x => air(x.card) && t > x.h - x.rise - x.eve - .02 && t < x.h), ld = L.find(x => x.lead != null && t > x.lead && t < x.h);
  const hold = now ? clamp(((next ? next.h - next.d * .5 : sc.party ? sc.party - .3 : sc.seam ? sc.seam.a : sc.end + 9) - t) / .12) : 0;                       // effects of the last move fade as the next one starts
  // darkness: only the actors stay lit while a sacrifice hangs in the air
  let D = sc.op.any || sc.seam ? 0 : .38 * (1 - ss((t + .02) / .35)); if (nl) D = max(D, .70 * clamp((t - nl.h + nl.rise + nl.eve - (sc.op.any && !nl.k ? 0 : .3 * beat)) / (sc.op.any && !nl.k ? .06 : .22)) * clamp((nl.h - t) / .02)); if (ld) D = max(D, .74 * clamp((t - ld.lead) / .25) * clamp((ld.h - t) / .03)); if (D > .5) D += .13 * hang; if (gone) D = max(D, .62 * ss((t - gone.h - .1 * beat) / (1.1 * beat)) * (next && next.kind ? max(.55, drained(gone, next, t)) : 1)); if (!sc.seam && t > sc.end - .3) D = max(D, .5 * clamp((t - sc.end + .3) / .3));
  const bk = now && now.brink && t > now.brink.a - .3 * beat ? now.brink : null, bu = bk ? ss((t - bk.a + .3 * beat) / (.9 * beat)) * clamp((bk.end - t) / .05) : 0, bb = bk ? exp(-5 * (((t - now.h) / beat) % 1) * beat) * bu * (t < bk.b ? 1 : 0) : 0; if (bk) D = max(D, .66 * bu);
  const dl = doubleLook(sc, now, t); if (dl) D = max(D, dl.dark);
  const lc = nl ? COL[nl.col] : null; let acc = lc && t > nl.h - nl.rise - nl.eve * .8 ? lc : now && now.check ? COL.red : now && now.kind ? COL[now.hit] : now && (now.fork || now.pin || now.threat) ? COL.gold : party ? COL[HUES[floor((t - sc.party) / beat) % 3]] : [120, 150, 130], glowA = alienLight(sc, t);
  if (glowA) acc = mixc(acc, COL.teal, .75 * glowA);
  // backdrop
  { const [X, Y] = P3(4, 4), q = c.createRadialGradient(X, Y, 0, X, Y, 1500), b0 = [7, 9, 10]; q.addColorStop(0, css(mixc(b0, mixc(mixc([84, 96, 100], hex(set.dark), .45), acc, .45), (.42 + .22 * kk) * (1 - .62 * D)))); q.addColorStop(1, css(b0)); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = q; c.fillRect(0, 0, W, H); }
  const poly = (g, pts, f) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = f; g.fill(); };
  const gp = pts => pts.map(p => P3(p[0], p[1])), both = (pts, col, a, ga = a) => { poly(c, pts, css(col, a)); if (ga > 0) poly(G, pts, css(col, ga)); };
  const quad = (x1, y1, x2, y2, w) => { const l = hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * w / 2, ny = (x2 - x1) / l * w / 2; return gp([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]]); };
  const ring = (x, y, r, w, col, a) => { if (a <= .01) return; for (const g of [c, G]) { g.beginPath(); for (let i = 0; i <= 44; i++) { const q = P3(x + cos(i / 44 * 2 * PI) * r, y + sin(i / 44 * 2 * PI) * r); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.lineWidth = max(1, w * F / P3(x, y)[2]); g.strokeStyle = css(col, a); g.stroke(); } };
  // the pattern runs on past the board, fading into the dark, so the edge never opens onto nothing
  for (let i = -5; i < 13; i++) for (let j = -5; j < 13; j++) { const o = max(-i, i - 7, -j, j - 7); if (o <= 0 || (i + j) & 1) continue; const a = .20 * (1 - (o - 1) / 5) ** 1.5; const q = gp([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]); if (max(q[0][0], q[1][0]) < 0 || min(q[0][0], q[1][0]) > W || max(q[0][1], q[1][1]) < 0 || min(q[2][1], q[3][1]) > H) continue; poly(c, q, css(mixc(mixc([130, 138, 138], hex(set.dark), .4), acc, .35), a)); }
  // board slab
  { const o = gp([[-.12, -.12], [8.12, -.12], [8.12, 8.12], [-.12, 8.12]]), dn = o.map(p => [p[0], p[1] + 34]); c.save(); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 80 * S; poly(c, dn, '#0b0f0d'); c.restore(); poly(c, o, css(mixc([16, 18, 20], hex(set.dark), .1))); }
  // squares
  const bright = set.bright, wood = hex(set.dark), base = [mixc(hex(set.light), wood, .05), wood].map((q, i) => q.map(v => v * bright * (i ? .89 : 1))), tints = {};
  const add = (q, col, a) => { if (a > 0) { const k = floor(q[0]) + ',' + floor(q[1]); (tints[k] = tints[k] || []).push([col, a]); } };
  if (now) { const w = t - now.h, la = air(now.card); add(now.from, COL.yel, .42); add(now.to, la ? COL[now.hit] : COL.yel, la ? .8 : .45); if (now.check) add(now.check, COL.red, .8 + .15 * sin(w * 16));
    if (now.fork) now.fork.forEach((q, i) => { const v = w - .1 - i * beat * .5; if (v > 0 && !(now.check && q.sq + '' === now.check + '')) add(q.sq, COL.red, (.52 + .30 * exp(-5 * v) + .22 * (floor(w / beat) % now.fork.length === i ? 1 : 0)) * hold); });
    if (now.threat) now.threat.forEach((q, i) => { const v = t - q.t - .14; if (v > 0 && (!i || q.b + '' !== now.threat[0].b + '')) add(q.b, COL.red, (.55 + .35 * exp(-5 * v) + .15 * sin(v / beat * 2 * PI)) * (q.row ? .42 : 1) * hold); });
    if (now.pin) { const v = clamp((w - .1) / .12) * hold; add(now.pin.a.sq, COL.gold, .55 * v); add(now.pin.b.sq, COL.red, .6 * v); } }
  if (t < sc.rushEnd + .05) { const r = sc.rush.findLast(r => r.h <= t); if (r) { add(r.from, COL.yel, .32); add(r.to, COL.yel, .5); } }
  { const id = idleNow(sc, t); if (id && id.kind === 'think') { const k = min(id.list.length - 1, floor((t - id.from) / id.step)), u = (t - id.from) / id.step - k; add(id.list[k], COL.gold, .6 * clamp(u / .12) * clamp((1 - u) / .25)); } }
  if (nl && nl.bait) add(nl.bait.sq, COL.red, .85 * clamp((t - nl.h + nl.rise + nl.eve) / .2));
  if (nl) { const a = clamp((t - nl.h + nl.rise + nl.eve) / .2); add(nl.from, COL.gold, .75 * a); if (!now || now.to + '' !== nl.to + '') add(nl.to, COL.red, .4 * a); }
  const N = 6, dots = sc.waves.map(w => { const d = t - w.t; return d >= 0 && d < w.r / w.sp + .25 ? { ...w, d, f: d * w.sp } : null; }).filter(Boolean);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const q = gp([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]); if (max(q[0][0], q[1][0], q[2][0], q[3][0]) < -40 || min(q[0][0], q[1][0], q[2][0], q[3][0]) > W + 40 || max(q[0][1], q[1][1], q[2][1], q[3][1]) < -40 || min(q[0][1], q[1][1], q[2][1], q[3][1]) > H + 40) continue;
    let k = base[(i + j) & 1 ? 0 : 1]; if (party) { const [col, a] = discoTint(sc, cam.fl ? 7 - i : i, cam.fl ? 7 - j : j, t); k = mixc(k, col, clamp(a)); poly(G, q, css(col, a * .18)); } (tints[i + ',' + j] || []).forEach(([col, a]) => { k = mixc(k, col, clamp(a)); poly(G, q, css(col, a * .30)); });
    const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2; poly(c, q.map(p => [cx + (p[0] - cx) * 1.004, cy + (p[1] - cy) * 1.004]), css(k));
    for (const w of dots) {                                          // light spreads in dots; the squares themselves never move
      const r0 = hypot(i + .5 - w.c[0], j + .5 - w.c[1]); if (r0 > w.f + 1.1 || r0 > w.r + .8 || r0 < w.f - w.w * 2.6 - .8 || (w.lane && w.lane !== 'diag' && !LANE[w.lane](i + .5 - w.c[0], j + .5 - w.c[1]))) continue;
      const pa = new Path2D(), px = (u, v) => { const a = (1 - u) * (1 - v), b = u * (1 - v), e = u * v, d = (1 - u) * v; return [q[0][0] * a + q[1][0] * b + q[2][0] * e + q[3][0] * d, q[0][1] * a + q[1][1] * b + q[2][1] * e + q[3][1] * d]; }; let any = 0;
      for (let m = 0; m < N; m++) for (let n = 0; n < N; n++) { const u = (m + .5) / N, v = (n + .5) / N, r = hypot(i + u - w.c[0], j + v - w.c[1]); if (r > w.r || (w.lane === 'diag' && !LANE.diag(i + u - w.c[0], j + v - w.c[1]))) continue; const e = (r < w.f ? exp(-(w.f - r) / w.w * 1.6) : clamp(1 - (r - w.f) / .35)) * clamp(1 - r / w.r) ** .6, h = clamp(e * 1.25 * (w.bold || 1)) / N * .48; if (h < .009) continue; any = 1; const A = px(u - h, v - h), B = px(u + h, v - h), C2 = px(u + h, v + h), E = px(u - h, v + h); pa.moveTo(A[0], A[1]); pa.lineTo(B[0], B[1]); pa.lineTo(C2[0], C2[1]); pa.lineTo(E[0], E[1]); pa.closePath(); }
      if (any) { c.globalCompositeOperation = 'lighter'; c.fillStyle = css(COL[w.col], .62 * min(1, w.a)); c.fill(pa); c.globalCompositeOperation = 'source-over'; G.fillStyle = css(COL[w.col], .42 * w.a); G.fill(pa); }
    }
  }
  // coordinates
  c.font = '600 100px Inter,"Gothic A1",sans-serif'; c.textAlign = 'left';
  for (let i = 0; i < 8; i++) for (const [ch, x, y, lt] of [[FILES[cam.fl ? 7 - i : i], i + .06, .07, i & 1], [cam.fl ? 8 - i : i + 1, 7.83, i + .78, (7 + i) & 1]]) { const w = (a, b) => cam.fl ? P3(8 - a, 8 - b) : P3(a, b), o = w(x, y), ex = w(x + .01, y), ey = w(x, y - .01); if (o[0] < -60 || o[0] > W + 20 || o[1] < 0 || o[1] > H + 40) continue; c.save(); c.transform((ex[0] - o[0]) * .2, (ex[1] - o[1]) * .2, (ey[0] - o[0]) * .2, (ey[1] - o[1]) * .2, o[0], o[1]); c.fillStyle = lt ? 'rgba(10,16,10,.5)' : 'rgba(255,255,255,.42)'; c.fillText(ch, 0, 0); c.restore(); }

  // fire: closed squares catch light one by one, each lit by the piece that guards it
  const M6 = 6, cells = (q, f) => { const p = new Path2D(); for (let m = 0; m < M6; m++) for (let n = 0; n < M6; n++) { const h = f(m, n); if (h <= .004) continue; const X = q[0] - .5 + (m + .5) / M6, Y = q[1] - .5 + (n + .5) / M6; [[-h, -h], [h, -h], [h, h], [-h, h]].forEach(([a, b], i) => { const o = P3(X + a, Y + b); i ? p.lineTo(o[0], o[1]) : p.moveTo(o[0], o[1]); }); p.closePath(); } return p; };
  const box = q => gp([[q[0] - .5, q[1] - .5], [q[0] + .5, q[1] - .5], [q[0] + .5, q[1] + .5], [q[0] - .5, q[1] + .5]]), stroke = (g, a, b, w, col, al) => { const A = P3(a[0], a[1]), B = P3(b[0], b[1]); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineCap = 'round'; g.lineWidth = max(1, w * F * 2 / (A[2] + B[2])); g.strokeStyle = css(col, al); g.stroke(); };
  const sparks = (o, w, n, len, far, z) => { if (w < 0 || w > len) return; for (let i = 0; i < n; i++) { const an = i * 2.399 + o[0] * 7, rr = (.25 + far * ((i * 37) % 13) / 13) * eout(w / len), l = z * (1 - w / len), a = [o[0] + cos(an) * rr, o[1] + sin(an) * rr], b = [o[0] + cos(an) * (rr + l), o[1] + sin(an) * (rr + l)]; for (const g of [c, G]) stroke(g, a, b, .04, [255, 192, 110], 1 - w / len); } };
  if (now && now.fire.length) {
    const cool = now.fall ? (1 - .55 * clamp((t - now.h - now.fall[1]) / .5)) * hold : hold;
    now.fire.forEach(r => { const w = t - r.t; if (w < 0) return; const hot = exp(-5 * w), q = box(r.sq);
      poly(c, q, css(mixc(glowA ? [3, 62, 60] : [112, 12, 6], [255, 230, 190], hot), (.86 + .1 * hot) * cool)); poly(G, q, css(glowA ? COL.teal : COL.red, (.20 + .75 * hot) * cool)); c.fillStyle = css(mixc(glowA ? [52, 236, 220] : [255, 77, 31], [255, 255, 230], hot), .95 * cool); c.fill(cells(r.sq, (m, n) => .050 + .026 * sin(m * 2.1 + n * 3.7 + t * 9) + .030 * hot)); });
    if (now.flight && t > now.flight.t) { const w = t - now.flight.t, g = back(w / .18, 1.6), e = .55 + .45 * cos(w * 13), q = now.flight.sq; poly(c, box(q), css([92, 66, 8], .55 * clamp(g) * hold)); c.fillStyle = css(COL.gold, .95 * hold); c.fill(cells(q, (m, n) => (.080 - .055 * max(abs((m + .5) / M6 - .5), abs((n + .5) / M6 - .5)) * (1.6 - e)) * g)); poly(G, box(q), css(COL.gold, .5 * e * hold)); }
  }
  const arrow = (a, b, t0, t1, col = COL.red, w = .088) => {
    if (t < t0 || t >= t1) return; const al = clamp((t1 - t) / .1), g = 1 - 2 ** (-10 * clamp((t - t0) / .24)), dx = b[0] - a[0], dy = b[1] - a[1], n = hypot(dx, dy), ux = dx / n, uy = dy / n, tip = max(.75, (n - .3) * g), hb = tip - .36;
    both(gp([[-w, .34], [-w, hb], [-.22, hb], [0, tip], [.22, hb], [w, hb], [w, .34]].map(([s, v]) => [a[0] + ux * v - uy * s, a[1] + uy * v + ux * s])), col, .94 * al, .5 * al);
  };
  const st = sc.P.map(p => pieceAt(sc, p, t)).filter(Boolean), pos = {}; st.forEach(s => pos[s.p.id] = s);
  // ---- the hanging sacrifice
  if (nl && nl.bait) arrow(nl.bait.by, nl.bait.sq, nl.h - nl.rise - nl.eve, nl.h - .12, COL.red, .1);
  if (nl) { arrow(nl.from, nl.to, nl.h - nl.rise - nl.eve, nl.h - nl.rise + .1); const q0 = nl.h - nl.rise, s = pos[nl.pid], u = ss((t - q0) / .9);
    if (t > q0 && s && nl.kind !== 'a') { const col = COL[nl.col]; c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) { const an = 2 * PI * i / 14 + t * 1.1, l = (3.2 + 1.2 * sin(i * 2.3 + t * 7)) * u, A = P3(s.x + cos(an) * .55, s.y + sin(an) * .55), B = P3(s.x + cos(an - .1) * l, s.y + sin(an - .1) * l), C2 = P3(s.x + cos(an + .1) * l, s.y + sin(an + .1) * l); if (l < .6) continue; const O = P3(s.x, s.y), gr = c.createRadialGradient(O[0], O[1], 0, O[0], O[1], l * F / O[2]); gr.addColorStop(0, css(col, .36 * u)); gr.addColorStop(1, css(col, 0)); poly(c, [A, B, C2], gr); poly(G, [A, B, C2], css(col, .10 * u)); }
      for (let i = 0; i < 3; i++) { const v = ((t - q0) * 1.7 + i / 3) % 1; ring(s.x, s.y, 2.6 * (1 - v) + .45, .05, col, .55 * v * u); } c.globalCompositeOperation = 'source-over'; } }
  if (nl && nl.kind === 'p') {                                        // a shaft of light over the last square, and sparks drawn into it
    const q0 = nl.h - nl.rise, s = pos[nl.pid], u = clamp((t - q0) / .5), bad = nl.trick ? clamp((t - nl.call) / .3) : 0, col = mixc(COL.gold, COL[nl.hit], bad), O = P3(nl.to[0], nl.to[1]), un = F / O[2], jig = bad ? .75 + .25 * sin(t * 70) : 1; c.globalCompositeOperation = 'lighter';
    for (const [w, a] of [[.62, .22], [.40, .30], [.16, .55]]) { const x0 = O[0] - w * un, x1 = O[0] + w * un, g = c.createLinearGradient(0, O[1], 0, O[1] - 7 * un); g.addColorStop(0, css(col, a * u * jig)); g.addColorStop(1, css(col, 0)); c.fillStyle = g; c.fillRect(x0, O[1] - 7 * un, x1 - x0, 7 * un); G.fillStyle = css(col, a * .35 * u * jig); G.fillRect(x0, O[1] - 5 * un, x1 - x0, 5 * un); }
    if (s) for (let i = 0; i < 22; i++) { const v = ((t - q0) * (.9 + .5 * (i % 3)) + i * .137) % 1, an = i * 2.399 + v * 1.5, r = 2.3 * (1 - v) ** 1.4 + .1, [X, Y, d] = P3(s.x + cos(an) * r, s.y + sin(an) * r * .8, s.z + .35 + (i % 5 - 2) * .22 * (1 - v)), R = .035 * F / d * (.5 + v); if (t < q0) break; c.fillStyle = css(mixc(col, [255, 255, 255], .5), u * clamp(v * 4)); c.beginPath(); c.arc(X, Y, R, 0, 7); c.fill(); G.fillStyle = css(col, .6 * u * clamp(v * 4)); G.beginPath(); G.arc(X, Y, R * 2.2, 0, 7); G.fill(); }
    c.globalCompositeOperation = 'source-over';
  }
  L.forEach(x => { const u = (t - x.h) / (air(x.card) ? .65 : .5); if (u < 0 || u >= 1) return; c.globalCompositeOperation = 'lighter'; const big = x.grab ? 1.5 : x.check || x.fork || x.pin ? 1 : .55, col = x.kind ? COL[x.hit] : x.grab ? COL.gold : x.check ? COL.red : x.fork || x.pin ? COL.gold : COL.warm; if (air(x.card)) { ring(x.to[0], x.to[1], .4 + eout(u) * 4, .30 * (1 - u) + .01, col, .8 * (1 - u)); ring(x.to[0], x.to[1], .4 + eout(clamp(u - .1)) * 5.9, .12 * (1 - u) + .01, [255, 255, 255], .7 * (1 - u)); } else ring(x.to[0], x.to[1], .4 + eout(u) * 2.6 * big, .16 * (1 - u) * big + .01, col, .65 * (1 - u) * big); c.globalCompositeOperation = 'source-over'; });
  if (now) {
    const stop = min(now.h + 1.4 * beat, next ? next.h - next.d : 1e9);
    if (now.check && !now.fork && !now.strike && !now.dbl) now.src.forEach((s, i) => { if (!now.beams || !now.beams.some(b => b + '' === s + '')) arrow(s, now.check, now.h + .10 + i * .15, now.m.mate ? now.h + (now.lead != null ? .8 * beat : now.fall[1]) : now.fire.length ? min(stop, now.fire[0].t) : stop); });
    if (now.trap) { arrow(now.to, now.trap.sq, now.h + .5 * beat, now.trap.runs[0].t - .08); arrow(now.to, now.trap.sq, now.trap.end + .35, next ? next.h - next.d * .6 : 1e9, COL.red, .1); }
    if (now.threat) now.threat.forEach(q => arrow(q.a, q.tip, q.t, next ? next.h - next.d * .6 : 1e9, COL.red, .1));
    if (now.fork) now.fork.forEach((q, i) => arrow(now.to, q.sq, now.h + .10 + i * beat * .5, next ? next.h - next.d * .6 : 1e9));
    if (now.pin) {                                                   // the ray goes through the pinned piece to what is behind it
      const w = t - now.h - .08; if (w > 0) { const a = now.to, b = now.pin.b.sq, m = now.pin.a.sq, n = hypot(b[0] - a[0], b[1] - a[1]), n1 = hypot(m[0] - a[0], m[1] - a[1]), ux = (b[0] - a[0]) / n, uy = (b[1] - a[1]) / n, tip = lerp(.4, n, eout(w / .22)), fl = 1 + .12 * sin(t * 70);
        for (const [wd, col, al] of [[.34, COL.red, .30], [.17, COL.red, .85], [.07, [255, 236, 214], 1]]) { both(quad(a[0] + ux * .4, a[1] + uy * .4, a[0] + ux * min(tip, n1), a[1] + uy * min(tip, n1), wd * fl), col, al * hold, al * .7 * hold); if (tip > n1) for (let q = n1 + .1; q < tip - .1; q += .30) both(quad(a[0] + ux * q, a[1] + uy * q, a[0] + ux * min(q + .18, tip), a[1] + uy * min(q + .18, tip), wd * .72), col, al * .85 * hold, al * .5 * hold); } } }
  }
  if (now && now.fire.length) now.fire.forEach(r => { const w = t - r.t; if (w < 0 || w > .5) return; const al = exp(-9 * w); if (w < .32) { stroke(G, r.by, r.sq, .28 * (.4 + .6 * al), COL.red, al); stroke(c, r.by, r.sq, .17 * (.4 + .6 * al), COL.red, .85 * al); stroke(c, r.by, r.sq, .07 * (.4 + .6 * al), [255, 240, 215], al); } sparks(r.sq, w, 16, .45, .95, .16); });
  if (now && now.strike) now.strike.forEach((b, i) => {                // a check: one hard flash from the piece to the king
    const w = t - now.h - .03 - i * .05; if (w < 0 || w > .75) return; const k = now.check, n = hypot(k[0] - b[0], k[1] - b[1]) || 1, ux = (k[0] - b[0]) / n, uy = (k[1] - b[1]) / n, tip = lerp(.4, n, clamp(w / .07)), a = exp(-4.6 * max(0, w - .07)), A = [b[0] + ux * .35, b[1] + uy * .35], B = [b[0] + ux * tip, b[1] + uy * tip], f = (.35 + .65 * a) * (now.strike.length > 1 ? 1.35 : 1);
    c.globalCompositeOperation = 'lighter'; stroke(G, A, B, .5 * f, COL.red, a); stroke(c, A, B, .38 * f, COL.red, .6 * a); c.globalCompositeOperation = 'source-over'; stroke(c, A, B, .2 * f, [255, 120, 70], .95 * a); stroke(c, A, B, .085 * f, [255, 248, 228], a); sparks([k[0] + i * .01, k[1]], w - .07, now.strike.length > 1 ? 26 : 16, .55, now.strike.length > 1 ? 2.2 : 1.4, .24);
  });
  L.forEach(x => { if (x.kind !== 'b') return; const w = t - x.h + x.style.drop, a = w < 0 ? 0 : exp(-5 * max(0, w - .2)); if (a > .02 && w < 1) { const g = clamp(w / x.style.drop) ** 2.2, B = [lerp(x.from[0], x.to[0], g), lerp(x.from[1], x.to[1], g)]; c.globalCompositeOperation = 'lighter'; stroke(G, x.from, B, .5 * a, COL.blue, a); stroke(c, x.from, B, .34 * a, COL.blue, .6 * a); c.globalCompositeOperation = 'source-over'; stroke(c, x.from, B, .10 * a, [235, 244, 255], a); } });
  if (now && now.beams) now.beams.forEach(b => {                       // the piece that was hidden fires straight through
    const w = t - now.h, k = now.check, n = hypot(k[0] - b[0], k[1] - b[1]), ux = (k[0] - b[0]) / n, uy = (k[1] - b[1]) / n, tip = lerp(.6, n, clamp(w / .16)), a = max(clamp(w / .03) * exp(-2.6 * max(0, w - .25)), .32 * (1 - clamp((w - now.fall[1]) / .3))), A = [b[0] + ux * .45, b[1] + uy * .45], B = [b[0] + ux * tip, b[1] + uy * tip], f = (.45 + .55 * a) * (1 + .1 * sin(t * 90));
    c.globalCompositeOperation = 'lighter'; stroke(G, A, B, .58 * f, COL.red, a); stroke(c, A, B, .46 * f, COL.red, .55 * a); c.globalCompositeOperation = 'source-over'; stroke(c, A, B, .26 * f, [255, 115, 64], .95 * a); stroke(c, A, B, .11 * f, [255, 247, 224], a); sparks(k, w - .16, 30, .7, 2.8, .32);
  });
  if (now && now.grab) sparks(now.to, t - now.h - .02, 34, .7, 2.8, .30);
  if (now && (now.card === 'mate' || now.walls)) sparks(now.check, t - now.h - .06, 30, .7, 2.6, .30);
  if (now && now.walls || ld && ld.walls) drawWalls(sc, now && now.walls ? now : ld, t, P3, c, G, false);
  // shadows
  const lift = lerp(.40, .17, cam.L), dn = cam.fl ? -1 : 1;
  st.forEach(s => { const z = max(0, s.z), k = 1.267 * .99 * (1 + .1 * z) * (s.gs || 1), sx = s.x + (.05 + .2 * z) * dn, sy = s.y - (.05 + .26 * z) * dn, O = P3(sx, sy), X = P3(sx + .02, sy), Y = P3(sx, sy + .02); c.save(); c.globalAlpha = .62 * s.al / (1 + .45 * z) * (1 - .75 * (s.ship || 0)); c.transform((X[0] - O[0]) * 50 * dn, (X[1] - O[1]) * 50 * dn, (O[0] - Y[0]) * 50 * dn, (O[1] - Y[1]) * 50 * dn, O[0], O[1]); c.rotate(s.rot * PI / 180); c.drawImage(SIL[s.p.color + s.type], -k / 2, -k / 2, k, k); c.restore(); });
  // pieces stand towards the camera
  const place = (s, g, fn, grow = 1) => { const [X, Y, d] = P3(s.x, s.y - lift * dn, s.z), z = F / d * .99 * grow * (s.gs || 1); g.save(); g.translate(X, s.ship ? lerp(Y, hoverY(P3(s.x, s.y)[1], F / d) + .25 * F / d, s.ship) : Y); g.rotate(cam.an); g.scale(1 + .15 * s.sq, 1 - .20 * s.sq); g.translate(0, -.42 * z); g.rotate(s.rot * PI / 180); g.translate(0, .42 * z); g.translate(-.5 * z, -.903 * z); g.scale(z / 900, z / 900); fn(g); g.restore(); };
  const faces = {}; st.forEach(s => { if (s.p.type === 'k' && (s.p.color === sc.foe ? set.faceFoe : set.faceHero)) faces[s.p.id] = faceAt(sc, s.p.color, t, { ...pos, me: s }); });
  const body = (s, g = c) => place(s, g, q => { q.globalAlpha = clamp(s.al); q.drawImage(IMG[s.p.color + s.type], 0, 0, 900, 900); if (s.white > .02) { q.globalAlpha = clamp(s.al) * clamp(s.white); q.drawImage(tint(s.p.color + s.type, 'white'), 0, 0, 900, 900); q.globalAlpha = clamp(s.al); } if (faces[s.p.id]) drawFace(q, faces[s.p.id], t, s.p.color === 'w'); if (dancing && s.p.id === sc.K[sc.hero]) shades(q, sc, t); q.globalAlpha = 1; });
  const vk = sc.K[sc.foe], order = [...st].sort((a, b) => ((a.z > .12 && a.p.id !== vk ? 2 : a.p.id === vk ? 1 : 0) - (b.z > .12 && b.p.id !== vk ? 2 : b.p.id === vk ? 1 : 0)) || (b.y - a.y) * dn);
  const idn = idleNow(sc, t);
  for (const s of order) {
    if (s.act > .02) { const cc = s.party ? 'gold' : dl && now.dbl.some(d => d.pid === s.p.id) ? now.dbl[0].pid === s.p.id ? 'gold' : 'red' : idn && idn.kind === 'stir' && idn.pid === s.p.id ? 'gold' : nl && s.p.id === nl.pid ? nl.col : ld && s.p.id === ld.pid ? 'gold' : now && now.pid === s.p.id && now.kind ? now.hit : now && now.pid === s.p.id && now.lead != null ? 'red' : now && now.pid === s.p.id && (now.fork || now.pin || now.threat) ? 'gold' : null; if (cc) place(s, G, q => { q.globalAlpha = .5 * s.act; q.drawImage(tint(s.p.color + s.type, cc), 0, 0, 900, 900); }, 1.12); }
    place(s, G, q => { q.globalAlpha = .86 * s.al; q.drawImage(tint(s.p.color + s.type, 'black'), 0, 0, 900, 900); }); body(s);
    if (now && now.pin && now.pin.a.pid === s.p.id && t < (next ? next.h : 1e9)) { const u = clamp((t - now.h - .22) / .3); if (u > 0) place(s, c, q => chains(q, u * 1, hold)); }
  }
  if (now && now.walls || ld && ld.walls) drawWalls(sc, now && now.walls ? now : ld, t, P3, c, G, true);
  if (gone || hang > .02) { c.globalCompositeOperation = 'saturation'; c.globalAlpha = gone ? .94 * drained(gone, next, t) : .25 * hang; c.fillStyle = '#808080';
    if (gone && t - gone.h < 1.6 * beat) { const [X, Y, d] = P3(gone.to[0], gone.to[1]), R = max(1, 9 * ss((t - gone.h) / (1.6 * beat)) ** 1.3 * F / d), g = c.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, 'rgba(128,128,128,1)'); g.addColorStop(.62, 'rgba(128,128,128,1)'); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; }   // it spreads from the square
    c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  if (D > .01) {
    c.fillStyle = `rgba(0,2,3,${D * .87})`; c.fillRect(0, 0, W, H);
    if (nl) { const kg = pos[vk], q = pos[nl.pid]; c.globalCompositeOperation = 'lighter'; for (const [s, r, col] of [[kg, 1, [140, 191, 255]], [q, 1.35, lc], ...(nl.bait ? [[pos[nl.bait.pid], 1.2, COL.red]] : [])]) if (s) { const [X, Y, d] = P3(s.x, s.y), R = r * F / d, gr = c.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, css(col, .42 * D)); gr.addColorStop(.45, css(col, .2 * D)); gr.addColorStop(1, css(col, 0)); c.fillStyle = gr; c.fillRect(X - R, Y - R, 2 * R, 2 * R); } c.globalCompositeOperation = 'source-over'; order.forEach(s => { if (s.p.id === vk || s.p.id === nl.pid || (nl.trap && s.p.id === nl.trap.pid) || (nl.bait && s.p.id === nl.bait.pid)) body(s); }); }
    if (bk) {                                                        // the king, the pieces that aim at it and the square stay lit
      const ids = [bk.king, ...now.threat.map(q => (sc.P.find(p => pos[p.id] && hypot(pos[p.id].x - q.a[0], pos[p.id].y - q.a[1]) < .5 && p.color === sc.foe) || {}).id)].filter(i => i != null), T0 = now.threat[0]; c.globalCompositeOperation = 'lighter'; { const [X, Y, d] = P3(T0.b[0], T0.b[1]), R = 1.5 * F / d, gr = c.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, css(COL.red, (.45 + .4 * bb) * bu)); gr.addColorStop(1, css(COL.red, 0)); c.fillStyle = gr; c.fillRect(X - R, Y - R, 2 * R, 2 * R); } c.globalCompositeOperation = 'source-over';
      if (t < bk.b) now.threat.forEach(q => arrow(q.a, q.tip, q.t, 1e9, mixc(COL.red, [255, 200, 180], .5 * bb), .1 + .03 * bb)); order.forEach(s => { if (ids.includes(s.p.id)) body(s); });
    }
    if (dl) {                                                        // only the king and the two that attack it stay lit, joined by their rays
      const k = now.check; dl.rays.forEach((r, i) => { if (r.u < 0) return; const b = r.sq, n = hypot(k[0] - b[0], k[1] - b[1]) || 1, ux = (k[0] - b[0]) / n, uy = (k[1] - b[1]) / n, tip = lerp(.4, n - .38, clamp(r.u / .1)), a = clamp((DOUBLE.end - dl.w) / .3) * (.72 + .28 * exp(-5 * r.u)), hot = exp(-6 * r.u), A = [b[0] + ux * .35, b[1] + uy * .35], B = [b[0] + ux * tip, b[1] + uy * tip], f = (1 + .9 * hot) * (1 + .08 * sin(t * 80 + i)), col = i ? COL.red : COL.gold;
        c.globalCompositeOperation = 'lighter'; stroke(G, A, B, .38 * f, col, .85 * a); stroke(c, A, B, .29 * f, col, .5 * a); c.globalCompositeOperation = 'source-over'; stroke(c, A, B, .17 * f, i ? [255, 104, 72] : [255, 208, 110], .95 * a); stroke(c, A, B, .07 * f, [255, 250, 236], a); sparks([k[0] + i * .013, k[1]], r.u - .08, i ? 30 : 16, .6, i ? 2.6 : 1.4, .28); });
      order.forEach(s => { if (s.p.id === now.kingPid || now.dbl.some(d => d.pid === s.p.id)) body(s); });
    }
    const dead = !sc.party && now && now.m.mate && t > sc.end - 3 ? now : null, lit = ld || dead || gone; if (lit && !nl) { c.globalCompositeOperation = 'lighter'; const ids = ld ? [ld.grab ? ld.cap : ld.kingPid, ld.pid, ...(ld.walls || []).map(q => q.pid)] : dead ? [dead.kingPid] : [vk], come = ld ? ss((t - ld.lead) / .4) : 1; ids.forEach((id, i) => { const s = pos[id]; if (!s) return; const [X, Y, d] = P3(s.x, s.y), R = (i ? 1.05 : 1.2) * F / d, gr = c.createRadialGradient(X, Y, 0, X, Y, R), col = i ? COL.gold : [140, 191, 255], q = i ? come : 1; gr.addColorStop(0, css(col, .45 * D * q)); gr.addColorStop(.45, css(col, .2 * D * q)); gr.addColorStop(1, css(col, 0)); c.fillStyle = gr; c.fillRect(X - R, Y - R, 2 * R, 2 * R); }); c.globalCompositeOperation = 'source-over'; order.forEach(s => { if (s.p.id === ids[0]) body(s); else if (ids.includes(s.p.id)) { if (come > 0) body(come < 1 ? { ...s, al: s.al * come } : s); } else if (gone && !ld && s.p.id === gone.pid) { const k = clamp((1.9 - (t - gone.h) / beat) / .4); if (k > 0) body({ ...s, al: s.al * k }); } }); }
  }
  if (glowA) { c.globalCompositeOperation = 'soft-light'; c.fillStyle = css(COL.teal, .34 * glowA); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  drawSaucer(sc, t, P3, c, G, () => order.forEach(s => { if (s.ship > .01 && s.al > .02) body(s); }));
  if (t < sc.rushEnd) { const r = sc.rush.find(r => t < r.h && t > r.h - r.d), s = r && pos[r.pid]; if (s) for (const [dt, al] of [[.016, .34], [.034, .18]]) { const g = pieceCore(sc, s.p, t - dt); if (g) { g.al = al; body(g); } } }
  // sweat
  const prey = ld && ld.grab ? { [ld.cap]: { sw: 3 } } : now && now.trap && hold > .5 ? { [now.trap.pid]: { sw: t > now.trap.end ? 3 : 2 } } : {}; Object.entries({ ...faces, ...prey }).forEach(([id, f]) => { if (f.sw < .5) return; const s = pos[id], [X, Y, d] = P3(s.x, s.y - lift * dn, s.z), u = F / d, n = Math.round(f.sw) * 2; for (let i = 0; i < n; i++) { if (f.sw < 1.5 && !i) continue; const ph = (t / (f.sw < 2.5 ? .62 : .42) + i * .37) % 1, sd = i % 2 ? 1 : -1, x = sd * (.30 + .34 * ph + .05 * i) * u, y = -(.50 + .55 * ph - .95 * ph * ph) * u; c.save(); c.translate(X + x * cam.ca - y * cam.sa, Y + x * cam.sa + y * cam.ca); c.rotate(sd * (30 + 60 * ph) * PI / 180); dropShape(c, .045 * u, clamp(ph / .12) * clamp((1 - ph) / .3)); c.restore(); } });
  // badge: always the same spot, the upper right corner of the square the piece came to, whatever the mark and however the piece moves
  const pin = (sq, code, pop, al = 1) => { const quiet = !LOUD.includes(code) && code !== 'flag', low = code[0] === '?', big = code === 'alien', [X0, Y0, d] = P3(sq[0], sq[1] - lift * dn), u = F / d, r = (big ? .33 : quiet || low ? .19 : .235) * u * pop, ox = .40 * u, oy = -.84 * u, X = X0 + ox * cam.ca - oy * cam.sa, Y = Y0 + ox * cam.sa + oy * cam.ca; drawMark(c, G, code, clamp(X, r * 1.2 + 14, W - r * 1.2 - 14), Y, r, al, quiet || low ? .12 : code === '!' ? .25 : .55); };
  if (sc.S.grades && t < sc.rushEnd + .3) sc.rush.forEach((q, j) => { const code = sc.S.grades[q.i], w = t - q.h, s = pos[q.pid]; if (!code || !s || w < 0 || w > .62 || t >= (s.p.gone?.t ?? 1e9) || (sc.S.marks === 'key' && !LOUD.includes(code)) || sc.rush.some((z, k) => k > j && z.pid === q.pid && t >= z.h - z.d)) return; pin(q.to, code, 1.6 * back(w / .1, 2), clamp((.62 - w) / .16)); });   // the run-up: marks pop one after another
  if (now && now.quit && !now.taken && !(now === L.at(-1) && L.some(x => x.flag))) { const f0 = now.h + (now.flag ?? now.fall[1]), f1 = now.flag ? next.h - next.d - .1 : sc.seam ? sc.seam.a : 1e9; if (t > f0 && t < f1 + .1) pin(now.quit, 'flag', back((t - f0) / .24, 2.6) * clamp((f1 + .1 - t) / .1)); }
  L.forEach(x => { if (x.brill) brill = max(brill, t >= x.h ? (t - x.h) / .46 : -1); });
  if (now && now.badge && !(gone && ld) && pos[now.pid]) pin(now.to, now.badge, back((t - now.h - .03) / .24, now.badge[0] === '?' ? 1.6 : 2.6) * clamp(((next ? next.h : sc.seam ? sc.seam.a : 1e9) - t) / .1) * (gone ? clamp((1.9 - (t - gone.h) / beat) / .3) : 1));
  // loss number
  if (set.numbers) L.forEach(x => { const pv = L[x.k - 1]; if (x.m.swap || (!x.grab && (!pv || !air(pv.card) || (x.cap !== pv.pid && !leaves(pv.m))))) return;   // an even trade costs nothing
    const u = (t - x.h - (x.grab ? .12 : 0)) / (x.grab ? 1.4 : 1.05); if (u < 0 || u >= 1) return; const [X, Y, d] = P3(x.to[0], x.to[1] + .85 * dn), un = F / d, sz = (x.grab ? 1.15 : .62) * un * back(u / .16, 2.4), al = clamp((1 - u) / .3); c.font = `900 ${sz}px Inter,Arial,sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; const y = Y - .55 * un * eout(u), xx = clamp(X, sz * .8, W - sz * .8); c.lineWidth = sz * .16; c.strokeStyle = `rgba(26,0,0,${.9 * al})`; c.strokeText('-' + VAL[x.m.captured], xx, y); c.fillStyle = `rgba(255,69,56,${al})`; c.fillText('-' + VAL[x.m.captured], xx, y); });
  // sparks and dust
  L.forEach(x => { if (!air(x.card)) return; const w = t - x.h; if (w < 0 || w > 1.2) return; PART.forEach(([an, vr, vz, sz, lf]) => { if (w > lf) return; const r = vr * (1 - exp(-2.6 * w)) / 2.6, [X, Y, d] = P3(x.to[0] + cos(an) * r, x.to[1] + sin(an) * r, .1 + vz * w * .4), R = sz * F / d * (1 - w / lf); c.fillStyle = css(mixc(COL[x.hit], [255, 255, 255], .6)); c.beginPath(); c.arc(X, Y, R, 0, 7); c.fill(); G.fillStyle = css(COL[x.hit], .8); G.beginPath(); G.arc(X, Y, R * 2.4, 0, 7); G.fill(); }); });
  c.fillStyle = 'rgba(255,242,217,.16)'; DUST.forEach(([a, b, z, s], i) => { const [X, Y, d] = P3(a + .5 * sin(t * .4 + i), b + .4 * sin(t * .33 + i * 2), (z + t * .12 * s) % 3); c.beginPath(); c.arc(X, Y, .013 * F / d * s, 0, 7); c.fill(); });
  if (party) partyOver(c, sc, t);
  // bloom: the glow layer is shrunk twice and laid back over the picture
  G2.globalCompositeOperation = G3.globalCompositeOperation = 'copy'; G2.imageSmoothingQuality = G3.imageSmoothingQuality = 'high'; G2.drawImage(glowC, 0, 0, 68, 120); G3.drawImage(g2, 0, 0, 34, 60); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .34; c.drawImage(glowC, 0, 0, W, H); c.globalAlpha = .42; c.drawImage(g2, 0, 0, W, H); c.globalAlpha = .55; c.drawImage(g3, 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  VIG = VIG || vignette(); c.drawImage(VIG, 0, 0, W, H); if (bb > .01) { const g = c.createRadialGradient(W / 2, H / 2, 520, W / 2, H / 2, 1180); g.addColorStop(0, 'rgba(255,40,24,0)'); g.addColorStop(1, `rgba(255,40,24,${.42 * bb})`); c.fillStyle = g; c.fillRect(0, 0, W, H); } if (brill >= 0) drawBrill(c, brill);
  if (party) { const a = .22 * exp(-16 * (t - sc.party)); if (a > .01) { c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(0, 0, W, H); } }
  if (now && (air(now.card) || now.m.mate || now.grab)) { const a = .30 * exp(-18 * (t - now.h)); if (a > .01) { c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(0, 0, W, H); } }
}
function chains(g, u, hold) {                                        // two strands of links across the pinned piece, closed by a lock
  g.globalAlpha = hold; const link = (x, y, a, i) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); if (i % 2) g.ellipse(0, 0, 58, 34, 0, 0, 7); else g.ellipse(0, 0, 58, 13, 0, 0, 7); g.lineWidth = 38; g.strokeStyle = '#1d2226'; g.stroke(); g.lineWidth = 21; g.strokeStyle = '#d5dde0'; g.stroke(); g.restore(); };
  for (const s of [1, -1]) { const n = 8, m = u * n; for (let i = 0; i < m; i++) { const v = (i + .5) / n; link(120 + 660 * v, s > 0 ? 440 + 340 * v : 780 - 340 * v, s * .45, i); } }
  if (u >= 1) { g.fillStyle = '#1d2226'; g.strokeStyle = '#1d2226'; g.lineWidth = 34; g.beginPath(); g.arc(450, 590, 48, PI, 0); g.stroke(); g.lineWidth = 16; g.strokeStyle = '#c9d2d6'; g.stroke(); g.fillStyle = '#1d2226'; g.beginPath(); g.roundRect(364, 578, 172, 136, 26); g.fill(); g.fillStyle = '#ffc75c'; g.beginPath(); g.roundRect(378, 592, 144, 108, 18); g.fill(); g.fillStyle = '#1d2226'; g.beginPath(); g.arc(450, 636, 15, 0, 7); g.fill(); g.fillRect(443, 640, 14, 34); } g.globalAlpha = 1;
}
