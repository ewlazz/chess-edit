/* ---------- 2d. Between moves: nobody stands still ---------- */
/* After a check the king weighs its exits one by one; otherwise the piece that moves next gets restless. */
function planIdle(sc) {
  const { L, beat } = sc;
  L.forEach((x, i) => {
    const nx = L[i + 1]; x.idle = null; if (!nx || nx.kind || nx.lead != null || x.runs.length || x.card === 'ring' || x.card === 'blunder' || x.threat || x.trap) return;
    const from = x.h + (x.dbl ? DOUBLE.end : 1.1) * beat, to = nx.h - nx.d - .12; if (to - from < .7 * beat) return;
    if (x.check && nx.pid === x.kingPid) { const go = nx.to + '', ex = x.m.exitSq.map(sqC).filter(q => q + '' !== go), n = max(1, Math.round((to - from) / beat)), list = []; for (let k = n - 1; k >= 0; k--) list.push(k === 0 || !ex.length ? nx.to : ex[(k - 1) % ex.length]); x.idle = { kind: 'think', pid: nx.pid, from, to, step: (to - from) / n, list }; }
    else x.idle = { kind: 'stir', pid: nx.pid, from, to };
  });
}
const idleNow = (sc, t) => { const x = sc.L.find(x => x.idle && t >= x.idle.from && t < x.idle.to); return x ? x.idle : null; };
/* Small movements on top of where the piece already is */
function fidget(sc, p, t) {
  const d = idleNow(sc, t), r = { x: 0, y: 0, z: 0, rot: 0, sq: 0, act: 0 }; if (!d || d.pid !== p.id) return r;
  if (d.kind === 'think') { const k = min(d.list.length - 1, floor((t - d.from) / d.step)), u = (t - d.from) / d.step - k, q = d.list[k], a = u < .7 ? back(u / .28, 1.4) : 1 - ss((u - .7) / .3), dx = q[0] - p.at[0], dy = q[1] - p.at[1]; r.x = dx * .17 * a; r.y = dy * .17 * a; r.rot = dx * 6 * a * (sc.S.side === 'b' ? -1 : 1); r.sq = u < .5 ? .35 * dcos(9, u * d.step, 26) : 0; return r; }
  const v = (t - d.from) / sc.beat, n = floor(v), u = v - n, g = clamp(.55 + .15 * n, 0, 1); if (u < .5) { r.z = 1.1 * g * 4 * (u / .5) * (1 - u / .5) * .5; r.rot = (n % 2 ? -7 : 7) * g * sin(PI * u / .5); } else r.sq = .6 * g * dcos(9, (u - .5) * sc.beat, 26); r.act = .35 * clamp(v / .4); return r;
}
/* ---------- Double check: one piece strikes, then the one it was hiding ---------- */
const DOUBLE = { second: 1, end: 2.7 };                              // beats after the move
function doubleLook(sc, now, t) { if (!now || !now.dbl) return null; const w = (t - now.h) / sc.beat; return w >= 0 && w < DOUBLE.end + .2 ? { w, dark: .62 * clamp((w - .12) / .25) * clamp((DOUBLE.end - w) / .3), rays: now.dbl.map((d, i) => ({ ...d, u: (t - now.h - .03 - (i ? DOUBLE.second * sc.beat : 0)) })) } : null; }
