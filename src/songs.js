/* ---------- Songs: a shelf of songs kept in this browser, and which one suits the game ---------- */
/* One small record (track:id) and one block of bytes (bytes:id) per song, so listing them never loads the audio */
const HEARD = 2; let tracks = [], loaded = new Map(), turn = 0;      // HEARD: raise it when analyse() changes, and songs are measured again
const keepTrack = t => store('readwrite', s => { const { ab, ...m } = t; return s.put(m, 'track:' + t.id); });
async function shelve(name, ab) {                                    // the same file twice stays one song
  const same = tracks.find(t => t.n === name && t.size === ab.byteLength); if (same) return same;
  const copy = ab.slice(0), buf = await decode(ab), info = analyse(buf), t = { id: 's' + Date.now().toString(36) + tracks.length, n: name, size: copy.byteLength, dur: buf.duration, bpm: info.bpm, info, heard: HEARD, at: Date.now() };
  try { await store('readwrite', s => s.put(copy, 'bytes:' + t.id)); await keepTrack(t); } catch (e) { t.ab = copy; }   // no room or no storage: it lives until the page closes
  tracks.push(t); hold(t, buf); return t;
}
function hold(t, buf) { const s = { id: t.id, name: t.n, buf, peaks: peaksOf(buf, max(1400, floor(buf.duration * 100))), info: t.info }; loaded.delete(t.id); loaded.set(t.id, s); if (loaded.size > 3) loaded.delete(loaded.keys().next().value); return s; }
async function fetchSong(id) {
  if (loaded.has(id)) return loaded.get(id); const t = tracks.find(t => t.id === id); if (!t) return null;
  const ab = t.ab || await store('readonly', s => s.get('bytes:' + id)).catch(() => null); if (!ab) return null;
  const buf = await decode(ab.slice(0)); if (t.heard !== HEARD) { t.info = analyse(buf); t.heard = HEARD; keepTrack(t).catch(() => { }); } return hold(t, buf);
}
async function dropTrack(t) { tracks = tracks.filter(x => x !== t); loaded.delete(t.id); await store('readwrite', s => s.delete('bytes:' + t.id)).catch(() => { }); await store('readwrite', s => s.delete('track:' + t.id)).catch(() => { }); }
async function openShelf() {
  try { tracks = (await store('readonly', s => s.getAll(IDBKeyRange.bound('track:', 'track:\uffff')))).sort((a, b) => a.at - b.at); } catch (e) { }
  try { const q = await store('readonly', s => s.get('song')); if (q?.ab) { const t = await shelve(q.name, q.ab); if (!t.ab) await store('readwrite', s => s.delete('song')); return t; } } catch (e) { }   // the single song older versions kept
}
/* How well a song carries this game: try it at each of its drops, lay the moves out as usual, and see where they land */
const paceOf = L => { const k = clamp((L.length - 3) / 9); return 104 + 26 * k + (L.some(x => x.card === 'flee') ? 4 : 0); };
function judge(t) {
  const L = sc.L, z = L.at(-1), A = sc.align, B = sc.beat, on = x => t.info.drops.some(d => abs(d - sc.songAt - x.h) < .07), big = L.filter(x => x.kind && x !== A && x !== z), why = [], but = [];
  let s = 60; const pace = Math.log2(t.bpm / paceOf(L)), pull = L.reduce((n, x) => { const m = st.moves[x.m.i]; return n + (m?.auto ? abs(x.beats - (x.was ?? x.beats)) : 0); }, 0) / L.length, hits = big.filter(on).length;
  const long = isLong() && paced; if (!long && z.m.mate && z !== A) { if (on(z)) { s += 40; why.push('메이트가 드롭에 맞음'); } else but.push('메이트가 드롭을 벗어남'); }
  if (long && paced.lift > .3) { s += 40 * min(1, paced.lift * 1.4); why.push('마지막 수가 큰 드롭에 맞음'); }
  if (hits) { s += 8 * min(2, hits); why.push(`희생 ${hits + 1}번이 드롭에 맞음`); } s += 4 * min(2, big.filter(x => { const r = ((x.h - A.h) / B) % 4; return min(r, 4 - r) < .1; }).length);
  s -= 20 * (long ? 0 : pull) + 60 * abs(pace); if (abs(pace) < .1) why.push(t.bpm >= 122 ? '빠른 속도' : t.bpm <= 110 ? '묵직한 속도' : '알맞은 속도'); else but.push((abs(pace) < .3 ? '조금 ' : '') + (pace > 0 ? '빠름' : '느림'));
  if (sc.songAt < -.05) { s -= 35; but.unshift('앞부분에 노래가 없음'); } if (sc.songAt + sc.end > t.dur + .3) { s -= 35; but.unshift('노래가 먼저 끝남'); } if (!t.info.drops.length) { s -= 30; but.unshift('드롭을 찾지 못함'); }
  return { t, s, why, but };
}
let fitKey = '', fits = [];
function rank() {                                                    // best first; the edit itself is left as it was
  const { drop, dropWas, bpm, songId, musicVol, sfxVol, duck, light, dark, bright, ...rest } = st, key = JSON.stringify([rest, tracks.map(t => [t.id, t.bpm, t.heard])], (k, v) => k === 'auto' || k === 'beats' ? undefined : v) + JSON.stringify(Object.entries(st.moves).filter(([, m]) => m.beats != null && !m.auto).map(([i, m]) => [i, m.beats]));
  if (key === fitKey) return fits; const was = [st, song, sc, T, $('sum').textContent], plain = JSON.stringify(st);
  try {
    fits = tracks.map(t => (t.info.drops.length ? t.info.drops : [0]).map((d, i) => {
      st = JSON.parse(plain); delete st.dropWas; st.bpm = t.bpm; st.drop = d; song = { name: t.n, info: t.info, buf: { duration: t.dur } }; for (const m of Object.values(st.moves)) if (m.auto) { delete m.beats; delete m.auto; }
      build(); const base = sc.L.map(x => x.beats); autoTime(); build(); sc.L.forEach((x, k) => { x.was = base[k]; }); const j = judge(t); return { ...j, s: j.s - 3 * i, drop: d };
    }).sort((a, b) => b.s - a.s)[0]).sort((a, b) => b.s - a.s);
  } finally { [st, song, sc, T] = was; $('sum').textContent = was[4]; } fitKey = key; return fits;
}
/* Put a song from the shelf under the edit */
async function wear(t, hear) {
  const me = ++turn, s = await fetchSong(t.id); if (me !== turn || job) return false; if (!s) throw Error('gone'); if (playing) pause(); const f = rank().find(f => f.t === t); commit();
  song = s; st.songId = t.id; st.bpm = t.bpm; delete st.dropWas; st.drop = f?.drop ?? t.info.drops[0] ?? 0; autoTime(); done(); if (hear) { play(max(0, sc.align.h - 2)); stopAt = sc.align.h + 3; } return true;
}
