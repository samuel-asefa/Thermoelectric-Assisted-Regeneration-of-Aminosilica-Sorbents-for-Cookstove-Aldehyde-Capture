// Writes the parts you would make: STL models, DXF flat patterns and a parts list. Run: node site/tools/export-hardware.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
globalThis.matchMedia ??= () => ({ matches: false });
const { spec } = await import('../js/core/spec.js'), { buildParts } = await import('../js/scene/parts.js');
const root = new URL('../../', import.meta.url), out = new URL('hardware/', root), study = JSON.parse(readFileSync(new URL('results/device_study.json', root))), s = spec(study.design), P = buildParts(s, false);
for (const d of ['stl', 'dxf']) { rmSync(new URL(`${d}/`, out), { recursive: true, force: true }); mkdirSync(new URL(`${d}/`, out), { recursive: true }); }

const MAKE = { hood: ['hood'], fan_box: ['fanbox', 'fanfront'], heat_bar: ['heatbar'], housing_back: ['louvres'], housing_front: ['front'], housing_lid: ['lid'], housing_base: ['base'], hot_plate: ['hotplate'], cartridge: ['cartridgeA'], divider: ['divider'], turn_ring: ['turnring'] };
for (const [file, names] of Object.entries(MAKE)) {
  const tris = [], origin = P[names[0]].position;
  for (const n of names) P[n].traverse((m) => {
    if (!m.isMesh) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, a = g.attributes.position, o = P[n].position;
    for (let i = 0; i < a.count; i += 3) { const v = [0, 1, 2].map((k) => [a.getX(i + k) + o.x - origin.x, -(a.getZ(i + k) + o.z - origin.z), a.getY(i + k) + o.y - origin.y]), [p, q, r] = v, u = q.map((x, j) => x - p[j]), w = r.map((x, j) => x - p[j]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], len = Math.hypot(...c); if (len > 1e-6) tris.push([c.map((x) => x / len), ...v]); }
  });
  const buf = Buffer.alloc(84 + tris.length * 50); buf.write(`${file}, millimeters, z up`); buf.writeUInt32LE(tris.length, 80); let at = 84;
  for (const t of tris) { for (const v of t) for (const x of v) { buf.writeFloatLE(x, at); at += 4; } at += 2; }
  writeFileSync(new URL(`stl/${file}.stl`, out), buf);
}
const line = (x1, y1, x2, y2) => `0\nLINE\n8\nCUT\n10\n${x1}\n20\n${y1}\n11\n${x2}\n21\n${y2}\n`, arc = (r, a, b, x = 0, y = 0) => `0\nARC\n8\nCUT\n10\n${x}\n20\n${y}\n40\n${r}\n50\n${a}\n51\n${b}\n`, circle = (r, x = 0, y = 0) => `0\nCIRCLE\n8\nCUT\n10\n${x}\n20\n${y}\n40\n${r}\n`;
const dxf = (name, body) => writeFileSync(new URL(`dxf/${name}.dxf`, out), `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${body}0\nENDSEC\n0\nEOF\n`);
const rect = (w, h) => line(0, 0, w, 0) + line(w, 0, w, h) + line(w, h, 0, h) + line(0, h, 0, 0);
// A cone rolled from flat sheet is a ring sector with the same edge lengths.
const slant = Math.hypot(s.hoodH, s.hoodR - s.duct), r1 = slant * s.duct / (s.hoodR - s.duct), r2 = r1 + slant, lap = 10, sweep = 360 * s.duct / r1 + lap / r2 * 180 / Math.PI, p = (r, a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)];
dxf('hood_cone', arc(r1, 0, sweep) + arc(r2, 0, sweep) + line(r1, 0, r2, 0) + line(...p(r1, sweep), ...p(r2, sweep)));
dxf('hood_rim_band', rect(Math.round(2 * Math.PI * s.hoodR + lap), 40));
const a = s.ri - 2, b = s.ro + 2; dxf('cartridge_end_cap', arc(a, 1, 179) + arc(b, 1, 179) + line(...p(a, 1), ...p(b, 1)) + line(...p(a, 179), ...p(b, 179)));
for (const [n, r] of [['cartridge_mesh_inner', s.ri - 1], ['cartridge_mesh_outer', s.ro + 1]]) dxf(n, rect(Number((Math.PI * r * 178 / 180).toFixed(1)), s.drumH - 8));
dxf('housing_lid', circle(s.shell + 3) + circle(s.duct)); dxf('housing_base', circle(s.shell + 3)); dxf('turn_ring', circle(s.shell + 15) + circle(s.shell - 22));
const parts = JSON.parse(readFileSync(new URL('site/data/parts.json', root))), q = (x) => `"${String(x).replaceAll('"', '""')}"`;
writeFileSync(new URL('bom.csv', out), 'part,quantity,description,files,estimated_cost_usd\n' + parts.map(([, n, k, d, f, c]) => [q(n), k, q(d), q(f), c].join(',')).join('\n') + '\n');
writeFileSync(new URL('dimensions.json', out), JSON.stringify({ units: 'mm', ...s, hood_flat_inner_radius: +r1.toFixed(1), hood_flat_outer_radius: +r2.toFixed(1), hood_flat_sweep_deg: +sweep.toFixed(1) }, null, 1));
rmSync(new URL('site/hardware.zip', root), { force: true }); execFileSync('zip', ['-qrX', 'site/hardware.zip', 'hardware'], { cwd: root });
console.log('hood flat', r1.toFixed(1), r2.toFixed(1), sweep.toFixed(1));
