/* ---------- 1d. After the resignation: the moves that would have followed ---------- */
/* st.line holds them as from-to pairs. They are added behind the game's own moves; game.real is where those end */
const resigned = g => { const z = g.plies[g.real - 1]; return !!z && !z.mate && g.won === z.color; };
const plays = g => resigned(g) && !st.line && st.range[1] === g.real - 1 && !g.plies.some(isAlien) && !SAMPLES.includes(st.pgn);   // added by itself, except where the ending is already set
/* The engine plays both sides on: to mate if there is one, else to the first piece won for good, else to the best it gets in a few moves */
async function foresee(g) {
  const look = await openEngine(), z = g.plies[g.real - 1], c = new Chess(z.after), line = [], win = z.color, sum = () => c.board().flat().reduce((s, q) => s + (q && q.type !== 'k' ? VAL[q.type] * (q.color === win ? 1 : -1) : 0), 0), base = sum(), got = []; await look.fresh(); let far = 10;
  while (line.length < far) {
    const e = await look(c.fen(), line.length ? 500000 : DEEP), s = e[0]; if (!e[1] || e[1] === '(none)') break;
    if (typeof s === 'string') { const n = +s.replace(/\D/g, ''), ours = (c.turn() === win) === (s[1] !== '-'); if (ours && n <= 8) far = max(far, min(20, line.length + 2 * n + 1)); }
    const m = c.move({ from: e[1].slice(0, 2), to: e[1].slice(2, 4), promotion: e[1][4] }); line.push(e[1]); got.push({ ours: m.color === win, to: m.to, took: m.captured || m.promotion, gain: sum() - base }); if (c.isCheckmate()) return c.turn() === win ? [] : line; if (c.isGameOver()) break;
  }
  const kept = i => got[i].ours && !(got[i + 1]?.took && got[i + 1].to === got[i].to), ends = got.map((_, i) => i).filter(i => i < 10 && kept(i)), won = ends.find(i => got[i].took && got[i].gain >= 3); if (won != null) return line.slice(0, won + 1);
  const best = ends.filter(i => got[i].gain > 0).sort((p, q) => got[q].gain - got[p].gain || p - q)[0] ?? ends.filter(i => i <= 5).at(-1); return best == null ? [] : line.slice(0, best + 1);
}
async function lineOf(g, pgn) {                                       // kept with the evaluations of the game
  if (evals.pgn !== pgn) { const kept = await store('readonly', s => s.get('eval:' + markOf(pgn))).catch(() => null); if (st.pgn !== pgn) return null; evals = { pgn, E: kept || {} }; }
  if (!evals.E.line) { gradeNote = '기권 뒤 수순 찾는 중'; $('sum').textContent = sumText(); const l = await foresee(g).finally(() => { gradeNote = ''; }); if (st.pgn !== pgn) return null; evals.E.line = l; store('readwrite', s => s.put(evals.E, 'eval:' + markOf(pgn))).catch(() => { }); } return evals.E.line;
}
function putLine(l) {
  if (l && l.length) { st.line = l; game = readPgn(st.pgn, l); st.range[1] = game.plies.length - 1; } else { st.line = null; game = readPgn(st.pgn); st.range[1] = min(st.range[1], game.real - 1); for (const i of Object.keys(st.moves)) if (+i >= game.real) delete st.moves[i]; if (sel >= game.real) sel = game.real - 1; }
}
/* What would have been looks a little colder than what was */
const dreamAt = (sc, t) => sc.turn == null ? 0 : clamp((t - sc.turn) / .3) * (sc.seam ? 1 - clamp((t - sc.seam.a) / (.5 * (sc.end - sc.seam.a))) : 1);
