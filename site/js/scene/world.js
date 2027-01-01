import * as T from '../../vendor/three.min.js';
import { Stage, U, clamp, lerp, calm } from './stage.js';
import { spec } from '../core/spec.js';
import { buildParts, paint } from './parts.js';
import { buildKitchen } from './kitchen.js';
import { buildFlow } from './flow.js';
import { buildPore } from './pore.js';

const ease = (v, g, dt, k = 4) => (calm ? g : v + (g - v) * (1 - Math.exp(-dt * k)));

export class World {
  constructor(canvas, design, view) {
    const s = this.s = spec(design), st = this.stage = new Stage(canvas, view), root = this.root = new T.Group(); root.scale.setScalar(U); st.scene.add(root);
    this.kitchen = buildKitchen(s); this.parts = buildParts(s); this.flow = buildFlow(s); this.pore = buildPore();
    this.device = new T.Group(); this.device.add(...Object.values(this.parts)); root.add(this.kitchen.group, this.device, this.flow.group, this.pore.group);
    this.goal = { cut: 0, glass: 0, explode: 0, turn: 0, heat: 1, load: .5, loadB: -1, flow: 1, pore: 0, poreHeat: 0, share: .52, eff: .66, spin: 1, mood: 1, lift: 0, bare: 0 };
    this.now = { ...this.goal }; this.glass = new T.MeshPhysicalMaterial({ color: '#dff1f4', transparent: true, opacity: .2, roughness: .08, side: T.DoubleSide, depthWrite: false });
    this.solid = new Map(); for (const k of ['duct', 'hood']) this.parts[k].traverse((m) => { if (m.isMesh) this.solid.set(m, m.material); });
    st.onFrame((dt, t) => this.tick(dt, t));
  }
  rebuild(design) {
    const s = this.s = spec(design); this.device.traverse((m) => m.geometry?.dispose()); this.device.clear(); this.parts = buildParts(s); this.device.add(...Object.values(this.parts));
    const old = this.flow.group; this.root.remove(old); old.traverse((m) => m.geometry?.dispose()); this.flow = buildFlow(s); this.root.add(this.flow.group);
    this.solid = new Map(); this.isGlass = null; for (const k of ['duct', 'hood']) this.parts[k].traverse((m) => { if (m.isMesh) this.solid.set(m, m.material); });
  }
  set(o) { Object.assign(this.goal, o); }
  tick(dt, t) {
    const n = this.now, g = this.goal, P = this.parts; for (const k in g) n[k] = ease(n[k], g[k], dt, k === 'turn' ? 2.2 : k === 'poreHeat' ? .55 : k === 'explode' ? 2.4 : 4);
    const pore = g.pore > .5; this.pore.group.visible = pore; this.device.visible = !pore; this.kitchen.group.visible = !pore && !g.bare; this.flow.group.visible = !pore && n.flow > .05;
    this.stage.scene.background.set(pore ? '#10262b' : g.bare ? '#1f6f76' : '#1c5a60'); this.stage.mood(pore ? .6 : n.mood);
    if (pore) { if (!this.was) this.pore.reset(); this.pore.tick(dt, t, n.poreHeat); } this.was = pore; if (pore) return;
    this.kitchen.tick(t, 1);
    const e = n.explode, c = n.cut; this.kitchen.stove.visible = true;
    for (const k in P) { const { home, out } = P[k].userData; P[k].position.set(home[0] + out[0] * e, home[1] + out[1] * e + n.lift, home[2] + out[2] * e); }
    P.front.rotation.y = e < .05 ? c * 2.2 : 0; P.front.visible = c < .98 || e > .05; P.fanfront.visible = c < .98 || e > .05; if (e < .05) P.fanfront.position.x += c * 176;
    const gl = n.glass > .5; if (gl !== this.isGlass) { this.isGlass = gl; for (const [m, mat] of this.solid) { m.material = gl ? this.glass : mat; m.castShadow = !gl; } }
    const a = n.turn * Math.PI; for (const k of ['cartridgeA', 'cartridgeB', 'turnring']) P[k].rotation.y = a;
    for (const k of ['cartridgeA', 'cartridgeB']) if (e > .01) { const { home, out } = P[k].userData; P[k].position.set(home[0] + (out[0] * Math.cos(a)) * e, P[k].position.y, home[2] + out[2] * e); }
    if (!calm) P.fan.rotation.y -= dt * 14 * n.spin;
    const half = (Math.round(n.turn) % 2 + 2) % 2; paint(half ? P.cartridgeB : P.cartridgeA, n.load, 0); paint(half ? P.cartridgeA : P.cartridgeB, n.loadB < 0 ? n.load * (1 - n.heat) : n.loadB, n.heat);
    if (this.flow.group.visible) { this.flow.molecules.visible = e < .1; this.flow.smoke.material.uniforms.op.value = n.flow * (1 - e); this.flow.tick(dt, t, { share: n.share, eff: n.eff, cam: this.stage.camera, h: this.stage.h * this.stage.ratio }); }
  }
}
