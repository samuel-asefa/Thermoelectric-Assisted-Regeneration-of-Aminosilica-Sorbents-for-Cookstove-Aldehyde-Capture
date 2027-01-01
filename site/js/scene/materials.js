import * as T from '../../vendor/three.min.js';

const cache = new Map();
const keep = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

export const plastic = (color, rough = 0.46) => keep(`p${color}${rough}`, () => new T.MeshStandardMaterial({ color, roughness: rough }));
export const metal = (color = '#cdd1d4', rough = 0.32) => keep(`m${color}${rough}`, () => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0.9 }));
export const gloss = (color, rough = 0.12) => keep(`g${color}${rough}`, () => new T.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.06 }));
export const glow = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
export const flat = (color, opacity = 1, over = false) => new T.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false, depthTest: !over, side: T.DoubleSide });

export const box = (w, h, d, r = 0) => keep(`b${w}|${h}|${d}|${r}`, () => (r ? new T.RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d)));
export const cyl = (a, b, h, seg = 28, open = false) => keep(`c${a}|${b}|${h}|${seg}|${open}`, () => new T.CylinderGeometry(a, b, h, seg, 1, open));

export function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  return m;
}

export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function texture(c, aniso = 8) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; }
export function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
