/* ---------- 2f. Photo ending: the winner comes up over the board, the pictures go there and back, and the last one sinks to the first frame ---------- */
/* st.photos holds { id, s, x, y } per picture; the picture itself stays in this browser under photo:id, { id, n, ab, type, bg } */
const PHOTO = new Map(), MOST = 5, REF = .545;                         // REF: every move of a picture keeps this length in seconds, at any tempo
const fromBytes = (ab, type) => createImageBitmap(new Blob([ab], { type: type || 'image/png' }));
const still = (src, w, h, fn) => { const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; fn ? fn(g) : g.drawImage(src, 0, 0, w, h); return c; };
async function packPhoto(file, most, type) { const im = await createImageBitmap(file), k = min(1, most / max(im.width, im.height)), c = still(im, Math.round(im.width * k), Math.round(im.height * k)), b = await new Promise(r => c.toBlob(r, type, .92)); return { ab: await b.arrayBuffer(), type: b.type }; }
/* Where the head is: the top of the cut-out, and its width before the shoulders open */
function findHead(im) {
  const w = 160, h = max(8, Math.round(160 * im.height / im.width)), d = still(im, w, h).getContext('2d').getImageData(0, 0, w, h).data, A = (x, y) => d[(y * w + x) * 4 + 3]; let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 20) clear++; if (clear < w * h * .06) return null;
  let top = 0, x = -1; for (; top < h && x < 0; top++) { let a = -1, b = -1; for (let i = 0; i < w; i++) if (A(i, top) > 128) { if (a < 0) a = i; b = i; } if (b - a >= 4) x = (a + b) / 2; } if (x < 0) return null;
  let wide = 0, mid = x; const rows = []; for (let y = top; y < h; y++) { let a = Math.round(mid), b = a; if (A(a, y) <= 128) break; while (a > 0 && A(a - 1, y) > 128) a--; while (b < w - 1 && A(b + 1, y) > 128) b++; rows.push([a, b]); const n = b - a; if (y - top < 6 || n < wide * 1.25) mid = (a + b) / 2; }
  for (let i = 0; i < rows.length; i++) { const n = rows[i][1] - rows[i][0]; if (i > wide * .6 && i > 8 && (n < wide * .9 || n > wide * 1.18)) break; if (n > wide) { wide = n; x = (rows[i][0] + rows[i][1]) / 2; } if (i >= wide * 1.25) break; }
  return { x: x / w, top: top / h, w: wide / w };
}
async function readPhoto(r) { const im = await fromBytes(r.ab, r.type), bg = r.bg ? await fromBytes(r.bg, 'image/jpeg') : null; PHOTO.set(r.id, { id: r.id, n: r.n, im, bg, head: findHead(im), thumb: still(im, 72, 128, g => { const k = max(72 / im.width, 128 / im.height); g.drawImage(im, (72 - im.width * k) / 2, 0, im.width * k, im.height * k); }).toDataURL('image/webp', .8), kept: {} }); }
const photosOf = S => (S.photos || []).filter(p => PHOTO.has(p.id)).slice(0, MOST);
let fetching = null;
function needPhotos() {                                              // bring in what the edit on screen names and is not open yet
  const miss = (st.photos || []).filter(p => !PHOTO.has(p.id)); if (!miss.length || fetching) return fetching;
  return fetching = Promise.all(miss.map(async p => { const r = await store('readonly', s => s.get('photo:' + p.id)).catch(() => null); if (r) await readPhoto(r); })).catch(() => { }).finally(() => { fetching = null; if (miss.some(p => PHOTO.has(p.id)) && !job) { const was = playing; if (was) pause(); build(); draw(); if (was) play(); } });
}
async function tidyPhotos() { try { const keys = await store('readonly', s => s.getAllKeys(IDBKeyRange.bound('photo:', 'photo:\uffff'))), used = new Set([st, ...works.map(w => w.st)].flatMap(s => (s?.photos || []).map(p => 'photo:' + p.id))); for (const k of keys) if (!used.has(k)) await store('readwrite', s => s.delete(k)); } catch (e) { } }   // only when the page opens: undo may still want one

/* A short film gets a short ending: once through the first pictures, and out in about four seconds */
const BRIEF = { film: 25, most: 4.5 }, briefOutro = sc => sc.S.outro ? sc.S.outro === 'short' : sc.L.at(-1).h < BRIEF.film;
function planBrief(sc, photos) {
  const { beat, L } = sc, z = L.at(-1), IN = [[-680, 0, -.05], [0, 900, .04]]; if (z.fall && !z.taken && z.fall[1] < 2.7 * beat) z.fall = [1.1 * beat, 2 * beat];
  const lead = max(3, Math.ceil((z.fall ? z.fall[1] / beat : 0) + .95)), b0 = z.h + lead * beat, n = clamp(floor((BRIEF.most - 1.6 * REF) / beat - lead + .01), min(2, photos.length), min(3, photos.length)), len = (n === 1 ? 2 : 1) * beat;
  const shots = Array.from({ length: n }, (_, j) => ({ i: j, t: b0 + j * len, len, last: j === n - 1, from: !j ? null : j === n - 1 ? [900, 0, .05] : IN[j - 1], z: j && j === n - 1 ? [1.05, 1] : [1, 1.05], d: !j ? [0, -12] : j % 2 ? [20, 0] : [-16, 0] })), sink = b0 + n * len; return { photos, brief: n, a: b0 - 1.05 * REF, b0, shots, sink, end: sink + 1.6 * REF };
}
/* there: 1, 2, 3 with 4 sliding in over it; back: 4 with 3 sliding in, 3, 2, 1 */
function planOutro(sc, photos) {
  if (briefOutro(sc)) return planBrief(sc, photos);
  const { beat, L } = sc, z = L.at(-1), n = photos.length, lead = max(4, Math.ceil((z.fall ? z.fall[1] / beat + 1.4 : 0) - .05)), b0 = z.h + lead * beat, step = beat >= .44 ? [1] : [1.5, 1.5, 1], shots = []; let t = b0;
  const list = n === 1 ? [[0]] : [...Array.from({ length: n - 2 }, (_, i) => [i]), [n - 2, n - 1, 1], [n - 1, n - 2, -1], ...Array.from({ length: n - 1 }, (_, i) => [n - 2 - i])];
  const IN = [[-680, 0, -.05], [0, 900, .04], [680, 0, .05], [0, 900, -.04]]; let k = 0;
  list.forEach(([i, to, dir], j) => { const last = j === list.length - 1, len = (n === 1 ? 3 : step[j % step.length] + (last ? 1 : 0)) * beat, slid = j && list[j - 1][1] != null; shots.push({ i, to, dir, t, len, last, from: !j || slid ? null : last ? [900, 0, .05] : IN[k++ % 4], z: j % 2 ? [1, 1.06] : [1, 1.05], d: j % 2 ? [20, 0] : [-16, 0] }); t += len; });
  shots[0].d = [0, -12]; if (n > 1) shots.at(-1).z = [1.05, 1]; return { photos, a: b0 - 1.05 * REF, b0, shots, sink: t, end: t + 1.6 * REF };
}
/* One picture, standing where it belongs on the screen: lit, as a white outline, and drained of colour, with the blurred place behind it */
function standing(p, q) {
  const f = PHOTO.get(p.id), key = [p.s, p.x, p.y, q].join(); if (f.kept.key === key) return f.kept; const im = f.im, hd = f.head, M0 = 220, w = (W + 2 * M0) * q, h = (H + 120) * q;
  let s, x, y; if (hd) { s = max(430 / (hd.w * im.width), 1560 / ((1 - hd.top) * im.height)) * (p.s || 1); x = W / 2 - hd.x * im.width * s; y = 430 - hd.top * im.height * s; if (y + im.height * s < H + 70) y = H + 70 - im.height * s; } else { s = max(W * 1.08 / im.width, H * 1.08 / im.height) * (p.s || 1); x = (W - im.width * s) / 2; y = (H - im.height * s) / 2; }
  x += p.x || 0; y += p.y || 0; const put = (g, src = im) => { g.setTransform(q, 0, 0, q, M0 * q, 0); g.drawImage(src, x, y, im.width * s, im.height * s); g.setTransform(1, 0, 0, 1, 0, 0); };
  const plain = still(null, w, h, g => put(g)), dark = still(null, w, h, g => { g.filter = `blur(${26 * q}px)`; g.globalAlpha = .8; g.drawImage(plain, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.drawImage(plain, 0, 0); });
  const rim = still(null, w, h, g => { g.filter = `blur(${13 * q}px)`; g.drawImage(plain, 0, 0); g.globalCompositeOperation = 'source-in'; g.filter = 'none'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }), grey = still(null, w, h, g => { g.filter = 'grayscale(1) brightness(.6) contrast(1.15)'; g.drawImage(dark, 0, 0); });
  const back = (fl, soft) => still(null, 300, 533, g => { const src = f.bg || im, k = max(300 / src.width, 533 / src.height) * (f.bg ? 1 : 1.9), X = 150 - src.width * k * (f.bg ? .5 : hd ? hd.x : .5), Y = f.bg ? (533 - src.height * k) / 2 : -src.height * k * .2; if (!f.bg) { g.filter = 'blur(40px)'; g.fillStyle = '#20282c'; g.fillRect(0, 0, 300, 533); for (let i = 0; i < 4; i++) g.drawImage(src, X + (i - 1.5) * 90, Y, src.width * k, src.height * k); } g.filter = `blur(${soft}px) ${fl}`; if (f.bg) g.drawImage(src, X - 6, Y - 6, src.width * k + 12, src.height * k + 12); else { const c = still(g.canvas, 300, 533); g.drawImage(c, -12, -20, 324, 573); } });
  return f.kept = { key, q, M0, dark, rim, grey, bg: back('brightness(.62) saturate(.85)', f.bg ? 2 : 14), bgG: back('brightness(.42) saturate(0)', f.bg ? 2 : 14) };
}
const GRAIN = { c: null }, grainOf = () => GRAIN.c || (GRAIN.c = still(null, 256, 256, g => { const d = g.createImageData(256, 256); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; d.data[i] = d.data[i + 1] = d.data[i + 2] = s % 256; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }));
const sheets = []; const sheet = (i, w, h) => { let c = sheets[i]; if (!c || c.width !== w) c = sheets[i] = mk(w, h); return c; };
function drawOutro(cv, sc, t) {
  const O = sc.outro, c = cv.getContext('2d'), S = cv.width / W, q = cv.width >= W ? 1.05 : .6, rich = cv.width >= W ? 1 : .3, cw = cv.width, ch = cv.height, cut = .7 / 60, L1 = sheet(0, cw, ch), L2 = sheet(1, cw, ch), g1 = L1.getContext('2d'), g2 = L2.getContext('2d');
  [c, g1, g2].forEach(g => { g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; }); const look = i => standing(O.photos[i], q);
  const white = (g, a) => { if (a > .01) { g.fillStyle = `rgba(255,255,255,${min(1, a)})`; g.fillRect(0, 0, W, H); } }, ex = exp;
  const pose = (s, u) => { const w = u / REF, len = s.len / REF, F0 = s.from || [0, 0, 0], inn = ex(-7.5 * w), v = clamp(w / len), out = s.last ? 0 : clamp((w - len + .2) / .2) ** 3; return { x: F0[0] * inn + s.d[0] * (v - .5) * 2, y: F0[1] * inn + s.d[1] * (v - .5) * 2, r: F0[2] * inn, z: lerp(s.z[0], s.z[1], eout(v, 1.6)) * (1 + .07 * out) }; };
  const person = (g, i, p, rim, grey = 0) => { const k = look(i), put = src => g.drawImage(src, -W / 2 - k.M0, -1950, W + 2 * k.M0, H + 120); g.save(); g.translate(W / 2 + p.x, 1950 + p.y); g.rotate(p.r); g.scale(p.z, p.z); if (rim > .01) { g.globalAlpha = min(1, rim); put(k.rim); g.globalAlpha = 1; } put(k.dark); if (grey > 0) { g.globalAlpha = grey; put(k.grey); } g.restore(); };
  const plate = (g, i, p, d, grey) => { const k = look(i), z = 1.16 * (1 + (p.z - 1) * .45), w = W * z, h = H * z, x = clamp((W - w) / 2 - p.x * .22 - d * .5, W - w, 0), y = clamp((H - h) / 2 + p.y * .1, H - h, 0); g.imageSmoothingQuality = 'high'; g.drawImage(k.bg, x, y, w, h); if (grey > 0) { g.globalAlpha = grey; g.drawImage(k.bgG, x, y, w, h); g.globalAlpha = 1; } };
  const SL = .42 * REF, scene = (g, s, u) => {                        // one moment of one shot
    const p = pose(s, u), grey = s.to != null ? clamp((u - SL + .055) / .076) : 0, on = ((s.t - O.b0 + u) / sc.beat % 1) * sc.beat / REF; plate(g, s.i, p, s.d[0], grey);
    const lx = lerp(-500, 1500, (u / s.len + O.shots.indexOf(s) * .3) % 1), lg = g.createLinearGradient(lx - 260, 0, lx + 260, 300); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,250,235,.16)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = lg; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    person(g, s.i, p, .55 * ex(-8 * on) * (1 - grey), grey);
    if (s.to != null && u > SL) { const nx = O.shots[O.shots.indexOf(s) + 1], v = eout((u - SL) / (s.len - SL), 3.2), e = pose(nx, 0); e.x += s.dir * (1 - v) * 1350; e.r = s.dir * (1 - v) * .05; person(g, s.to, e, .8); }
  };
  const mixed = (n, fn) => { n = max(1, Math.round(n * rich)); for (let j = 0; j < n; j++) { g2.clearRect(0, 0, W, H); fn(g2, cut * .8 * j / n); g1.globalCompositeOperation = j ? 'source-over' : 'copy'; g1.globalAlpha = 1 / (j + 1); g1.drawImage(L2, 0, 0, W, H); } g1.globalAlpha = 1; g1.globalCompositeOperation = 'source-over'; };   // motion blur: the same moment a few times
  const board = (src, z, dim) => { c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.drawImage(src, -W / 2, -H / 2, W, H); c.restore(); if (dim > 0) { c.fillStyle = `rgba(0,0,0,${dim})`; c.fillRect(0, 0, W, H); } };
  if (t < O.b0) {                                                    // the winner rises over the last position
    const game = sheet(2, cw, ch), u = clamp((t - O.a) / (.8 * REF)), p0 = pose(O.shots[0], 0), at = x => { const v = eout((x - O.a) / (.8 * REF), 3.4); return { x: 0, y: p0.y + (1 - v) * 1760, r: (1 - v) * -.05, z: p0.z * (1 + .05 * (1 - v)) }; }; paint(game, sc, t); board(game, 1 + .1 * eout(u), .5 * eout(u));
    if (u > 0) { if (u < .4) { mixed(22, (g, d) => person(g, O.shots[0].i, at(t - d), .8)); c.drawImage(L1, 0, 0, W, H); } else person(c, O.shots[0].i, at(t), .8); } const fl = clamp((t - O.b0 + .065) / .065); white(c, .9 * fl * fl); return;
  }
  if (t >= O.sink) {                                                 // and sinks away over the first frame
    if (sc.first?.width !== cw) { sc.first = mk(cw, ch); paint(sc.first, sc, 0); } const w = (t - O.sink) / REF, z = O.shots.at(-1), rest = pose(z, z.len), go = x => { const v = clamp((x - .3) / .85) ** 2.6; return { x: rest.x, y: rest.y + v * 1800, r: v * -.05, z: rest.z }; }, v = clamp((w - .3) / .85); board(sc.first, 1 + .1 * (1 - eout(w / 1.3)), .5 * (1 - eout(w / 1.2)));
    if (v < 1) { if (v > .25) { mixed(20, (g, d) => person(g, z.i, go(w - d / REF), .8)); c.drawImage(L1, 0, 0, W, H); } else person(c, z.i, go(w), .8); } white(c, .8 * ex(-13 * w)); return;
  }
  const j = O.shots.findLastIndex(s => t >= s.t), s = O.shots[j], u = t - s.t, w = u / REF, len = s.len / REF, fast = w < .3 || (!s.last && w > len - .2) || (s.to != null && u > SL && u < SL + .3 * REF), n = fast ? (w < .16 || (s.to != null && u > SL && u < SL + .1) ? 20 : 9) : 1;
  mixed(n, (g, d) => scene(g, s, max(0, u - d)));
  const p = ex(-11 * w), k = .3 * ex(-8.5 * w) * (s.from ? .45 : 1) * cos(w * 13); c.save(); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.translate(W / 2 + 12 * sin(w * 60) * p, H / 2 + 20 * cos(w * 52) * p); c.rotate((j % 2 ? 1 : -1) * .02 * p); c.scale(1 + .05 * p, 1 + .05 * p); c.translate(-W / 2, -H / 2);
  if (abs(k) < .002) c.drawImage(L1, 0, 0, W, H); else { const N = 90, sw = W / N; for (let i = 0; i < N; i++) { const v = (i + .5) / N * 2 - 1, h = H * (1 - k * (1 - v * v)); c.drawImage(L1, i * sw * S, 0, (sw + 1) * S, ch, i * sw, (H - h) / 2, sw + 1, h); } } c.restore();   // the picture bends on the hit
  const vg = c.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1260); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  const f = Math.round(t * 60); c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .09; c.translate(-(f * 97 % 256), -(f * 61 % 256)); c.fillStyle = c.createPattern(grainOf(), 'repeat'); c.fillRect(0, 0, W + 256, H + 256); c.restore();
  white(c, (j ? s.from ? .28 : .6 : .95) * ex(-15 * w));
}
/* What every caller draws with: the board, and after the last move the photo ending */
function render(cv, sc, t) { if (sc.outro && t >= sc.outro.a) drawOutro(cv, sc, t); else paint(cv, sc, t); }
/* A real !!: one big mark over the board as the piece lands. b counts from the hit */
function drawBrill(c, b) {
  if (b < 0 || b > 2.4) return; const out = clamp((b - 1.4) / .4) ** 2.4, s = back(b / .42) * (1 - out) * (1 + .05 * exp(-7 * (b - 1)) * (b >= 1 ? 1 : 0)), R = 168, x = W / 2, y = 238; if (s <= .005) return;
  c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 40, x, y, 760); g.addColorStop(0, `rgba(38,214,206,${.42 * (1 - out) * clamp(b / .1)})`); g.addColorStop(1, 'rgba(38,214,206,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 1300); c.restore();
  for (let i = 0; i < 2; i++) { const v = clamp((b - i * .22) / .95); if (v > 0 && v < 1) { c.strokeStyle = `rgba(150,255,250,${.75 * (1 - v)})`; c.lineWidth = 26 * (1 - v) + 2; c.beginPath(); c.arc(x, y, R + 430 * eout(v), 0, 7); c.stroke(); } }
  c.save(); c.translate(x, y + sin(b * 2) * 5); c.rotate(-.22 * exp(-6 * b) * cos(b * 16)); c.scale(s, s); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 50; c.shadowOffsetY = 14; c.fillStyle = '#1fb5ad'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 12; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff';
  for (const d of [-45, 45]) { c.beginPath(); c.moveTo(d - 27, -92); c.quadraticCurveTo(d, -108, d + 27, -92); c.lineTo(d + 15, 34); c.quadraticCurveTo(d, 44, d - 15, 34); c.closePath(); c.fill(); c.beginPath(); c.arc(d, 77, 20, 0, 7); c.fill(); } c.restore();
}
