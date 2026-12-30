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
/* Where the saucer is, how strong its beam is, and how far it leans */
function saucerNow(sc, t) {
  const B = sc.beat, x = sc.alien; if (!x) return null; const q0 = x.h - x.rise, side = x.to[0] >= 4 ? 1 : -1;
  if (t > q0 - 1.3 * B && t < x.h + 1) {
    const u = (t - q0) / x.rise, w = t - x.h; if (u < 0) { const v = back((t - q0 + 1.3 * B) / (1.3 * B), 1.1); return { at: x.from, dx: side * 5 * (1 - v), dy: -3 * (1 - v), lean: 24 * side * (1 - v), beam: 0, hot: 0 }; }
    if (u < UP) return { at: x.from, dx: 0, dy: 0, lean: 2 * sin(t * 5), beam: clamp((t - q0) / .12) * clamp((UP - u) / .05), hot: .3 };
    if (w < 0) { const v = clamp((u - UP) / (OVER - UP)), e = ss(v), d = x.to[0] - x.from[0]; return { at: [lerp(x.from[0], x.to[0], e), lerp(x.from[1], x.to[1], e)], dx: 0, dy: -.25 * sin(PI * v), lean: (d >= 0 ? 1 : -1) * 15 * sin(PI * v), beam: t > x.h - STYLE.a.drop ? 1.3 : .28 * clamp((u - OVER) / .05) * (.6 + .4 * sin(t * 60)), hot: clamp((u - OVER) / (1 - OVER)) }; }
    const v = max(0, w - .2); return { at: x.to, dx: -side * 9 * v * v, dy: -11 * v * v, lean: -side * 26 * clamp(v * 3), beam: 1.3 * clamp(1 - w / .22), hot: 1 - clamp(w / .3) };
  }
  const z = sc.L.at(-1), k = z.taken, under = z.quit || z.check; if (!k || t < k.a - 1.1 * B || t > k.b + .8) return null; const s2 = under[0] >= 4 ? -1 : 1;
  if (t < k.a) { const v = back((t - k.a + 1.1 * B) / (1.1 * B), 1.1); return { at: under, dx: s2 * 5 * (1 - v), dy: -3 * (1 - v), lean: 24 * s2 * (1 - v), beam: 0, hot: 0 }; }
  if (t < k.b) return { at: under, dx: 0, dy: 0, lean: 2 * sin(t * 5), beam: clamp((t - k.a) / .12) * clamp((k.b - t) / .1), hot: .35 }; const v = t - k.b; return { at: under, dx: -s2 * 9 * v * v, dy: -11 * v * v, lean: -s2 * 26 * clamp(v * 3), beam: 0, hot: 0 };
}
function drawSaucer(sc, t, P3, c, G, inside) {
  const s = saucerNow(sc, t); if (!s) return; const [X0, Y0, d] = P3(s.at[0], s.at[1]), un = F / d, S = min(un, 300), X = X0 + s.dx * un, Y = hoverY(Y0, un) + s.dy * un + .05 * un * sin(t * 4.2), T = COL.teal, E = (g, x, y, a, b) => { g.beginPath(); g.ellipse(x, y, max(.1, a), max(.1, b), 0, 0, 7); };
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
  E(c, 0, .16, .42, .13); c.fillStyle = css(mixc([20, 60, 58], COL.mint, .25 + .75 * clamp(s.beam + s.hot * .6))); c.fill(); c.lineWidth = .045; c.strokeStyle = ink; c.stroke();
  const h = c.createLinearGradient(0, -.24, 0, .26); h.addColorStop(0, '#c9dcdb'); h.addColorStop(.45, '#7f9a9a'); h.addColorStop(1, '#2f4646'); E(c, 0, .02, 1, .23); c.fillStyle = h; c.fill(); c.lineWidth = .055; c.strokeStyle = ink; c.stroke(); E(c, 0, -.1, .56, .07); c.fillStyle = 'rgba(12,32,32,.45)'; c.fill();
  for (let i = -3; i <= 3; i++) { const x = i * .27, y = .02 + .15 * Math.sqrt(1 - (x / 1.02) ** 2), on = (floor(t / sc.beat * 4) + i + 30) % 3 === 0 || s.hot > .8; E(c, x, y, .055, .04); c.fillStyle = on ? '#eafffb' : css(T); c.fill(); c.lineWidth = .02; c.strokeStyle = ink; c.stroke(); if (on) { E(G, x, y, .12, .1); G.fillStyle = css(COL.mint, .9); G.fill(); } }
  c.restore(); G.restore();
}
