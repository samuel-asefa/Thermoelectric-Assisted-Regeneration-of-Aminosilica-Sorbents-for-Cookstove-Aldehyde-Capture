import { World } from './scene/world.js';
import { PORE } from './scene/pore.js';
import { charts } from './charts.js';
const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const study = await fetch('data/study.json').then((r) => r.json()), d = study.design, n = study.nominal;
const text = { share: `${Math.round(n.share * 100)}%`, tin: `${Math.round(n.T_in - 273.15)} °C`, P: `${n.P.toFixed(1)} W`, Q: `${Math.round(n.Q * 1000)} L`, bake: `${Math.round(n.T_bake - 273.15)} °C`, cut: `${Math.round(n.cut * 100)}%`, median: `${Math.round(study.uncertainty.median * 100)}%`, need: `${(Math.round(study.binding.needed_for_20pct / 100) * 100).toLocaleString('en-US')} m³/mol` };
$$('[data-v]').forEach((e) => { e.textContent = text[e.dataset.v]; });
charts(study, await fetch('data/parts.json').then((r) => r.json()));

const base = { bare: 0, cut: 0, glass: 0, explode: 0, turn: 0, heat: 1, load: .55, loadB: -1, flow: 1, pore: 0, poreHeat: 0, share: n.share, eff: n.bed_eff, mood: 1 };
const V = (x, y, z, span, az, pol, more) => ({ x, y, z, span, az, pol, fov: 28, wide: .7, ...more });
let w; const s = () => w.s;
const SC = {
  hero: { view: () => V(150, 830, 0, 2050, 24, 82) },
  smoke: { view: () => V(0, 800, 0, 1250, 14, 84) },
  hood: { view: () => V(120, 1180, 0, 1150, -16, 88), set: { glass: 1 }, tags: [['73 cm', 'above the pot', () => [-330, (s().potTop + s().rim) / 2, 0]]] },
  power: { view: () => V(s().X - 90, 432, 0, 330, 20, 74), set: { cut: 1, flow: 0 }, tags: [['180 °C', 'hot side', () => [s().X - 128, 520, 50]], [`${Math.round(n.Tc - 273.15)} °C`, 'cooled side', () => [s().X - 10, 470, 120]]] },
  drum: { view: () => V(s().X, 215, 0, 560, 12, 72), set: { cut: 1, glass: 1, load: .8 }, tags: [['Baking', '', () => [s().X - 120, 408, 90]], ['Catching', '', () => [s().X + 130, 408, 90]]] },
  pore: { view: () => V(PORE.x, PORE.y - 70, PORE.z, 430, 14, 70), set: { pore: 1, cut: 1 } },
  release: { view: () => V(PORE.x, PORE.y - 50, PORE.z, 470, -12, 66), set: { pore: 1, poreHeat: 1, cut: 1 } },
  turn: { view: () => V(s().X - 60, 190, 0, 640, 22, 62), set: { cut: 1, glass: 0, turn: 1, load: .1, loadB: .9, heat: .75 }, tags: [['Half a turn', '', () => [s().X + 205, 74, 205]]] },
  explode: { view: () => V(s().X - 20, 330, 0, 1230, 24, 70, { wide: 1.05 }), set: { explode: 1, flow: 0, bare: 1, load: .7 }, tags: [['Heat bar', '', () => [-190, 600, 0]], ['Fan', '', () => [s().X + 385, 640, 0]], ['Cooling fins', '', () => [s().X - 235, 640, 0]], ['Cartridges', '', () => [s().X - 130, 425, 0]], ['Turn ring', '', () => [s().X + 300, -95, 0]]] },
};
const panels = $$('.panel'), tagBox = $('#tags'), veil = $('#veil'); let now = '', tags = [];
function inset() { const W = innerWidth, H = innerHeight; if (W > 900) return now === 'hero' ? { l: W * .42, t: 80, r: 10, b: 10 } : { l: W * .4, t: 84, r: 20, b: 20 }; return now === 'hero' ? { l: 0, t: 70, r: 0, b: H * .5 } : { l: 0, t: 80, r: 0, b: H * .42 }; }
function go(name, jump) {
  if (name === now) return; const c = SC[name], mode = (x) => (x?.set?.pore ? 1 : x?.set?.bare ? 2 : 0), was = mode(SC[now]), is = mode(c); now = name; w.stage.insets = inset(); w.stage.speed = 3.2;
  const apply = () => { w.set({ ...base, ...c.set }); w.stage.goal = c.view(); if (jump || was !== is) { w.stage.jump(); w.now.pore = +(is === 1); w.now.poreHeat = 0; w.now.explode = 0; } };
  if (was !== is && !jump) { veil.style.opacity = 1; setTimeout(() => { if (now === name) apply(); veil.style.opacity = 0; }, 340); } else { veil.style.opacity = 0; apply(); }
  tagBox.replaceChildren(); tags = (c.tags || []).map(([b, t, at]) => { const e = document.createElement('div'); e.className = 'tag'; e.innerHTML = `<b>${b}</b>${t}`; tagBox.append(e); return [e, at]; });
}
function pick() { const mid = innerHeight * (innerWidth > 900 ? .55 : .8); let best = panels[0]; for (const p of panels) if (p.getBoundingClientRect().top < mid) best = p; w.stage.paused = $('.run').getBoundingClientRect().bottom < -40; go(best.dataset.scene); }
try {
  w = new World($('#scene'), d, V(150, 830, 0, 2300, 40, 78)); window.__w = w;
  go('hero'); addEventListener('scroll', pick, { passive: true }); addEventListener('resize', () => { w.stage.insets = inset(); }); pick();
  w.stage.onFrame(() => { for (const [e, at] of tags) { const p = w.stage.project(...at()); e.style.transform = `translate(${p.x}px, ${p.y}px)`; e.classList.toggle('on', p.visible && w.stage.view.span < w.stage.goal.span * 1.25 && w.stage.view.span > w.stage.goal.span * .8); } });
} catch (e) { console.error(e); document.body.classList.add('flat'); }
