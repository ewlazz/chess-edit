/* ---------- 1. Game: read a PGN, find what is worth staging ---------- */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const FILES = 'abcdefgh';
const kingSq = (fen, c) => { let x = 0, y = 7; for (const q of fen) { if (q === (c === 'w' ? 'K' : 'k')) return [x + .5, y + .5]; if (q === '/') { x = 0; y--; } else x += +q || 1; } };
const sqC = s => [FILES.indexOf(s[0]) + .5, +s[1] - .5];            // centre of a square, x = file, y = rank
const sqN = (x, y) => (x >= 0 && x < 8 && y >= 0 && y < 8) ? FILES[x] + (y + 1) : null;
const DIRS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
DIRS.q = [...DIRS.b, ...DIRS.r];
const JUMPS = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], k: DIRS.q };

function attacksFrom(ch, sq) {                                      // enemy pieces the piece on sq hits
  const p = ch.get(sq), out = [], x = FILES.indexOf(sq[0]), y = +sq[1] - 1;
  const look = s => { const q = s && ch.get(s); if (q && q.color !== p.color) out.push({ sq: s, type: q.type }); return !!q; };
  if (p.type === 'p') { const d = p.color === 'w' ? 1 : -1; look(sqN(x - 1, y + d)); look(sqN(x + 1, y + d)); }
  else if (JUMPS[p.type]) JUMPS[p.type].forEach(([a, b]) => look(sqN(x + a, y + b)));
  else DIRS[p.type].forEach(([a, b]) => { for (let i = 1; i < 8; i++) { const s = sqN(x + a * i, y + b * i); if (!s || look(s)) break; } });
  return out;
}
function findFork(ch, sq) {
  const me = ch.get(sq), enemy = me.color === 'w' ? 'b' : 'w';
  const t = attacksFrom(ch, sq).filter(a => a.type === 'k' || VAL[a.type] > VAL[me.type] || (a.type !== 'p' && !ch.attackers(a.sq, enemy).length));
  return t.length >= 2 ? t.sort((a, b) => VAL[b.type] - VAL[a.type]).slice(0, 4).map(a => a.sq) : null;
}
function findPin(ch, sq) {
  const me = ch.get(sq); if (!DIRS[me.type]) return null;
  const x = FILES.indexOf(sq[0]), y = +sq[1] - 1; let best = null;
  DIRS[me.type].forEach(([a, b]) => {
    let first = null;
    for (let i = 1; i < 8; i++) {
      const s = sqN(x + a * i, y + b * i); if (!s) break;
      const q = ch.get(s); if (!q) continue;
      if (q.color === me.color) break;
      if (!first) { if (q.type === 'k' || q.type === 'p') break; first = { sq: s, type: q.type }; continue; }
      if (q.type === 'k' || (VAL[q.type] > VAL[first.type] && VAL[q.type] > VAL[me.type])) { const v = VAL[q.type] + VAL[first.type]; if (!best || v > best.v) best = { pinned: first.sq, behind: s, v }; }
      break;
    }
  });
  return best;
}
/* A piece that is attacked and has nowhere to go: every square it could move to is covered too. by: who takes it on each square */
function findTrap(ch, sq) {
  const me = ch.get(sq), us = me.color, foe = us === 'w' ? 'b' : 'w'; if (ch.isCheck() || me.type === 'k') return null; let best = null;
  const taker = (c, s, v) => { const a = c.attackers(s, us).filter(q => c.get(q).type !== 'k' || !c.attackers(s, foe).length).sort((p, q) => (q === sq) - (p === sq) || VAL[c.get(p).type] - VAL[c.get(q).type]); return a.find(q => VAL[c.get(q).type] <= v || !c.attackers(s, foe).length) || null; };   // a trade counts, a bad one does not
  for (const t of attacksFrom(ch, sq)) {
    const v = VAL[t.type]; if (t.type === 'k' || v < 3 || v < (best?.v || 0) || taker(ch, t.sq, v) == null) continue; const all = ch.moves({ square: t.sq, verbose: true }), runs = []; let out = false;
    for (const m of all) { if (/[+#]/.test(m.san) || (m.captured ? VAL[m.captured] : 0) > v) { out = true; break; } ch.move(m); const by = taker(ch, m.to, v); ch.undo(); if (!by) { out = true; break; } if (!m.captured) runs.push({ sq: m.to, by }); }
    if (!out && runs.length) { const [x, y] = sqC(t.sq), d = q => { const c = sqC(q.sq); return hypot(c[0] - x, c[1] - y); }; best = { sq: t.sq, v, runs: runs.sort((p, q) => d(p) - d(q)) }; }
  }
  return best;
}
/* Squares round a checked king that it cannot use, clockwise, each with the piece that guards it */
function closedSquares(fen, king, by) {
  const c = new Chess(fen), x = FILES.indexOf(king[0]), y = +king[1] - 1, me = by === 'w' ? 'b' : 'w', legal = new Set(c.moves({ square: king, verbose: true }).map(m => m.to)); c.remove(king);
  return [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([a, b]) => sqN(x + a, y + b)).filter(s => s && !legal.has(s) && c.get(s)?.color !== me)
    .map(s => ({ sq: s, by: c.attackers(s, by)[0] || null, free: !c.get(s) })).filter(q => q.by);
}
/* A king shut in by its own side, mated by a knight alone */
function wallsOf(ch, king, src) { const me = ch.get(king).color, x = FILES.indexOf(king[0]), y = +king[1] - 1, near = JUMPS.k.map(([a, b]) => sqN(x + a, y + b)).filter(Boolean), own = near.filter(s => ch.get(s)?.color === me); return { walls: own, smother: src.length === 1 && ch.get(src[0]).type === 'n' && own.length === near.length }; }
/* The move that threw it away: it lets in a forced mate in one or two that another move would have stopped */
function mateSoon(ch, depth) {
  const all = ch.moves({ verbose: true }), checks = all.filter(m => /[+#]/.test(m.san)); if (checks.some(m => m.san.endsWith('#'))) return true; if (depth < 2) return false;
  return checks.some(m => { ch.move(m); const r = ch.moves({ verbose: true }), ok = r.length < 9 && r.every(q => { ch.move(q); const v = mateSoon(ch, 1); ch.undo(); return v; }); ch.undo(); return ok; });
}
function blunderOf(g) {                                              // worked out once per game
  if (g.slip !== undefined) return g.slip; g.slip = null; const n = g.real - 1; if (!g.plies[n].mate) return null;
  for (const i of [n - 3, n - 1]) { const p = g.plies[i], d = i === n - 1 ? 1 : 2; if (!p || !mateSoon(new Chess(p.after), d)) continue; const c = new Chess(p.before); if (c.moves({ verbose: true }).some(m => { c.move(m); const lost = c.isGameOver() || mateSoon(c, d); c.undo(); return !lost; })) { g.slip = i; break; } }
  return g.slip;
}
function readPgn(text, line) {
  const ch = new Chess(); let ok = false;
  const src = (text || '').trim(); if (!src) throw Error('기보를 붙여넣어 주세요.');
  try { ch.loadPgn(src); ok = ch.history().length > 0; } catch (e) { }
  if (!ok) {                                                       // bare or messy move lists
    ch.reset();
    let s = src.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' '), prev;
    do { prev = s; s = s.replace(/\([^()]*\)/g, ' '); } while (s !== prev);
    const list = s.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').split(/\s+/).filter(Boolean);
    for (const m of list) { try { ch.move(m.replace(/[!?]+$/, '')); } catch (e) { throw Error(`"${m}" 수를 읽을 수 없습니다. 그 앞까지의 기보를 확인해 주세요.`); } }
  }
  const real = ch.history().length; for (const q of line || []) ch.move({ from: q.slice(0, 2), to: q.slice(2, 4), promotion: q[4] });
  const h = ch.history({ verbose: true }); if (!h.length) throw Error('수를 찾지 못했습니다. 기보 형식을 확인해 주세요.');
  const heads = ch.getHeaders ? ch.getHeaders() : {};
  const plies = h.map((m, i) => {
    const a = new Chess(m.after), foe = m.color === 'w' ? 'b' : 'w', chk = a.isCheck(), nx = h[i + 1];
    const king = a.findPiece({ type: 'k', color: foe })[0];
    const gain = m.captured ? VAL[m.captured] : 0, lost = nx && nx.to === m.to && nx.captured ? VAL[nx.captured] : 0;
    const nn = h[i + 2], back = nn && nn.to === m.to && nn.captured ? VAL[nn.captured] : 0;
    return {
      i, san: m.san, color: m.color, from: m.from, to: m.to, type: m.piece, captured: m.captured || null, promo: m.promotion || null,
      ep: m.flags.includes('e'), castle: m.flags.includes('k') ? 'k' : m.flags.includes('q') ? 'q' : null, before: m.before, after: m.after,
      check: chk, mate: a.isCheckmate(), king, src: chk ? a.attackers(king, m.color) : [], ...(a.isCheckmate() ? wallsOf(a, king, a.attackers(king, m.color)) : null), closed: chk ? closedSquares(m.after, king, m.color) : [], flight: nx && nx.piece === 'k' ? nx.to : null, exits: chk ? a.moves({ square: king }).length : 0, exitSq: chk ? a.moves({ square: king, verbose: true }).map(q => q.to) : [],
      fork: findFork(a, m.to), pin: findPin(a, m.to), trap: findTrap(a, m.to), swap: !!m.captured && VAL[m.captured] >= 3 && [h[i - 1], nx].some(q => q && q.captured && q.to === m.to && VAL[q.captured] === VAL[m.captured]), offer: (nx?.captured ? VAL[nx.captured] : 0) - gain - (nn?.captured ? VAL[nn.captured] : 0), sac: m.piece !== 'p' && lost - gain - back >= 2 ? lost - gain : 0, sacType: m.promotion || m.piece
    };
  });
  const end = src.match(/(1-0|0-1|1\/2-1\/2)\s*$/)?.[1] || heads.Result;
  plies.forEach(p => { p.more = p.i >= real; }); return { plies, real, won: end === '1-0' ? 'w' : end === '0-1' ? 'b' : null, white: heads.White && heads.White !== '?' ? heads.White : '백', black: heads.Black && heads.Black !== '?' ? heads.Black : '흑' };
}
/* A bigger piece is left to be taken while another one moves: the queen stays where she is, and that is the sacrifice */
const leaves = p => p.offer >= 5 && p.sac < 2 && p.type !== 'k' && !p.mate;
/* Suggest which moves to show and how to stage each one */
function suggestRange(g) {
  const n = g.real, shot = g.plies.find(p => isAlien(p)); if (shot) return [shot.i, n - 1];   // the Alien Gambit is told from the sacrifice on
  const big = g.plies.filter(p => g.won && p.color !== g.won ? p.promo && n - p.i <= 14 : (g.won && !p.more && leaves(p) && n - p.i <= 20) || (p.sac >= 2 && n - p.i <= (p.sac >= 4 ? 18 : 12)) || (p.promo && n - p.i <= 14));
  const start = big.length ? big[0].i : Math.max(0, n - 10);
  return [start, n - 1];
}
function heroOf(g, a, b) {
  const s = g.plies.slice(a, b + 1), top = [...s].filter(p => p.sac).sort((x, y) => y.sac - x.sac)[0];
  if (s.at(-1)?.mate) return s.at(-1).color; const shot = s.find(p => isAlien(p)); if (shot) return shot.color;
  if (g.won && b >= g.real - 1) return g.won; return top ? top.color : s.at(-1)?.color || 'w';
}
const revealed = p => p.src.filter(q => q !== p.to);                 // pieces that give check without having moved
function suggestCards(g, a, b, marks, threats) {
  const s = g.plies.slice(a, b + 1), hero = heroOf(g, a, b), cards = {};
  const launches = s.filter(p => p.sac >= 2 && !['?', '??'].includes(marks?.[p.i])).sort((x, y) => y.sac - x.sac || x.i - y.i).slice(0, 2);
  if (marks && launches.length < 2) s.filter(p => p.color === hero && leaves(p) && marks[p.i] === '!!').sort((x, y) => y.offer - x.offer || x.i - y.i).slice(0, 1).forEach(p => launches.push(p));
  launches.forEach(p => cards[p.i] = 'launch');
  let shown = 0;
  s.forEach(p => { if (cards[p.i] || p.mate || shown > 3) return; if (p.fork) { cards[p.i] = 'fork'; shown++; } else if (p.pin) { cards[p.i] = 'pin'; shown++; } });
  // a check is one quick strike, unless the king is really being chased across the board
  s.forEach(p => { if (isAlien(p)) cards[p.i] = 'alien'; });
  const all = s.filter(p => p.check && !p.mate && p.color === hero), checks = all.filter(p => !cards[p.i] && p.closed.length), k0 = all[0] && sqC(all[0].king), k1 = all.length && sqC(all.at(-1).king);
  const chase = all.length >= 4 && hypot(k1[0] - k0[0], k1[1] - k0[1]) >= 4, ring = [...checks].reverse().find(p => p.exits === 1 && p.closed.length >= 4);
  if (chase) checks.forEach(p => { cards[p.i] = 'flee'; }); if (ring) cards[ring.i] = 'ring';
  all.forEach(p => { if (p.src.length > 1 && cards[p.i] !== 'launch' && !chase) cards[p.i] = 'double'; });
  s.forEach(p => { if (p.mate) cards[p.i] = p.smother ? 'smother' : revealed(p).length ? 'reveal' : 'mate'; if (p.promo) cards[p.i] = 'promo'; const q = g.plies[p.i - 1]; if (p.captured === 'q' && p.color === hero && !p.swap && !cards[p.i] && !(q?.captured === 'q' && q.to === p.to)) cards[p.i] = 'grab'; });
  if (marks) s.filter(p => p.color === hero && p.trap && p.type !== 'k' && ['!', '!!'].includes(marks[p.i]) && (!cards[p.i] || cards[p.i] === 'fork' || cards[p.i] === 'pin')).forEach(p => { cards[p.i] = 'trap'; });   // only when the trap is the point of the move
  if (threats) s.filter(p => p.color === hero && threats[p.i] && (!cards[p.i] || cards[p.i] === 'fork' || cards[p.i] === 'pin')).slice(-3).forEach(p => { cards[p.i] = 'threat'; });
  const near = threats && s.filter(p => p.color !== hero && threats[p.i]?.length > 1 && threats[p.i].some(q => q.from === p.to) && !cards[p.i] && p.i < b).at(-1); if (near) cards[near.i] = 'threat';   // the last move of the other side that sets up a mate
  if (near) { const q = g.plies[near.i + 1]; if (q && q.i <= b && !q.more && q.check && !q.mate && q.type !== 'k' && !['?!', '?', '??'].includes(marks?.[q.i]) && [undefined, 'fork', 'pin', 'flee', 'ring', 'double'].includes(cards[q.i])) cards[q.i] = 'launch'; }   // and the check that answers it in time
  const slip = marks ? s.filter(p => p.color !== hero && marks[p.i] === '??' && p.i > a && p.i < b).at(-1)?.i : blunderOf(g); if (slip != null && slip > a && slip < b && (!cards[slip] || cards[slip] === 'fork' || cards[slip] === 'pin')) cards[slip] = 'blunder';
  s.forEach(p => { if (p.more && !p.mate && !p.promo) delete cards[p.i]; }); const z = s.at(-1); if (z.more && !z.mate && z.captured && z.captured !== 'p' && z.type !== 'k' && !z.promo) cards[z.i] = VAL[z.captured] >= 5 ? 'grab' : 'launch';   // the moves after a resignation run quickly to their one point
  return thinCards(g, a, b, hero, cards, marks);
}
