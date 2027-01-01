import * as T from '../../vendor/three.min.js';
export const U = 0.04;                       // scene units per millimeter
export const DEG = Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mm = (x, y, z) => new T.Vector3(x * U, y * U, z * U);

function studio(renderer) {
  const s = new T.Scene(); s.background = new T.Color(0x8b9490);
  const panel = (w, h, x, y, z, v, c = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(9, 5, 0, 8, -3, 6); panel(4, 7, -9, 4, 3, 3.6, 0xe9f4ff); panel(4, 7, 9, 3, 1, 2.8, 0xffe6c4); panel(12, 2, 0, 1.5, 10, 1.6);
  const f = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: 0x6b5848 })); f.rotation.x = -Math.PI / 2; f.position.y = -2; s.add(f);
  const pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.035); pm.dispose(); return rt.texture;
}

export class Stage {
  constructor(canvas, view) {
    this.canvas = canvas;
    const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.scene = new T.Scene(); this.scene.environment = studio(r); this.scene.background = new T.Color('#17474d');
    this.camera = new T.PerspectiveCamera(30, 1, 1, 4000);
    this.insets = { l: 0, t: 0, r: 0, b: 0 }; this.view = { ...view }; this.goal = { ...view }; this.speed = 3.2; this.updaters = new Set(); this.slow = 0;
    const key = this.key = new T.DirectionalLight(0xfff3e0, 2.3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.06; key.shadow.radius = 5;
    this.fill = new T.DirectionalLight(0xcfe6ff, 0.5); this.fill.position.set(90, 70, 90);
    this.hemi = new T.HemisphereLight(0xffffff, 0x8a6a50, 0.45);
    this.scene.add(key, key.target, this.fill, this.hemi); this.mood(1); this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  mood(k) { this.key.intensity = lerp(0.35, 2.3, k); this.fill.intensity = lerp(0.1, 0.5, k); this.hemi.intensity = lerp(0.12, 0.45, k); this.scene.environmentIntensity = lerp(0.2, 0.62, k); }
  resize() { const el = this.canvas.parentElement; this.w = Math.max(1, el.clientWidth); this.h = Math.max(1, el.clientHeight); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.w, this.h, false); this.camera.aspect = this.w / this.h; }
  place() {
    const v = this.view, i = this.insets, cam = this.camera, fw = Math.max(120, this.w - i.l - i.r), fh = Math.max(120, this.h - i.t - i.b), span = v.span * U;
    cam.fov = v.fov || 28;
    const d = Math.max(span * this.h / fh, span * (v.wide || 0.7) * this.h / fw) / (2 * Math.tan(cam.fov * DEG / 2)), a = v.az * DEG, p = v.pol * DEG, t = mm(v.x, v.y, v.z);
    cam.position.set(t.x + Math.sin(a) * Math.sin(p) * d, t.y + Math.cos(p) * d, t.z + Math.cos(a) * Math.sin(p) * d); cam.lookAt(t);
    cam.near = Math.max(0.4, d * 0.05); cam.far = d + 900;
    cam.setViewOffset(this.w, this.h, this.w / 2 - (i.l + fw / 2), this.h / 2 - (i.t + fh / 2), this.w, this.h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const reach = clamp(span * 1.3, 24, 110), c = this.key.shadow.camera;
    if (Math.abs(c.right - reach) > 0.5) { c.left = -reach; c.right = reach; c.top = reach; c.bottom = -reach; c.near = 10; c.far = 420; c.updateProjectionMatrix(); }
    this.key.target.position.copy(t); this.key.position.set(t.x - 70, t.y + 130, t.z + 95);
  }
  ease(dt) {
    const v = this.view, g = this.goal, k = calm ? 1 : 1 - Math.exp(-dt * this.speed);
    for (const key of ['az', 'pol', 'x', 'y', 'z']) v[key] += (g[key] - v[key]) * k;
    for (const key of ['span', 'fov', 'wide']) v[key] = (v[key] || g[key] || 1) * Math.exp(Math.log((g[key] || { fov: 28, wide: 0.7 }[key]) / (v[key] || { fov: 28, wide: 0.7 }[key] || g[key])) * k);
  }
  jump() { this.view = { ...this.goal, fov: this.goal.fov || 28, wide: this.goal.wide || 0.7 }; }
  onFrame(fn) { this.updaters.add(fn); }
  loop(now) {
    requestAnimationFrame(this.loop);
    const raw = (now - this.last) / 1000, dt = Math.min(0.1, raw); this.last = now;
    if (this.paused) return;
    for (const fn of this.updaters) fn(dt, now / 1000);
    this.ease(dt); this.place(); this.renderer.render(this.scene, this.camera);
    if (!document.hidden && raw < 0.25) { this.slow = this.slow * 0.96 + (dt > 0.03 ? 0.04 : 0); if (this.slow > 0.7 && this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio * 0.8); this.slow = 0; this.resize(); } }
  }
  project(x, y, z) { const v = mm(x, y, z).project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, visible: v.z < 1 }; }
  orbit() {
    const c = this.canvas, pts = new Map(); let pinch = 0;
    c.style.touchAction = 'none'; c.style.cursor = 'grab';
    c.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; });
    const up = (e) => { pts.delete(e.pointerId); pinch = 0; c.style.cursor = 'grab'; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointermove', (e) => {
      const was = pts.get(e.pointerId); if (!was) return; pts.set(e.pointerId, e); this.speed = 12;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) this.goal.span = clamp(this.goal.span * pinch / d, 60, 3200); pinch = d; return; }
      this.goal.az -= (e.clientX - was.clientX) * 0.3; this.goal.pol = clamp(this.goal.pol - (e.clientY - was.clientY) * 0.25, 12, 92);
      const lim = this.goal.lim; if (lim) this.goal.az = clamp(this.goal.az, lim[0], lim[1]);
    });
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.speed = 9; this.goal.span = clamp(this.goal.span * Math.exp(e.deltaY * 0.0012), 60, 3200); }, { passive: false });
  }
}
