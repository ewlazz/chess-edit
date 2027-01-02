/* ---------- 4. Sound: tempo and drop finding, playback in step with the picture ---------- */
const SOUNDS = { queen: { n: 'the queen', src: ASSET.queen, buf: null }, rook: { n: 'the rook', src: ASSET.rook, buf: null }, bishop: { n: 'the bishop', src: ASSET.bishop, buf: null }, knight: { n: 'the knight', src: ASSET.knight, buf: null }, gambit: { n: 'alien gambit', src: ASSET.gambit, buf: null }, sting: { n: '탁월', src: ASSET.sting, buf: null, hit: 1 }, brilliant: { n: 'brilliant', src: ASSET.brilliant, buf: null, hit: 1 } };   // hit: starts as the piece lands, the others end there
const BUILT_IN = Object.keys(SOUNDS);
let AC = null, song = null;                                         // song = { name, buf, peaks, info }
const audio = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
const bytesOf = uri => { const b = atob(uri.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const decode = ab => new Promise((ok, no) => { const p = audio().decodeAudioData(ab, ok, no); if (p) p.catch(no); });

function analyse(buf) {
  const sr = buf.sampleRate, n = buf.length, chs = []; for (let c = 0; c < min(2, buf.numberOfChannels); c++) chs.push(buf.getChannelData(c));
  const hop = Math.round(sr * .01), N = floor(n / hop), lo = new Float32Array(N), hi = new Float32Array(N), a = 1 - exp(-2 * PI * 140 / sr); let y1 = 0, y2 = 0;
  for (let i = 0; i < N; i++) { let el = 0, eh = 0; for (let j = i * hop, e = j + hop; j < e; j++) { let v = 0; for (const c of chs) v += c[j]; v /= chs.length; y1 += a * (v - y1); y2 += a * (y1 - y2); el += y2 * y2; const h = v - y1; eh += h * h; } lo[i] = Math.sqrt(el / hop); hi[i] = Math.sqrt(eh / hop); }
  const top = x => { const s = Float32Array.from(x).sort(); return s[floor(N * .98)] || 1e-6; }, lm = top(lo), hm = top(hi);
  const on = new Float32Array(N), kl = new Float32Array(N);
  for (let i = 2; i < N; i++) { kl[i] = max(0, lo[i] - (lo[i - 1] + lo[i - 2]) / 2) / lm; on[i] = kl[i] + .5 * max(0, hi[i] - (hi[i - 1] + hi[i - 2]) / 2) / hm; }
  const m = on.reduce((s, v) => s + v, 0) / N, o = on.map(v => v - m), ac = lag => { const k = floor(lag), f = lag - k; let s = 0; for (let i = 0; i + k + 1 < N; i++) s += o[i] * (o[i + k] * (1 - f) + o[i + k + 1] * f); return s; };
  // coarse tempo from self-similarity at one beat, two beats and one bar; then a fine pass over long spans
  let best = [0, 120]; for (let b = 70; b < 180; b += .5) { const L = 6000 / b, s = (ac(L) + .8 * ac(2 * L) + .9 * ac(4 * L)) * exp(-.5 * (Math.log2(b / 122) / .55) ** 2); if (s > best[0]) best = [s, b]; }
  let fine = [-1e9, best[1]]; for (let b = best[1] - 1; b <= best[1] + 1; b += .05) { const L = 6000 / b, s = ac(16 * L) + ac(32 * L); if (s > fine[0]) fine = [s, b]; }
  let bpm = Math.round(fine[1] * 20) / 20; if (abs(bpm - Math.round(bpm)) <= .15) bpm = Math.round(bpm);
  // drop: a loud part that lasts at least four bars, right after a quieter bar; early ones win ties
  const pre = x => { const s = new Float64Array(N + 1); for (let i = 0; i < N; i++) s[i + 1] = s[i] + x[i]; return (p, q) => (s[min(N, max(0, q | 0))] - s[min(N, max(0, p | 0))]) / max(1, (q | 0) - (p | 0)); };
  const E = pre(lo.map((v, i) => v / lm + hi[i] / hm + 5 * kl[i])), beat = 6000 / bpm, bar = beat * 4, c = [];
  for (let i = floor(bar); i < N - bar * 4; i++) { if (kl[i] < .2) continue; let lowest = 9; for (let b = 0; b < 4; b++) lowest = min(lowest, E(i + b * bar, i + (b + 1) * bar)); c.push({ t: i / 100, v: lowest - E(i - bar, i) + min(.12, kl[i] * .15) - i / 100 * .002 }); }
  c.sort((p, q) => q.v - p.v); const drops = []; for (const q of c) { if (drops.length >= 4) break; if (drops.every(d => abs(d.t - q.t) > beat * 8 / 100) && q.v > .08) drops.push(q); }
  // settle on the first strong kick around that moment
  const sharp = t => { const m = Math.round(t * 100), a = max(2, m - 18), z = min(N - 2, m + 18); let pk = 0; for (let i = a; i <= z; i++) pk = max(pk, kl[i]); for (let i = a; i <= z; i++) if (kl[i] >= pk * .7 && kl[i] >= kl[i + 1]) return i / 100 + .008; return t; };
  const kicks = []; for (let i = 2; i < N - 2; i++) if (kl[i] > .3 && kl[i] >= kl[i - 1] && kl[i] >= kl[i + 1] && (!kicks.length || i / 100 - kicks.at(-1).t > .11)) kicks.push({ t: i / 100, v: clamp(kl[i] * 1.1) });
  // how loud each quarter of a second is, half bass and half the rest, against the loud parts of the song
  const PL = pre(lo), PH = pre(hi), raw = Array.from({ length: floor(N / 25) }, (_, i) => [PL(i * 25, i * 25 + 25), PH(i * 25, i * 25 + 25)]), hv = k => { const s = raw.map(v => v[k]).sort((p, q) => p - q); return s[floor(s.length * .9)] || 1e-6; }, tl = hv(0), th = hv(1);
  return { bpm, drops: drops.map(d => sharp(d.t)), kicks, level: raw.map(([p, q]) => Math.round(50 * (min(1, p / tl) + min(1, q / th))) / 100) };
}
function peaksOf(buf, n = 1400) { const d = buf.getChannelData(0), s = d.length / n, out = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let j = floor(i * s), e = floor((i + 1) * s); j < e; j += 7) m = max(m, abs(d[j])); out[i] = m; } return out; }
function plainBeat(bpm) {                                            // a simple beat to edit against until a song is added
  const sr = 22050, beat = 60 / bpm, len = beat * 72, d = new Float32Array(floor(len * sr)), kicks = [], drop = beat * 16; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const put = (t, dur, f) => { const s = floor(t * sr); for (let i = 0; i < dur * sr && s + i < d.length; i++) d[s + i] += f(i / sr); };
  const kick = (t, v) => { kicks.push({ t, v }); put(t, .34, u => v * .8 * sin(2 * PI * (46 * u + 9 * (1 - exp(-26 * u)))) * exp(-9 * u)); };
  for (let b = 0; b < 72; b++) { const t = b * beat, on = b >= 16; if (on) { kick(t, 1); if (b % 4 === 2) kick(t + beat * .5, .8); put(t + beat / 2, .28, u => .16 * Math.sign(sin(2 * PI * 55 * u)) * exp(-7 * u)); if (b % 2) put(t, .16, u => .22 * rnd() * exp(-26 * u)); } else if (b >= 8 && b < 15 && b % 2 === 0) kick(t, .5); put(t + beat / 2, .05, u => (on ? .10 : .05) * rnd() * exp(-70 * u)); }
  const buf = audio().createBuffer(1, d.length, sr); buf.copyToChannel(d, 0); return { name: null, buf, peaks: peaksOf(buf), info: { bpm, drops: [drop], kicks } };
}
const SOFT = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 4, a = Math.abs(x), k = .82; return Math.sign(x) * (a < k ? a : k + (.97 - k) * Math.tanh((a - k) / (.97 - k))); });
const CALL = .65;                                                      // how loud a call sits on top of the full song
/* Song, effects and ducking, wired into a live or an offline context: second t of the edit sounds at t0 */
function wire(ac, sc, t, t0) {
  const calm = x => x.brink && loudAt(song.info, sc.songAt + x.h, sc.songAt + x.brink.end) < .5 * loudAt(song.info, sc.songAt + x.brink.end, sc.songAt + x.brink.end + 3), under = sc.L.filter(x => sunk(x) && !calm(x));   // a part that is quiet already stays as it is
  const S = sc.S, stop = [], press = () => { const c = ac.createDynamicsCompressor(); c.threshold.value = -3; c.ratio.value = 20; c.attack.value = .002; c.release.value = .08; return c; }, out = press(), call = press();   // the song and the calls are levelled apart, so a call never pushes the song down
  // undo the compressor's own boost, then round off whatever still sticks out
  const trim = ac.createGain(), clip = ac.createWaveShaper(); trim.gain.value = .9 / 4; clip.curve = SOFT; const loud = ac.createGain(); loud.gain.value = CALL; out.connect(trim); call.connect(loud); loud.connect(trim); trim.connect(clip); clip.connect(ac.destination);
  const mg = ac.createGain(), fade = ac.createGain(), when = x => t0 + max(0, x - t), cut = ac.createGain(), lp = under.length ? ac.createBiquadFilter() : null; if (lp) { lp.type = 'lowpass'; lp.frequency.value = 2e4; lp.Q.value = .5; mg.connect(lp); lp.connect(cut); } else mg.connect(cut); const last = sc.outro ? ac.createBiquadFilter() : null; if (last) { last.type = 'lowpass'; last.frequency.value = 2e4; last.Q.value = .5; cut.connect(last); last.connect(fade); } else cut.connect(fade); fade.connect(out); const vol = S.musicVol;
  const spans = sc.sounds.filter(s => SOUNDS[s.id].buf), inside = spans.some(s => t >= s.t && t < s.t + s.d); mg.gain.setValueAtTime(inside ? vol * S.duck : vol, t0);
  spans.forEach(s => { if (s.t + s.d <= t) return; if (s.t > t) { mg.gain.setValueAtTime(vol, when(s.t - .04)); mg.gain.linearRampToValueAtTime(vol * S.duck, when(s.t)); } mg.gain.setValueAtTime(vol * S.duck, when(s.t + s.d - .012)); mg.gain.linearRampToValueAtTime(vol, when(s.t + s.d)); });
  under.forEach(x => { const m = muffle(x, sc.beat); follow(lp.frequency, m.hz, t, when, true); follow(cut.gain, m.vol, t, when); });   // a blunder pushes the song under water, the answer lets it out
  if (sc.outro) { const a = sc.outro.sink, d = sc.end - a; follow(last.frequency, [[a, 18000], [a + .67 * d, 260], [sc.end, 240]], t, when, true); follow(fade.gain, [[a, 1], [a + .25 * d, .84], [a + .5 * d, .5], [a + .75 * d, .16], [sc.end, 0]], t, when); }   // the song goes down with the picture
  else if (sc.seam) { fade.gain.setValueAtTime(1, t0); fade.gain.setValueAtTime(1, when(sc.end - .02)); fade.gain.linearRampToValueAtTime(0, when(sc.end)); } else {
  fade.gain.setValueAtTime(t > sc.end - 1.2 ? max(0, (sc.end - t) / 1.2) : 1, t0); if (t < sc.end - 1.2) fade.gain.setValueAtTime(1, when(sc.end - 1.2)); fade.gain.linearRampToValueAtTime(0, when(sc.end)); }
  const play = (buf, at, to, off0 = 0) => { const n = ac.createBufferSource(); n.buffer = buf; n.connect(to); const off = off0 + max(0, t - at); if (off < buf.duration) { n.start(when(at), off); stop.push(n); } };
  if (song) { const at = -sc.songAt; at >= 0 ? play(song.buf, at, mg) : play(song.buf, 0, mg, sc.songAt); }
  spans.forEach(s => { if (s.t + s.d <= t) return; const g = ac.createGain(); g.gain.value = 4.4 * S.sfxVol; g.connect(call); play(SOUNDS[s.id].buf, s.t, g); });
  return { t0, t, stop, out: clip };
}
/* Play the edit from second t. The audio clock drives the picture. */
let live = null;
function startAudio(sc, t) { const ac = audio(); live = wire(ac, sc, t, ac.currentTime + .06); return live; }
function stopAudio() { if (!live) return; live.stop.forEach(n => { try { n.stop(); } catch (e) { } }); const o = live.out; setTimeout(() => o.disconnect(), 60); live = null; }
const audioTime = () => live ? max(live.t, live.t + AC.currentTime - live.t0 - (AC.outputLatency || AC.baseLatency || 0)) : 0;
/* Songs stay in this browser only, so a reload does not lose them */
const store = (mode, fn) => new Promise((ok, no) => { try { const q = indexedDB.open('chess-edit', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onerror = () => no(q.error); q.onsuccess = () => { const x = q.result.transaction('f', mode), r = fn(x.objectStore('f')); x.oncomplete = () => ok(r.result); x.onerror = x.onabort = () => no(x.error || r.error); }; } catch (e) { no(e); } });
