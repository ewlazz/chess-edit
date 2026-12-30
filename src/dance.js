/* ---------- 3b. The dance after the last move ---------- */
const HUES = ['teal', 'gold', 'pink'];
function planDance(sc) {                                             // who stands where, in the viewer's own left and right
  const { P, L, K, hero, S, party } = sc, fl = S.side === 'b', at = (x, y) => fl ? [8 - x, 8 - y] : [x, y], seen = p => fl ? [8 - p[0], 8 - p[1]] : p, D = {};
  const base = {}; P.forEach(p => { base[p.id] = pieceCore(sc, p, party - 1.25 * sc.beat); });
  const mine = P.filter(p => !p.gone && p.color === hero && p.id !== K[hero]), typeOf = p => p.turn.at(-1)?.type || p.type, thrown = L.filter(x => air(x.card) && x.m.color === hero && P[x.pid].cap != null).sort((a, b) => b.worth - a.worth)[0];
  const star = thrown ? P[thrown.pid] : [...mine].sort((a, b) => VAL[typeOf(b)] - VAL[typeOf(a)])[0], put = (p, x, y, gs = 1) => { D[p.id] = { x, y, gs, type: typeOf(p), from: base[p.id] ? seen([base[p.id].x, base[p.id].y]) : null, late: !base[p.id] }; };
  put(P[K[hero]], star ? 3.35 : 4, 3.25, 1.42); D[K[hero]].lead = -1; if (star) { put(star, 4.65, 3.25, 1.32); D[star.id].lead = 1; }
  const rest = mine.filter(p => p !== star), where = p => base[p.id] ? seen([base[p.id].x, base[p.id].y]) : [4, 4], pawns = rest.filter(p => typeOf(p) === 'p').sort((a, b) => where(a)[0] - where(b)[0]), big = rest.filter(p => typeOf(p) !== 'p').sort((a, b) => VAL[typeOf(b)] - VAL[typeOf(a)]);
  pawns.forEach((p, i) => put(p, 4 + (i - (pawns.length - 1) / 2) * min(.86, 5.6 / max(1, pawns.length - 1)), 1.5));
  const slots = [[1.95, 4.05], [6.05, 4.05], [1.55, 2.75], [6.45, 2.75], [4, 4.75], [2.95, 4.85], [5.05, 4.85], [1.1, 4.9], [6.9, 4.9]];
  big.forEach(p => { const w = where(p), i = slots.map((s, i) => [hypot(s[0] - w[0], s[1] - w[1]) + i * .25, i]).sort((a, b) => a[0] - b[0])[0]; if (i) { const s = slots.splice(i[1], 1)[0]; put(p, s[0], s[1]); } });
  const crowd = P.filter(p => !p.gone && p.color !== hero && p.id !== K[sc.foe] && base[p.id]).sort((a, b) => where(a)[0] - where(b)[0]); crowd.forEach((p, i) => { const back = i % 2 && crowd.length > 8, n = crowd.length > 8 ? Math.ceil(crowd.length / 2) : crowd.length, j = crowd.length > 8 ? i >> 1 : i; put(p, 4 + (j - (n - 1) / 2) * .92 + (back ? .4 : 0), back ? 7.45 : 6.55); D[p.id].crowd = 1; });
  put(P[K[sc.foe]], 6.85, .62); D[K[sc.foe]].out = 1; sc.star = star ? star.id : null; sc.dancers = D; sc.seat = at;
}
const seenFrom = (sc, p) => sc.S.side === 'b' ? [8 - p[0], 8 - p[1]] : p;
function danceAt(sc, p, t) {
  const d = sc.dancers[p.id], { beat, party } = sc; if (!d) return null; const fl = sc.S.side === 'b', b0 = (t - party) / beat, bar = floor(max(0, b0) / 4), pat = bar % 3, land = party + 4 * beat + (d.lead ? 0 : (p.id % 4) * beat * .25);
  let X = d.x, Y = d.y, z = 0, rot = 0, sq = 0, gs = d.gs, al = 1, act = 0;
  if (d.out) { const s = pieceCore(sc, p, min(t, party)), f = seenFrom(sc, s ? [s.x, s.y] : [4, 4]), u = ss((t - party) / .35); X = lerp(f[0], X, u); Y = lerp(f[1], Y, u); z = s ? s.z * (1 - u) : 0; sq = s && t < party ? s.sq : 0; rot = (s ? s.rot : 0) + (t > party ? 6 * sin(PI * b0) * (abs(s?.rot || 0) > 45 ? 1 : .6) : 0); }
  else if (d.late && t < land) { const u = (t - land + 1.75 * beat) / (1.75 * beat); if (u <= 0) return null; z = 5.2 * (1 - u ** 1.8); rot = 10 * sin(t * 9) * (1 - u); al = clamp(u / .2); act = d.lead ? 1 : 0; }
  else if (t < party) {                                              // everybody hops to a place
    const u = ss((t - party + 1.25 * beat) / (1.25 * beat)), f = d.from || [X, Y]; X = lerp(f[0], X, u); Y = lerp(f[1], Y, u); z = 4.4 * u * (1 - u); gs = lerp(1, gs, u);
  } else {
    let b = b0; if (d.type === 'p' && pat === 0 && !d.crowd) b -= (X - 1.2) * .15; b = max(0, b); const n = floor(b), ph = b - n, sd = n % 2 ? -1 : 1, e = sin(PI * ph);
    z = .42 * e; rot = sd * 11 * e; sq = b > 0 ? .55 * exp(-6 * ph) * cos(17 * ph) : 0;
    if (d.crowd) { z = .13 * e; rot = sd * 5 * e; } else if (d.type === 'p') z = (pat === 0 ? .62 : .4) * e; else if (d.type === 'n') { rot = sd * 20 * e; z = .5 * e; } else if (d.type === 'r' && !d.lead) { z = ((n + (X > 4 ? 1 : 0)) % 2 ? .55 : .1) * e; rot = sd * 6 * e; }
    const v = b0 / 4 - bar; if (d.lead && sc.star != null && pat === 1 && v > .22) { const a = 2 * PI * ss((v - .22) / .74); X = 4 + d.lead * .65 * cos(a); Y = 3.25 + d.lead * .5 * sin(a); }
    if (pat === 2 && !d.crowd) X += .3 * sd * ss(ph / .35) - (n % 4 ? .3 * sd * (1 - ss(ph / .35)) : 0);
    const J = sc.stop - beat; if (t > J - .42 && !d.crowd) { if (t < J) { const u = (t - J + .42) / .42; z = 3.7 * u * (1 - u); rot = d.type === 'n' ? 360 * ss(u) : 0; sq = 0; } else { const w = t - J; z = 0; rot = abs(X - 4) > .2 ? (X < 4 ? 8 : -8) * (1 - exp(-9 * w)) : 0; sq = 1.1 * exp(-7 * w) * cos(23 * w); } }
    if (d.late) sq += exp(-8 * (t - land)) * cos(24 * (t - land)); act = d.lead ? .35 * punch(sc, t, 6) : 0;
  }
  const q = sc.seat(X, Y); return { p, type: d.type, x: q[0], y: q[1], z, rot, sq, gs, al, act, party: d.lead || d.late };
}
function pieceAt(sc, p, t) { return sc.seam && t >= sc.seam.a ? homeAt(sc, p, t) : sc.party && t >= sc.party - 1.25 * sc.beat ? danceAt(sc, p, t) : pieceCore(sc, p, t); }
function shades(g, sc, t) {
  const u = clamp((t - sc.party + .35) / .35); if (u <= 0) return; const al = clamp(u * 3), sh = ((t - sc.party) * .9 % 1.6 + 1.6) % 1.6; g.save(); g.globalAlpha = al; g.translate(450, 452 - 620 * (1 - u) ** 2); g.rotate(-14 * (1 - u) * PI / 180); g.translate(-450, -452);
  for (const cx of [327, 574]) { g.beginPath(); g.roundRect(cx - 108, 372, 216, 150, [30, 30, 62, 62]); g.fillStyle = '#0d0d0f'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#e6bf59'; g.stroke(); } g.beginPath(); g.roundRect(200, 374, 500, 30, 12); g.fillStyle = '#0d0d0f'; g.fill();
  for (const cx of [327, 574]) { g.save(); g.beginPath(); g.rect(cx - 100, 380, 200, 134); g.clip(); const X = cx - 240 + 480 * sh; g.beginPath(); g.moveTo(X, 520); g.lineTo(X + 44, 520); g.lineTo(X + 104, 370); g.lineTo(X + 60, 370); g.closePath(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); g.restore(); } g.restore();
}
function discoTint(sc, i, j, t) {                                    // colour of one square; i and j as the viewer sees them
  const b = (t - sc.party) / sc.beat, n = floor(b), ph = b - n, pat = floor(b / 4) % 3, fl = .48 + .62 * exp(-3.2 * ph), last = t - sc.stop + sc.beat, r = floor(max(abs(i - 3.5), abs(j - 2.8)));
  const h = last > 0 ? r + n : pat === 0 ? r - n + 300 : pat === 1 ? (i + j) % 2 + n : i + j - n + 300, a = last > 0 ? .62 * exp(-last) : .52 * fl; return [COL[HUES[h % 3]], a * clamp((t - sc.party) / .05) * (j >= 6 ? .5 : 1)];
}
function partyOver(c, sc, t) {                                       // confetti and stage lights, in front of everything
  const v = t - sc.party, cols = [COL.teal, COL.gold, COL.pink, [255, 255, 255]], k = punch(sc, t, 6); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { const an = .42 * sin(v * 1.7 + i * 1.6) + (i - 1.5) * .16, X = W * (.14 + .24 * i), l = 1750, dx = sin(an), dy = cos(an), g = c.createLinearGradient(X, 0, X + dx * l * .8, dy * l * .8), a = .10 + .20 * k; g.addColorStop(0, css(cols[i % 3], a)); g.addColorStop(1, css(cols[i % 3], 0)); for (const s of [1, .7]) { c.beginPath(); c.moveTo(X - 14, -40); c.lineTo(X + 14, -40); c.lineTo(X + dx * l + dy * 210 * s, dy * l - dx * 210 * s); c.lineTo(X + dx * l - dy * 210 * s, dy * l + dx * 210 * s); c.closePath(); c.fillStyle = g; c.fill(); } }
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 120; i++) { const r1 = i * 73 % 101 / 101, r2 = i * 37 % 89 / 89, r3 = i * 53 % 97 / 97, y0 = -60 - 900 * r3 + (300 + 330 * r2) * v * 1.25; if (y0 < -40) continue; const y = (y0 + 40) % (H + 1000) - 40; if (y > H + 40) continue; const s = 9 + 11 * r3; c.save(); c.translate(W * r1 + 46 * sin(v * 2.4 + i), y); c.rotate((i * 40 + v * (120 + 200 * r2)) * PI / 180); c.scale(1, .25 + .75 * abs(sin(v * 5 + i))); c.fillStyle = css(cols[i % 4], .92); c.fillRect(-s / 2, -s * .8, s, s * 1.6); c.restore(); }
}
