import * as T from '../../vendor/three.min.js';
import { plastic, metal, gloss, canvas, texture, seeded, mesh } from './materials.js';
import { arcPlate } from './parts.js';
const PI = Math.PI;

function speckle(base, dots, n, size, w = 1024) {
  const c = canvas(w), x = c.getContext('2d'), rnd = seeded(91); x.fillStyle = base; x.fillRect(0, 0, w, w);
  for (let i = 0; i < n; i++) { x.globalAlpha = .05 + rnd() * .12; x.fillStyle = dots[i % dots.length]; x.beginPath(); x.ellipse(rnd() * w, rnd() * w, size * (.3 + rnd()), size * (.2 + rnd() * .6), rnd() * 3, 0, 7); x.fill(); }
  const t = texture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
function plaster() {
  const c = canvas(1024), x = c.getContext('2d'), rnd = seeded(33);
  x.fillStyle = '#2f9a9c'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1500; i++) { x.globalAlpha = .03 + rnd() * .05; x.fillStyle = ['#50b6b4', '#217f83', '#3aa6a6'][i % 3]; x.fillRect(rnd() * 1024, rnd() * 1024, 30 + rnd() * 160, 4 + rnd() * 14); }
  x.globalAlpha = 1; x.fillStyle = '#f0e3c8'; x.fillRect(0, 800, 1024, 12); x.fillStyle = '#1f6f76'; x.fillRect(0, 812, 1024, 212);
  const t = texture(c); t.wrapS = T.RepeatWrapping; return t;
}
const flameMat = (seed) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { t: { value: 0 }, s: { value: seed } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float t,s; varying vec2 u; float n(vec2 p){ return sin(p.x*9.+s+sin(p.y*5.-t*6.+s))*.5+.5; }
  void main(){ float y=u.y, w=(1.-y)*(.62+.3*n(vec2(u.x,y)))*(1.-.25*y); float x=abs(u.x-.5+.09*sin(y*7.-t*7.+s)*y)*2.; float a=smoothstep(w,w*.35,x)*smoothstep(1.,.45,y)*smoothstep(0.,.08,y);
  vec3 c=mix(vec3(1.,.28,.03),vec3(1.,.82,.3),smoothstep(.8,.1,x/max(w,.01))*(1.-y)); gl_FragColor=vec4(c*a*1.5,a); }`,
});

export function buildKitchen(s) {
  const g = new T.Group(), rnd = seeded(5), W = 6400, D = 6000, bz = -640, lx = -1500, tall = 2600;
  const ft = speckle('#8a5a3c', ['#5e3a26', '#a87450', '#c08c62', '#70452c'], 2600, 26); ft.repeat.set(5, 5);
  const floor = mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: ft, roughness: .95 }), lx + W / 2, 0, bz + D / 2, false); floor.rotation.x = -PI / 2; g.add(floor);
  const wt = plaster(); wt.repeat.set(3, 1); const wm = new T.MeshStandardMaterial({ map: wt, roughness: .92 });
  g.add(mesh(new T.PlaneGeometry(W, tall), wm, lx + W / 2, tall / 2, bz, false));
  const side = mesh(new T.PlaneGeometry(D, tall), wm, lx, tall / 2, bz + D / 2, false); side.rotation.y = PI / 2; g.add(side);
  // shelf, cups, enamel plates
  const wood = plastic('#9a6236', .7), shelf = new T.Group(); shelf.position.set(-760, 1230, bz + 90); g.add(shelf);
  shelf.add(mesh(new T.RoundedBoxGeometry(800, 26, 170, 2, 5), wood));
  for (const x of [-300, 300]) shelf.add(mesh(new T.BoxGeometry(24, 120, 120), wood, x, -70, -15));
  [['#e8503a', 42, 92], ['#f4efe2', 46, 78], ['#f5b417', 40, 100], ['#f4efe2', 42, 84], ['#1d4fd7', 46, 70]].forEach(([c, r, h], i) => { const cup = mesh(new T.LatheGeometry([[0, 0], [r * .8, 0], [r, h], [r - 4, h], [r * .74, 6], [0, 6]].map((p) => new T.Vector2(...p)), 40), gloss(c, .2), -310 + i * 112, 13, 0); shelf.add(cup); });
  for (let i = 0; i < 3; i++) { const p = mesh(new T.CylinderGeometry(105 - i * 3, 78, 14, 56), gloss(['#f4efe2', '#2a8f92', '#f4efe2'][i], .2), 300, 118, -52 + i * 20); p.rotation.x = PI / 2 - .17; shelf.add(p); }
  // window
  const win = new T.Group(); win.position.set(1290, 1420, bz + 6); g.add(win);
  win.add(mesh(new T.PlaneGeometry(620, 700), new T.MeshBasicMaterial({ color: '#dff3ee' }), 0, 0, 4, false));
  for (const [x, y, w, h] of [[0, 370, 720, 50], [0, -370, 760, 60], [-335, 0, 50, 740], [335, 0, 50, 740], [0, 0, 26, 700], [0, 0, 620, 26]]) win.add(mesh(new T.BoxGeometry(w, h, 44), plastic('#f0e3c8', .6), x, y, 14));
  // firewood
  const bark = plastic('#7a4f33', .95), cutEnd = plastic('#d9ab74', .8);
  const log = (x, y, z, r, len, ry, rx = 0, parent = g) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); const m = mesh(new T.CylinderGeometry(r, r * 1.05, len, 11), bark), e = mesh(new T.CylinderGeometry(r * .86, r * .86, len + 3, 11), cutEnd); m.rotation.x = e.rotation.x = PI / 2; o.add(m, e); parent.add(o); };
  for (let i = 0; i < 9; i++) log(-640 + (i % 4) * 82 + (i / 4 | 0) * 40, 38 + (i / 4 | 0) * 68, -360 + rnd() * 30, 32 + rnd() * 8, 420 + rnd() * 50, (rnd() - .5) * .16);
  // stool
  const stool = new T.Group(); stool.position.set(-760, 0, 330); stool.rotation.y = .5; g.add(stool); stool.add(mesh(new T.CylinderGeometry(160, 150, 40, 48), wood, 0, 320));
  for (const a of [.4, 2.5, 4.6]) { const l = mesh(new T.CylinderGeometry(17, 13, 320, 14), wood, Math.cos(a) * 100, 155, Math.sin(a) * 100); l.rotation.set(Math.sin(a) * .18, 0, -Math.cos(a) * .18); stool.add(l); }
  // stove
  const st = new T.Group(); g.add(st); const ct = speckle('#b8583a', ['#8f3f28', '#d37a55', '#c86a46'], 900, 20, 512), clay = new T.MeshStandardMaterial({ map: ct, roughness: .9 }), R = s.stoveR, H = s.stoveH;
  st.add(mesh(new T.LatheGeometry([[0, 0], [R + 14, 0], [R + 14, 34], [R, 44], [R, H - 30], [R + 7, H - 24], [R + 7, H], [R - 30, H], [R - 34, H - 90], [0, H - 90]].map((p) => new T.Vector2(...p)), 72), clay));
  const mouth = new T.Shape(); mouth.moveTo(-62, 0); mouth.lineTo(62, 0); mouth.lineTo(62, 70); mouth.absarc(0, 70, 62, 0, PI); mouth.lineTo(-62, 0);
  const wrap = (geo, r) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const t = a.getX(i) / r, d = r + a.getZ(i); a.setXYZ(i, Math.sin(t) * d, a.getY(i), Math.cos(t) * d); } geo.computeVertexNormals(); return geo; };
  const lipS = new T.Shape(); lipS.moveTo(-78, -14); lipS.lineTo(78, -14); lipS.lineTo(78, 70); lipS.absarc(0, 70, 78, 0, PI); lipS.lineTo(-78, -14); lipS.holes.push(mouth);
  const lip = mesh(wrap(new T.ExtrudeGeometry(lipS, { depth: 12, bevelEnabled: false, curveSegments: 20 }), R), clay, 0, 74, 0); st.add(lip);
  const glow = new T.MeshBasicMaterial({ color: '#3a0d02' }), hole = mesh(wrap(new T.ShapeGeometry(mouth, 20), R + 2), glow, 0, 74, 0, false); st.add(hole);
  for (const [x, y, a] of [[-26, 100, .12], [20, 96, -.1], [0, 128, .03]]) log(x, y, 262, 17, 270, a, .05, st);
  const flames = [[0, 78, R + 4, 104, 116, 0], [-26, 78, R + 6, 64, 88, 2], [28, 78, R + 7, 66, 96, 4]].map(([x, y, z, w, h, k]) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), flameMat(k)); m.position.set(x, y + h / 2, z); st.add(m); return m; });
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, m = new T.Mesh(new T.PlaneGeometry(62, 70), flameMat(i * 1.7)); m.position.set(Math.sin(a) * 128, H + 26, Math.cos(a) * 128); m.rotation.y = a; st.add(m); flames.push(m); }
  // pot
  const pm = metal('#aeb6ba', .36), pot = mesh(new T.LatheGeometry([[0, 0], [104, 0], [122, 16], [126, 108], [134, 112], [134, 117], [120, 117], [116, 20], [0, 12]].map((p) => new T.Vector2(...p)), 64), pm, 0, H + 14, 0); st.add(pot);
  st.add(mesh(new T.CylinderGeometry(119, 119, 4, 48), plastic('#d8893a', .35), 0, H + 104, 0));
  for (const a of [0, PI]) { const e = mesh(new T.TorusGeometry(24, 5, 10, 24, PI), pm, Math.cos(a) * 128, H + 92, 0); e.rotation.set(PI / 2, 0, a - PI / 2); st.add(e); }
  for (const a of [.5, 2.6, 4.7]) st.add(mesh(new T.BoxGeometry(26, 26, 40), clay, Math.sin(a) * 118, H + 4, Math.cos(a) * 118));
  const fire = new T.PointLight(0xff7a2a, 1, 46, 1.6); fire.position.set(0, 190, 290); st.add(fire);
  const top = new T.PointLight(0xff8a3a, 1, 22, 1.7); top.position.set(0, 440, 190); st.add(top);
  return { group: g, stove: st, tick(t, power = 1) { const f = .85 + .15 * Math.sin(t * 11) * Math.sin(t * 7.3 + 1) + .07 * Math.sin(t * 23); fire.intensity = 90 * f * power; top.intensity = 26 * f * power; glow.color.setRGB(.55 * f, .09 * f, .012); flames.forEach((m) => { m.material.uniforms.t.value = t; m.scale.y = .75 + .35 * power; }); } };
}
