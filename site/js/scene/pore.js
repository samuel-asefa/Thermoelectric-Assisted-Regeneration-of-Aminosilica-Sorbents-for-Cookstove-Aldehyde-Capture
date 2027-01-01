// Inside one pore of the sorbent. Sizes are roughly to scale with each other; the motion is a drawing, not molecular dynamics.
import * as T from '../../vendor/three.min.js';
import { seeded } from './materials.js';
import { clamp, lerp, calm } from './stage.js';
const PI = Math.PI, COL = { wallSi: '#8d7f6c', wallO: '#a5614f',  Si: '#d9b27c', O: '#e2432f', C: '#3b4247', N: '#2f6bff', H: '#f4f6f7', Cf: '#e0196b' }, RAD = { Si: 11, O: 9, C: 9.5, N: 10.5, H: 5.6, Cf: 14 };
const ball = new T.IcosahedronGeometry(1, 4), stick = new T.CylinderGeometry(1, 1, 1, 10), mats = {};
const mat = (k) => (mats[k] ||= k.startsWith('wall') ? new T.MeshStandardMaterial({ color: COL[k], roughness: .85 }) : new T.MeshPhysicalMaterial({ color: COL[k], roughness: .36, clearcoat: .35, clearcoatRoughness: .3 }));
const atom = (k, p) => { const m = new T.Mesh(ball, mat(k)); m.scale.setScalar(RAD[k]); m.position.set(...p); m.castShadow = m.receiveShadow = true; return m; };
const bond = (a, b, r = 2.6) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Mesh(stick, mat('H')); m.position.copy(A).add(B).multiplyScalar(.5); m.scale.set(r, A.distanceTo(B), r); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); return m; };
export const PORE = { x: 0, y: 6000, z: 0 };

export function buildPore() {
  const g = new T.Group(); g.position.set(PORE.x, PORE.y, PORE.z); const rnd = seeded(19), R = 230, M = new T.Matrix4();
  for (const [k, shift, rr, size] of [['Si', 0, R + 8, 15], ['O', .5, R - 2, 12]]) {
    const rows = 32, cols = 30, im = new T.InstancedMesh(ball, mat(`wall${k}`), rows * cols); let i = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = -PI * 1.06 + (c + shift + (r % 2) * .5) / cols * PI * 1.12 + (rnd() - .5) * .04, z = (r + shift - rows / 2) * 25 + (rnd() - .5) * 7, q = rr + (rnd() - .5) * 12; M.makeScale(size, size, size); M.setPosition(Math.cos(a) * q, Math.sin(a) * q, z); im.setMatrixAt(i++, M); }
    im.receiveShadow = im.castShadow = true; g.add(im);
  }
  const sites = [], up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 30; i++) {
    const a = -PI + .22 + ((i * .618) % 1) * (PI - .44), z = (i / 30 - .5) * 640 + (rnd() - .5) * 20, arm = new T.Group(); arm.position.set(Math.cos(a) * (R - 8), Math.sin(a) * (R - 8), z); arm.quaternion.setFromUnitVectors(up, new T.Vector3(-Math.cos(a), -Math.sin(a), 0)); arm.rotateY(rnd() * 6);
    const ch = [[0, 0, 0], [9, 21, 0], [-7, 41, 3], [9, 61, 0], [-5, 82, 2]]; ch.forEach((p, j) => { arm.add(atom(j === 0 ? 'Si' : j === 4 ? 'N' : 'C', p)); if (j) arm.add(bond(ch[j - 1], p)); });
    for (const [j, p] of [[1, [21, 23, 9]], [1, [15, 17, -13]], [2, [-19, 43, -7]], [2, [-12, 38, 16]], [3, [21, 63, 8]], [3, [14, 58, -13]]]) { arm.add(atom('H', p), bond(ch[j], p, 1.8)); }
    const hs = [[-17, 88, 7], [4, 90, -9]].map((p) => { const h = new T.Group(); h.add(atom('H', p), bond(ch[4], p, 1.8)); arm.add(h); return h; });
    g.add(arm);
    const f = new T.Group(); f.add(atom('Cf', [0, 0, 0]), atom('H', [-14, 9, 0]), atom('H', [14, 9, 0]), bond([0, 0, 0], [-14, 9, 0], 1.8), bond([0, 0, 0], [14, 9, 0], 1.8)); const O = new T.Group(); O.add(atom('O', [0, -20, 0]), bond([0, 0, 0], [0, -20, 0], 3)); f.add(O); g.add(f);
    const w = new T.Group(); w.add(atom('O', [0, 0, 0]), atom('H', [-9, 8, 0]), atom('H', [9, 8, 0])); g.add(w);
    arm.updateMatrix(); const tip = new T.Vector3(-5, 82, 2).applyMatrix4(arm.matrix), dock = new T.Vector3(-12, 104, 3).applyMatrix4(arm.matrix);
    sites.push({ arm, hs, f, O, w, tip, dock, k: rnd(), from: new T.Vector3((rnd() - .5) * 220, 120 + rnd() * 150, z + (rnd() - .5) * 340), spin: rnd() * 6, base: arm.quaternion.clone() });
  }
  const bond2 = sites.map((s) => { const b = bond(s.tip.toArray(), s.dock.toArray(), 3.4); g.add(b); return b; });
  const lamp = new T.PointLight(0xffe9d0, 60, 60, 1.4); lamp.position.set(60, 260, 330); g.add(lamp);
  const V = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion(), Q2 = new T.Quaternion(); let clock = 0;
  return { group: g, tick(dt, t, heat) {                     // heat 0: catch and hold, heat 1: everything lets go
    clock += calm ? 0 : dt; 
    sites.forEach((s, i) => {
      const cool = clamp((clock * .11 - s.k * .8) * 2.4), rel = heat > 0 ? clamp(heat * 1.9 - s.k * .9) : 0, held = calm ? (heat > .5 ? 0 : 1) : cool, on = held >= 1 && rel <= 0;
      const shake = heat * 5; E.set(Math.sin(t * (1.3 + heat * 9) + i) * .05 * (1 + shake * .25), 0, Math.cos(t * (1.1 + heat * 8) + i * 2) * .05 * (1 + shake * .25)); s.arm.quaternion.copy(s.base).multiply(Q.setFromEuler(E));
      const k = held * held * (3 - 2 * held);
      V.copy(s.from).lerp(s.dock, k); V.x += Math.sin(t * .8 + i) * 16 * (1 - k); V.y += Math.cos(t * .7 + i * 2) * 16 * (1 - k);
      if (rel > 0) { V.copy(s.dock).lerp(s.from, rel); V.y += rel * rel * 260; }
      s.f.position.copy(V); Q2.setFromEuler(E.set(t * .6 * (1 - k) + s.spin + rel * 3, s.spin + rel * 2, 0)); s.f.quaternion.copy(on ? s.arm.quaternion : Q2);
      const made = on ? 1 : 0; s.O.visible = !made; s.hs.forEach((h) => { h.visible = !made; }); bond2[i].visible = !!made;
      s.leave = on ? Math.min(1, (s.leave || 0) + dt * .5) : 0; s.w.visible = on && s.leave < 1 && !calm; s.w.position.copy(s.dock).lerp(s.from, s.leave); s.w.position.y += s.leave * 120; s.w.rotation.set(t, t * .7, 0);
    });
  }, reset() { clock = 0; } };
}
