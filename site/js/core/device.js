// Port of device/model.py for one design at a time. tests/device.test.js checks it against the Python.
const R = 8.314, CP = 1005, TA = 298.15, MW = 30.03;
export const DEFAULTS = {
  z: 0.9, r: 0.13, H: 0.30, L: 0.012, dp: 0.003, n_teg: 2,
  wood: 1.5, LHV: 16e6, f_conv: 0.35, T_wall: 553.15, ef: 450, ch3cho_ratio: 0.5, hours: 3, V_room: 30, ach: 15, hood_eff: 0.8,
  K0: 5000, dH: 60e3, k_ldf: 0.01, qmax: 1.4e-3, ch3cho_q: 0.714, ch3cho_K: 0.7, Ea: 76e3, T_onset: 403.15, rho: 600, eps: 0.4, phi: 0.8,
  UA_dock: 0.4, UA_loss: 0.35, purge: 0.7e-3, cp_bed: 1000, m_shell: 0.45, cp_shell: 500,
  S: 127 * 400e-6, R_el: 3, K_teg: 1.2, T_hot_max: 453.15, R_if_min: 0.3, R_sink: 0.35, conv: 0.85, fan_eff: 0.3, P_ctrl: 0.15,
  d_duct: 0.15, K_duct: 3, dp_mesh: 5,
};
export const params = (over = {}) => ({ ...DEFAULTS, ...over });
const visc = (T) => 1.81e-5 * (T / TA) ** 0.7;

export function prefactor(p) {
  const n = 200, h = (p.T_onset - TA) / (n - 1), f = (i) => Math.exp(-p.Ea / (R * (TA + i * h)));
  let sum = 0;
  for (let i = 1; i < n; i++) sum += 0.5 * (f(i) + f(i - 1)) * h;
  return -Math.log(0.95) / (sum / (10 / 60));
}
export function plume(p) {
  const Qc = p.wood / 3600 * p.LHV * p.f_conv / 1000, m = 0.071 * Qc ** (1 / 3) * p.z ** (5 / 3) + 0.0018 * Qc;
  return { m, T: TA + Qc * 1000 / (m * CP) };
}
export function intake(p, Q) {
  const pl = plume(p);
  let T = pl.T, share = 0;
  for (let i = 0; i < 6; i++) { share = Math.min(1, Q * 353 / T / pl.m); T = share < 1 ? pl.T : TA + (pl.T - TA) * pl.m / (Q * 353 / T); }
  return { T, share: share * p.hood_eff };
}
export function pressure(p, Q, T) {
  const u = Q / (Math.PI * p.r * p.H), mu = visc(T), rho = 353 / T, d = p.dp * p.phi, e = p.eps, v = Q / (Math.PI / 4 * p.d_duct ** 2);
  return { bed: (150 * mu * (1 - e) ** 2 * u / (e ** 3 * d * d) + 1.75 * rho * (1 - e) * u * u / (e ** 3 * d)) * p.L, duct: p.K_duct * 0.5 * rho * v * v + p.dp_mesh * Q / 0.03 };
}
export function teg(p, Q, Tair) {
  const sink = p.R_sink * Math.sqrt(0.03 / Math.max(Q, 1e-4) * p.n_teg / 2);
  let Th = 440, Tc = Tair + 40, Qh = 0, P = 0, R_if = 0;
  for (let i = 0; i < 40; i++) {
    const dT = Math.max(Th - Tc, 0), I = p.S * dT / (2 * p.R_el);
    Qh = p.S * Th * I + p.K_teg * dT - 0.5 * I * I * p.R_el; P = I * I * p.R_el;
    R_if = Math.max(p.R_if_min, (p.T_wall - p.T_hot_max) / Math.max(Qh, 1e-6));
    Th = 0.6 * Th + 0.4 * (p.T_wall - Qh * R_if); Tc = 0.6 * Tc + 0.4 * (Tair + (Qh - P) * sink);
  }
  return { P: P * p.n_teg, Th, Tc, Qh: Qh * p.n_teg, R_if };
}
export function operatingPoint(p) {
  let lo = 1e-4, hi = 0.12, Q = 0;
  for (let i = 0; i < 40; i++) {
    Q = 0.5 * (lo + hi);
    const { T } = intake(p, Q), d = pressure(p, Q, T);
    if (teg(p, Q, T).P * p.conv > Q * (d.bed + d.duct) / p.fan_eff + p.P_ctrl) lo = Q; else hi = Q;
  }
  const { T, share } = intake(p, Q), d = pressure(p, Q, T);
  return { Q, T_in: T, share, dP_bed: d.bed, dP_duct: d.duct, ...teg(p, Q, T) };
}
function film(p, Q, T, D0) {
  const u = Q / (Math.PI * p.r * p.H), nu = visc(T) * T / 353, D = D0 * (T / TA) ** 1.75;
  return (2 + 1.1 * (u * p.dp / nu) ** 0.6 * (nu / D) ** (1 / 3)) * D / p.dp * 6 * (1 - p.eps) / p.dp;
}
export function sweepBed(p, q, Cin, Q, T, dt, kdes, nx, reverse = false) {
  const KT = p.K0 * Math.exp(p.dH / R * (1 / T - 1 / TA)), Ks = [KT, KT * p.ch3cho_K], qm = [p.qmax * 1000, p.qmax * 1000 * p.ch3cho_q];
  const fl = [film(p, Q, T, 1.6e-5), film(p, Q, T, 1.25e-5)], u = Q / (Math.PI * p.r * p.H), dx = p.L / nx, C = [Cin[0], Cin[1]];
  for (let n = 0; n < nx; n++) {
    const j = reverse ? nx - 1 - n : n, free = Math.max(1 - q[0][j] / qm[0] - q[1][j] / qm[1], 1e-6);
    for (let s = 0; s < 2; s++) {
      const slope = Ks[s] * qm[s] * free, Cs = q[s][j] / slope, k = C[s] > Cs ? p.k_ldf : Math.min(kdes, p.k_ldf * 10);
      const Ka = 1 / (1 / fl[s] + 1 / (k * p.rho * slope)), out = Cs + (C[s] - Cs) * Math.exp(-Ka * dx / u);
      const dq = Math.max((C[s] - out) * u * dt / (p.rho * dx), -q[s][j]);
      q[s][j] += dq; C[s] -= dq * p.rho * dx / (u * dt);
    }
  }
  return C;
}
export function bakeStep(p, T, dt, mBed) {
  const mc = mBed * p.cp_bed + p.m_shell * p.cp_shell, G = p.purge * 1.184 * CP, pre = TA + 0.5 * (p.T_wall - TA), k = p.UA_dock + p.UA_loss + G;
  const ss = (p.UA_dock * p.T_wall + p.UA_loss * TA + G * pre) / k;
  return ss + (T - ss) * Math.exp(-k * dt / mc);
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export function simulate(p, { cycles = 5, nx = 16, dt = 60, history = false } = {}) {
  const op = operatingPoint(p), { Q, T_in: T } = op, E = p.wood / 3600 * p.ef * 1e-3 / MW, Cin = [op.share * E / Q, op.share * E * p.ch3cho_ratio / Q];
  const mBed = p.rho * Math.PI * p.r * p.H * p.L, A = prefactor(p), kcap = A * Math.exp(-p.Ea / (R * T)), steps = Math.round(p.hours * 3600 / dt);
  const q = [new Float64Array(nx), new Float64Array(nx)], day = [];
  let out = 0, full = 0, empty = 0, peak = 0;
  for (let c = 0; c < cycles; c++) {
    const keep = history && c === cycles - 1;
    out = 0;
    for (let i = 0; i < steps; i++) { const C = sweepBed(p, q, Cin, Q, T, dt, kcap, nx); out += C[0]; if (keep) day.push({ phase: 'capture', t: i * dt, slip: C[0] / Cin[0], T, q: Array.from(q[0]) }); }
    full = mean(q[0]); let Tb = T; peak = T;
    for (let i = 0; i < steps; i++) {
      Tb = bakeStep(p, Tb, dt, mBed); peak = Math.max(peak, Tb);
      sweepBed(p, q, [0, 0], p.purge * Tb / TA, Tb, dt, A * Math.exp(-p.Ea / (R * Tb)), nx, true);
      if (keep) day.push({ phase: 'bake', t: i * dt, slip: 0, T: Tb, q: Array.from(q[0]) });
    }
    empty = mean(q[0]);
  }
  const bed_eff = 1 - out / steps / Cin[0], cut = op.share * bed_eff, room = E * MW * 1000 / (p.V_room * p.ach / 3600);
  return { ...op, bed_eff, cut, T_bake: peak, released: 1 - empty / Math.max(full, 1e-12), loading: full, m_bed: mBed, C_in_ppm: Cin[0] * R * T / 101325 * 1e6, room_before: room, room_after: room * (1 - cut), caught_mg: cut * E * MW * 1000 * p.hours * 3600, day };
}
