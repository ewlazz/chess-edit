/* ---------- 2f. Alien: a saucer lifts the piece, carries it over and shoots it down on the drop; later it comes back for the king ---------- */
/* The saucer is drawn facing the viewer, like the pieces. It hovers over a square; ship = 0 on the board, 1 inside the saucer */
STYLE.a = { rise: 4, height: 1, drop: .15, col: 'teal', hit: 'teal', shake: 2.6, shape: 'all' };
const ALIEN = 'rnbqkb1r/pp2pNp1/2p2n1p/8/3P4/8/PPP2PPP/R1BQKBNR b', isAlien = p => p.after.startsWith(ALIEN);   // the Alien Gambit: 1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Ng5 h6 6. Nxf7
const UP = .52, OVER = .76, takeSpan = (h, beat, end) => { const b = min(h + 5.4 * beat, end - .5 * beat); return { a: b - 2.6 * beat, b }; };      // shares of the rise: in the ship, over the target
const hoverY = (Y, un) => max(300, Y - 2.55 * un);
const alienLight = (sc, t) => { const x = sc.alien; return x ? clamp((t - x.h + x.rise + .8 * sc.beat) / .6) * (sc.seam ? 1 - clamp((t - sc.seam.a) / (.6 * (sc.end - sc.seam.a))) : 1) : 0; };
function abductAt(c, r, t, a, b, tr, shiver) {                       // the thrown piece itself, on the same clock as the saucer
  const q0 = c.h - c.rise, u = (t - q0) / c.rise, q1 = c.h - STYLE.a.drop, w = t - c.h;
  if (u < 0) { shiver(1.4); return r; } r.act = 1;
  if (u < UP) { const v = u / UP, e = v * v * (1.6 - .6 * v); r.ship = e; r.gs = lerp(1, .34, ss((v - .25) / .75)); r.rot = 26 * sin(v * 7) * v + 40 * v * v; r.x += .02 * sin(t * 70) * (1 - v); r.al = clamp((1 - v) / .06); r.white = .25 * v; }
  else if (t < q1) { const v = ss((u - UP) / (OVER - UP)); r.x = lerp(a[0], b[0], v); r.y = lerp(a[1], b[1], v); r.ship = 1; r.gs = .3; r.al = 0; }
  else if (t < c.h) { const v = (t - q1) / STYLE.a.drop; r.x = b[0]; r.y = b[1]; r.ship = 1 - v ** 1.7; r.gs = lerp(.4, 1.3, v); r.al = clamp(v / .15); r.white = .8 * (1 - v); r.sq = -.8 * (1 - v); }
  else { r.x = b[0]; r.y = b[1]; r.gs = 1 + .3 * exp(-6 * w); r.white = .8 * exp(-9 * w); if (w < 1) r.sq = 1.7 * dcos(7, w, 23); r.act = exp(-1.6 * w); }
  return r;
}
function takenAt(k, r, t) {                                          // the beaten king: it hangs on, kicks, and goes up; null once it is gone
  if (t >= k.b) return null; const u = (t - k.a) / (k.b - k.a); if (u < 0) return r; const v = clamp((u - .12) / .88), e = v * v * (1.7 - .7 * v);
  r.ship = e; r.gs = (r.gs || 1) * lerp(1, .32, ss((v - .35) / .65)); r.rot += 22 * sin(t * 13) * clamp(u / .15) * (1 - .5 * v) + 60 * v ** 3; r.x += .03 * sin(t * 80) * (1 - v); r.sq -= .5 * sin(PI * clamp(u / .3)); r.al = clamp((1 - v) / .05); return r;
}
/* The hunt: after the shot the saucer stays and keeps its light on the king; before a laser it flies over the piece that fires */
const isLaser = p => p.check && !p.mate && p.src.length === 1 && p.src[0] === p.to && p.type !== 'n' && hypot(sqC(p.king)[0] - sqC(p.to)[0], sqC(p.king)[1] - sqC(p.to)[1]) > 1.9;
const laneOf = l => abs(l.a[0] - l.b[0]) > .1 && abs(l.a[1] - l.b[1]) > .1 ? 'diag' : 'cross';
/* Beats inside the hunt: short and even, room only before and after the laser. null leaves the usual rule */
function huntBeats(p, card, hero, prevCard, hunt) {
  if (led(card)) return prevCard === 'blunder' ? 4 : null; if (card === 'laser') return 2.5; if (prevCard === 'alien' || hunt.reply) return 2; if (prevCard === 'laser') return 2; if (prevCard === 'fork' || prevCard === 'pin') return 3; if (card === 'blunder' || prevCard === 'threat') return 2; if (prevCard === 'blunder') return null;
  if (card === 'threat' || card === 'fork' || card === 'pin') return 2; return p.color !== hero && hunt.next === 'laser' ? 1.5 : 1;
}
function planHunt(sc) {
  const x = sc.alien, L = sc.L, B = sc.beat, z = L.at(-1); sc.hunt = null; if (!x || x === z) return; const king = sc.P[sc.K[sc.foe]], way = [{ t: x.h, d: 0, q: x.to }];
  const at = t => { let q = king.sq; king.moves.forEach(m => { if (m.h <= t + .01) q = m.b; }); return q; }, r = L[x.k + 1], put = (t, d, q) => { const p = way.at(-1); d = min(d, max(.12, t - p.t)); way.push({ t: max(t, p.t + .12), d, q }); };
  L.slice(x.k + 1).forEach(y => { if (y.laser) { put(y.h - .75 * B, 1.1 * B, y.to); put(y.h + 1.6 * B, 1.0 * B, at(y.h)); } else if (y === r && y.pid !== king.id) put(y.h + 1.0 * B, 1.1 * B, at(y.h)); else if (y.pid === king.id) put(y.h + .75 * B, .8 * B, y.to); });
  sc.hunt = { way, lit: r.h + .9 * B, out: z.taken ? 1e9 : z.h + (z.fall ? z.fall[1] : 2 * B), up: L.filter(y => y.k > x.k && y.m.color === sc.foe && !y.cut).map(y => y.k === x.k + 1 ? [y.h + 1.05 * B, y.h + 1.9 * B] : [y.h + .3 * B, y.h + .95 * B]) };
}
const looksUp = (sc, t) => { const h = sc.hunt; if (!h) return 0; let u = 0; for (const [a, b] of h.up) u = max(u, clamp((t - a) / .1) * clamp((b - t) / .1)); return u; };
/* Where the saucer is, how strong its beam is, and how far it leans */
function saucerNow(sc, t) {
  const B = sc.beat, x = sc.alien; if (!x) return null; const q0 = x.h - x.rise, side = x.to[0] >= 4 ? 1 : -1, H = sc.hunt;
  if (t > q0 - 1.3 * B && t < (H ? x.h : x.h + 1)) {
    const u = (t - q0) / x.rise, w = t - x.h; if (u < 0) { const v = back((t - q0 + 1.3 * B) / (1.3 * B), 1.1); return { at: x.from, dx: side * 5 * (1 - v), dy: -3 * (1 - v), lean: 24 * side * (1 - v), beam: 0, hot: 0 }; }
    if (u < UP) return { at: x.from, dx: 0, dy: 0, lean: 2 * sin(t * 5), beam: clamp((t - q0) / .12) * clamp((UP - u) / .05), hot: .3 };
    if (w < 0) { const v = clamp((u - UP) / (OVER - UP)), e = ss(v), d = x.to[0] - x.from[0]; return { at: [lerp(x.from[0], x.to[0], e), lerp(x.from[1], x.to[1], e)], dx: 0, dy: -.25 * sin(PI * v), lean: (d >= 0 ? 1 : -1) * 15 * sin(PI * v), beam: t > x.h - STYLE.a.drop ? 1.3 : .28 * clamp((u - OVER) / .05) * (.6 + .4 * sin(t * 60)), hot: clamp((u - OVER) / (1 - OVER)) }; }
    const v = max(0, w - .2); return { at: x.to, dx: -side * 9 * v * v, dy: -11 * v * v, lean: -side * 26 * clamp(v * 3), beam: 1.3 * clamp(1 - w / .22), hot: 1 - clamp(w / .3) };
  }
  if (t < x.h) return null; const z = sc.L.at(-1), k = z.taken, home = sc.seam ? sc.seam.a : 1e9;
  if (H && t < (k ? k.a : H.out + 1)) {                              // over the king, or on its way to the piece that fires
    let i = 0; while (i < H.way.length - 1 && t >= H.way[i + 1].t - H.way[i + 1].d) i++; const p = H.way[i], o = H.way[max(0, i - 1)], u = p.d ? clamp((t - p.t + p.d) / p.d) : 1, e = u * u * (3 - 2 * u), v = 6 * u * (1 - u), dn = sc.S.side === 'b' ? -1 : 1, dq = [p.q[0] - o.q[0], p.q[1] - o.q[1]], w = t - x.h, L = sc.L.find(y => y.laser && t > y.h - 1.9 * B && t < y.h + 1.6 * B), c = L ? t - L.h : 0;
    const bye = max(0, t - (k ? 1e9 : H.out)), s = { at: [lerp(o.q[0], p.q[0], e), lerp(o.q[1], p.q[1], e)], dx: -side * 9 * bye * bye + .10 * sin(t * 2.3), dy: -11 * bye * bye - .3 * exp(-7 * w) * sin(w * 20), lean: clamp(dq[0] * dn * 9, -20, 20) * v + 3 * sin(t * 3.1) - side * 26 * clamp(bye * 3), beam: 1.3 * clamp(1 - w / .22), hot: 1 - clamp(w / .3), seek: 0, aim: null };
    s.seek = clamp((t - H.lit) / .1) * (1 - clamp(bye / .15)); if (L) { s.seek *= c < 0 ? clamp((-c - 1.6 * B) / (.2 * B)) : clamp((c - .9 * B) / (.3 * B)); s.hot = c < 0 ? clamp((c + 1.0 * B) / (.9 * B)) : exp(-5 * c); s.beam = c < 0 ? 0 : 1.3 * exp(-6 * c); s.aim = c < 0 ? s.hot : 0; if (c > -.12 && c < .2) s.dy -= .25 * sin(PI * (c + .12) / .32); }
    const bl = blunderNow(sc, t); if (bl && bl.full) s.seek *= .75; if (z.m.mate && t >= z.h) s.seek *= .4; return s;
  }
  if (!k || t < k.a - 1.1 * B || t > min(k.b + .8, home)) return null; const s2 = z.check[0] >= 4 ? -1 : 1;
  if (t < k.a) { const v = back((t - k.a + 1.1 * B) / (1.1 * B), 1.1); return { at: z.check, dx: s2 * 5 * (1 - v), dy: -3 * (1 - v), lean: 24 * s2 * (1 - v), beam: 0, hot: 0 }; }
  if (t < k.b) return { at: z.check, dx: 0, dy: 0, lean: 2 * sin(t * 5), beam: max(H ? .4 : 0, clamp((t - k.a) / .12)) * clamp((k.b - t) / .1), hot: .35 }; const v = t - k.b; return { at: z.check, dx: -s2 * 9 * v * v, dy: -11 * v * v, lean: -s2 * 26 * clamp(v * 3), beam: 0, hot: 0 };
}
function drawSaucer(sc, t, P3, c, G, inside, king, lit) {
  const s = saucerNow(sc, t); if (!s) return; const [X0, Y0, d] = P3(s.at[0], s.at[1]), un = F / d, S = min(un, 300), X = X0 + s.dx * un, Y = hoverY(Y0, un) + s.dy * un + .05 * un * sin(t * 4.2), T = COL.teal, E = (g, x, y, a, b) => { g.beginPath(); g.ellipse(x, y, max(.1, a), max(.1, b), 0, 0, 7); };
  if (s.seek > .02 && king) {                                         // the searchlight: thin, swaying, always on the king
    const [KX, KY, kd] = P3(king.x + .10 * sin(t * 3.7), king.y + .06 * sin(t * 4.9)), ku = F / kd, al = s.seek * (.86 + .14 * sin(t * 31)), top = Y + .14 * S, w0 = .16 * S, w1 = .62 * ku;
    c.globalCompositeOperation = 'lighter'; for (const [g, k, a0, a1] of [[c, 1, .34, .17], [c, .5, .18, .11], [G, 1, .30, .16]]) { const q = g.createLinearGradient(0, top, 0, KY); q.addColorStop(0, css(COL.mint, a0 * al)); q.addColorStop(1, css(T, a1 * al)); g.beginPath(); g.moveTo(X - w0 * k, top); g.lineTo(X + w0 * k, top); g.lineTo(KX + w1 * k, KY); g.ellipse(KX, KY, w1 * k, w1 * k * .42, 0, 0, PI); g.closePath(); g.fillStyle = q; g.fill(); }
    for (const g of [c, G]) { E(g, KX, KY, w1, w1 * .42); g.fillStyle = css(T, .22 * al); g.fill(); g.lineWidth = .03 * ku; g.strokeStyle = css(COL.mint, .75 * al); g.stroke(); } c.globalCompositeOperation = 'source-over'; lit(.82 * s.seek);   // the face stays readable in the light
  }
  if (s.aim > .02) {                                                 // charging: light falls into the belly, a mark on the square below
    c.globalCompositeOperation = 'lighter'; const by = Y + .2 * S, R = (.10 + .20 * s.aim) * S * (1 + .12 * sin(t * 70)); for (const [g, k] of [[c, 1], [G, 1.8]]) { const q = g.createRadialGradient(X, by, 0, X, by, R * k); q.addColorStop(0, css([235, 255, 252], s.aim)); q.addColorStop(.4, css(COL.mint, .8 * s.aim)); q.addColorStop(1, css(T, 0)); g.fillStyle = q; g.beginPath(); g.arc(X, by, R * k, 0, 7); g.fill(); }
    for (let i = 0; i < 12; i++) { const v = (t * 2.4 + i * .083 * 5) % 1, an = i * 2.399, l = 1.25 * S * (1 - v); c.beginPath(); c.arc(X + cos(an) * l, by + sin(an) * l * .7, .028 * S * (.4 + v), 0, 7); c.fillStyle = css(COL.mint, s.aim * v); c.fill(); }
    const m = .72 - .24 * s.aim; for (const g of [c, G]) { E(g, X0, Y0, m * un, m * un * .42); g.lineWidth = .035 * un; g.strokeStyle = css(T, .9 * s.aim); g.stroke(); } c.globalCompositeOperation = 'source-over';
  }
  if (s.beam > .02) {                                                // the beam: a soft cone, bright rims, rings that climb
    const al = min(1, s.beam), top = Y + .16 * S, w0 = .30 * S, w1 = .60 * un * (.96 + .04 * sin(t * 40)), cone = (g, k, a0, a1) => { const q = g.createLinearGradient(0, top, 0, Y0); q.addColorStop(0, css(COL.mint, a0 * al)); q.addColorStop(1, css(T, a1 * al)); g.beginPath(); g.moveTo(X - w0 * k, top); g.lineTo(X + w0 * k, top); g.lineTo(X0 + w1 * k, Y0); g.ellipse(X0, Y0, w1 * k, w1 * k * .42, 0, 0, PI); g.lineTo(X - w0 * k, top); g.closePath(); g.fillStyle = q; g.fill(); };
    c.globalCompositeOperation = 'lighter'; cone(c, 1, .5, .26); cone(c, .55, .35, .2); cone(G, 1, .5, .35); for (const g of [c, G]) { E(g, X0, Y0, w1, w1 * .42); g.fillStyle = css(T, .35 * al); g.fill(); g.lineWidth = .035 * un; g.strokeStyle = css(COL.mint, .9 * al); g.stroke(); }
    for (let i = 0; i < 4; i++) { const v = (t * 1.5 + i / 4) % 1, y = lerp(Y0, top, v), w = lerp(w1, w0, v); E(c, lerp(X0, X, v), y, w, w * .3); c.lineWidth = .022 * un; c.strokeStyle = css(COL.mint, .7 * al * sin(PI * v)); c.stroke(); }
    c.globalCompositeOperation = 'source-over'; inside();            // what hangs in the light stays readable
  }
  c.save(); G.save(); for (const g of [c, G]) { g.translate(X, Y); g.rotate(s.lean * PI / 180); g.scale(S, S); }
  E(G, 0, .02, 1.05, .36); G.fillStyle = 'rgba(0,0,0,.9)'; G.fill(); E(G, 0, .10, .8, .2); G.fillStyle = css(T, .5 + .5 * s.hot); G.fill();
  // dome with the pilot
  c.lineJoin = 'round'; const ink = '#12201f'; c.beginPath(); c.arc(0, -.10, .52, PI, 0); c.closePath(); c.fillStyle = '#062021'; c.fill(); if (IMG.alien) { c.save(); c.clip(); c.globalCompositeOperation = 'lighter'; c.drawImage(IMG.alien, -.21, -.575 + .008 * sin(t * 9), .42, .42); c.restore(); }
  c.beginPath(); c.arc(0, -.10, .52, PI, 0); c.closePath(); c.lineWidth = .05; c.strokeStyle = ink; c.stroke(); c.beginPath(); c.arc(0, -.10, .44, PI * 1.13, PI * 1.40); c.lineWidth = .045; c.lineCap = 'round'; c.strokeStyle = 'rgba(214,255,250,.6)'; c.stroke();
  // hull
  E(c, 0, .16, .42, .13); c.fillStyle = css(mixc([20, 60, 58], COL.mint, .25 + .75 * clamp(s.beam + s.hot * .6 + .5 * (s.seek || 0)))); c.fill(); c.lineWidth = .045; c.strokeStyle = ink; c.stroke();
  const h = c.createLinearGradient(0, -.24, 0, .26); h.addColorStop(0, '#c9dcdb'); h.addColorStop(.45, '#7f9a9a'); h.addColorStop(1, '#2f4646'); E(c, 0, .02, 1, .23); c.fillStyle = h; c.fill(); c.lineWidth = .055; c.strokeStyle = ink; c.stroke(); E(c, 0, -.1, .56, .07); c.fillStyle = 'rgba(12,32,32,.45)'; c.fill();
  for (let i = -3; i <= 3; i++) { const x = i * .27, y = .02 + .15 * Math.sqrt(1 - (x / 1.02) ** 2), on = (floor(t / sc.beat * 4) + i + 30) % 3 === 0 || s.hot > .8; E(c, x, y, .055, .04); c.fillStyle = on ? '#eafffb' : css(T); c.fill(); c.lineWidth = .02; c.strokeStyle = ink; c.stroke(); if (on) { E(G, x, y, .12, .1); G.fillStyle = css(COL.mint, .9); G.fill(); } }
  c.restore(); G.restore();
}
