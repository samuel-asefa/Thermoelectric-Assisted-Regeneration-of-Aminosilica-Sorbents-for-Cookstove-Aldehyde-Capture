import { World } from './scene/world.js';
import { PORE } from './scene/pore.js';
import { params, simulate } from './core/device.js';
const $ = (q) => document.querySelector(q), study = await fetch('../data/study.json').then((r) => r.json());
const { z, r, H, L, dp, n_teg } = study.design, START = { z, r, H, L, dp, n_teg, wood: 1.5, K0: 5000 }, d = { ...START };
const SL = [['z', 'Hood height', .4, 1.3, .01, (v) => `${Math.round(v * 100)} cm`], ['L', 'Pellet layer', .006, .022, .001, (v) => `${Math.round(v * 1000)} mm`], ['dp', 'Pellet size', .0015, .005, .0001, (v) => `${(v * 1000).toFixed(1)} mm`], ['n_teg', 'Power modules', 1, 6, 1, (v) => v], ['wood', 'Wood per hour', .5, 3, .1, (v) => `${v.toFixed(1)} kg`], ['K0', 'Pellet grip', Math.log(500), Math.log(50000), .01, (v) => `${Number(v.toPrecision(2)).toLocaleString('en-US')} m³/mol`]];
let sim, hours = 0, playing = true, view = 'kitchen', dirty = true, rebuild = false, side = 0;
const w = new World($('#scene'), d, { x: 100, y: 850, z: 0, span: 2500, az: 40, pol: 78, fov: 28, wide: .7 }), st = w.stage; window.__w = w; st.orbit();
for (const [k, name, a, b, step, show] of SL) {
  const l = document.createElement('label'); l.innerHTML = `${name}<output></output><input type="range" min="${a}" max="${b}" step="${step}">`; $('#sliders').append(l); const i = l.querySelector('input'), o = l.querySelector('output');
  l.sync = () => { i.value = k === 'K0' ? Math.log(d[k]) : d[k]; o.textContent = show(d[k]); }; l.sync();
  i.addEventListener('input', () => { d[k] = k === 'K0' ? Math.exp(+i.value) : +i.value; o.textContent = show(d[k]); dirty = true; if (k === 'z' || k === 'L') rebuild = true; });
}
const syncAll = () => { document.querySelectorAll('#sliders label').forEach((l) => l.sync()); dirty = rebuild = true; };
$('#reset').onclick = () => { Object.assign(d, START); syncAll(); };
$('#best').onclick = () => { let top = -1, at = d.z; for (let v = .4; v <= 1.301; v += .02) { const c = simulate(params({ ...d, z: v }), { cycles: 3, nx: 10, dt: 180 }).cut; if (c > top) { top = c; at = v; } } d.z = Number(at.toFixed(2)); syncAll(); };
$('#play').onclick = (e) => { playing = !playing; e.target.textContent = playing ? 'Pause' : 'Play'; };

const C = (K) => `${Math.round(K - 273.15)} °C`, pct = (v) => `${Math.round(v * 100)}%`;
function why(s) {
  if (s.T_bake < 403) return 'The baking half never reaches 130 °C, so it can’t empty itself.';
  if (s.Q < .012) return 'There isn’t enough power to move much air. Add modules or use bigger pellets.';
  if (s.T_in - 273 > 75 && s.bed_eff < .7) return 'The air is too hot for the pellets to hold on. Raise the hood, or burn less wood.';
  if (s.bed_eff < .4) return 'Most of it goes straight through. These pellets need a stronger grip or cooler air.';
  if (s.share < .35) return 'Most of the smoke gets past the hood. Lower it, or add power to pull in more air.';
  if (s.cut > .45) return 'This would be a strong result, if the pellets really grip this well.';
  return 'It’s a balance. Lower the hood and the air gets hotter, raise it and more smoke gets past.';
}
function run() {
  sim = simulate(params(d), { cycles: 4, nx: 12, dt: 90, history: true }); const n = sim.day.length / 2; sim.cap = sim.day.slice(0, n); sim.bake = sim.day.slice(n); sim.qs = (a) => a.q.reduce((x, y) => x + y, 0) / a.q.length; sim.ref = Math.max(.012, sim.loading);
  $('#cut').textContent = pct(sim.cut); $('#why').textContent = why(sim);
  $('#stats').innerHTML = [['Kitchen air', `${sim.room_after.toFixed(1)} mg/m³`], ['Without it', `${sim.room_before.toFixed(1)} mg/m³`], ['Smoke into the hood', pct(sim.share)], ['Stays in the pellets', pct(sim.bed_eff)], ['Air at the filter', C(sim.T_in)], ['Airflow', `${(sim.Q * 1000).toFixed(0)} L/s`], ['Power', `${sim.P.toFixed(1)} W`], ['Hottest bake', C(sim.T_bake)]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  w.set({ share: sim.share, eff: sim.bed_eff, spin: sim.Q / .037 });
}
const cv = $('#chart'), x = cv.getContext('2d');
function chart() {
  const W = cv.width = cv.clientWidth * 2, Hh = cv.height = cv.clientHeight * 2, b = Hh - 34, n = sim.cap.length, X = (i) => i / (n - 1) * W; x.font = '500 25px Figtree, sans-serif'; x.fillStyle = '#43585d';
  for (let h = 0; h <= 3; h++) { x.textAlign = h === 0 ? 'left' : h === 3 ? 'right' : 'center'; x.fillText(h ? `${h} h` : 'Start', h / 3 * W, Hh - 4); } x.strokeStyle = '#d5dfe0'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, b); x.lineTo(W, b); x.stroke();
  const line = (f, c) => { x.beginPath(); for (let i = 0; i < n; i++) x[i ? 'lineTo' : 'moveTo'](X(i), b - 4 - f(i) * (b - 14)); x.strokeStyle = c; x.lineWidth = 6; x.lineJoin = 'round'; x.stroke(); };
  line((i) => (sim.bake[i].T - 298) / 160, '#e2540c'); line((i) => sim.qs(sim.bake[i]) / sim.ref, '#8f6a7c'); line((i) => sim.qs(sim.cap[i]) / sim.ref, '#d01362');
  const p = hours / 3 * W; x.strokeStyle = '#10262b'; x.lineWidth = 4; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, b); x.stroke();
}
const seek = (e) => { const b = cv.getBoundingClientRect(); hours = Math.min(2.99, Math.max(0, (e.clientX - b.left) / b.width * 3)); }; cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); seek(e); }); cv.addEventListener('pointermove', (e) => { if (e.buttons) seek(e); });
const base = { bare: 0, cut: 0, glass: 0, explode: 0, pore: 0, flow: 1 }, VIEWS = {
  kitchen: () => [{}, { x: 150, y: 850, z: 0, span: 2050, az: 24, pol: 82, fov: 28, wide: .7, lim: [-40, 70] }],
  inside: () => [{ cut: 1, glass: 1 }, { x: w.s.X - 40, y: 260, z: 0, span: 760, az: 14, pol: 72, fov: 28, wide: .9, lim: [-50, 75] }],
  parts: () => [{ explode: 1, bare: 1, flow: 0 }, { x: w.s.X - 20, y: 290, z: 0, span: 1180, az: 24, pol: 70, fov: 28, wide: 1.1 }],
  pellet: () => [{ pore: 1, cut: 1 }, { x: PORE.x, y: PORE.y - 70, z: PORE.z, span: 440, az: 14, pol: 70, fov: 28, wide: .9, lim: [-60, 60] }],
};
function show(v) { const swap = [view, v].some((k) => k === 'pellet' || k === 'parts'); view = v; const [o, g] = VIEWS[v](); w.set({ ...base, ...o }); st.goal = g; st.speed = 3.2; if (swap) { st.jump(); w.now.explode = 0; } document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v)); }
document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => show(b.dataset.view); });
const inset = () => { st.insets = innerWidth > 1080 ? { l: 300, t: 60, r: 310, b: 150 } : { l: 0, t: 56, r: 0, b: 0 }; }; addEventListener('resize', inset); inset(); run(); show('kitchen');
let held = 0, wait = 0;
st.onFrame((dt) => {
  held += dt; if (dirty && held > .09) { held = 0; dirty = false; if (rebuild) { rebuild = false; w.rebuild(d); } run(); }
  if (wait > 0) { wait -= dt; if (wait <= 0) hours = 0; } else if (playing) { hours += dt * 3 / 22; if (hours >= 3) { hours = 2.999; wait = 2; side ^= 1; } }
  const i = Math.min(sim.cap.length - 1, Math.floor(hours / 3 * sim.cap.length)), T = sim.bake[i].T, done = wait > 0;
  w.set({ turn: w.goal.turn + ((side - w.goal.turn % 2 + 2) % 2), load: done ? sim.qs(sim.bake.at(-1)) / sim.ref : sim.qs(sim.cap[i]) / sim.ref * .8, loadB: done ? .8 : sim.qs(sim.bake[i]) / sim.ref * .8, heat: done ? 0 : Math.min(1, Math.max(0, (T - sim.T_in) / 95)), poreHeat: hours > 1.5 ? 1 : 0 });
  const m = Math.floor(hours * 60); $('#clock').textContent = done ? 'Half a turn' : `${m / 60 | 0} h ${String(m % 60).padStart(2, '0')} min`; chart();
});
