const pct = (v) => `${Math.round(v * 100)}%`;
const ramp = (v) => { const S = [[16, 48, 54], [31, 111, 118], [120, 176, 150], [245, 180, 23], [255, 224, 130]], t = Math.min(.999, Math.max(0, v / .5)) * (S.length - 1), i = t | 0, k = t - i; return S[i].map((a, j) => Math.round(a + (S[i + 1][j] - a) * k)); };
export function charts(st, parts) {
  const $ = (q) => document.querySelector(q);
  // thermometers fill when seen
  const th = $('#therm'); new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { th.classList.remove('wait'); o.disconnect(); } }, { threshold: .4 }).observe(th);
  // spread of outcomes
  const h = st.uncertainty.hist, top = Math.max(...h), W = 760, B = 300, X = (v) => v / .8 * W; let out = '';
  h.forEach((c, i) => { const a = i * .025, y = c / top * 270; out += `<rect x="${X(a) + 1.5}" y="${B - y}" width="${W / 32 - 3}" height="${Math.max(y, c ? 2 : 0)}" rx="4" fill="${a + .0125 < st.uncertainty.median ? '#5f8a8f' : '#f5b417'}"><title>${c} of 2,000 runs cut it by ${Math.round(a * 1000) / 10} to ${Math.round((a + .025) * 1000) / 10}%</title></rect>`; });
  for (const v of [0, .2, .4, .6, .8]) out += `<text x="${X(v)}" y="330" fill="#c9dcdd" font-size="17" text-anchor="${v === 0 ? 'start' : v === .8 ? 'end' : 'middle'}">${v ? pct(v) : 'No change'}</text>`;
  const m = X(st.uncertainty.median); out += `<line x1="${m}" x2="${m}" y1="6" y2="${B}" stroke="#fff" stroke-width="2.5"/><text x="${m + 12}" y="22" fill="#fff" font-size="19" font-weight="650">Half the runs are left of this line</text>`;
  $('#hist').innerHTML = out;
  // grip and height map
  const { K, z, cut } = st.height_map, c = $('#map'), x = c.getContext('2d'), say = $('.map output'), home = [st.nominal.K0 || 5000, st.design.z]; let at = null;
  const lk = Math.log(K[0]), span = Math.log(K.at(-1)) - lk;
  const sample = (u, v) => { const a = u * (K.length - 1), b = v * (z.length - 1), i = Math.min(K.length - 2, a | 0), j = Math.min(z.length - 2, b | 0), p = a - i, q = b - j; return (cut[i][j] * (1 - q) + cut[i][j + 1] * q) * (1 - p) + (cut[i + 1][j] * (1 - q) + cut[i + 1][j + 1] * q) * p; };
  const draw = () => {
    const w = c.width = c.clientWidth * 2, hh = c.height = c.clientHeight * 2, N = 220, M = 160, im = new ImageData(N, M);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const r = ramp(sample(i / (N - 1), 1 - j / (M - 1))); im.data.set([...r, 255], (j * N + i) * 4); }
    const o = document.createElement('canvas'); o.width = N; o.height = M; o.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(o, 0, 0, w, hh);
    x.strokeStyle = '#fff'; x.lineWidth = 4; x.setLineDash([12, 9]); x.beginPath(); let pen = false; const f = (v) => { for (let i = 1; i < 300; i++) if (sample(i / 300, v) >= .2) return i / 300; return null; };
    for (let k = 0; k <= 80; k++) { const u = f(k / 80); if (u === null) { pen = false; continue; } x[pen ? 'lineTo' : 'moveTo'](u * w, (1 - k / 80) * hh); pen = true; } x.stroke(); x.setLineDash([]);
    x.fillStyle = '#fff'; x.font = '600 30px Figtree, sans-serif'; x.fillText('1.3 m above the pot', 28, 50); x.fillText('0.4 m', 28, hh - 28);
    const p = at || [(Math.log(home[0]) - lk) / span, (home[1] - z[0]) / (z.at(-1) - z[0])]; x.beginPath(); x.arc(p[0] * w, (1 - p[1]) * hh, 17, 0, 7); x.fillStyle = '#d01362'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
    const kv = Math.exp(lk + p[0] * span), kr = Number(kv.toPrecision(2)).toLocaleString('en-US'); say.innerHTML = `<span>${pct(sample(...p))} less formaldehyde</span><br>Hood at ${Math.round((z[0] + p[1] * (z.at(-1) - z[0])) * 100)} cm, grip of ${kr} m³/mol`;
  };
  const move = (e) => { const b = c.getBoundingClientRect(), q = (v) => Math.min(1, Math.max(0, v)); at = [q((e.clientX - b.left) / b.width), q(1 - (e.clientY - b.top) / b.height)]; draw(); };
  c.addEventListener('pointermove', move); c.addEventListener('pointerdown', move); c.addEventListener('pointerleave', () => { at = null; draw(); }); document.fonts.ready.then(draw); new ResizeObserver(draw).observe(c);
  // hood or no hood
  const names = [['Weak grip', '500 m³/mol'], ['Middle', '5,000, my main case'], ['Strong grip', '50,000']];
  $('#pair').innerHTML = names.map(([a, b], i) => `<div><h3>${a}<small>${b}</small></h3><div class="b">${[['hood', 'var(--yellow)'], ['in_room', '#5aa9ae']].map(([k, col]) => `<i style="--w:${st.compare[k][i] * 170};--c:${col}"><span>${pct(st.compare[k][i])}</span></i>`).join('')}</div></div>`).join('');
  // parts
  $('#bom').innerHTML = parts.map(([, n, q, what, , cost]) => `<tr><td>${n}${q > 1 ? ` × ${q}` : ''}</td><td>${what}</td><td>$${cost}</td></tr>`).join(''); $('#total').textContent = `About $${Math.round(parts.reduce((a, p) => a + p[5], 0) / 10) * 10}`;
  // side view, drawn from the same numbers as the 3D model
  import('./core/spec.js').then(({ spec }) => {
    const s = spec(st.design), k = 520 / (s.neck + s.bend + 75), Y = (y) => 535 - y * k, P = (v) => 150 + v * k, r = (a, b, w, h, f) => `<rect x="${P(a)}" y="${Y(b + h)}" width="${w * k}" height="${h * k}" fill="${f}" stroke="#10262b" stroke-width="2"/>`, dim = (X, a, b, t) => `<path d="M${X} ${Y(a)}V${Y(b)}M${X - 5} ${Y(a)}h10M${X - 5} ${Y(b)}h10" stroke="#10262b" stroke-width="1.6"/><text x="${X + 9}" y="${(Y(a) + Y(b)) / 2 + 5}" font-size="15" fill="#10262b">${t}</text>`;
    const arc = (q) => `M${P(s.X / 2 - s.bend - q)} ${Y(s.neck)}A${(s.bend + q) * k} ${(s.bend + q) * k} 0 0 1 ${P(s.X / 2 + s.bend + q)} ${Y(s.neck)}`;
    $('#draw').innerHTML = `<g stroke-linejoin="round">${r(-s.stoveR, 0, s.stoveR * 2, s.stoveH, '#cf7a56')}${r(-126, s.stoveH + 14, 252, 117, '#c5cdd0')}<path d="M${P(-s.bend + s.X / 2 - 75)} ${Y(s.neck)}A${(s.bend + 75) * k} ${(s.bend + 75) * k} 0 0 1 ${P(s.X + 75)} ${Y(s.neck)}H${P(s.X - 75)}A${(s.bend - 75) * k} ${(s.bend - 75) * k} 0 0 0 ${P(75)} ${Y(s.neck)}Z" fill="#dfe5e6" stroke="#10262b" stroke-width="2"/>${r(s.X - 75, s.boxY + s.boxH, 150, s.neck - s.boxY - s.boxH, '#dfe5e6')}<path d="M${P(-75)} ${Y(s.neck)}H${P(75)}L${P(s.hoodR)} ${Y(s.rim + 40)}V${Y(s.rim)}H${P(-s.hoodR)}V${Y(s.rim + 40)}Z" fill="#f5b417" stroke="#10262b" stroke-width="2"/>${r(s.X - 90, s.boxY, 180, s.boxH, '#f5b417')}${r(s.X - s.shell, s.y0, s.shell * 2, s.drumH + 10, '#f5b417')}${r(s.X - s.shell - 14, 40, s.shell * 2 + 28, 14, '#1d4fd7')}</g>${dim(P(0), s.potTop - 10, s.rim, `${Math.round(s.rim - s.potTop)} mm`)}${dim(P(s.X + s.shell) + 22, 0, s.neck + s.bend + 75, `${Math.round((s.neck + s.bend + 75) / 10) * 10} mm`)}<text x="${P(s.X)}" y="${Y(200)}" font-size="15" text-anchor="middle" fill="#10262b">${s.shell * 2} mm</text>`;
  });
}
