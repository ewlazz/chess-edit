/* ---------- Works: every game keeps its own edit in this browser ---------- */
/* localStorage holds the edit on screen; IndexedDB work:id holds one record per edit, { id, name, st, at, n, sec, shot } */
let works = [], saving = 0;
const newId = () => 'w' + Date.now().toString(36) + floor(Math.random() * 1296).toString(36), workNow = () => works.find(w => w.id === st.work);
const NAMES = ['라스커 vs 토머스', '라스커 함정', '블랙번 함정', '오페라 게임', '그레코 스머더드', '에일리언 갬빗'];
const nameOf = () => { const i = SAMPLES.indexOf(st.pgn), a = game.white !== '백' ? game.white : '', b = game.black !== '흑' ? game.black : ''; if (i >= 0) return NAMES[i]; if (a || b) return `${a || '백'} vs ${b || '흑'}`; const p = game.plies; return `1. ${p[0].san}${p[1] ? ' ' + p[1].san : ''}${p.length > 2 ? ' … ' + p.at(-1).san : ''}`; };
function noteWork() {                                                // put the edit on screen into its record
  if (!st.work) { st.work = newId(); base = JSON.stringify(st); try { localStorage.setItem(KEY, base); } catch (e) { } } let w = workNow(); if (!w) works.push(w = { id: st.work, name: nameOf(), at: Date.now() });
  const now = JSON.stringify(st); if (w.key !== now) { if (w.key) w.at = Date.now(); w.key = now; w.st = JSON.parse(now); w.n = sc.L.length; w.sec = sc.end; w.song = song.name; clearTimeout(saving); saving = setTimeout(flushWork, 700, w); } return w;
}
function flushWork(w) {
  if (job || playing) { saving = setTimeout(flushWork, 1500, w); return; } if (!works.includes(w)) return;
  if (w.id === st.work) { const c = mk(108, 192); render(c, sc, min(sc.align.h + .2, sc.end)); w.shot = c.toDataURL('image/jpeg', .8); dirty = true; } keepWork(w); if (tab === 'work') drawWorks();
}
const keepWork = w => { const { key, ...rec } = w; store('readwrite', s => s.put(rec, 'work:' + w.id)).catch(() => { }); };
async function openWorks() { try { works = await store('readonly', s => s.getAll(IDBKeyRange.bound('work:', 'work:\uffff'))); works.forEach(w => { w.key = JSON.stringify(w.st); }); } catch (e) { } }
function tidyWorks() { const w = workNow(); if (w && w.fresh && SAMPLES.includes(w.st.pgn)) { works = works.filter(x => x !== w); store('readwrite', s => s.delete('work:' + w.id)).catch(() => { }); } }   // an example only looked at leaves nothing behind
async function openWork(w) {
  if (job) return; clearTimeout(saving); const old = workNow(); if (old && old.st) keepWork(old); const me = ++turn, to = JSON.parse(JSON.stringify(w.st)), s = to.songId && to.songId !== song.id ? await fetchSong(to.songId).catch(() => null) : null; if (me !== turn || job) return; if (playing) pause(); commit();
  if (evals.pgn !== to.pgn) evals = { pgn: null, E: {} };
  st = catchUp({ ...fresh(to.pgn), ...to, work: w.id }); game = readPgn(st.pgn, st.line); if (s) song = s; else if (!st.songId) song = plainBeat(st.bpm); else if (st.songId !== song.id) plain();
  sel = Object.keys(st.moves).map(Number).find(i => st.moves[i].card && i >= st.range[0]) ?? st.range[0]; T = 0; touched = true; done(); T = min(sc.end, sc.align.h + .2); dirty = true; $('panel').scrollTop = 0; gradeGame();
}
let sureW = null;
function drawWorks() {
  const list = [...works].filter(w => w.st).sort((a, b) => b.at - a.at), me = workNow(); if (document.activeElement !== $('wname')) $('wname').value = me?.name || '';
  $('works').replaceChildren(...list.map((w, i) => {
    const d = new Date(w.at), b = el('button', { className: 'sg wk', onclick: () => { if (w.id !== st.work) openWork(w); } }, w.shot ? el('img', { src: w.shot, alt: '' }) : el('span', { className: 'ph' }), el('span', { className: 'wt' }, el('b', { textContent: w.name }), el('span', { textContent: `${w.n}수 · ${w.sec.toFixed(1)}초 · ${d.getMonth() + 1}월 ${d.getDate()}일` }), el('span', { textContent: w.song || '기본 비트' }))); if (w.id === st.work) b.setAttribute('aria-current', true);
    const x = el('button', { className: sureW === w.id ? 'del' : 'del ic', ariaLabel: w.name + ' 지우기', title: '지우기', onclick: async () => { if (sureW !== w.id) { sureW = w.id; drawWorks(); $('works').querySelectorAll('.del')[i]?.focus(); return; } sureW = null; if (job) return; works = works.filter(q => q !== w); clearTimeout(saving); await store('readwrite', s => s.delete('work:' + w.id)).catch(() => { }); past = past.filter(q => JSON.parse(q).work !== w.id); if (w.id === st.work) { const next = list.find(q => q !== w); if (next) { await openWork(next); past.pop(); draw(); } else { openPgn(SAMPLES[0]); past = []; done(); } } else draw(); }, onblur: () => { if (sureW === w.id) setTimeout(() => { if (sureW === w.id && !document.activeElement?.classList.contains('del')) { sureW = null; drawWorks(); } }, 150); } }, sureW === w.id ? '지우기' : icon('x'));
    return el('div', { className: 'slot' }, b, x);
  }));
}
