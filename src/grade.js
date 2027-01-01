/* ---------- 1b. Grades: Stockfish looks at every position on show, and each move gets a mark ---------- */
/* marks: book, !!, !, best, good, ?!, ?, ?? . A move with no choice gets none. */
const MARK = { book: '책 수', '!!': '탁월한 수', '!': '훌륭한 수', best: '최선', good: '좋은 수', '?!': '부정확한 수', '?': '실수', '??': '블런더', alien: '에일리언' }, LOUD = ['alien', '!!', '!', '?', '??'];
const markOf = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, spot = fen => markOf(fen.split(' ').slice(0, 4).join(' '));   // same as tools/make-book.cjs
const BOOK = new Set(new Uint32Array(bytesOf0(ASSET.book)));
function bytesOf0(b64) { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
/* Known openings, also when the moves come in another order and are back in the book a few moves later */
const bookLen = g => { if (g.book == null) { g.book = 0; if (g.plies[0].before.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w')) for (let i = 0; i < g.plies.length && i - g.book < 5; i++) if (BOOK.has(spot(g.plies[i].after))) g.book = i + 1; } return g.book; };
/* An evaluation is [score of the best line, best move, score of the second line or null, legal moves], seen by the side to move; a score is centipawns or 'm5' / 'm-5' */
const chance = s => typeof s === 'string' ? s[1] === '-' ? 0 : 1 : 1 / (1 + Math.exp(-.00368208 * s));   // expected result, lichess' curve
const flipped = s => typeof s === 'string' ? s === 'm0' ? 'm1' : s[1] === '-' ? 'm' + s.slice(2) : 'm-' + s.slice(1) : -s;
function gradeOf(g, i, E) {
  if (i >= g.real) return null; if (i < bookLen(g)) return 'book'; const p = g.plies[i], a = E[i], b = E[i + 1]; if (!a || !b) return null; if (a[3] === 1) return null;
  const was = a[0], now = p.mate ? 'm1' : flipped(b[0]), top = p.from + p.to + (p.promo || '') === a[1] || p.mate, loss = top ? 0 : max(0, chance(was) - chance(now)), cp = s => typeof s === 'string' ? s[1] === '-' ? -1e4 : 1e4 : s;
  let k = top || loss < .008 ? 'best' : loss < .05 ? 'good' : loss < .1 ? '?!' : loss < .2 ? '?' : '??';
  if (!top && cp(was) > -1e4 && cp(now) === -1e4) k = was < -999 ? '?!' : was < -700 && now !== 'm-1' ? '?' : '??';   // walked into a mate
  if (!top && cp(was) === 1e4 && cp(now) < 1e4) k = +was.slice(1) > 5 && now >= 600 ? 'good' : now > 999 ? '?!' : now > 700 ? '?' : '??';        // let a mate go; a long one hardly counts while the game stays won
  if ((k === 'best' || k === 'good') && loss < .03 && !p.mate) {
    const q = g.plies[i - 1], again = q && q.captured && q.to === p.to; if ((max(p.offer, p.sac) >= 2 || under(p)) && max(chance(now), top ? chance(was) : 0) >= .45) return '!!';
    if (k === 'best' && !again && a[2] != null && chance(was) - chance(a[2]) >= .12 && chance(was) > .3) return '!';
  } return k;
}
const gradesOf = (g, E) => { const r = {}; g.plies.forEach((p, i) => { const k = gradeOf(g, i, E); if (k) r[i] = k; }); return r; };
/* A threat: if the same side could move once more, it would mate or win a lot. Up to two arrows, from the pieces that aim at the spot */
const passed = fen => { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); };
function threatOf(g, i, E) {
  const t = E['t' + i], b = E[i + 1], p = g.plies[i]; if (!t || !b || !t[1] || p.check) return null; const now = flipped(b[0]), mate = s => typeof s === 'string' && s[1] !== '-' && +s.slice(1) <= 4, cp = s => typeof s === 'string' ? s[1] === '-' ? -3000 : 3000 : s;
  const c = new Chess(p.after), big = (s, u) => s != null && u && !mate(now) && (mate(s) || (cp(s) - cp(now) >= 450 && !!c.get(u.slice(2, 4)))); if (!big(t[0], t[1])) return null;
  const from = t[1].slice(0, 2), to = t[1].slice(2, 4), out = [{ from, to }], help = c.attackers(to, p.color).filter(s => s !== from && c.get(s).type !== 'k').sort((a, b) => (b === p.to) - (a === p.to) || VAL[c.get(b).type] - VAL[c.get(a).type])[0];
  if (help) out.push({ from: help, to }); else if (big(t[2], t[4]) && t[4].slice(2, 4) !== to) out.push({ from: t[4].slice(0, 2), to: t[4].slice(2, 4) }); return out;
}
/* The other side is one move from mate: no engine is needed to see it. The second arrow is the piece that holds the mating square, also from behind in a battery */
function mateThreat(p) {
  if (p.check || p.mate || p.more) return null; let c; try { c = new Chess(passed(p.after)); } catch (e) { return null; } if (c.turn() !== p.color || c.isCheck()) return null; const out = [];
  for (const m of c.moves({ verbose: true })) { if (!m.san.endsWith('#')) continue; const d = new Chess(c.fen()); d.remove(m.from); const help = d.attackers(m.to, p.color).filter(s => d.get(s).type !== 'k').sort((a, b) => VAL[d.get(b).type] - VAL[d.get(a).type])[0]; out.push([{ from: m.from, to: m.to }, ...(help ? [{ from: help, to: m.to }] : [])]); }
  return out.sort((a, b) => b.length - a.length)[0] || null;
}
const threatsOf = (g, E) => { const r = {}, hero = st.hero === 'auto' ? heroOf(g, ...st.range) : st.hero; g.plies.forEach((p, i) => { const k = p.more ? null : p.color === hero ? E['t' + i] && threatOf(g, i, E) : i >= st.range[0] && i <= st.range[1] && mateThreat(p); if (k) r[i] = k; }); return r; }, threatsNow = () => evals.pgn === st.pgn ? threatsOf(game, evals.E) : null;
/* The engine runs in its own thread and is loaded the first time it is needed */
let engine = null; const DEEP = 1500000;
function openEngine() {
  return engine = engine || (async () => {
    const w = new Worker(new URL('./lib/stockfish/stockfish-19-lite-single.js', document.baseURI)); let hear = null, fail = null; w.onmessage = e => hear && hear(String(e.data)); w.onerror = () => fail && fail(Error('engine'));
    const say = (msg, end, each) => new Promise((ok, no) => { const t = setTimeout(() => no(Error('engine')), 30000); fail = no; hear = s => { if (each) each(s); if (s.startsWith(end)) { clearTimeout(t); ok(s); } }; w.postMessage(msg); });
    await say('uci', 'uciok'); w.postMessage('setoption name MultiPV value 2'); w.postMessage('setoption name Hash value 32'); await say('isready', 'readyok');
    const look = async (fen, nodes = 260000) => {
      const line = {}; w.postMessage('position fen ' + fen); const n = new Chess(fen).moves().length, end = await say('go nodes ' + nodes, 'bestmove', s => { const m = s.match(/ multipv (\d) score (cp|mate) (-?\d+) .*? pv (\S+)/); if (m && !/bound/.test(s)) line[m[1]] = [m[2] === 'cp' ? +m[3] : 'm' + m[3], m[4]]; });
      return [line[1] ? line[1][0] : 0, end.split(' ')[1], line[2] ? line[2][0] : null, n, line[2] ? line[2][1] : null];
    };
    look.fresh = () => { w.postMessage('ucinewgame'); return say('isready', 'readyok'); }; return look;   // what it learnt from another game would change the marks
  })().catch(e => { engine = null; throw e; });
}
/* Evaluations of the game on screen. They depend only on the moves, so they are kept apart from the edit, under eval:hash of the PGN */
let evals = { pgn: null, E: {} }, grading = null, gradeNote = '';
const shownFrom = () => max(0, st.range[0] - (sc ? sc.op.n : st.rush || 0)), missing = () => { const r = []; for (let i = max(shownFrom(), min(bookLen(game), st.range[1])); i <= min(st.range[1], game.real - 1) + 1; i++) if (!evals.E[i]) r.push(i); const hero = st.hero === 'auto' ? heroOf(game, ...st.range) : st.hero; for (let i = st.range[0]; i <= min(st.range[1], game.real - 1); i++) { const p = game.plies[i]; if (p.color === hero && !p.check && i < st.range[1] && !evals.E['t' + i]) r.push('t' + i); if (p.color === hero && !p.check && !evals.E[i + 1] && !r.includes(i + 1)) r.push(i + 1); } return r; };
const gradesNow = () => st.marks && st.marks !== 'none' && evals.pgn === st.pgn ? gradesOf(game, evals.E) : null;
async function gradeGame() {
  if (!st.marks || st.marks === 'none') return; if (grading) return grading; const pgn = st.pgn, g = game;
  grading = (async () => {
    if (evals.pgn !== pgn) { const kept = await store('readonly', s => s.get('eval:' + markOf(pgn))).catch(() => null); if (st.pgn !== pgn) return; evals = { pgn, E: kept || {} }; }
    let todo = missing(), n = 0; if (todo.length) {
      await (await openEngine()).fresh();
      const N = todo.length, look = async key => { const nul = typeof key === 'string', i = nul ? +key.slice(1) : key; if (nul) return (await openEngine())(passed(g.plies[i].after)); const p = g.plies[i], fen = p ? p.before : g.plies[i - 1].after, c = new Chess(fen), over = c.isGameOver(); return over ? [c.isCheckmate() ? 'm-0' : 0, null, null, 0] : (await openEngine())(fen); };
      while (todo.length) { gradeNote = `수 평가 중 ${n + 1}/${max(N, n + todo.length)}`; $('sum').textContent = sumText(); evals.E[todo[0]] = await look(todo[0]); n++; if (st.pgn !== pgn || st.marks === 'none') return; todo = missing(); }
    }
    // a bad mark is only given after a second, much deeper look at the positions before and after the move
    const doubt = () => { for (let i = max(shownFrom(), bookLen(g)); i <= min(st.range[1], g.real - 1); i++) if (['?', '??'].includes(gradeOf(g, i, evals.E))) for (const k of [i, i + 1]) if (evals.E[k][5] !== 1) return k; return null; };
    let k = doubt(); if (k != null || n) { let c = 0; while (k != null && c < 40) { gradeNote = `나쁜 수 다시 확인 중 ${++c}`; $('sum').textContent = sumText(); const p = g.plies[k], q = new Chess(p ? p.before : g.plies[k - 1].after), e = q.isGameOver() ? evals.E[k] : await (await openEngine())(q.fen(), DEEP); evals.E[k] = [e[0], e[1], e[2], e[3], e[4] ?? null, 1]; if (st.pgn !== pgn || st.marks === 'none') return; k = doubt(); }
      store('readwrite', s => s.put(evals.E, 'eval:' + markOf(pgn))).catch(() => { });
    } gradeNote = ''; if (laid === layout() && plays(g)) await lineOf(g, pgn); if (st.pgn === pgn) graded();
  })().catch(() => { gradeNote = '수 평가를 쓸 수 없음'; }).finally(() => { grading = null; $('sum').textContent = sumText(); if (st.pgn !== pgn) gradeGame(); }); return grading;
}
let laid = null; const layout = () => JSON.stringify([st.pgn, st.range, st.moves, st.align, st.rush]);   // how the moves were laid out when the game was loaded
function graded() {                                             // marks appear; an edit nobody has touched yet is staged again with what the engine found
  const wk = workNow(), before = layout(), kept = wk?.fresh; if (job) return;
  if (laid === before) { if (evals.E.line?.length && plays(game)) putLine(evals.E.line); assign(true); autoTime(true); laid = null; if (layout() !== before) { done(); if (wk) wk.fresh = kept; return; } } build(); draw();
}
const evalText = i => { const a = evals.E[i + 1], p = game.plies[i]; if (p.mate) return '메이트'; if (!a) return ''; const s = p.color === 'w' ? flipped(a[0]) : a[0]; return typeof s === 'string' ? `${s[1] === '-' ? '흑' : '백'} ${s.replace(/\D/g, '')}수 메이트` : (s > 0 ? '+' : s < 0 ? '−' : '') + (abs(s) / 100).toFixed(1); };
const bestText = i => { const a = evals.E[i], p = game.plies[i]; if (!a || !a[1] || a[1] === p.from + p.to + (p.promo || '')) return ''; try { return new Chess(p.before).move({ from: a[1].slice(0, 2), to: a[1].slice(2, 4), promotion: a[1][4] }).san; } catch (e) { return ''; } };
/* The mark itself: a coloured disc with a sign drawn on it */
const MCOL = { '!!': [34, 201, 189], '!': [92, 139, 190], best: [124, 178, 74], good: [96, 142, 88], book: [168, 126, 92], '?!': [235, 184, 62], '?': [236, 140, 70], '??': [202, 38, 32], alien: [34, 201, 189], flag: [74, 80, 88] };   // flag: a king that has resigned
function drawMark(c, G, code, X, Y, r, al = 1, glow = .12) {
  const col = MCOL[code]; if (!col || r <= 1 || al <= .01) return; const disc = (g, y, q, f) => { g.fillStyle = f; g.beginPath(); g.arc(X, y, q, 0, 7); g.fill(); };
  disc(G, Y, r * 1.15, `rgba(0,0,0,${al})`); disc(G, Y, r * 1.4, css(col, glow * al)); if (code === 'alien') disc(G, Y, r * 1.12, `rgba(0,0,0,${al})`); c.save(); c.globalAlpha = al; disc(c, Y + r * .08, r * 1.07, 'rgba(0,0,0,.35)'); disc(c, Y, r, css(col)); c.lineWidth = r * .13; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.translate(X, Y); c.scale(r, r);
  if (code === 'alien') { c.beginPath(); c.arc(0, 0, .98, 0, 7); c.fillStyle = '#000'; c.fill(); if (IMG.alien) { c.save(); c.clip(); c.drawImage(IMG.alien, -.91, -.9, 1.82, 1.82); c.restore(); } c.lineWidth = .1; c.strokeStyle = css(COL.mint); c.stroke(); }
  else if (code === 'flag') { c.lineWidth = .13; c.lineCap = 'round'; c.beginPath(); c.moveTo(-.36, -.56); c.lineTo(-.36, .58); c.stroke(); c.beginPath(); c.moveTo(-.34, -.54); c.bezierCurveTo(-.08, -.74, .14, -.34, .5, -.52); c.lineTo(.5, .02); c.bezierCurveTo(.14, .2, -.08, -.2, -.34, .02); c.closePath(); c.fill(); }
  else if (code === 'best') { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? .27 : .62; c.lineTo(q * cos(a), q * sin(a)); } c.closePath(); c.fill(); }
  else if (code === 'good') { c.beginPath(); c.moveTo(-.38, .04); c.lineTo(-.1, .32); c.lineTo(.42, -.3); c.lineWidth = .2; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
  else if (code === 'book') { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .05, -.3); c.quadraticCurveTo(s * .3, -.46, s * .58, -.34); c.lineTo(s * .58, .3); c.quadraticCurveTo(s * .3, .18, s * .05, .36); c.closePath(); c.fill(); } }
  else { const fs = code.length > 1 ? 1.14 : 1.36; c.font = `900 ${fs}px Inter,Arial,sans-serif`; c.textAlign = 'center'; c.fillText(code, 0, fs * .36); }
  c.restore();
}
