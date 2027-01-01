// The device, part by part, in millimeters. Also read by tools/export-hardware.mjs to write the STL files.
import * as T from '../../vendor/three.min.js';
import { metal, gloss, plastic, canvas, texture, seeded } from './materials.js';
const PI = Math.PI, H2 = PI / 2;
export const COLORS = { body: '#f5b417', ring: '#1d4fd7', hcho: '#e0196b', empty: '#f6efe0', full: '#c2115c', hot: '#ff6a1a' };

export function arcPlate(r1, r2, h, a0, a1, seg = 48) {
  const s = new T.Shape(); s.absarc(0, 0, r2, a0, a1, false); s.absarc(0, 0, r1, a1, a0, true);
  const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: seg }); g.rotateX(-H2); return g;
}
const disc = (r, hole, h) => { const s = new T.Shape(); s.absarc(0, 0, r, 0, PI * 2, false); if (hole) { const p = new T.Path(); p.absarc(0, 0, hole, 0, PI * 2, true); s.holes.push(p); } const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 48 }); g.rotateX(-H2); return g; };
const box = (w, h, d, x = 0, y = 0, z = 0) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const shell = (pts, seg = 64) => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), seg);
function weave() { const c = canvas(64), x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 9; x.strokeRect(0, 0, 64, 64); const t = texture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(150, 46); return t; }

// Returns { name: { group, geos: [[geometry, material]], out: [x,y,z] } }
export function buildParts(s, web = true) {
  const P = {}, yellow = gloss(COLORS.body, 0.3), steel = metal('#c9cdd0', 0.34), dark = metal('#555c61', 0.5), alu = metal('#dfe3e6', 0.28);
  const add = (name, out, list, pos = [0, 0, 0]) => { const g = new T.Group(); g.name = name; g.position.set(...pos); for (const [geo, mat] of list) { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); } g.userData = { home: [...pos], out }; P[name] = g; return g; };
  const { X, shell: R, ri, ro, drumH: H, y0, y1, duct: D } = s;
  add('hood', [0, 620, 0], [[shell([[s.hoodR, 0], [s.hoodR, 40], [D, 40 + s.hoodH], [D - 2, 40 + s.hoodH], [s.hoodR - 2, 39], [s.hoodR - 2, 0], [s.hoodR, 0]]), yellow]], [0, s.rim, 0]);
  add('mesh', [0, 560, 0], [[disc(s.hoodR - 6, 0, 8), plastic('#8d9498', 0.7)]], [0, s.rim + 30, 0]);
  const tube = (len) => shell([[D, 0], [D, len], [D - 2, len], [D - 2, 0], [D, 0]], 40), bend = new T.TorusGeometry(s.bend, D, 24, 60, PI), box0 = s.boxY + s.boxH;
  const seam = new T.TorusGeometry(D + 1.5, 3.5, 8, 40); seam.rotateX(H2);
  const seams = [0, .34, .67, 1].map((k) => { const g = seam.clone(); g.translate(0, k * (s.neck - box0), 0); return [g, steel]; }), left = seam.clone(); left.translate(-X, s.neck - box0, 0);
  bend.translate(-X / 2, s.neck - box0, 0);
  add('duct', [0, 560, 0], [[tube(s.neck - box0), steel], [bend, steel], ...seams, [left, steel]], [X, box0, 0]);
  const W = s.boxW, h = s.boxH;
  add('fanbox', [60, 330, 0], [[box(W, 3, W, 0, h - 1.5), yellow], [box(3, h, W, W / 2 - 1.5, h / 2), yellow], [box(W, h, 3, 0, h / 2, 1.5 - W / 2), yellow], [box(3, h, 40, 1.5 - W / 2, h / 2, W / 2 - 20), yellow], [box(3, h, 40, 1.5 - W / 2, h / 2, 20 - W / 2), yellow]], [X, s.boxY, 0]);
  add('fanfront', [60, 330, 210], [[box(W, h, 3), yellow]], [X, s.boxY + h / 2, W / 2 - 1.5]);
  const blades = [];
  for (let i = 0; i < 7; i++) { const b = new T.BoxGeometry(44, 2, 26); b.rotateX(0.55); b.translate(36, 0, 0); b.rotateY(i * PI * 2 / 7); blades.push([b, plastic('#23292d', 0.5)]); }
  add('fan', [330, 330, 0], [[new T.CylinderGeometry(17, 17, 22, 28), plastic('#23292d', 0.5)], ...blades], [X, s.boxY + 92, 0]);
  add('fanframe', [440, 300, 0], [[arcPlate(61, 66, 25, 0, PI * 2 - 0.001), plastic('#3a4248', 0.5)]], [X, s.boxY + 80, 0]);
  const fins = []; for (let i = 0; i < 12; i++) fins.push([box(62, 74, 1.6, 0, 0, -44 + i * 8), alu]);
  add('heatsink', [-170, 330, 0], [[box(8, 84, 96, -34), alu], ...fins], [X - 46, s.boxY + 48, 0]);
  const teg = []; for (const dy of [-21, 21]) for (const dz of [-21, 21]) teg.push([box(3.6, 40, 40, 0, dy, dz), plastic('#f4f6f7', 0.4)], [box(1.4, 38, 38, 0, dy, dz), plastic('#191d20', 0.6)]);
  add('teg', [-280, 330, 0], teg, [X - 86, s.boxY + 48, 0]);
  const hotAlu = new T.MeshStandardMaterial({ color: '#d9cfc8', metalness: .75, roughness: .38, emissive: '#ff4a10', emissiveIntensity: .4 });
  const [bw, bt] = s.bar, xT = X - 88, top = s.stoveH - bt / 2;
  add('heatbar', [-420, 330, 0], [[arcPlate(s.stoveR + 1, s.stoveR + 9, 84, -1.05, 1.05), hotAlu], [box(xT - s.stoveR - 4, bt, bw, (xT + s.stoveR + 4) / 2, top - 336), hotAlu], [box(bt * .8, s.boxY + 96 - top, bw, xT - bt * .4, (s.boxY + 96 + top) / 2 - 336), hotAlu]], [0, 336, 0]);
  const arc = (a) => a * PI / 180, slats = (a, b) => { const o = []; for (let y = 10; y < H + 4; y += 17) { const g = arcPlate(R - 2, R + 3, 7, arc(a), arc(b), 24); g.translate(0, y, 0); o.push([g, yellow]); } return o; };
  add('louvres', [330, 0, 0], [...slats(0, 82), [arcPlate(R - 2, R + 1, H + 12, arc(82), arc(126)), yellow]], [X, y0 - 4, 0]);
  add('front', [330, 0, 190], [...slats(-82, 0), [arcPlate(R - 2, R + 1, H + 12, arc(-126), arc(-82)), yellow]], [X, y0 - 4, 0]);
  add('lid', [0, 150, 0], [[disc(R + 3, D, 3), yellow], [box(16, 20, 16, 0, 12, R - 20), dark]], [X, y1 + 8, 0]);
  add('hotplate', [-330, 0, 0], [[arcPlate(R - 1, R + 4, H + 4, arc(146), arc(214)), dark], [arcPlate(s.stoveR + 1, s.stoveR + 5, H - 60, -.62, .62).translate(-X, 30, 0), dark]], [X, y0 - 2, 0]);
  add('divider', [0, 0, 0], [[box(6, H - 4, 2 * ri - 6, 0, H / 2), plastic('#e9e4d6', 0.9)], [arcPlate(ri - 14, ri - 11, H - 4, arc(96), arc(264)), plastic('#e9e4d6', 0.9)]], [X, y0, 0]);
  add('base', [0, -270, 0], [[disc(R + 3, 0, 4), yellow], ...[40, 140, 220, 320].map((a) => { const g = new T.CylinderGeometry(9, 11, 34, 20); g.translate(Math.cos(arc(a)) * R * .86, -17, -Math.sin(arc(a)) * R * .86); return [g, dark]; })], [X, 34, 0]);
  const ring = disc(R + 15, R - 22, 14), grip = new T.CylinderGeometry(8, 8, 46, 20); grip.rotateX(H2); grip.translate(0, 7, R + 34); const grip2 = grip.clone().rotateY(PI);
  add('turnring', [0, -130, 0], [[ring, gloss(COLORS.ring, 0.25)], [grip, gloss(COLORS.ring, 0.25)], [grip2, gloss(COLORS.ring, 0.25)]], [X, 40, 0]);
  const purge = new T.TubeGeometry(new T.CatmullRomCurve3([[X, 32, 0], [X - 70, 18, 60], [s.stoveR + 30, 18, 110], [90, 40, 130]].map((v) => new T.Vector3(...v))), 40, 9, 12);
  add('purge', [-150, -190, 0], [[purge, metal('#c98a5a', 0.3)]]);
  const wire = web ? new T.MeshStandardMaterial({ color: '#e3e6e8', metalness: .8, roughness: .35, alphaMap: weave(), alphaTest: .4, side: T.DoubleSide }) : steel;
  for (const [name, a0, a1] of [['cartridgeA', -89, 89], ['cartridgeB', 91, 269]]) {
    const post = (a) => box(ro - ri + 2, H, 5, (ri + ro) / 2, H / 2).rotateY(arc(a)), face = (r) => (web ? new T.CylinderGeometry(r, r, H - 8, 60, 1, true, arc(a0) + H2, arc(a1 - a0)).translate(0, H / 2, 0) : arcPlate(r - .4, r + .4, H - 8, arc(a0), arc(a1)).translate(0, 4, 0));
    const g = add(name, name === 'cartridgeA' ? [130, 0, 0] : [-130, 0, 0], [[arcPlate(ri - 2, ro + 2, 4, arc(a0), arc(a1)), steel], [arcPlate(ri - 2, ro + 2, 4, arc(a0), arc(a1)).translate(0, H - 4, 0), steel], [face(ro + 1), wire], [face(ri - 1), wire], [post(a0 + 1), steel], [post(a1 - 1), steel]], [X, y0, 0]);
    if (web) {
      const rnd = seeded(name.length * 7 + a1), rows = Math.floor((H - 12) / 10.6), cols = Math.floor((a1 - a0) * PI / 180 * ((ri + ro) / 2) / 11.2), im = new T.InstancedMesh(new T.IcosahedronGeometry(6.2, 1), new T.MeshStandardMaterial({ roughness: .75 }), rows * cols), M = new T.Matrix4();
      for (let i = 0; i < rows * cols; i++) { const row = i / cols | 0, a = arc(a0 + 3) + ((i % cols) + (row % 2) * .5 + (rnd() - .5) * .3) * arc(a1 - a0 - 6) / cols, rr = (ri + ro) / 2 + (rnd() - .5) * 4; M.makeTranslation(Math.cos(a) * rr, 11 + row * 10.6 + (rnd() - .5) * 3, -Math.sin(a) * rr); im.setMatrixAt(i, M); im.setColorAt(i, new T.Color(COLORS.empty)); }
      im.castShadow = im.receiveShadow = true; g.add(im); g.userData.pellets = im; g.userData.jitter = Float32Array.from({ length: rows * cols }, rnd);
    }
  }
  return P;
}

const cE = new T.Color(COLORS.empty), cF = new T.Color(COLORS.full), cH = new T.Color(COLORS.hot), tmp = new T.Color();
export function paint(cart, load, heat) {
  const { pellets: im, jitter } = cart.userData, key = `${load.toFixed(3)}|${heat.toFixed(3)}`; if (cart.userData.key === key) return; cart.userData.key = key;
  for (let i = 0; i < jitter.length; i++) { tmp.copy(cE).lerp(cF, Math.min(1, Math.max(0, load * 1.25 + (jitter[i] - .5) * .5 * Math.min(1, load * 4)))); if (heat > 0) tmp.lerp(cH, heat * (.55 + jitter[i] * .35)); im.setColorAt(i, tmp); }
  im.instanceColor.needsUpdate = true; im.material.emissive.set(COLORS.hot); im.material.emissiveIntensity = heat * .6;
}
