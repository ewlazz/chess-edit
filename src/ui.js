/* ---------- 5. Page: state, panels, timeline ---------- */
const $ = i => document.getElementById(i), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); k.forEach(x => e.append(x)); return e; };
const SAMPLES = ['1. d4 e6 2. Nf3 f5 3. Nc3 Nf6 4. Bg5 Be7 5. Bxf6 Bxf6 6. e4 fxe4 7. Nxe4 b6 8. Ne5 O-O 9. Bd3 Bb7 10. Qh5 Qe7 11. Qxh7+ Kxh7 12. Nxf6+ Kh6 13. Neg4+ Kg5 14. h4+ Kf4 15. g3+ Kf3 16. Be2+ Kg2 17. Rh2+ Kg1 18. Kd2# 1-0',
  '1. d4 d5 2. c4 e5 3. dxe5 d4 4. e3 Bb4+ 5. Bd2 dxe3 6. Bxb4 exf2+ 7. Ke2 fxg1=N+ 8. Rxg1 Bg4+ 9. Kf2 Qxd1 0-1',
  '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1',
  '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0',
  '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. Re1 O-O 6. c3 Qe7 7. d4 exd4 8. e5 Ng4 9. cxd4 Nxd4 10. Nxd4 Qh4 11. Nf3 Qxf2+ 12. Kh1 Qg1+ 13. Nxg1 Nf2# 0-1',
  '[White "Witty Alien"]\n[Black "Divya Deshmukh"]\n[Result "1-0"]\n\n1. e4 c6 2. d4 d5 3. Nd2 dxe4 4. Nxe4 Nf6 5. Ng5 h6 6. Nxf7 Kxf7 7. Nf3 Nbd7 8. Bd3 e6 9. O-O Bd6 10. Re1 Re8 11. Ne5+ Bxe5 12. dxe5 Nd5 13. Qh5+ Kg8 14. Bxh6 Qe7 15. Bxg7 Qxg7 16. Qxe8+ Nf8 17. Re4 Ne7 18. Qh5 Nfg6 19. Rg4 Kf7 20. Re1 Nf5 21. Bxf5 exf5 22. e6+ Bxe6 23. Rxe6 fxg4 24. Qf5+ Kg8 25. Rxg6 1-0'];
/* A sample staged by hand: where each move lands, in beats after the first blow. A quiet middle, and the last move on the second drop of a song that has one 64 beats on */
const STAGED = { 5: (g => { const at = [0, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 24, 26, 30, 32, 33, 34, 35, 36, 38, 41, 43, 44, 45, 46, 48, 50, 56, 57, 58, 59.5, 64], own = { 0: { card: 'alien' }, 18: { card: 'launch', rise: 2.5, sound: 'none' }, 20: { card: 'grab', sound: 'none' }, 26: { card: 'pin' }, 34: { card: 'launch', sound: 'sting' }, 38: { card: 'launch', sound: 'none' } }; return Object.fromEntries(at.map((b, k) => [10 + k, { ...own[k], ...(k ? { beats: b - at[k - 1] } : {}) }])); })() };
const staged = () => STAGED[SAMPLES.indexOf(st.pgn)];
const catchUp = s => {                                               // older edits: the song no longer drops to a quarter under a call, and an edit no longer plays itself back to the start; only a level set by hand stays
  if (s.v < 5) { if (s.duck === .25) s.duck = 1; s.v = 5; } if (s.v < 6) { s.seam = 0; s.v = 6; } if (s.v < 7) { if (s.light === SKINS[1][1] && s.dark === SKINS[1][2]) { s.light = LOOK.light; s.dark = LOOK.dark; s.bright = LOOK.bright; } s.v = 7; } return s; };
const SKINS = [['블루', '#e8eef6', '#5b86b5'], ['초록', '#ebecd0', '#739552'], ['보라', '#ece8f8', '#8a77cc'], ['청록', '#e6edf2', '#4f93a8'], ['나무', '#f0e4d0', '#b98258']];
const RUSH = 5, LOOK = { light: SKINS[0][1], dark: SKINS[0][2], bright: .85 }, KEY = 'chess-edit-v1';
const fresh = pgn => ({ v: 7, photos: [], calls: false, work: null, seam: 0, slow: 0, line: null, marks: 'none', dance: 0, rush: 0, pgn, range: null, hero: 'auto', side: 'w', bpm: 110, drop: null, align: null, moves: {}, ...LOOK, faceFoe: true, faceHero: true, numbers: true, musicVol: .9, sfxVol: 1, duck: 1 });
let st = fresh(SAMPLES[0]), game, sc, sel = 0, tab = 'act', T = 0, playing = false, looping = false, dirty = true, past = [], tag = '', tagT = 0, base = null, stopAt = 1e9, touched = false, pps = 50;
const moveNo = p => (floor(p.i / 2) + 1) + (p.color === 'w' ? '. ' : '… ') + p.san, sec = t => floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0'), M = i => (st.moves[i] = st.moves[i] || {});

function build() {
  sc = buildScene(game, { ...st, drop: st.drop ?? song.info.drops[0] ?? 0, kicks: song.info.kicks, grades: gradesNow(), threats: threatsNow() }); T = min(T, sc.end); dirty = true;
  $('sum').textContent = sumText();
}
const sumText = () => `${st.range[1] - st.range[0] + 1}수 · ${sc.end.toFixed(1)}초${gradeNote ? ' · ' + gradeNote : ''}`;
function commit(k) {                                                 // remember the state before a change, joining quick repeats
  const now = Date.now(); if (!(k && k === tag && now - tagT < 900)) { past.push(base); if (past.length > 60) past.shift(); } tag = k || ''; tagT = now;
}
function change(fn, k) { commit(k); fn(); done(); }
function done() { made = null; needPhotos(); if (st.marks !== 'none' && evals.pgn === st.pgn && !grading && missing().length) setTimeout(gradeGame); const wk = workNow(); if (wk && wk.fresh && st.work === wk.id) wk.fresh = false; const t = song.id && tracks.find(t => t.id === song.id); if (t && t.bpm !== st.bpm) { t.bpm = st.bpm; keepTrack(t).catch(() => { }); } base = JSON.stringify(st); try { localStorage.setItem(KEY, base); } catch (e) { } const was = playing; if (was) pause(); build(); if (!wk) { noteWork().fresh = true; } else noteWork(); draw(); if (was) play(); }
async function undo() {
  if (!past.length) return; const to = past.at(-1), id = JSON.parse(to).songId || null, me = ++turn; let s = null; if (id && id !== song.id) { s = await fetchSong(id).catch(() => null); if (me !== turn || job || past.at(-1) !== to) return; } if (playing) pause(); $('songM').textContent = '';
  st = JSON.parse(past.pop()); if (s) song = s; else if (!id && song.id) song = plainBeat(st.bpm); else if (id && id !== song.id) plain(); tag = ''; game = readPgn(st.pgn, st.line); if (!song.name && song.info.bpm !== st.bpm) song = plainBeat(st.bpm); done(); gradeGame(); }
function openPgn(text, keep) {
  const g = readPgn(text, keep ? st.line : null); if (keep) { game = g; return; } const s = fresh(text.trim()), again = st.pgn === s.pgn && st.work; if (!again) tidyWorks(); game = g;
  st = { ...st, work: again || newId(), photos: again ? st.photos || [] : [], seam: 0, slow: 1, line: null, marks: st.marks === 'none' && st.moff ? 'none' : 'all', pgn: s.pgn, range: suggestRange(g), moves: {}, align: null, hero: 'auto' }; st.dance = 0; if (!SAMPLES.includes(st.pgn)) st.range[0] = longStart(g, st.range[0]); const lead = st.range[0]; st.rush = lead <= 20 ? lead : RUSH; if (staged()) st.moves = structuredClone(staged()); else assign(true); autoTime(!staged());
  sel = Object.keys(st.moves).map(Number).find(i => st.moves[i].card) ?? st.range[0]; T = 0;
}
const laterDrops = x => song.info.drops.map(d => d - sc.songAt).filter(d => d > sc.align.h + 8 * sc.beat && x.beats + (d - x.h) / sc.beat >= (x.lead != null ? 2 : x.rise ? x.rise / sc.beat + 1.5 : .5) && abs(d - x.h) <= 8.1 * sc.beat).sort((a, b) => abs(a - x.h) - abs(b - x.h));
const ontoDrop = (x, d) => { const b = x.beats + (d - x.h) / sc.beat, r = Math.round(b * 2) / 2; M(x.m.i).beats = abs(b - r) < .12 ? r : b; delete M(x.m.i).auto; };
/* Spread the moves so that later sacrifices land on a bar line and mate lands on a later drop. Gaps set by hand stay. */
function autoTime(anew) {
  if (!song) return; for (const m of Object.values(st.moves)) if (m.auto) { delete m.beats; delete m.auto; } if (st.dropWas != null) { st.drop = st.dropWas; delete st.dropWas; } build();
  if (sc.songAt < -.05) { const d = song.info.drops.filter(d => d >= sc.align.h).sort((a, b) => a - b)[0]; if (d != null) { st.dropWas = dropNow(); st.drop = d; build(); } }   // never open on silence
  paced = null; if (isLong()) return anew ? paceAt() : pace();
  const L = sc.L, A = sc.align, z = L.at(-1), more = L.map(() => 0), free = x => x.k > A.k && st.moves[x.m.i]?.beats == null, cap = x => x.lead != null ? 3.5 : 1.5;
  const spread = (seg, n) => { while (n > .24) { const x = seg.filter(x => more[x.k] + .5 <= cap(x)).sort((p, q) => more[p.k] / cap(p) - more[q.k] / cap(q) || (p.m.color === sc.hero) - (q.m.color === sc.hero))[0]; if (!x) return; more[x.k] += .5; n -= .5; } };
  let at = A; for (const x of L) if (x.kind && x.k > A.k) { const seg = L.slice(at.k + 1, x.k + 1), sum = seg.reduce((s, q) => s + q.beats, 0); let n = (4 - sum % 4) % 4; if (n > 1.5) n = (2 - sum % 2) % 2; spread(seg.filter(free), n); at = x; }
  if (z.m.mate && z !== A) {
    const seg = L.slice(at.k + 1).filter(free), room = seg.reduce((s, x) => s + cap(x), 0), now = z.h + more.reduce((s, v) => s + v, 0) * sc.beat, n = song.info.drops.map(d => (d - sc.songAt - now) / sc.beat).filter(n => n >= -.5 * seg.length && n <= room && (n * sc.beat + now - A.h) / sc.beat >= 8).sort((a, b) => abs(a) - abs(b))[0];
    if (n > 0) { spread(seg, floor(n * 2 + .24) / 2); if (free(z)) { const rest = n - floor(n * 2 + .24) / 2; if (abs(rest) > .12) more[z.k] += rest; } } else if (n == null) { const left = (4 - ((now - A.h) / sc.beat) % 4) % 4; if (left > .2 && left <= 1.5) spread(seg, left); }   // no drop within reach: at least the first beat of a bar
    else if (n < 0) for (let k = -n, i = 0; k > .24 && i < seg.length; i++, k -= .5) more[seg[i].k] -= .5;
  }
  L.forEach(x => { if (more[x.k]) { M(x.m.i).beats = x.beats + more[x.k]; M(x.m.i).auto = 1; } });
}
const retime = () => { if (Object.values(st.moves).some(m => m.auto)) autoTime(); };
function assign(all) { const c = suggestCards(game, ...st.range, evals.pgn === st.pgn && !missing().some(k => typeof k === 'number') ? gradesOf(game, evals.E) : null, threatsNow()); if (all) Object.values(st.moves).forEach(m => delete m.card); for (let i = st.range[0]; i <= st.range[1]; i++) if (c[i] && (all || !st.moves[i]?.card)) M(i).card = c[i]; }

/* playback */
function play(from) {
  if (job) return;
  audio().resume?.(); if (!touched) { T = 0; touched = true; } if (from != null) T = from; if (T >= sc.end - .05) T = 0;
  if (looping) { const x = sc.L.find(x => x.m.i === sel); if (x && (T < loopA(x) || T >= loopB(x) - .05)) T = loopA(x); }
  startAudio(sc, T); playing = true; $('playT').textContent = '멈춤'; $('playI').setAttribute('d', 'M3 1h4v16H3zM11 1h4v16h-4z');
}
const loopA = x => !x.k && sc.op.any ? 0 : max(0, x.h - max(1.2, air(x.card) ? x.rise + 1.5 * sc.beat : x.lead != null ? x.h - x.lead + .3 : 0)), loopB = x => min(sc.end, x.h + (sc.L[x.k + 1] ? max(1.4, sc.L[x.k + 1].h - x.h) : 9));
function pause() { stopAudio(); playing = false; stopAt = 1e9; dirty = true; $('playT').textContent = '재생'; $('playI').setAttribute('d', 'M4 1l13 8-13 8z'); }
function seek(t) { if (job) return; touched = true; const was = playing; if (was) pause(); T = clamp(t, 0, sc.end); dirty = true; if (was) play(); }
let res = 720, slow = 0, last = 0, gap = 16;
function frame(now) {
  requestAnimationFrame(frame); if (playing) gap = gap * .95 + min(100, now - last) * .05; last = now;
  if (playing) { T = audioTime(); const x = looping && sc.L.find(x => x.m.i === sel); if (x && T >= loopB(x)) { stopAudio(); T = loopA(x); startAudio(sc, T); } else if (T >= sc.end && sc.seam && stopAt > sc.end) { stopAudio(); T = 0; startAudio(sc, 0); } else if (T >= min(sc.end, stopAt)) { const e = T >= sc.end; pause(); if (e) T = sc.end; } dirty = true; }
  if (job || !dirty || document.hidden) return; dirty = false; const cv = $('view'), w = playing ? res : 1080; if (cv.width !== w) { cv.width = w; cv.height = w * 16 / 9; }
  const a = performance.now(); render(cv, sc, T); const d = performance.now() - a; if (playing) { slow = slow * .9 + d * .1; if ((slow > 13 || gap > 26) && res > 405) { res = res > 540 ? 540 : 405; slow = 6; gap = 16; } }
  $('clock').textContent = `${sec(T)} / ${sec(sc.end)}`; const px = T * pps, tl = $('tl'); $('ph').style.transform = `translateX(${px}px)`; if (playing && (px < tl.scrollLeft || px > tl.scrollLeft + tl.clientWidth - 60)) tl.scrollLeft = px - 60;
}
/* drawing the page */
function draw() {
  document.querySelectorAll('#tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.tab === tab); $('t-' + b.dataset.tab).hidden = b.dataset.tab !== tab; });
  $('undo').disabled = !past.length; ({ work: drawWorks, pgn: drawPgn, song: drawSong, act: drawAct, look: drawLook, save: drawSave })[tab](); drawMoves(); drawTime();
}
function drawPgn() {
  if (document.activeElement !== $('pgn')) $('pgn').value = st.pgn; const o = (id, v) => { $(id).replaceChildren(...game.plies.map(p => el('option', { value: p.i, textContent: moveNo(p) }))); $(id).value = v; }; o('from', st.range[0]); o('to', st.range[1]); $('lineR').hidden = !resigned(game); $('line').checked = !!st.line;
  const top = tracks.length > 1 && rank()[0].t; $('best').hidden = !top; if (top) { const on = song.id === top.id; $('bestN').textContent = top.n; $('bestN').disabled = on; $('bestL').textContent = on ? '추천 노래 (사용 중)' : '추천 노래'; $('bestN').onclick = () => pickSong(top); }
  $('list').replaceChildren(...game.plies.flatMap(p => {
    const on = p.i >= st.range[0] && p.i <= st.range[1], c = on && st.moves[p.i]?.card, mk1 = sc.S.grades?.[p.i], b = el('button', { textContent: p.san + (mk1 && /[!?]/.test(mk1) ? ' ' + mk1 : ''), ariaLabel: moveNo(p), className: (on ? 'in' : '') + (p.more ? ' more' : ''), title: MARK[sc.S.grades?.[p.i]] || '', onclick: () => { if (on) pick(p.i, true); else change(() => { p.i < st.range[0] ? st.range[0] = p.i : st.range[1] = p.i; assign(); }); } });
    if (c && c !== 'move') { b.append(el('i', { className: c })); b.title = CARD[c].n; } if (on && p.i === sel) b.setAttribute('aria-current', true); return p.color === 'w' ? [el('span', { textContent: floor(p.i / 2) + 1 + '.' }), b] : [b];
  }));
}
const pct = v => Math.round(v * 100) + '%', dropNow = () => st.drop ?? song.info.drops[0] ?? 0;
function drawSong() {
  $('songN').textContent = song.name || '기본 비트'; $('songX').hidden = !song.name; $('dropT').textContent = sec(dropNow()); if (document.activeElement !== $('bpm')) $('bpm').value = st.bpm;
  ['musicVol', 'sfxVol', 'duck'].forEach(k => { $(k).value = st[k]; $(k).nextElementSibling.textContent = pct(st[k]); });
  $('calls').checked = !!st.calls; drawShelf();
  $('cands').replaceChildren(...song.info.drops.map((d, i) => { const b = el('button', { textContent: sec(d), ariaLabel: `드롭 후보 ${sec(d)}`, onclick: () => change(() => { st.drop = d; delete st.dropWas; retime(); }) }); b.setAttribute('aria-pressed', abs(d - dropNow()) < .02); return b; }));
  const mine = Object.entries(SOUNDS).filter(([k]) => !BUILT_IN.includes(k)); $('lib').replaceChildren(...mine.map(([k, s]) => line(s.n, el('button', { textContent: '지우기', ariaLabel: s.n + ' 지우기', onclick: () => { delete SOUNDS[k]; saveSounds(); change(() => Object.values(st.moves).forEach(m => { if (m.sound === k) delete m.sound; })); } }))));
  const cv = $('full'), w = cv.clientWidth, h = 80, dp = min(2, devicePixelRatio || 1); if (!w) return; cv.width = w * dp; cv.height = h * dp; const c = cv.getContext('2d'); c.scale(dp, dp); const D = song.buf.duration, a = sc.songAt, b = a + sc.end; c.fillStyle = '#25352c'; c.fillRect(a / D * w, 0, (b - a) / D * w, h);
  for (let x = 0; x < w; x++) { const i0 = floor(x / w * song.peaks.length), i1 = max(i0 + 1, floor((x + 1) / w * song.peaks.length)); let m = 0; for (let i = i0; i < i1; i++) m = max(m, song.peaks[i]); const s = x / w * D; c.fillStyle = s >= a && s <= b ? '#eef0da' : '#5f7266'; c.fillRect(x, h / 2 - m * 34, 1, m * 68 + 1); } c.fillStyle = '#ff5a40'; c.fillRect(dropNow() / D * w - 1, 0, 3, h);
}
const pickSong = async t => { try { $('songM').textContent = ''; await wear(t, true); } catch (e) { $('songM').textContent = '이 노래를 열 수 없습니다. 지우고 다시 넣어 주세요.'; } };
let allSongs = false, sure = null;
function drawShelf() {                                               // the shelf, best match first
  const R = rank(), many = R.length > 1, cut = allSongs || R.length <= 4 ? R : R.slice(0, 3);
  $('songs').replaceChildren(...cut.map((f, i) => {
    const t = f.t, now = song.id === t.id, note = [`${Math.round(t.bpm)} BPM`, ...[...f.why, ...f.but].slice(0, 2)].join(' · '), b = el('button', { className: 'sg', onclick: () => pickSong(t) }, el('b', { textContent: t.n }), el('span', {}, ...(many && !i ? [el('em', { textContent: '추천' })] : []), note)); if (now) b.setAttribute('aria-current', true);
    const x = el('button', { className: sure === t.id ? 'del' : 'del ic', ariaLabel: t.n + ' 지우기', title: '지우기', onclick: async () => { if (sure !== t.id) { sure = t.id; drawShelf(); $('songs').querySelectorAll('.del')[i]?.focus(); return; } sure = null; turn++; if (now && playing) pause(); await dropTrack(t); if (song.id === t.id) change(plain); else draw(); $('songM').textContent = ''; }, onblur: () => { if (sure === t.id) setTimeout(() => { if (sure === t.id && !document.activeElement?.classList.contains('del')) { sure = null; drawShelf(); } }, 150); } }, sure === t.id ? '지우기' : icon('x'));
    return el('div', { className: 'slot' }, b, x);
  }), ...(R.length > 4 ? [el('button', { className: 'more', textContent: allSongs ? '줄이기' : `모두 보기 (${R.length})`, onclick: () => { allSongs = !allSongs; drawShelf(); } })] : []));
}
const ICON = { x: 'M5 5l10 10M15 5L5 15', up: 'M4 12l6-6 6 6', prev: 'M12 4l-6 6 6 6', next: 'M8 4l6 6-6 6' }, icon = k => { const s = el('span'); s.innerHTML = `<svg viewBox="0 0 20 20"><path d="${ICON[k]}"/></svg>`; return s.firstChild; };
const line = (label, ...k) => el('div', { className: 'r' }, el('span', { textContent: label }), ...k);
function stepper(label, val, show, d, fn, lo, hi) { return line(label, el('div', { className: 'step' }, el('button', { textContent: '−', ariaLabel: label + ' 줄이기', disabled: val <= lo, onclick: () => fn(max(lo, val - d)) }), el('output', { textContent: show(val) }), el('button', { textContent: '+', ariaLabel: label + ' 늘리기', disabled: val >= hi, onclick: () => fn(min(hi, val + d)) }))); }
function drawMoves() { $('moves').replaceChildren(...sc.L.map(x => { const b = el('button', { onclick: () => pick(x.m.i, true) }, el('i', { className: x.card }), el('b', { textContent: moveNo(x.m) }), el('span', { textContent: x.card === 'move' ? '' : CARD[x.card].n })); if (x.m.i === sel) b.setAttribute('aria-current', true); return b; })); }
function drawAct() {
  if (sel < st.range[0] || sel > st.range[1]) sel = st.range[0]; const x = sc.L.find(x => x.m.i === sel), p = x.m, o = st.moves[sel] || {}, box = $('t-act'), i = sel, set = (k, v, t) => change(() => { if (v === undefined) delete M(i)[k]; else M(i)[k] = v; if (k === 'beats') delete M(i).auto; }, t && t + i);
  const can = { move: 1, launch: p.type !== 'k', alien: p.type !== 'k' && p.color === sc.hero && !p.mate, promo: !!p.promo, trap: !!p.trap && p.type !== 'k', threat: !!sc.S.threats?.[i], fork: !!p.fork, pin: !!p.pin, double: p.check && !p.mate && p.src.length > 1, smother: p.mate && !!p.walls?.length && p.type === 'n' && p.src.length === 1, blunder: !p.mate && p.color === sc.foe && i < st.range[1], grab: !p.mate && ['q', 'r'].includes(p.captured), flee: p.check && !p.mate && p.closed.length > 0, ring: p.check && !p.mate && p.closed.length > 2, mate: p.mate, reveal: p.mate && revealed(p).length > 0 }, press = (b, v) => (b.setAttribute('aria-pressed', v), b);
  const go = (k, t, d, off) => { const b = el('button', { className: 'ic', ariaLabel: t, title: t, disabled: off, onclick: () => pick(i + d, true) }); b.append(icon(k)); return b; };
  const mk2 = sc.S.grades?.[i], bst = mk2 && mk2 !== 'book' ? bestText(i) : '';
  const kids = [el('div', { className: 'mh' }, el('h2', { textContent: moveNo(p) }), go('prev', '이전 수', -1, i <= st.range[0]), go('next', '다음 수', 1, i >= st.range[1]))];
  kids.push(el('div', { className: 'pills' }, ...Object.entries(CARD).filter(([k]) => can[k]).map(([k, c]) => press(el('button', { title: c.d, onclick: () => { change(() => { M(i).card = k; delete M(i).rise; delete M(i).height; delete M(i).slow; if (k !== 'flee') delete M(i).tries; delete M(i).beats; delete M(i).auto; }); seek(loopA(sc.L.find(q => q.m.i === i))); } }, ...(k === 'move' ? [] : [el('i', { className: k })]), c.n), x.card === k))));
  if (st.marks !== 'none') kids.push(line('수 평가', el('b', { className: 'num', textContent: mk2 ? [MARK[mk2], evalText(i), bst && `최선 ${bst}`].filter(Boolean).join(' · ') : gradeNote || (evals.E[i]?.[3] === 1 ? '둘 수 있는 유일한 수' : '') })));
  const first = i === st.range[0], op = sc.op, low = max(air(x.card) ? (riseOf(p, o)) + 1.5 : .5, first && op.any ? Math.ceil(openMin(op, x.card, riseOf(p, o)) * 2) / 2 : 0);
  if (first && i > 0) kids.push(stepper('빠르게 지나갈 수', op.n, v => v ? v + '수' : '없음', 1, v => { change(() => { st.rush = v; delete M(i).beats; delete M(i).auto; }, 'rush'); if (!playing) seek(0); }, 0, min(i, 30)));
  const bt = v => String(+v.toFixed(2)) + '박'; kids.push(stepper(first ? '첫 수까지' : '앞 수와의 간격', x.beats, bt, .5, v => set('beats', v, 'b'), low, 24));
  if (air(x.card)) kids.push(stepper('떠 있는 시간', riseOf(p, o), bt, .5, v => change(() => { const m = M(i); m.rise = v; m.beats = max(x.beats, v + 1.5); delete m.auto; }, 'r' + i), 1, 8), ...(x.card === 'alien' ? [] : [stepper('높이', x.height, v => v.toFixed(2), .25, v => set('height', v, 'h'), .75, 2.5),
    ...(x.card === 'launch' || x.card === 'trap' ? [stepper('직전 슬로모션', o.slow ?? (st.slow ? .75 : 0), v => v ? bt(v) : '없음', .25, v => set('slow', v, 's'), 0, 1.25)] : []), line('빛', el('div', { className: 'sw' }, ...[['gold', '금색'], ['teal', '청록'], ['red', '빨강'], ['pink', '분홍']].map(([k, n]) => press(el('button', { ariaLabel: n, title: n, style: `--s:${css(COL[k])}`, onclick: () => set('color', k) }, el('i')), x.col === k))))]));
  if (x.card === 'flee' && p.closed.length > 1) kids.push(stepper('도망 시도', min(x.tries, p.closed.length), v => v + '번', 1, v => set('tries', v, 't'), 1, min(3, p.closed.length)));
  if (x.brill || (x.kind && x.badge === '!!')) kids.push(el('label', { className: 'r' }, el('span', { textContent: '탁월 강조' }), el('input', { type: 'checkbox', id: 'brill', checked: x.brill, onchange: e => set('brill', e.target.checked) })));
  if (i === st.range[1] && !sc.outro) kids.push(stepper('끝난 뒤 춤', st.dance || 0, v => v ? v + '마디' : '없음', 1, v => { change(() => { st.dance = v === 1 ? (st.dance > 1 ? 0 : 2) : v; }); if (st.dance && !playing) seek(sc.party + .2); }, 0, 6));
  if (i === st.range[1] && !sc.outro) { const c = el('input', { type: 'checkbox', id: 'seam', checked: !!st.seam, onchange: e => { change(() => { st.seam = +e.target.checked; }); if (st.seam && !playing) seek(sc.seam.a + .9 * sc.beat); } }); kids.push(el('label', { className: 'r' }, el('span', { textContent: '끝을 처음과 잇기' }), c)); }
  const al = sc.align === x, nd = al ? null : laterDrops(x)[0], dr = el('div', { className: 'dr' }); if (al) dr.append(el('b', { textContent: '맞춤' })); else { dr.append(el('button', { textContent: '맞추기', ariaLabel: '이 수를 드롭에 맞추기', onclick: () => change(() => { st.align = i; }) })); if (nd != null && abs(nd - x.h) > .03) dr.append(el('button', { textContent: `다음 드롭 ${sec(nd + sc.songAt)}`, onclick: () => change(() => ontoDrop(x, nd)) })); } kids.push(line(al ? `드롭 ${sec(dropNow())}` : '드롭', dr));
  const autoS = ((o.sound ?? 'auto') === 'auto' ? sc.sounds.filter(s => s.k === x.k).map(s => s.id) : [callFor(x.card, p), ...answerFor(x)]).map(k => SOUNDS[k]?.n).filter(Boolean).join(' + ') || '없음', ss2 = el('select', { id: 'snd', ariaLabel: '효과음', onchange: e => set('sound', e.target.value === 'auto' ? undefined : e.target.value) }, el('option', { value: 'auto', textContent: `자동 (${autoS})` }), el('option', { value: 'none', textContent: '없음' }), ...Object.entries(SOUNDS).map(([k, s]) => el('option', { value: k, textContent: s.n }))); ss2.value = o.sound || 'auto'; kids.push(line('효과음', ss2));
  if (sc.sounds.some(s => s.k === x.k)) { const r = el('input', { type: 'range', id: 'shift', ariaLabel: '효과음 시점', min: -600, max: 600, step: 20, value: o.soundShift || 0 }), ou = el('output', { className: 'v', textContent: ((o.soundShift || 0) / 1000).toFixed(2) + '초' }); r.oninput = () => { ou.textContent = (r.value / 1000).toFixed(2) + '초'; }; r.onchange = () => set('soundShift', +r.value || undefined); kids.push(line('효과음 시점', r, ou)); }
  const bd = el('select', { id: 'bdg', ariaLabel: '기물 옆 표시', onchange: e => set('badge', e.target.value === 'auto' ? undefined : e.target.value) }, el('option', { value: 'auto', textContent: '자동' }), el('option', { value: '', textContent: '없음' }), ...Object.entries(MARK).map(([v, n]) => el('option', { value: v, textContent: /[!?]/.test(v) ? `${v} ${n}` : n }))); bd.value = o.badge ?? 'auto'; kids.push(line('기물 옆 표시', bd));
  const cur = o.face || 'auto', fk = [['auto', { n: '자동' }], ...Object.entries(FACES)]; kids.push(el('div', { className: 'fh', textContent: `${sc.foe === 'w' ? '백' : '흑'} 킹 표정` }), el('div', { id: 'faces' }, ...fk.map(([k, f]) => { const b = press(el('button', { onclick: () => { set('face', k === 'auto' ? undefined : k); if (!playing) seek(x.h + .3); } }), cur === k); b.append(faceChip(k === 'auto' ? faceName(sc.faces[sc.foe], x.h + .02) : k), f.n); return b; })));
  const id = document.activeElement?.id, top = $('panel').scrollTop; box.replaceChildren(...kids); $('panel').scrollTop = top; if (id && ['snd', 'bdg', 'shift', 'seam', 'brill'].includes(id)) $(id)?.focus();
}
function faceChip(k) { const c = mk(112, 112), g = c.getContext('2d'); g.scale(.2, .2); g.translate(-170, -205); g.drawImage(IMG[sc.foe + 'k'], 0, 0, 900, 900); drawFace(g, { ...faceVec(k), px: 0, py: 0 }, 1.3, sc.foe === 'w'); return c; }
let phSel = null, sureP = null;
const savePhoto = r => store('readwrite', s => s.put(r, 'photo:' + r.id)), showPhoto = id => { if (sc.outro && !playing) { const j = sc.outro.photos.findIndex(p => p.id === id), s = sc.outro.shots.find(s => s.i === j); if (s) seek(s.t + (s.to != null ? .2 : .32)); } };
function drawPhotos() {                                              // the ending: pictures in the order they come, and how the chosen one stands
  const list = st.photos || [], set = (p, k, v) => change(() => { st.photos = st.photos.map(q => q.id === p.id ? { ...q, [k]: v } : q); }, 'ph' + k + p.id);
  $('photos').replaceChildren(...list.flatMap((p, i) => {
    const f = PHOTO.get(p.id), b = el('button', { className: 'sg wk', onclick: () => { phSel = phSel === p.id ? null : p.id; drawPhotos(); showPhoto(p.id); } }, f ? el('img', { src: f.thumb, alt: '' }) : el('span', { className: 'ph' }), el('span', { className: 'wt' }, el('b', { textContent: `사진 ${i + 1}` }), el('span', { textContent: !f ? '이 브라우저에 없음' : sc.outro?.brief && sc.outro.photos.findIndex(q => q.id === p.id) >= sc.outro.brief ? '짧은 엔딩에서는 빠짐' : !f.head ? '화면 가득' : f.bg ? '인물, 배경 사진' : '인물' }))); if (phSel === p.id) b.setAttribute('aria-current', true);
    const up = el('button', { className: 'ic', ariaLabel: `사진 ${i + 1} 앞으로`, title: '앞으로', disabled: !i, onclick: () => change(() => { const q = [...st.photos]; [q[i - 1], q[i]] = [q[i], q[i - 1]]; st.photos = q; }) }, icon('up'));
    const x = el('button', { className: 'del ic', ariaLabel: `사진 ${i + 1} 빼기`, title: '빼기', onclick: () => change(() => { st.photos = st.photos.filter(q => q.id !== p.id); }) }, icon('x')), rows = [el('div', { className: 'slot' }, b, up, x)];
    if (phSel === p.id && f) {
      const sl = (n, k, lo, hi, step, show, d) => { const r = el('input', { type: 'range', id: 'ph-' + k, min: lo, max: hi, step, value: p[k] ?? d }), o = el('output', { className: 'v', textContent: show(p[k] ?? d) }); r.oninput = () => { o.textContent = show(+r.value); }; r.onchange = () => { set(p, k, +r.value); showPhoto(p.id); }; return el('label', { className: 'r sl' }, el('span', { textContent: n }), r, o); };
      const F0 = el('input', { className: 'sr', type: 'file', accept: 'image/*', onchange: async e => { const file = e.target.files[0]; if (!file || job) return; try { const r = await store('readonly', s => s.get('photo:' + p.id)) || { id: p.id, n: f.n, ab: f.raw, type: f.type }, q = await packPhoto(file, 1280, 'image/jpeg'); r.bg = q.ab; await savePhoto(r).catch(() => { }); await readPhoto(r); change(() => { }); showPhoto(p.id); } catch (err) { $('phM').textContent = '이 사진은 열 수 없습니다. JPG나 PNG로 바꿔서 넣어 주세요.'; } } });
      rows.push(sl('크기', 's', .6, 1.8, .02, pct, 1), sl('좌우', 'x', -400, 400, 10, String, 0), sl('위아래', 'y', -400, 400, 10, String, 0), ...(f.head ? [el('div', { className: 'r' }, el('span', { textContent: '배경 사진' }), el('label', { className: 'file' }, F0, f.bg ? '바꾸기' : '넣기'))] : []));
    } return rows;
  })); $('phAdd').hidden = list.length >= MOST; $('phLenR').hidden = !list.length; $('phLen').value = st.outro || '';
}
$('phLen').onchange = e => { change(() => { st.outro = e.target.value || null; }); if (sc.outro && !playing) seek(sc.outro.b0 + .2); };
$('phF').onchange = async e => {
  const files = [...e.target.files], bad = []; e.target.value = ''; if (!files.length || job) return; if (playing) pause(); navigator.storage?.persist?.().catch(() => { }); const room = MOST - (st.photos || []).length, got = []; let gone = false; $('phM').textContent = '사진을 여는 중…';
  for (const f of files.slice(0, room)) try { const q = await packPhoto(f, 2200, 'image/webp'), r = { id: 'p' + Date.now().toString(36) + floor(Math.random() * 1296).toString(36), n: f.name, ab: q.ab, type: q.type, bg: null }; await readPhoto(r); await savePhoto(r).catch(() => { gone = true; }); got.push(r.id); } catch (err) { bad.push(f.name); }
  if (got.length) { change(() => { st.photos = [...(st.photos || []), ...got.map(id => ({ id, s: 1, x: 0, y: 0 }))]; }); showPhoto(got[0]); }
  $('phM').textContent = [files.length > room ? `사진은 ${MOST}장까지 넣을 수 있습니다.` : '', got.some(id => !PHOTO.get(id).head) ? '배경이 있는 사진은 화면 가득 나옵니다. 배경을 지운 PNG를 넣으면 인물만 떠오릅니다.' : '', gone ? '이 브라우저에 저장하지 못해 새로고침하면 사라집니다.' : '', bad.length ? `열 수 없는 파일: ${bad.join(', ')}. JPG나 PNG로 바꿔서 넣어 주세요.` : ''].filter(Boolean).join(' ');
};
function drawLook() { drawPhotos(); $('skins').replaceChildren(...SKINS.map(([n, a, b]) => { const q = el('button', { onclick: () => change(() => { st.light = a; st.dark = b; st.bright = LOOK.bright; }) }, el('i', { className: 'sk', style: `--a:${a};--b:${b}` }), n); q.setAttribute('aria-pressed', st.light === a && st.dark === b); return q; })); ['side', 'hero', 'light', 'dark', 'bright', 'marks'].forEach(k => { $(k).value = st[k]; }); $('bright').nextElementSibling.textContent = pct(st.bright); ['faceFoe', 'faceHero', 'numbers'].forEach(k => { $(k).checked = st[k]; }); }
function drawTime() {
  const w0 = $('tl').clientWidth || 600; pps = clamp((w0 - 4) / sc.end, 42, 130); const w = Math.ceil(sc.end * pps); $('in').style.width = w + 'px';
  const cv = $('wave'), dp = min(2, devicePixelRatio || 1), h = 56; cv.width = min(8000, w * dp); cv.height = h * dp; cv.style.width = w + 'px'; const c = cv.getContext('2d'); c.scale(cv.width / w, dp);
  for (let b = sc.align.h % sc.beat, n = 0; b < sc.end; b += sc.beat, n++) { const bar = abs(((b - sc.align.h) / sc.beat) % 4) < .01; c.fillStyle = bar ? '#3a5044' : '#202e26'; c.fillRect(b * pps, 0, 1, h); }
  c.fillStyle = '#7f9484'; const R = song.peaks.length / song.buf.duration; for (let x = 0; x < w; x += 2) { const s = x / pps + sc.songAt, i = floor(s * R), m = i >= 0 && i < song.peaks.length ? max(song.peaks[i], song.peaks[min(song.peaks.length - 1, i + 1)]) : 0; if (m) c.fillRect(x, 28 - m * 25, 1.4, m * 50 + 1); }
  $('dm').style.transform = `translateX(${sc.align.h * pps}px)`;
  const kids = []; sc.L.forEach((x, k) => {
    const a = k ? sc.L[k - 1].h : 0, X = a * pps + 1, wd = (x.h - a) * pps - 2, b = el('button', { className: 'mv ' + (x.card === 'move' ? '' : x.card) + (wd < 46 ? ' tight' : ''), textContent: wd > 30 ? x.m.san : '', title: moveNo(x.m), ariaLabel: moveNo(x.m), onclick: () => pick(x.m.i, true) }); Object.assign(b.style, { left: X + 'px', width: wd + 'px' }); if (x.m.i === sel) b.setAttribute('aria-current', true); kids.push(b);
    const hd = el('div', { className: 'hd' + (x.m.i === sel ? ' on' : '') }); hd.style.left = x.h * pps - 15 + 'px'; hd.onpointerdown = e => dragBeat(e, x, hd); kids.push(hd);
  });
  sc.sounds.forEach(s => { const d = el('div', { className: 'sd', textContent: SOUNDS[s.id].n }); Object.assign(d.style, { left: s.t * pps + 'px', width: s.d * pps + 'px' }); kids.push(d); }); const mark = (t0, t1, n) => { const d = el('div', { className: 'sd op', textContent: n }); Object.assign(d.style, { left: t0 * pps + 'px', width: (t1 - t0) * pps - 3 + 'px' }); kids.push(d); }; sc.L.forEach(x => { if (sunk(x)) mark(x.h, sunk(x), x.brink ? '위협' : '먹먹한 노래'); }); if (sc.rush.length) mark(0, sc.rushEnd, sc.rush.length + '수');
  if (sc.seam) { const b = el('button', { className: 'mv', textContent: '처음으로', onclick: () => { pick(st.range[1], true); seek(sc.seam.a + .9 * sc.beat); } }); Object.assign(b.style, { left: sc.seam.a * pps + 1 + 'px', width: (sc.end - sc.seam.a) * pps - 2 + 'px' }); kids.push(b); }
  if (sc.outro) { const b = el('button', { className: 'mv dance', textContent: `사진 ${sc.outro.brief || sc.outro.photos.length}장`, onclick: () => { tab = 'look'; draw(); $('panel').scrollTop = 0; seek(sc.outro.b0 + .2); } }); Object.assign(b.style, { left: sc.outro.a * pps + 1 + 'px', width: (sc.end - sc.outro.a) * pps - 2 + 'px' }); kids.push(b); }
  if (sc.party) { const a = sc.L.at(-1).h, b = el('button', { className: 'mv dance', textContent: `춤 ${sc.bars}마디`, onclick: () => { pick(st.range[1], true); seek(sc.party + .2); } }); Object.assign(b.style, { left: sc.party * pps + 1 + 'px', width: (sc.stop - sc.party) * pps - 2 + 'px' }); kids.push(b); }
  $('mvs').replaceChildren(...kids);
}
function dragBeat(e, x, hd) {                                        // pull the edge of a move to give it more or fewer beats
  e.preventDefault(); if (playing) pause(); commit(); const x0 = e.clientX, b0 = x.beats, lo = max(air(x.card) ? riseOf(x.m, st.moves[x.m.i]) + 1.5 : .5, !x.k && sc.op.any ? Math.ceil(openMin(sc.op, x.card, riseOf(x.m, st.moves[x.m.i])) * 2) / 2 : 0), scale = pps; let last = b0; sel = x.m.i;
  const mv = ev => { const v = clamp(Math.round((b0 + (ev.clientX - x0) / scale / sc.beat) * 2) / 2, lo, 24); if (v === last) return; last = v; M(x.m.i).beats = v; delete M(x.m.i).auto; build(); T = min(sc.end, sc.L[x.k].h); drawTime(); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (last === b0) past.pop(); done(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function pick(i, go) { sel = i; if (go && tab !== 'act') { tab = 'act'; $('panel').scrollTop = 0; } const x = sc.L.find(x => x.m.i === i); if (!playing && x) { touched = true; T = x.h + .12; dirty = true; } else if (looping && x) seek(loopA(x)); draw(); const px = x.h * pps, tl = $('tl'); $('moves').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); if (px < tl.scrollLeft + 40 || px > tl.scrollLeft + tl.clientWidth - 20) tl.scrollLeft = px - tl.clientWidth / 2; }

function drawSave() {
  const busy = !!job, run = $('go'); $('height').disabled = $('fps').disabled = busy; run.textContent = busy ? '멈추기' : made ? '다시 만들기' : 'MP4 만들기'; $('prog').hidden = !busy; $('got').hidden = !made || busy; $('keep').hidden = !made || busy; run.classList.toggle('sub', busy || !!made); $('saveLen').textContent = `${sc.end.toFixed(1)}초`;
  if (made) $('gotT').textContent = `완성 ${(made.blob.size / 1048576).toFixed(1)}MB${made.silent ? ' · 이 브라우저는 소리를 담지 못합니다. 크롬에서 다시 만들어 주세요.' : made.odd === 'video' ? ' · H.264로 만들지 못했습니다. 업로드가 안 되면 PC 크롬에서 다시 만들어 주세요.' : made.odd === 'audio' ? ' · 소리가 Opus 형식입니다. 앱에서 소리가 안 나면 윈도우나 맥의 크롬에서 다시 만들어 주세요.' : ''}`;
}
async function makeFilm() {
  if (job) { job.stop = true; return; } if (fetching) await fetching; if (job) return; if (grading) { $('saveM').textContent = '수 평가가 끝나면 시작합니다.'; await grading; if (job) return; } if (playing) pause(); const me = job = { stop: false }; made = null; $('saveM').textContent = ''; drawSave();
  const film = buildScene(game, JSON.parse(JSON.stringify({ ...st, drop: dropNow(), kicks: song.info.kicks, grades: gradesNow(), threats: threatsNow() }))), view = $('view'), app = document.querySelectorAll('#panel .body:not(#t-save), #tabs, #time, #moves, #undo'); app.forEach(e => { e.inert = true; });
  try { made = await exportFilm(film, { height: +$('height').value, fps: +$('fps').value }, (p, s, cv) => { $('barI').style.width = p * 100 + '%'; $('progT').textContent = `${floor(p * 100)}% · ${s}`; if (cv) { if (view.width !== 540) { view.width = 540; view.height = 960; } view.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); view.getContext('2d').drawImage(cv, 0, 0, 540, 960); } }, me); }
  catch (e) { $('saveM').textContent = e.message === 'stopped' ? '멈췄습니다.' : e.message === 'no-encoder' ? '이 브라우저는 영상을 만들지 못합니다. PC 크롬이나 엣지에서 열어 주세요.' : '영상을 만들지 못했습니다. 1080 × 1920, 30fps로 다시 만들어 주세요. (' + (e.message || e) + ')'; }
  job = null; dirty = true; app.forEach(e => { e.inert = false; }); drawSave(); if (made) saveFilm();
}
async function saveFilm() {
  $('saveM').textContent = '저장 창이 안 보이면 파일 저장을 눌러 주세요.'; try { await handOver(made); $('saveM').textContent = '저장했습니다. 다운로드 폴더에 있습니다.'; }
  catch (e) { $('saveM').textContent = e.code === 'declined' ? '저장을 취소했습니다.' : e.code === 'rate_limited' ? '저장 창이 이미 열려 있습니다. 잠시 뒤 다시 눌러 주세요.' : e.code === 'too_large' ? '파일이 너무 큽니다. 1080 × 1920으로 다시 만들어 주세요.' : '여기서는 저장할 수 없습니다. PC 크롬에서 열어 주세요. (' + (e.code || e.message || '알 수 없는 오류') + ')'; }
}
/* controls */
$('go').onclick = makeFilm; $('keep').onclick = saveFilm;
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); $('panel').scrollTop = 0; });
$('play').onclick = $('view').onclick = () => playing ? pause() : play(); $('home').onclick = () => { seek(0); $('tl').scrollLeft = 0; }; $('undo').onclick = undo;
$('loop').onclick = () => { looping = !looping; $('loop').setAttribute('aria-pressed', looping); if (looping) { if (playing) pause(); play(loopA(sc.L.find(x => x.m.i === sel) || sc.L[0])); } };
const tryPgn = t => { try { readPgn(t); } catch (e) { $('msg').textContent = e.message; return; } if (playing) pause(); commit(); openPgn(t); done(); laid = staged() ? null : layout(); gradeGame(); $('pgn').value = st.pgn; $('msg').textContent = '불러왔습니다. 연출은 자동으로 배정했습니다.'; const c = sc.L.find(x => x.m.i === sel) || sc.align; T = c.h + .45; dirty = true; };
$('load').onclick = () => tryPgn($('pgn').value); $('s0').onclick = () => tryPgn(SAMPLES[0]); $('s1').onclick = () => tryPgn(SAMPLES[3]); $('s2').onclick = () => tryPgn(SAMPLES[2]); $('s3').onclick = () => tryPgn(SAMPLES[1]); $('s4').onclick = () => tryPgn(SAMPLES[4]); $('s5').onclick = () => tryPgn(SAMPLES[5]);
$('wnew').onclick = () => { tab = 'pgn'; draw(); $('panel').scrollTop = 0; $('pgn').value = ''; $('msg').textContent = ''; $('pgn').focus(); }; $('wcopy').onclick = () => { if (job) return; const w = noteWork(); keepWork(w); change(() => { st.work = newId(); }); const c = workNow(); c.name = w.name + ' 사본'; c.fresh = false; draw(); };
$('wname').onchange = e => { const w = noteWork(), v = e.target.value.trim(); if (v) w.name = v; keepWork(w); draw(); }; $('wname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('line').onchange = async e => {
  const on = e.target.checked, pgn = st.pgn; if (!on) return change(() => { putLine(null); if (staged()) st.moves = structuredClone(staged()); else assign(true); autoTime(!staged()); }); if (grading) await grading; const l = await lineOf(game, pgn).catch(() => null); $('sum').textContent = sumText(); if (st.pgn !== pgn || job) return;
  if (!l || !l.length) { $('msg').textContent = '이어질 수순을 찾지 못했습니다.'; draw(); return; } change(() => { putLine(l); assign(true); autoTime(true); });
};
$('from').onchange = e => change(() => { st.range[0] = +e.target.value; st.range[1] = max(...st.range); assign(); retime(); }); $('to').onchange = e => change(() => { st.range[1] = +e.target.value; st.range[0] = min(...st.range); assign(); retime(); }); $('auto').onclick = () => change(() => { for (const m of Object.values(st.moves)) { delete m.beats; delete m.auto; } assign(true); autoTime(true); });
const setBpm = v => { v = clamp(Math.round(v * 100) / 100 || 110, 50, 220); change(() => { st.bpm = v; if (!song.name) { song = plainBeat(v); st.drop = null; } }, 'bpm'); $('bpm').value = v; };
$('bpm').onchange = e => setBpm(+e.target.value); $('bpmD').onclick = () => setBpm(st.bpm - 1); $('bpmU').onclick = () => setBpm(st.bpm + 1); $('half').onclick = () => setBpm(st.bpm / 2); $('dbl').onclick = () => setBpm(st.bpm * 2);
document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => change(() => { const n = +b.dataset.n; delete st.dropWas; st.drop = clamp(dropNow() + (abs(n) === 1 ? n * 60 / st.bpm : n), 0, song.buf.duration); }, 'drop')); $('hear').onclick = () => { if (playing) pause(); play(max(0, sc.align.h - 2)); stopAt = sc.align.h + 2; };
$('full').onpointerdown = e => { const f = ev => { const r = $('full').getBoundingClientRect(); change(() => { delete st.dropWas; st.drop = clamp((ev.clientX - r.left) / r.width) * song.buf.duration; }, 'drop'); }, up = () => { removeEventListener('pointermove', f); removeEventListener('pointerup', up); }; f(e); addEventListener('pointermove', f); addEventListener('pointerup', up); };
$('wave').onpointerdown = e => { const f = ev => seek((ev.clientX - $('wave').getBoundingClientRect().left) / pps); f(e); if (e.pointerType !== 'mouse') return; const up = () => { removeEventListener('pointermove', f); removeEventListener('pointerup', up); }; addEventListener('pointermove', f); addEventListener('pointerup', up); };
['musicVol', 'sfxVol', 'duck', 'bright'].forEach(k => { $(k).oninput = e => { $(k).nextElementSibling.textContent = pct(+e.target.value); }; $(k).onchange = e => change(() => { st[k] = +e.target.value; }, k); }); ['side', 'hero', 'light', 'dark'].forEach(k => { $(k).onchange = e => change(() => { st[k] = e.target.value; }, k); }); ['faceFoe', 'faceHero', 'numbers'].forEach(k => { $(k).onchange = e => change(() => { st[k] = e.target.checked; }); }); $('calls').onchange = e => change(() => { st.calls = e.target.checked; }); $('marks').onchange = e => { change(() => { st.marks = e.target.value; st.moff = e.target.value === 'none' ? 1 : 0; }); gradeGame(); };
$('songF').onchange = async e => {
  const files = [...e.target.files], got = [], bad = []; e.target.value = ''; if (!files.length || job) return; if (playing) pause(); navigator.storage?.persist?.().catch(() => { });
  for (const [i, f] of files.entries()) { $('songM').textContent = files.length > 1 ? `노래를 분석하는 중… ${i + 1}/${files.length}` : '노래를 분석하는 중…'; await new Promise(r => setTimeout(r, 30)); try { got.push(await shelve(f.name.replace(/\.[^.]+$/, ''), await f.arrayBuffer())); } catch (err) { bad.push(f.name); } }
  const best = got.length > 1 ? rank().find(f => got.includes(f.t)).t : got[0]; try { if (best) await wear(best); } catch (err) { bad.push(best.n); }
  $('songM').textContent = [!best ? '' : got.length > 1 ? `${got.length}곡을 넣고 이 기보에 가장 맞는 노래를 골랐습니다.` : best.info.drops.length ? `${st.bpm} BPM, 드롭 후보 ${best.info.drops.length}개. 파형을 누르면 드롭이 옮겨집니다.` : `${st.bpm} BPM. 드롭을 찾지 못했습니다. 파형을 눌러 정해 주세요.`,
    got.some(t => t.ab) ? '이 브라우저에 저장하지 못해 새로고침하면 사라집니다.' : '', bad.length ? `열 수 없는 파일: ${bad.join(', ')}. MP3나 WAV로 바꿔서 넣어 주세요.` : ''].filter(Boolean).join(' '); draw();
};
const plain = () => { song = plainBeat(st.bpm); st.songId = null; st.drop = null; delete st.dropWas; };
$('songX').onclick = () => { turn++; if (playing) pause(); change(plain); $('songM').textContent = '기본 비트로 돌아왔습니다. 노래는 보관함에 남아 있습니다.'; };
const saveSounds = () => store('readwrite', s => s.put(Object.entries(SOUNDS).filter(([, v]) => v.ab).map(([id, v]) => ({ id, n: v.n, ab: v.ab })), 'sounds')).catch(() => { });
$('sndF').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const ab = await f.arrayBuffer(), keep = ab.slice(0); SOUNDS['u' + Date.now()] = { n: f.name.replace(/\.[^.]+$/, ''), buf: await decode(ab), ab: keep }; saveSounds(); draw(); } catch (err) { $('songM').textContent = '이 효과음은 열 수 없습니다. MP3나 WAV로 바꿔서 넣어 주세요.'; } };
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); playing ? pause() : play(); } else if (e.key === 'ArrowRight' && e.target.type !== 'range' && sel < st.range[1]) pick(sel + 1); else if (e.key === 'ArrowLeft' && e.target.type !== 'range' && sel > st.range[0]) pick(sel - 1); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });

async function start(d) {
  if (!d?.st) d = null;
  let s = d && d.st; if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  await loadPieces(ASSET.pieces); await openWorks(); song = plainBeat(s?.bpm || 110);
  try { if (!s) throw 0; st = { ...fresh(''), ...s }; openPgn(st.pgn, true); if (!(st.range?.[1] < game.plies.length)) throw 0; if (st.v < 3) { if (st.v < 2) assign(); if (game.plies[st.range[1]].mate) st.dance = 3; st.v = 3; }
    if (st.v < 4) { st.rush = st.open && st.open !== 'none' ? RUSH : 0; if (st.rush) delete st.moves[st.range[0]]?.beats; delete st.open; st.v = 4; } catchUp(st); } catch (e) { st = { ...fresh(SAMPLES[0]), songId: s?.songId }; openPgn(st.pgn); laid = layout(); }
  if (d) { sel = d.sel ?? sel; tab = d.tab || tab; } else if (s) sel = Object.keys(st.moves).map(Number).find(i => st.moves[i].card && i >= st.range[0]) ?? st.range[0];
  base = JSON.stringify(st); build(); T = d?.T ?? max(0, sc.align.h - .55); touched = !!d; draw(); requestAnimationFrame(frame); document.fonts?.ready.then(() => { dirty = true; });
  await Promise.all(BUILT_IN.map(async k => { try { SOUNDS[k].buf = await decode(bytesOf(SOUNDS[k].src)); } catch (e) { } }));
  try { const q = await store('readonly', s => s.get('sounds')); for (const v of q || []) SOUNDS[v.id] = { n: v.n, ab: v.ab, buf: await decode(v.ab.slice(0)) }; } catch (e) { }
  try {
    const old = await openShelf(); if (old && !st.songId) st.songId = old.id; const id = st.songId, me = turn, q = id && await fetchSong(id).catch(() => null);
    if (id && me === turn) { if (!q) plain(); else { const t = tracks.find(t => t.id === id); song = q; if (old && s?.drop == null) { st.bpm = t.bpm; st.drop = t.info.drops[0] ?? 0; delete st.dropWas; autoTime(); } t.bpm = st.bpm; } base = JSON.stringify(st); try { localStorage.setItem(KEY, base); } catch (e) { } }
  } catch (e) { }
  await needPhotos(); tidyPhotos(); if (!playing) { build(); noteWork(); draw(); }
  gradeGame();
  const ro = new ResizeObserver(() => { drawTime(); if (tab === 'song') drawSong(); }); ro.observe($('tl'));
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ st, sel, tab, T })); hot?.ready ? hot.ready(start) : start(hot?.data);
window.__t = { get made() { return made; }, exportFilm, mixdown, get sc() { return sc; }, get st() { return st; }, get song() { return song; }, get tracks() { return tracks; }, get works() { return works; }, get evals() { return evals; }, threatsNow, get grading() { return grading; }, gradeGame, gradesNow, evalText, bestText, warp, rank, seek, render, build, draw, analyse, PHOTO };
