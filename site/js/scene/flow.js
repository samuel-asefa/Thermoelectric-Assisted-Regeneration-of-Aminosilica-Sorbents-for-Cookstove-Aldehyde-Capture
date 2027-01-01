// Smoke and formaldehyde moving from the pot to the hood, down the duct and out through the drum.
import * as T from '../../vendor/three.min.js';
import { COLORS } from './parts.js';
import { seeded } from './materials.js';
import { lerp, clamp, calm, U } from './stage.js';
const PI = Math.PI;

export function buildFlow(s, n = 340) {
  const g = new T.Group(), rnd = seeded(77), M = new T.Matrix4(), V = new T.Vector3(), q0 = new T.Quaternion(), S = new T.Vector3();
  const im = new T.InstancedMesh(new T.IcosahedronGeometry(8, 1), new T.MeshStandardMaterial({ color: COLORS.hcho, roughness: .35, emissive: COLORS.hcho, emissiveIntensity: .35 }), n); im.frustumCulled = false; g.add(im);
  const seeds = Array.from({ length: n }, () => ({ a: rnd() * PI * 2, k: rnd(), fate: rnd(), pass: rnd(), y: rnd(), j: rnd(), speed: .75 + rnd() * .5 }));
  const pts = [[0, s.rim + 60], [0, s.neck]]; for (let i = 1; i <= 10; i++) { const a = PI - i * PI / 10; pts.push([s.X / 2 + Math.cos(a) * s.bend, s.neck + Math.sin(a) * s.bend]); } pts.push([s.X, 900], [s.X, s.boxY + 40], [s.X, s.y1 - 10]);
  const duct = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0)));
  // soft smoke
  const ns = 420, pos = new Float32Array(ns * 3), info = new Float32Array(ns * 2), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3)); sg.setAttribute('info', new T.BufferAttribute(info, 2));
  const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 900 }, op: { value: 1 } },
    vertexShader: 'attribute vec2 info; varying float a; uniform float px; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=info.x*px/-m.z; a=info.y; }',
    fragmentShader: 'varying float a; uniform float op; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(.93,.93,.9,a*op*pow(max(0.,1.-d),1.6)); }' });
  const smoke = new T.Points(sg, sm); smoke.frustumCulled = false; g.add(smoke);
  const puffs = Array.from({ length: ns }, () => ({ a: rnd() * PI * 2, k: rnd(), r: Math.sqrt(rnd()), j: rnd() }));
  let clock = 20;
  const sway = (t, y) => Math.sin(t * .7 + y * .006) * (y - s.potTop) * .03;
  return {
    group: g, show: true,
    tick(dt, t, { share, eff, stage, cam, h }) {
      if (!calm) clock += dt; sm.uniforms.px.value = h * U / 2 / Math.tan(cam.fov * PI / 360);
      const rise = s.rim - s.potTop;
      for (let i = 0; i < n; i++) {
        const o = seeds[i], u = (clock * .085 * o.speed + o.k) % 1, caughtByHood = o.fate < share;
        let scale = 1;
        const spread = (y) => 118 + clamp((y - s.potTop) / rise, 0, 1.6) * 120;
        if (!caughtByHood) { const y = s.potTop - 60 + u * 1750, r = Math.max(118, spread(y) * (1.05 + o.j * .5 + Math.max(0, u - .42) * 2.4)); V.set(Math.cos(o.a) * r + sway(t, y), y, Math.sin(o.a) * r); scale = clamp(u * 12) * clamp((1 - u) * 4); }
        else if (u < .42) { const k = u / .42, y = lerp(s.potTop - 60, s.rim + 30, k), r = Math.max(118, spread(y)) * (.55 + .4 * o.j) * (k > .8 ? lerp(1, .6, (k - .8) * 5) : 1); V.set(Math.cos(o.a) * (k < .15 ? 126 : r) + sway(t, y) * (1 - k), y, Math.sin(o.a) * (k < .15 ? 126 : r)); scale = clamp(u * 14); }
        else if (u < .76) { duct.getPoint((u - .42) / .34, V); V.x += Math.cos(o.a) * 46 * o.j; V.z += Math.sin(o.a) * 46 * o.j; }
        else { const k = (u - .76) / .24, a = (o.a / (PI * 2) - .5) * PI * .94, y = lerp(s.y1 - 10, s.y0 + 14 + o.y * (s.drumH - 28), clamp(k * 2.2)), slips = o.pass > eff, r = slips ? lerp(10, 420, k * k) : lerp(10, s.ri - 4, clamp(k * 1.25)); V.set(s.X + Math.cos(a) * r, y, -Math.sin(a) * r); scale = slips ? clamp((1 - k) * 4) : clamp((1 - k) * 5); }
        M.compose(V, q0, S.setScalar(Math.max(.001, scale))); im.setMatrixAt(i, M);
      }
      im.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < ns; i++) {
        const o = puffs[i], u = (clock * .07 * (.8 + o.j * .4) + o.k) % 1, hood = o.j < share, top = hood ? rise + 40 : rise * 2.1, y = s.potTop - 30 + u * top, k = clamp((y - s.potTop) / rise, 0, 1.8);
        const r = (110 + 130 * k) * (hood ? o.r * .8 : .75 + o.r * .55) * (1 + Math.max(0, k - 1) * .8);
        pos[i * 3] = Math.cos(o.a) * r + sway(t, y); pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(o.a) * r; info[i * 2] = 70 + k * 130; info[i * 2 + 1] = .085 * clamp(u * 8) * clamp((1 - u) * (hood ? 6 : 2));
      }
      sg.attributes.position.needsUpdate = sg.attributes.info.needsUpdate = true;
    },
    smoke, molecules: im,
  };
}
