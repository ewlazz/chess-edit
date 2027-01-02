/* ---------- 1c. Pace: long games. Pick the few moves that deserve a scene, then lay every move on the song's beats ---------- */
const LONG = 20, isLong = () => st.range[1] - st.range[0] + 1 >= LONG;   // shorter ones keep the room each scene asks for
/* A piece left standing to be taken, with something else in mind */
const gives = p => p.offer >= 3 && !p.captured && !p.check && p.type !== 'p' && p.type !== 'k' && !p.castle;
/* Where a long game starts: at the winner's biggest sacrifice that leaves room for a story and stays under a minute */
function longStart(g, start) {
  const n = g.real, side = g.won || g.plies.at(-1).color, size = p => max(p.sac, gives(p) ? p.offer - .5 : 0), p0 = g.plies[start]; if (isAlien(p0) || (n - start >= 24 && p0.color === side && size(p0) >= 3)) return start;
  return g.plies.filter(p => p.color === side && n - p.i <= 50 && n - p.i >= LONG && size(p) >= 2.5).sort((p, q) => size(q) - size(p) || p.i - q.i)[0]?.i ?? start;
}
/* Few scenes, far apart: every one that follows another at once makes both smaller */
function thinCards(g, a, b, hero, cards, marks) {
  const all = g.plies.slice(a, b + 1), s = all.filter(p => !p.more), n = s.length, keep = {}, z = s.at(-1); if (all.length < LONG) return cards; all.forEach(p => { if (p.more && cards[p.i]) keep[p.i] = cards[p.i]; });
  const soft = c => c === 'fork' || c === 'pin' || c === 'threat' || c === 'flee', bad = { '?!': -1, '?': -4, '??': -6 };
  const worth = p => p.type === 'k' || p.color !== hero ? 0 : (marks?.[p.i] === '!!' ? 6 : marks?.[p.i] === '!' ? 1.5 : bad[marks?.[p.i]] || 0) + (p.sac >= 2 ? 2 + p.sac : gives(p) && p.offer >= 5 ? 4 : 0) + (cards[p.i] === 'trap' ? 2.5 : 0) + (p.captured === 'q' && !p.swap ? 4 : p.captured === 'r' && p.check ? 3.5 : p.captured && p.check ? 1 : 0) + (p.src.length > 1 ? 3 : 0) + (cards[p.i] === 'ring' ? 1.5 : 0) + (p.promo ? 4 : 0);
  const scene = p => p.mate || p.promo || cards[p.i] === 'alien' ? cards[p.i] : p.sac >= 2 || marks?.[p.i] === '!!' ? 'launch' : cards[p.i] === 'trap' ? 'trap' : (p.captured === 'q' && !p.swap) || (p.captured === 'r' && p.check) ? 'grab' : p.src.length > 1 ? 'double' : cards[p.i] === 'ring' ? 'ring' : 'launch', far = (p, d) => Object.keys(keep).every(i => abs(i - p.i) >= d);
  s.forEach(p => { if (p.mate || cards[p.i] === 'alien' || (p.promo && p.color === hero)) keep[p.i] = cards[p.i]; });
  if (z === all.at(-1) && z.color === hero && z.type !== 'k' && !z.mate && !keep[z.i] && (z.captured || z.check || z.sac >= 2 || marks?.[z.i] === '!!')) keep[z.i] = scene(z);   // a quiet last move is no scene
  if (!keep[a] && s[0].color === hero && (worth(s[0]) >= 3 || gives(s[0]))) keep[a] = scene(s[0]);
  const room = max(3, Math.round(n / 8)); for (const p of s.filter(p => worth(p) >= 3).sort((p, q) => worth(q) - worth(p) || p.i - q.i)) if (Object.keys(keep).length < room + 1 && !keep[p.i] && far(p, 4)) keep[p.i] = scene(p);
  for (let k = 0; k < Math.round(n / 14); k++) {                     // a quieter one in the middle of the longest stretch without any
    const at = [a, ...Object.keys(keep).map(Number).filter(i => i <= z.i), z.i].sort((x, y) => x - y), gaps = at.slice(1).map((v, i) => [at[i], v]).filter(([x, y]) => y - x >= 8).sort((x, y) => y[1] - y[0] - x[1] + x[0]); let p = null;
    for (const [x, y] of gaps) { p = s.filter(p => p.color === hero && p.i >= x + 3 && p.i <= y - 3 && soft(cards[p.i])).sort((p, q) => abs(p.i - (x + y) / 2) - abs(q.i - (x + y) / 2))[0]; if (p) break; } if (!p) break; keep[p.i] = cards[p.i];
  }
  s.forEach(p => { const q = g.plies[p.i + 1]?.swap && g.plies[p.i + 2]?.swap ? p.i + 3 : p.i + 1; if (cards[p.i] === 'blunder' && !keep[p.i] && keep[q] && !soft(keep[q])) keep[p.i] = 'blunder'; }); return keep;   // the song only goes under water when the answer is a scene
}
/* How loud the song is at a second, 0 to 1, and how much louder it gets there than it was */
const loudAt = (info, t0, t1) => { const v = info.level; if (!v) return 1; let s = 0, n = 0; for (let i = max(0, floor(t0 * 4 + .5)); i < t1 * 4 && i < v.length; i++) { s += v[i]; n++; } return n ? s / n : 0; };
let paced = null;                                                    // what the last search found: how much the song lifts under the last move
/* The search: every move takes the gap that suits it, scenes want the first beat of a bar, a quiet part gets fewer moves, and the last move wants the next big lift. Quarter beats, cheapest way through */
function pace() {
  const L = sc.L, A = sc.align, B = sc.beat, info = song.info, g = L.slice(A.k + 1), Q = 4, set = x => st.moves[x.m.i]?.beats, at = p => sc.songAt + A.h + p / Q * B, N = 130 * Q; if (!g.length) return;
  paced = null; L.slice(1, A.k).forEach(x => { if (set(x) == null && x.card === 'move') { M(x.m.i).beats = 1; M(x.m.i).auto = 1; } });
  const loud = [], lift = [], ref = max(.05, loudAt(info, at(0), at(16 * Q))); for (let p = 0; p <= N; p++) { loud[p] = clamp(loudAt(info, at(p), at(p + 2 * Q)) / ref); lift[p] = 0; if (p && p % (4 * Q) === 0) lift[p] = info.level ? clamp((loudAt(info, at(p), at(p + 8 * Q)) - loudAt(info, at(p - 8 * Q), at(p - Q / 2))) / ref * 2.2) : info.drops.some(d => abs(d - at(p)) < B * .3) ? 1 : 0; }
  const soft = x => x.card === 'fork' || x.card === 'pin' || x.card === 'threat' || x.card === 'blunder', big = x => !soft(x) && x.card !== 'move' && x.card !== 'flee', z = g.at(-1), mk = x => sc.S.grades?.[x.m.i];
  const want = x => {                                                // [least, best, most] beats since the move before
    const p = L[x.k - 1], pp = L[x.k - 2]; if (set(x) != null) return [set(x), set(x), set(x)]; let w = [1, 1, 2]; if (p.flag) { const n = flagGap(B); return [n, n, n + 3]; } if (p.card === 'trap') { const n = trapGap(p.m); return [n, n, n + 2]; }
    if (p.card === 'alien' || p.card === 'grab') w = [2, 2, 3]; else if (p.card === 'flee') { const b = max(2, 1.5 + .5 * p.tries); w = [b, b, b + 1.5]; } else if (p.card === 'ring') w = [3, 3, 4]; else if (p.card === 'double') w = [2.5, 3, 4]; else if (p.card === 'pin' || p.card === 'fork') w = [2, 3, 3]; else if (p.card === 'threat') w = [2, 2, 3]; else if (big(p)) w = [1, 2, 3];
    else if (p.card === 'blunder') w = [1, 2, 2]; else if (p.check) w = mk(p) === '!' || mk(p) === '!!' ? [1, 2, 3] : [1, 1, 2]; else if (pp && big(pp)) w = [1, 1.5, 3]; else if (soft(x)) w = [1, 2, 3];
    if (air(x.card)) { const r = x.rise / B + 1.5; w = [r, max(r, w[1]), r + 3.5]; if (p.threat && p.m.color === sc.foe) w = [r + 2, r + 2, r + 3]; } else if (x.lead != null || x.card === 'mate') { const r = x.card === 'smother' ? 5 : p.card === 'blunder' ? 4 : 3.5; w = [max(r, w[0]), r + .5, r + 3]; } return w;
  };
  let row = new Float64Array(N + 1).fill(1e9); row[0] = 0; const from = [];
  for (const x of g) {
    const [lo, best, hi] = want(x), nx = new Float64Array(N + 1).fill(1e9), back = new Int16Array(N + 1), fix = set(x) != null, step = fix ? 1 : Q / 2, a = Math.round(lo * Q), b = Math.round(hi * Q), B1 = big(x), S1 = soft(x);
    for (let p = a; p <= N; p++) {
      const q = loud[p], bar = p % (4 * Q); let land = p % Q ? 1.2 : 0; if (B1) land += bar === 0 ? p % (8 * Q) ? .5 : 0 : bar === 2 * Q ? 2 : p % Q ? 7 : 3.5; else if (S1) land += 1.5 * q + (bar % (2 * Q) ? .5 : 0);
      if (B1 && x !== z) land += 3.5 * (1 - q) - 3 * lift[p]; else if (x.check && x !== z) land -= 1.5 * lift[p]; if (x.flag) land += bar ? 2.5 : 0; if (x === z && bar) land += 5;
      const ease = best + (B1 || S1 ? 0 : .7 * clamp((.85 - q) / .5));
      for (let d = a; d <= b && d <= p; d += step) { if (row[p - d] >= 1e9) continue; const e = d / Q - ease, c = row[p - d] + land + (fix ? 0 : (e < 0 ? 2.5 : 1.1) * e * e); if (c < nx[p]) { nx[p] = c; back[p] = d; } }
    } from.push(back); row = nx;
  }
  const own = g.reduce((s, x) => s + want(x)[1], 0) * 1.12;        // the length the moves ask for; reaching a far drop by stretching every gap makes the game limp
  const tail = sc.end - L.at(-1).h, room = (song.buf?.duration ?? 1e9) - sc.songAt; let end = -1, low = 1e9;
  for (let p = 0; p <= N; p++) { if (row[p] >= 1e9) continue; const sec = A.h + p / Q * B + tail, c = row[p] - 14 * lift[p] - 6 * loud[p] + 1.2 * max(0, p / Q - own) + .3 * max(0, 25 - sec) + .4 * max(0, sec - 48) + 6 * max(0, sec - 57) + (sec > room + .2 ? 40 : 0) + (sc.songAt < -.05 ? 30 : 0); if (c < low) { low = c; end = p; } }
  if (end < 0) return; const open = info.level ? 12 * (1 - loudAt(info, at(0), at(8 * Q))) + 6 * (1 - clamp((loudAt(info, at(0), at(8 * Q)) - loudAt(info, at(-4 * Q), at(-Q / 2))) * 2.5)) : 0; paced = { lift: lift[end], cost: low + open };   // the first blow needs a real drop as well
  for (let k = g.length - 1, p = end; k >= 0; k--) { const d = from[k][p], x = g[k]; if (set(x) == null) { M(x.m.i).beats = d / Q; M(x.m.i).auto = 1; } p -= d; }
}
/* A new layout also tries the other drops of the song, and starts on the one that carries the game best */
function paceAt() {
  const clear = () => { for (const m of Object.values(st.moves)) if (m.auto) { delete m.beats; delete m.auto; } }, was = st.drop, all = [...new Set([dropNow(), ...song.info.drops])]; let best = null;
  all.forEach((d, i) => { clear(); st.drop = d; build(); pace(); if (paced && (!best || paced.cost + (i ? 6 : 0) < best.cost)) best = { d, cost: paced.cost + (i ? 6 : 0) }; });
  clear(); st.drop = best ? best.d : was; build(); pace();
}
