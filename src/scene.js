/* ---------- 2. Scene: turn moves + beats into a timed plan ---------- */
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ss = x => (x = clamp(x), x * x * x * (x * (6 * x - 15) + 10));
const eout = (x, p = 3) => 1 - Math.pow(1 - clamp(x), p), back = (x, c = 1.9) => (x = clamp(x), 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2);
const { sin, cos, PI, exp, hypot, max, min, abs, floor } = Math, dcos = (w, t, f) => exp(-w * t) * cos(f * t);

const FACES = {
  sleep: { n: '잠', o: 0, ps: 1, es: 1, br: 0, mo: 0, bub: 1 }, calm: { n: '평온', ps: .95, es: 1, br: .05, mo: 0, sm: .35 },
  surprise: { n: '놀람', ps: .72, es: 1.25, br: .35, mo: .45, sw: 1 }, worry: { n: '불안', ps: .58, es: 1.14, br: .85, mo: .4, sw: 2 },
  fear: { n: '겁', ps: .4, es: 1.42, br: 1, mo: 1, sw: 3 }, smug: { n: '우쭐', o: .58, ps: .92, es: 1.16, br: -1, mo: 0, sm: 1 },
  pant: { n: '헐떡임', ps: .6, es: 1.1, br: 1, mo: .85, tg: 1, ld: .45, sw: 3 }, cry: { n: '눈물', ps: .55, es: 1.16, br: 1.2, mo: .6, tr: 1, ld: .25, sw: 2 },
  blank: { n: '멍함', ps: .13, es: 1.46, br: 1, mo: .25 }, ko: { n: '기절', ps: .5, es: 1.15, br: .6, mo: .7, tg: 1, xx: 1 }, cool: { n: '여유', ps: .8, es: .98, br: -.2, mo: 0, sm: .55, ld: .42 }
};
const FK = ['o', 'ps', 'es', 'br', 'mo', 'sw', 'ld', 'tr', 'tg', 'sm', 'xx', 'bub'];
const faceVec = n => { const f = FACES[n] || FACES.calm, r = {}; FK.forEach(k => r[k] = f[k] ?? (k === 'o' ? 1 : 0)); return r; };
const CARD = {
  move: { n: '기본', d: '박자에 맞춰 놓기' }, launch: { n: '희생 발사', d: '떠올랐다가 드롭에 내려찍기' },
  alien: { n: '에일리언', d: 'UFO가 기물을 끌어올렸다가 드롭에 쏘아 떨어뜨리기. 메이트하면 킹도 납치' },
  flee: { n: '도망 실패', d: '도망치려다 막혀 튕겨 나오기' }, ring: { n: '불의 고리', d: '갈 곳이 차례로 불타며 좁혀 오기' },
  reveal: { n: '공개 메이트', d: '비켜서면 뒤에서 광선이 관통' }, mate: { n: '메이트', d: '숨 멈춤 뒤 마지막 한 방, 킹 기절' },
  smother: { n: '스머더드 메이트', d: '자기 기물이 벽처럼 조여 오고 나이트가 뛰어넘어 끝내기' },
  blunder: { n: '블런더', d: '노래가 먹먹해지고 색이 빠지며 킹이 숨을 멈추기' },
  trap: { n: '갇힘', d: '공격받은 기물이 도망갈 칸마다 막히기' },
  promo: { n: '승격', d: '폰이 빛 속에서 변신. 퀸이 아니면 퀸인 척 속이기' },
  grab: { n: '사냥', d: '얼어붙은 큰 기물을 한 방에 잡기' },
  double: { n: '더블 체크', d: '한 기물이 쏘고, 뒤에 숨은 기물이 이어서 쏘기' },
  threat: { n: '위협', d: '노리는 기물마다 화살표가 꽂히기' },
  fork: { n: '포크', d: '두 기물을 한꺼번에 노리기' }, pin: { n: '핀', d: '뒤의 기물 때문에 못 움직임' }
};
const defaultBeats = (p, card, first, hero, prevCard, tries = 2, op = null, rise = 3) => {
  let b = p.color === hero ? 1.5 : 2.5;
  if (prevCard === 'fork' || prevCard === 'pin') b += 2; if (prevCard === 'threat') b += 1;
  if (prevCard === 'trap') b = max(b, tries); if (prevCard === 'flee') b = max(b, 1.5 + .5 * tries); if (prevCard === 'ring') b = max(b, 3); if (prevCard === 'double') b = max(b, 3.5); if (led(card)) b = max(b, card === 'smother' ? 5 : 3.5); if (prevCard === 'blunder') b = max(b, led(card) ? card === 'smother' ? 5 : 4 : 2);
  if (first) b = op.any ? openBeats(op, card, rise) : air(card) ? 8 : 4; else if (air(card)) b += rise + 1;
  return b;
};
/* Beats a resignation keeps before the moves run on: the flag comes up, and on it goes */
const flagGap = beat => clamp(Math.round(1.6 / beat), 3, 4);
/* A trapped piece tries up to three squares, one a beat, and then its own square is hit */
const TRAP = { look: 2, most: 3 }, trapRuns = m => m.trap ? m.trap.runs.slice(0, TRAP.most) : [], trapGap = m => TRAP.look + trapRuns(m).length + 2;
/* Two arrows at one square end side by side, each on its own side */
function spreadTips(q) {
  q.forEach(v => { v.tip = v.b; }); if (q.length < 2 || q[0].b + '' !== q[1].b + '') return q; const [u, v] = q.map(o => { const x = o.b[0] - o.a[0], y = o.b[1] - o.a[1], n = hypot(x, y); return [x / n, y / n]; }), c = u[0] * v[1] - u[1] * v[0]; if (u[0] * v[0] + u[1] * v[1] < .3) return q;
  if (abs(c) < .01) { q.forEach((o, i) => { const d = [u, v][i]; o.row = 1; o.tip = [o.b[0] + d[0] * .42, o.b[1] + d[1] * .42]; }); return q; }   // one behind the other: both arrows go on across the square
  const m = [u[0] + v[0], u[1] + v[1]], n = hypot(...m), s = (c > 0 ? 1 : -1) * .15; q[0].tip = [q[0].b[0] - m[1] / n * s, q[0].b[1] + m[0] / n * s]; q[1].tip = [q[1].b[0] + m[1] / n * s, q[1].b[1] - m[0] / n * s]; return q;
}
/* Which closed squares the king runs at: empty ones first, each in a new direction */
function tryOrder(m, n) {
  const k = sqC(m.king), ang = q => { const c = sqC(q.sq); return Math.atan2(c[1] - k[1], c[0] - k[0]); }, far = q => min(...m.src.map(s => { const a = sqC(s), c = sqC(q.sq); return hypot(a[0] - c[0], a[1] - c[1]); })), out = [], left = [...m.closed].sort((a, b) => b.free - a.free || far(b) - far(a));
  while (left.length && out.length < n) { const sc = q => (q.free ? 1.2 : 0) + (out.length ? min(...out.map(o => abs(Math.atan2(sin(ang(q) - ang(o)), cos(ang(q) - ang(o)))))) : far(q) * .1); left.sort((a, b) => sc(b) - sc(a)); out.push(left.shift()); }
  return out;
}
function buildScene(g, S) {
  const [a, b] = S.range, hero = S.hero === 'auto' ? heroOf(g, a, b) : S.hero, foe = hero === 'w' ? 'b' : 'w', beat = 60 / S.bpm;
  const op = openOf(S, a), o0 = S.moves[a] || {}, c0 = o0.card || 'move', rise0 = riseOf(g.plies[a], o0), lo0 = op.any ? openMin(op, c0, rise0) : 0, hit0 = max(lo0, air(c0) ? rise0 + 1.5 : .5, o0.beats ?? defaultBeats(g.plies[a], c0, true, hero, null, 2, op, rise0)) * beat;
  const rushEnd = op.any ? hit0 - openTail(c0, rise0) * beat : 0, before = op.any ? rushGaps(rushEnd / beat, op.n).length : 0;
  const start = new Chess(g.plies[a - before].before), P = [], at = {};
  start.board().flat().filter(Boolean).forEach(q => { at[q.square] = P.length; P.push({ id: P.length, color: q.color, type: q.type, sq: sqC(q.square), moves: [], cap: null, turn: [] }); });
  const K = { w: P.findIndex(p => p.type === 'k' && p.color === 'w'), b: P.findIndex(p => p.type === 'k' && p.color === 'b') };
  const rush = before ? planRush(g, a, P, at, op.n, 0, rushEnd, beat) : [];
  let T = 0, prevCard = null, prevTries = 2, before1 = null; const L = [];
  for (let i = a; i <= b; i++) {
    const m = g.plies[i], o = S.moves[i] || {}, card = o.card || 'move';
    const gap = i === g.real && i > a && resigned(g) ? flagGap(beat) : .5, beats = i === a ? hit0 / beat : max(air(card) ? riseOf(m, o) + 1.5 : .5, gap, o.beats ?? defaultBeats(m, card, false, hero, prevCard, prevTries, null, riseOf(m, o)));
    T += beats * beat; before1 = prevCard; prevCard = card; prevTries = card === 'trap' ? trapGap(m) : o.tries ?? 2;
    const k = L.length, mating = card === 'reveal' || card === 'mate' || card === 'smother', closing = mating || (card === 'promo' && m.mate), at0 = L.at(-1)?.h ?? 0, capSq = m.captured ? (m.ep ? m.to[0] + m.from[1] : m.to) : null, cap = capSq ? at[capSq] : null;
    if (cap != null) { P[cap].cap = k; delete at[capSq]; }
    const pid = at[m.from]; delete at[m.from]; at[m.to] = pid;
    const dur = air(card) || card === 'grab' ? .17 : mating ? .24 : min(.24, beats * beat * .8);
    P[pid].moves.push({ k, a: sqC(m.from), b: sqC(m.to), h: T, d: dur });
    if (m.promo) P[pid].turn.push({ t: T, type: m.promo });
    if (m.castle) { const r = m.from[1], [f, t] = m.castle === 'k' ? ['h' + r, 'f' + r] : ['a' + r, 'd' + r], q = at[f]; delete at[f]; at[t] = q; P[q].moves.push({ k, a: sqC(f), b: sqC(t), h: T + beat / 4, d: dur }); }
    const pt = s => ({ sq: sqC(s), pid: at[s] });
    const burn = q => ({ sq: sqC(q.sq), by: sqC(q.by) }), run = card === 'flee' ? tryOrder(m, o.tries ?? 2).map((q, j) => ({ ...burn(q), t: T + (1 + j * .5) * beat, run: 1 })) : [], caught = card === 'trap' && m.trap ? { pid: at[m.trap.sq], sq: sqC(m.trap.sq), runs: trapRuns(m).map((q, j) => ({ ...burn(q), t: T + (TRAP.look + j) * beat })), end: T + (TRAP.look + trapRuns(m).length) * beat } : null;
    const fire = card === 'ring' ? m.closed.map((q, j) => ({ ...burn(q), t: T + (.75 + j * .155) * beat })) : closing ? m.closed.map((q, j) => ({ ...burn(q), t: T + (.8 + j * .15) * beat })) : caught ? [...caught.runs, { sq: caught.sq, by: sqC(m.to), t: caught.end }] : run;
    const nx0 = g.plies[i + 1], bait = card === 'launch' && leaves(m) && nx0?.captured && nx0.to !== m.to && !nx0.ep && at[nx0.to] != null ? { pid: at[nx0.to], sq: sqC(nx0.to), by: sqC(nx0.from) } : null;   // what is left behind to be taken
    L.push({ fire, runs: run, trap: caught, bait, tries: o.tries ?? 2, flight: m.flight && m.check && fire.length && !m.mate ? { sq: sqC(m.flight), t: fire.at(-1).t + .4 * beat } : null, lead: led(card) ? max(at0 + (card === 'grab' ? .5 : .4) * beat, T - clamp(beats - (card === 'grab' ? .5 : before1 === 'blunder' ? 2 : 1.75), 1.75, 3.5) * beat) : null, grab: card === 'grab' && cap != null, strike: m.check && card === 'move' ? m.src.map(sqC) : null, dbl: card === 'double' && m.src.length > 1 ? [...m.src].sort((p, q) => (q === m.to) - (p === m.to)).map(pt) : null, kind: card === 'alien' ? 'a' : card === 'promo' ? 'p' : air(card) ? (STYLE[m.sacType] ? m.sacType : 'q') : null, form: card === 'alien' ? 'q' : STYLE[m.sacType] ? m.sacType : 'q', trick: card === 'promo' && under(m), call: T - callTime(m.sacType), style: card === 'alien' ? STYLE.a : styleOf(m), fall: m.mate ? (closing ? [2.1 * beat, 3 * beat] : [1.5 * beat, 2.5 * beat]) : null, beams: card === 'reveal' ? revealed(m).map(sqC) : null, k, m, o, card, beats, h: T, d: dur, pid, cap, from: sqC(m.from), to: sqC(m.to), check: m.check ? sqC(m.king) : null, src: m.src.map(sqC), kingPid: K[m.color === 'w' ? 'b' : 'w'],
      threat: card === 'threat' && S.threats?.[i] ? spreadTips(S.threats[i].map((q, j) => ({ a: sqC(q.from), b: sqC(q.to), pid: at[q.to], t: T + (.12 + j * .5) * beat }))) : null,
      fork: card === 'fork' && m.fork ? m.fork.map(pt) : null, pin: card === 'pin' && m.pin ? { a: pt(m.pin.pinned), b: pt(m.pin.behind) } : null,
      rise: air(card) ? riseOf(m, o) * beat : 0, eve: (i === a && op.any ? CALM : 1.5) * beat, height: o.height ?? (card === 'promo' ? 1.45 : styleOf(m).height), col: card === 'alien' ? 'teal' : o.color || (card === 'promo' ? 'gold' : styleOf(m).col), hit: card === 'alien' ? 'teal' : styleOf(m).hit, badge: o.badge ?? (card === 'alien' ? 'alien' : S.grades ? S.marks === 'key' && !LOUD.includes(S.grades[i]) ? '' : S.grades[i] || '' : card === 'launch' || (card === 'promo' && under(m)) ? '!!' : card === 'blunder' ? '??' : ''), walls: card === 'smother' ? m.walls.map(pt) : null, steps: card === 'smother' ? wallSteps(T, beat) : null, leap: card === 'smother' ? min(LEAP, .9 * beat) : .24, worth: VAL[m.sacType] });
  }
  L.forEach((x, i) => { const nx = L[i + 1]; if (x.card === 'blunder') x.cut = nx ? nx.h : x.h + 3 * beat; x.slow = slowKnots(x, x.o.slow ?? (S.slow ? .75 : 0), beat); });
  const slip = L.findIndex(x => x.card === 'blunder'), align = L.find(x => x.m.i === S.align) || L.find(x => air(x.card)) || (slip >= 0 && L[slip + 1]) || (L.at(-1).m.mate ? L.at(-1) : L.find(x => x.card !== 'move')) || L.at(-1);
  L.forEach((x, i) => { const nx = L[i + 1]; if (x.cut) x.full = !!nx && (!!nx.kind || nx.lead != null || nx === align) && nx.beats >= 1.5; });
  L.forEach((x, i) => { const y = L[i + 3]; if (x.cut && L[i + 1]?.m.swap && L[i + 2]?.m.swap && y && (y.kind || y.lead != null || y === align)) { x.full = false; x.mute = y.h; } });   // an even trade in between is nothing to shiver about: only the song stays low until the real answer
  L.forEach((x, i) => { const y = L[i + 1]; if (!x.threat || x.m.color !== foe || !y || !(y.kind || y === align)) return; const to = y.h - (y.rise || 0) - (y.kind ? y.eve : .5 * beat); if (to - x.h > 1.99 * beat) { x.brink = { a: x.h + beat, b: to, end: y.h, king: K[hero] }; x.mute = y.h; } });   // one move from being mated: everything stops until the answer comes
  L.forEach(x => { x.brill = x.o.brill != null ? !!x.o.brill : x === align && x.badge === '!!' && !!x.kind; });
  const z = L.at(-1), end1 = resigned(g) ? L.find(x => x.m.i === g.real - 1) : null, lost = !!end1 && (end1 === z || (!z.m.mate && z.m.color === g.won)); if (lost) { z.quit = kingSq(z.m.after, g.won === 'w' ? 'b' : 'w'); z.fall = [1.6 * beat, 2.6 * beat]; } if (end1) { end1.quit = kingSq(end1.m.after, g.won === 'w' ? 'b' : 'w'); if (end1 === z) end1.fall = [1.6 * beat, 2.6 * beat]; else end1.flag = beat; }   // the other side resigns: its king goes down, or only shows the flag when the moves run on
  const ufo = L.find(x => x.card === 'alien') || null; if (ufo && (z.m.mate || lost) && z.m.color === ufo.m.color) z.taken = {};
  const fin0 = T + (L.at(-1).taken ? 6.6 : L.at(-1).m.mate || lost ? 5.5 : 4) * beat, shown = photosOf(S), bars = shown.length ? 0 : S.dance || 0, ready = T + (L.at(-1).fall ? L.at(-1).fall[1] + beat : 3 * beat), party = bars ? align.h + Math.ceil((ready - align.h) / (4 * beat) - .02) * 4 * beat : 0, stop = bars ? party + bars * 4 * beat : fin0, seam = S.seam && !shown.length ? planSeam({ beat, align }, bars ? stop : T + (L.at(-1).taken ? 5.2 : L.at(-1).m.mate || lost ? 4.25 : 3) * beat) : null, end = seam ? seam.end : stop;
  if (L.at(-1).taken) L.at(-1).taken = takeSpan(T, beat, bars ? party : seam ? seam.a : end);
  const sc = { alien: ufo, P, L, K, op, rush, rushEnd: rush.length ? rushEnd : 0, hero, foe, beat, end, seam, stop: seam ? seam.a : end, party, bars, fin: bars ? party : seam ? seam.a : fin0, align, S, songAt: S.drop - align.h }; if (shown.length) { sc.outro = planOutro(sc, shown); sc.end = sc.stop = sc.outro.end; }
  planIdle(sc); sc.faces = { [foe]: victimFaces(sc), [hero]: heroFaces(sc) }; sc.keys = cameraKeys(sc); sc.waves = wavesOf(sc); sc.sounds = soundsOf(sc);
  if (party) planDance(sc);
  return sc;
}
/* Faces: the side under attack falls apart step by step, the other stays cool */
function victimFaces(sc) {
  const { L, beat, foe } = sc, F = [], first = L.find(x => x.m.color !== foe && (x.card !== 'move' || x.check)); let n = 0;
  F.push({ t: -9, f: first && first.h > 2 * beat && !sc.rush.length ? 'sleep' : 'calm' });
  L.forEach(x => {
    const own = x.m.color === foe, ov = x.o.face && x.o.face !== 'auto' ? x.o.face : null;
    if (x === first && L[x.k - 1]?.brink) F.push({ t: x.h - .2, f: 'surprise', look: x.pid, hop: 1 }); else if (x === first) { const w = x.trap ? max(.35, x.h - x.rise - .5 * beat) : air(x.card) ? max(.35, x.h - x.rise - (sc.op.any && !x.k ? x.eve : 3 * beat)) : max(.1, x.h - 1.5 * beat); F.push({ t: w, f: 'surprise', look: x.pid, hop: 1 }); if (air(x.card)) F.push({ t: x.h - x.rise, f: 'worry', look: x.pid }); }
    else if (air(x.card) && !L[x.k - 1]?.brink) F.push({ t: x.h - x.rise, f: n > 2 ? 'cry' : 'worry', look: x.pid });
    let f;
    if (!own) {
      if (x.check) n++;
      f = x.m.mate ? 'fear' : x.check ? (n >= 6 ? 'blank' : 'fear') : air(x.card) || x.fork || x.pin || x.threat ? 'fear' : n >= 4 ? 'pant' : n ? 'worry' : first && x.h < first.h ? null : 'calm';
    } else f = x.m.swap && L.some(q => q.trap && q.k < x.k) ? 'worry' : x.m.captured && VAL[x.m.captured] >= 5 ? 'smug' : n >= 5 ? 'blank' : n >= 2 ? 'pant' : n ? 'worry' : first && x.h < first.h ? null : 'calm';
    if (!own && x.grab && !ov) { F.push({ t: x.lead, f: 'surprise', look: x.cap }, { t: x.h, f: 'cry', look: x.pid }); if (!x.m.mate) f = null; }
    if (!own && x.trick && !ov) { F.push({ t: x.call, f: 'surprise', look: x.pid }, { t: x.h, f: 'blank', look: x.pid }); if (!x.m.mate) f = null; }
    if ((x.card === 'blunder' || x.brink) && !ov) f = 'smug';
    if (x.walls && !own && !ov) F.push({ t: x.lead, f: 'worry', look: null }, { t: x.steps[1], f: 'fear', look: x.pid });
    if (ov) f = ov; if (f) F.push({ t: x.h + (own ? -.06 : 0), f, look: own ? null : x.pid });
    if (own && x.m.captured && L[x.k - 1]?.card === 'alien' && !ov) { const nx = L[x.k + 1]; F.push({ t: x.h + .01, f: 'smug', look: null }); if (nx) F.push({ t: nx.h + .1, f: 'calm', look: nx.pid }); }   // it thinks it won a knight
    if (x.flag && !own) F.push({ t: x.h + x.flag, f: 'blank', look: null }); else if ((x.m.mate || x.quit) && !own && !ov) x.taken ? F.push({ t: x.taken.a - .9 * beat, f: 'surprise', look: null }, { t: x.taken.a + .1, f: 'fear', look: x.pid }, { t: x.taken.a + .9 * beat, f: 'cry' }) : F.push({ t: x.h + x.fall[1], f: 'ko' });
  });
  if (sc.seam) F.push({ t: sc.seam.a + .12, f: F[0].f, look: sc.rush[0]?.pid ?? null }); return F.sort((p, q) => p.t - q.t);
}
function heroFaces(sc) {
  const { L, beat, hero } = sc, F = [{ t: -9, f: sc.rush.length ? 'calm' : 'sleep' }], fx = L.find(x => x.m.color === hero && (x.card !== 'move' || x.check));
  F.push({ t: fx ? fx.h + 2 * beat : beat, f: 'cool', look: sc.K[sc.foe] });
  L.forEach(x => { if (x.m.color !== hero && (x.check || x.card !== 'move')) F.push({ t: x.h, f: x.brink ? 'fear' : 'worry', look: x.pid }); else if (['worry', 'fear'].includes(F.at(-1).f)) F.push({ t: x.h, f: 'cool', look: sc.K[sc.foe] }); });
  if (sc.party) F.push({ t: sc.party - sc.beat, f: 'cool' }); if (sc.seam) F.push({ t: sc.seam.a + .12, f: F[0].f, look: sc.rush[0]?.pid ?? null }); return F.sort((p, q) => p.t - q.t);
}
function wavesOf(sc) {
  const { beat } = sc;
  const W = sc.op.any ? sc.rush.map(r => ({ t: r.h, c: r.to, col: 'warm', a: .25 + .4 * r.u, sp: 16, w: 1, r: 2.2 + 2.6 * r.u })) : [{ t: .03, c: sc.L[0].from, col: 'warm', a: .7, sp: 15, w: 2.2, r: 14 }];
  sc.L.forEach(x => {
    if (x.kind && x.form === 'q') W.push({ t: x.h, c: x.to, col: 'teal', a: 1, sp: 13, w: 2, r: 14 }, { t: x.h + .16, c: x.to, col: 'mint', a: .4, sp: 11, w: .7, r: 9 });
    else if (x.kind) W.push({ t: x.h, c: x.to, col: x.hit, a: .3, sp: 11, w: .7, r: 2.6 }, { t: x.h, c: x.to, col: x.hit, a: x.form === 'n' ? .95 : .62, sp: x.form === 'n' ? 6 : 13, w: x.form === 'n' ? 2.4 : 5, r: x.form === 'n' ? 3.4 : 9.5, lane: x.style.shape, bold: 1.5 });
    else W.push({ t: x.h, c: x.to, col: x.check ? 'red' : x.fork || x.pin ? 'gold' : 'warm', a: x.check || x.fork || x.pin ? .55 : .28, sp: 11, w: 1.5, r: x.check || x.fork || x.pin ? 11 : 4 });
    if (x.threat) x.threat.forEach(q => W.push({ t: q.t + .16, c: q.b, col: 'red', a: .55, sp: 9, w: 1.2, r: 3.2 }));
    if (x.strike) W.push({ t: x.h + .09, c: x.check, col: 'red', a: x.strike.length > 1 ? .85 : .6, sp: 12, w: 1.4, r: x.strike.length > 1 ? 11 : 6 }); if (x.grab) W.push({ t: x.lead + .1, c: x.to, col: 'white', a: .35, sp: 9, w: .9, r: 3 }, { t: x.h, c: x.to, col: 'gold', a: .7, sp: 13, w: 3, r: 9, lane: x.style.shape, bold: 1.4 }, { t: x.h, c: x.to, col: 'gold', a: .45, sp: 11, w: 1.2, r: 5 }); if (x.dbl) x.dbl.forEach((d, i) => W.push({ t: x.h + .1 + i * DOUBLE.second * beat, c: x.check, col: 'red', a: i ? .95 : .55, sp: 12, w: i ? 2 : 1.4, r: i ? 13 : 6 })); if (x.beams) W.push({ t: x.h + .16, c: x.check, col: 'red', a: .8, sp: 12, w: 2, r: 13 }); if (x.walls) x.steps.forEach((s, i) => W.push({ t: s, c: x.check, col: 'red', a: .3 + .12 * i, sp: 9, w: 1, r: 3.4 })); if (x.card === 'mate' || x.walls) W.push({ t: x.h + .1, c: x.check, col: 'red', a: .7, sp: 12, w: 1.8, r: 12 });
  });
  if (sc.alien) W.forEach(w => { if (w.t >= sc.alien.h - .01) w.col = { warm: 'teal', white: 'mint', gold: 'mint' }[w.col] || (w.col === 'red' && sc.L.at(-1).taken && w.t >= sc.L.at(-1).h ? 'teal' : w.col); });
  for (let b = 0; b < sc.bars; b++) W.push({ t: sc.party + b * 4 * sc.beat, c: sc.S.side === 'b' ? [4, 4.75] : [4, 3.25], col: 'warm', a: b === 1 ? .9 : .5, sp: 11, w: 1.6, r: 9 });
  return W;
}
/* What answers the call as the alien badge comes up: the brilliant effect on the hit, the voice half a beat later */
const answerFor = x => x.card === 'alien' ? ['sting'] : x.brill ? ['sting', 'brilliant'] : [];
/* With the calls switched on, the piece is called by name when it is thrown and when it gives mate; the call ends as it lands */
const CALLED = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }, callTime = k => SOUNDS[CALLED[k]]?.buf?.duration ?? 1.25, callFor = (card, m) => card === 'alien' && isAlien(m) ? 'gambit' : !st.calls ? 'none' : air(card) || card === 'mate' || card === 'smother' || card === 'grab' ? CALLED[m.sacType] || 'none' : 'none';
function soundsOf(sc) {
  const out = [], after = x => sc.alien && x.k > sc.alien.k && isAlien(sc.alien.m);   // the Alien Gambit has one voice; later scenes only get the !! sound
  sc.L.forEach(x => {
    const id0 = x.o.sound ?? 'auto', ids = id0 === 'auto' ? after(x) ? [x.badge === '!!' && x.kind ? 'sting' : 'none', ...(x.brill ? ['brilliant'] : [])] : [callFor(x.card, x.m), ...answerFor(x)] : [id0];
    ids.forEach(id => { const b = SOUNDS[id]?.buf; if (id === 'none' || !SOUNDS[id]) return;
      const d = b ? b.duration : 1.4, at = SOUNDS[id].hit ? x.h + (id0 === 'auto' && id === 'brilliant' ? sc.beat / 2 : 0) : air(x.card) || ((x.card === 'mate' || x.walls || x.grab) && BUILT_IN.includes(id)) ? x.h - d : x.h;
      out.push({ id, k: x.k, t: at + (x.o.soundShift || 0) / 1000, d }); });
  }); return out;
}
/* Camera: always from above, tilted a little, never turned round */
function cameraKeys(sc) {
  const { L, beat, P, K, foe } = sc, fl = sc.S.side === 'b', v = p => fl ? [8 - p[0], 8 - p[1]] : p, ks = [];
  const kingAt = (t, side = foe) => { let c = P[K[side]].sq; P[K[side]].moves.forEach(m => { if (m.h <= t + .01) c = m.b; }); return c; };
  const frame = (pts, lo = 5.4) => {
    pts = pts.map(v); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys);
    const D = clamp(max((x1 - x0 + 1.9) / .635, (y1 - y0 + 2.8) / .95), lo, 13.4); return fit((x0 + x1) / 2, (y0 + y1) / 2 - .05, D);
  };
  const fit = (x, y, D) => { const hw = .318 * D - .45, hh = .565 * D - 2.45; return [hw >= 4 ? 4 : clamp(x, hw, 8 - hw), hh >= 4 ? 4 : clamp(y, hh, 8 - hh), D]; };
  const add = (t, f, ph, ro, e) => ks.push({ t, v: [...f, ph, ro], e });
  let cur = [4, 4.1, 13.4]; add(0, cur, 10, sc.rush.length ? -4 : -5, 'io'); if (sc.rush.length) add(sc.rushEnd, fit(4, 4.2, 9.6), 17, 4, 'in');
  L.forEach((x, i) => {
    const sgn = i % 2 ? 1 : -1, kg = kingAt(x.h), near = hypot(kg[0] - x.to[0], kg[1] - x.to[1]) < (x.grab ? 3.4 : 5.2), pts = [x.to];
    if (x.fork) pts.push(...x.fork.map(q => q.sq)); if (x.pin) pts.push(x.pin.a.sq, x.pin.b.sq); if (x.threat) { x.threat.forEach(q => pts.push(q.a, q.b)); if (x.m.color === foe) pts.push(kingAt(x.h, sc.hero)); } if (x.check) pts.push(x.check, ...x.src.filter(s => x.beams || x.src.length > 1 || hypot(s[0] - x.check[0], s[1] - x.check[1]) < 3.4)); if (near && x.m.color !== foe && !x.fork && !x.pin) pts.push(kg);
    const afar = x.check && !x.m.mate && !x.beams && !x.fork && x.src.length === 1 && hypot(x.src[0][0] - x.check[0], x.src[0][1] - x.check[1]) >= 3.4; if (afar) pts.push(x.src[0]);
    const set = frame(pts, x.check ? 4.7 : 5.4); if (x.check && !afar && !x.beams && !x.fork && x.src.length < 2) { const q = v(x.check), f = fit(lerp(set[0], q[0], .3), lerp(set[1], q[1], .3), set[2]); set[0] = f[0]; set[1] = f[1]; }
    const swift = q => q && q.card === 'move' && !q.check && q.beats <= (L.length >= LONG ? 1.51 : 1.01), run = swift(x) && (swift(L[i - 1]) || swift(L[i + 1]));   // quick moves in a row: one wide, slow shot instead of a jump to every piece
    if (run) { const near5 = L.slice(max(0, i - 1), i + 3).filter(q => q === x || swift(q)).map(q => q.to), f = frame(near5, 9); set.splice(0, 3, lerp(f[0], 4, .35), f[1], max(9, f[2])); }
    const hug = run ? .12 : x.beams || x.threat || afar ? 0 : x.check ? .28 : .55, tight = x.beams ? set : x.dbl ? frame([x.to, x.check], 4.9) : fit(lerp(set[0], v(x.to)[0], hug), lerp(set[1], v(x.to)[1] - .2, hug), max(4.4, set[2] * (run || afar ? .95 : x.check ? .9 : .8)));
    if (air(x.card)) {
      const wait = x.kind === 'b' || x.kind === 'n', n = hypot(x.to[0] - x.from[0], x.to[1] - x.from[1]) || 1, room = [x.from[0] - (x.to[0] - x.from[0]) / n * .9, x.from[1] - (x.to[1] - x.from[1]) / n * .5], pre = L[i - 1]?.brink && x.check ? frame([x.from, x.to, x.check], 7.4) : x.bait ? frame([x.from, x.to, x.bait.sq, [x.bait.sq[0], x.bait.sq[1] - .9 * (fl ? -1 : 1)]], 7.4) : x.trap ? frame([x.from, x.to, x.trap.sq, room, [x.from[0] + (x.from[0] > x.trap.sq[0] ? .9 : -.9), x.from[1]]], 6.4) : x.kind === 'a' ? frame([x.from, x.to, ...(near ? [kg] : [])], 7.4) : frame([x.from, x.to, ...(wait ? [room] : []), ...(near && !wait ? [kg] : [])], x.kind === 'p' ? 5.2 : 5.8), r0 = x.h - x.rise; if (x.trap && L[i - 1] && r0 - 1.2 * beat - L[i - 1].h > 1.1 * beat) add(r0 - 1.05 * beat, frame([x.trap.sq, ...x.trap.runs.map(r => r.sq)], 5), 20, -2, 'io'); if (wait) { const rx = v(room)[0]; pre[0] += rx > 7.6 ? rx - 7.2 : rx < .4 ? rx - .8 : 0; }   // the run-up may leave the board
      if (i === 0 && !sc.op.any) add(max(.5, r0 - 4 * beat), fit(4.2, 4.2, 12.2), 12, -3, 'io');
      add(x.trap ? r0 - .15 * beat : sc.op.any && !i ? r0 - .1 * beat : max(.9, r0 - 1.2 * beat), pre, 18, 2, 'io'); add(r0, [pre[0], pre[1], pre[2] * .95], 20, -2, 'io');
      if (wait) add(x.h - (x.kind === 'n' ? x.rise / 3 : .22), [pre[0], pre[1], pre[2] * .94], 21, -4, 'io'); else if (L[i - 1]?.brink && x.check) add(x.h - .2, [pre[0], pre[1], pre[2] * .9], 23, -5, 'io'); else add(x.h - .2, fit(lerp(pre[0], v(x.to)[0], .5), v(x.to)[1] - .1, max(4.9, pre[2] * .82)), 23, -5, 'io');
    } else if (x.lead != null) {                                       // hold the breath on the king, then the blow
      if (x.grab) { add(max(ks.at(-1).t + .12, x.lead + .28), frame([x.to], 4.3), 22, 3, 'out'); if (x.h - .9 > x.lead + .4) add(x.h - .9, frame([x.to], 4), 23, 1, 'io'); }
      if (x.walls) { if (!L[i - 1]?.full) add(max(ks.at(-1).t + .2, x.lead + .5 * beat), frame([kg], 7.4), 21, 0, 'io'); add(max(ks.at(-1).t + .2, x.h - 1.15 * beat), frame([kg], 5.6), 23, -1.5, 'io'); }
      const pre = x.grab ? frame([x.from, x.to], 5) : frame([x.from, x.to, kg], x.walls ? 5.8 : 6.4), t0 = x.grab ? max(ks.at(-1).t + .2, x.h - .5) : x.walls ? max(ks.at(-1).t + .15, x.h - .3) : max(ks.at(-1).t + .3, x.lead + .4); add(t0, pre, 20, 1, 'io'); if (x.h - .26 > t0 + .1) add(x.h - .26, fit(pre[0], pre[1], pre[2] * .96), 22, sgn * 2, 'io');
    } else { const mid = [lerp(cur[0], tight[0], .35), lerp(cur[1], tight[1], .35), lerp(cur[2], max(tight[2], 5.6), .5)]; add(max(ks.at(-1).t + .05, x.h - .12), i ? mid : frame([x.from, x.to], 7), 18, sgn, 'io'); }
    add(x.h, tight, 23, sgn * (air(x.card) ? 6 : 3.4), 'in'); add(x.h + .75 * beat, [set[0], set[1], set[2] * 1.05], 19, -sgn * 2, 'out');
    if (x.card === 'flee' || x.card === 'ring') add(x.h + 1.0 * beat, frame([kg, ...x.fire.map(q => q.sq)], 5), 21, sgn * 1.5, 'io');
    if (x.cut && x.full) {                                             // one move of the camera: back to show the walls, or in on the king
      const n = L[i + 1], end = min(x.h + (n.kind ? 1.5 : DAZE) * beat, n.kind ? n.h - n.rise - 2 * beat : n.lead ?? n.h - n.d - .14); if (n.walls) add(x.h + 2.3 * beat, frame([kg], 7.2), 20, 0, 'io'); else add(max(x.h + 1.1 * beat, end), frame([kg, x.to], n.kind ? 4.9 : 4.4), 21, 0, 'io'); cur = set; return;
    }
    if (x.trap) {                                                      // the whole line to the trapped piece, then in on it as the squares go
      const q = frame([x.to, x.trap.sq, ...x.trap.runs.map(r => r.sq)], 6.4), n = L[i + 1], near1 = frame([x.trap.sq, ...x.trap.runs.map(r => r.sq)], 4.8), far = fit(lerp(q[0], near1[0], .22), lerp(q[1], near1[1], .3), q[2] * .94), z1 = n ? max(x.trap.end + .6 * beat, n.h - n.d - .14 - (n.rise || 0)) : sc.fin + .05; add(x.h + 1.2 * beat, q, 20, -sgn, 'io'); add(x.trap.end - .12, [lerp(q[0], far[0], .5), lerp(q[1], far[1], .5), lerp(q[2], far[2], .5)], 21, sgn, 'io'); add(x.trap.end, far, 23, sgn * 3, 'in'); add(z1, [far[0], far[1], far[2] * .95], 22, -sgn, 'io'); cur = far; return;
    }
    if (x.brink) {                                                     // one long push in on the king that is about to be mated
      const k = kingAt(x.h, sc.hero), q = frame([k, ...x.threat.map(q => q.a), x.threat[0].b], 6.4), f = frame([k, x.threat[0].a, x.threat[0].b], 4.6); add(x.h + 1.3 * beat, q, 20, -1, 'io'); add(max(x.h + 1.8 * beat, x.brink.b - .1 * beat), [f[0], f[1], f[2] * .94], 22, 3, 'io'); cur = f; return;
    }
    if (x.flag) { const q = frame([x.quit, x.to], 5.2), n = L[i + 1]; add(x.h + x.flag + .2 * beat, [q[0], q[1], q[2] * 1.06], 20, -2, 'io'); add(max(x.h + x.flag + .6 * beat, n.h - n.d - .14), fit(q[0], q[1], q[2] * .84), 23, 3, 'io'); cur = q; return; }
    const nx = L[i + 1], hold = nx ? (nx.lead != null ? nx.lead : nx.h - nx.d - .14 - (nx.rise || 0) - (nx.bait ? 1.2 * beat : 0)) : sc.fin - (sc.party ? 1.25 * beat : 0); if (hold > x.h + 1.1 * beat) { const s2 = x.card === 'flee' || x.card === 'ring' ? frame([kg, ...x.fire.map(q => q.sq)], 4.9) : x.idle ? x.idle.kind === 'think' ? frame([kg, ...x.idle.list], 4.4) : frame([kg, nx.from, nx.to], 5) : [set[0], set[1], set[2] * .97]; if (x.dbl) add(min(hold - .3, x.h + DOUBLE.end * beat), [set[0], set[1], set[2] * .97], 20, 1, 'io'); if (x.idle && x.idle.from + .7 * beat < hold - .3) add(x.idle.from + .7 * beat, s2, 21, sgn, 'io'); add(hold, x.idle ? fit(s2[0], s2[1], s2[2] * .93) : s2, 21, -sgn, 'io'); } cur = set;
  });
  const last = L.at(-1);
  if (last.quit) { const k = last.quit, b = last.taken ? 2 : 1.4, D = last.taken ? 6.2 : 5, i = ks.findIndex(q => q.t > last.h + 1.1 * beat); if (i > 0) ks.splice(i); add(last.h + b * beat, frame([k, last.to], 6), 20, -1, 'io'); if (!sc.party) { add(last.h + 3.6 * beat, frame([k], D), 22, 2, 'io'); add(sc.fin + .05, frame([k], D * .95), 22, 0, 'io'); } }
  else if (last.m.mate) { const k = last.check, close = last.taken ? frame([k], 6.2) : frame([k], 4.7), f = last.fall[1] / beat, i = ks.findIndex(q => q.t > last.h + 1.2 * beat); if (i > 0) ks.splice(i); add(last.h + (last.beams ? 1.5 : 1.3) * beat, frame([k, ...(last.lead != null ? last.fire.map(q => q.sq) : [last.to])], last.lead != null ? 5 : 6), 20, -1, 'io'); if (!sc.party || last.h + (f + .9) * beat < sc.party - 1.3 * beat) add(last.h + (f + .9) * beat, close, 22, 3, 'io'); add(max(last.h + (f + .95) * beat, sc.fin - (sc.party ? 1.25 * beat : -.05)), [close[0], close[1], close[2] * .95], 22, 1, 'io'); }
  else add(sc.fin - (sc.party ? 1.25 * beat : -.05), frame([last.to, ...(last.check ? [last.check] : []), ...(last.grab && hypot(kingAt(last.h)[0] - last.to[0], kingAt(last.h)[1] - last.to[1]) < 3.4 ? [kingAt(last.h)] : [])], last.grab ? 5 : 6.4), 20, 1, 'io');
  if (sc.party) for (let b = 0; b < sc.bars; b++) {                  // the dance is filmed from the same side, close on every second bar
    const s = q => sc.party + (b * 4 + q) * beat, big = b % 3 === 1;
    if (big) { add(s(0), [4, 2.95, 7.6], 23, -2, 'in'); add(s(1), [4, 2.95, 8.2], 22, 0, 'out'); add(s(3.7), [4, 2.95, 7.6], 23, 3, 'io'); } else { add(s(0), [4, 3.1, b ? 10.6 : 11], 18, -2, 'io'); add(s(3.5), [4, 3.05, 10], 20, 2, 'io'); }
    if (b === sc.bars - 1) add(s(4) + .05, [4, 3, big ? 8.4 : 9.6], 21, -1, 'out');
  }
  return ks.sort((p, q) => p.t - q.t);
}
