/* ---------- 4b. Saving: draw every frame, mix the sound, pack both into one MP4 ---------- */
let job = null, made = null;                                         // job = running export, made = finished { blob, name }
const saver = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
const getEncoder = async () => { const own = $('encoder'); if (own) return import(URL.createObjectURL(new Blob([own.textContent], { type: 'text/javascript' }))); let e; for (const u of ['./lib/mediabunny.min.mjs', 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.7/dist/bundles/mediabunny.min.mjs']) try { return await import(new URL(u, document.baseURI).href); } catch (x) { e = x; } throw e; };
async function mixdown(sc) { const sr = 48000, off = new OfflineAudioContext(2, Math.ceil(sc.end * sr), sr); wire(off, sc, 0, 0); return off.startRendering(); }
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
async function exportFilm(sc, { height, fps }, tell, me) {
  if (typeof VideoEncoder === 'undefined') throw Error('no-encoder');
  tell(0, '준비하고 있어요'); const M = await getEncoder(), w = height * 9 / 16, rate = (height > 1920 ? 40e6 : 16e6) * (fps > 30 ? 1.25 : 1), pick = async (list, ok) => { for (const c of list) if (await ok(c)) return c; return null; };
  const vc = await pick(['avc', 'hevc', 'vp9', 'av1'], c => M.canEncodeVideo(c, { width: w, height, bitrate: rate })), ac = await pick(['aac', 'opus'], c => M.canEncodeAudio(c, { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 })); if (!vc) throw Error('no-encoder');
  try { await document.fonts.load('900 40px Inter'); } catch (e) { }
  const cv = mk(w, height), out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }), vs = new M.CanvasSource(cv, { codec: vc, bitrate: rate, keyFrameInterval: 1 }), as = ac ? new M.AudioBufferSource({ codec: ac, bitrate: 192000 }) : null;
  out.addVideoTrack(vs, { frameRate: fps }); if (as) out.addAudioTrack(as); await out.start();
  try {
    if (as) { tell(.01, '소리를 섞고 있어요'); await as.add(await mixdown(sc)); as.close(); }
    const n = Math.round(sc.end * fps), t0 = performance.now(); let shown = 0;
    for (let i = 0; i < n; i++) {
      if (me.stop) throw Error('stopped'); render(cv, sc, i / fps); await vs.add(i / fps, 1 / fps); const now = performance.now();
      if (now - shown > 200) { shown = now; const left = (now - t0) / (i + 1) * (n - i - 1) / 1000; tell(.02 + .96 * (i + 1) / n, i > fps ? `${left > 90 ? Math.round(left / 60) + '분' : Math.max(1, Math.ceil(left / 5) * 5) + '초'}쯤 남았어요` : '그리고 있어요', cv); await breathe(); }
    }
    tell(.99, '파일로 묶고 있어요'); vs.close(); await out.finalize();
  } catch (e) { try { await out.cancel(); } catch (x) { } throw e; }
  return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), name: 'chess-edit.mp4', odd: vc !== 'avc' ? 'video' : ac && ac !== 'aac' ? 'audio' : '', silent: !ac };
}
async function handOver(f) {
  const d = saver && await saver; if (d) { await d.save({ filename: f.name, data: f.blob }); return; }
  if (window.claude?.use) throw { code: 'unavailable' }; const a = el('a', { href: URL.createObjectURL(f.blob), download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
