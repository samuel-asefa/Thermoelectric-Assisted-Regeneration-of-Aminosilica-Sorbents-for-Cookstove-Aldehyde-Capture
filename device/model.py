"""Whole-device model: stove plume -> hood -> sorbent drum -> fan, powered by TEGs on the stove wall.

The drum holds two half-ring cartridges. One catches aldehydes while the other is baked by the
stove's own heat. Turning the drum half a turn swaps them. Electricity only runs the fan.

Every quantity is an array over designs/samples, so thousands of cases run together.
site/js/core/device.js is a line-by-line port; tests check that the two agree.
"""
import numpy as np

R, CP, TA = 8.314, 1005.0, 298.15
SPECIES = ("hcho", "ch3cho")
MW = (30.03, 44.05)

DEFAULTS = dict(
    # design
    z=0.9,            # hood height above the pot [m]
    r=0.13, H=0.30,   # mean radius and height of the sorbent ring [m]
    L=0.012,          # bed depth [m]
    dp=0.003,         # pellet diameter [m]
    n_teg=2.0,
    # stove and kitchen
    wood=1.5,         # wood burned [kg/h]
    LHV=16.0e6, f_conv=0.35,       # wood heat [J/kg], share that ends up in the plume
    T_wall=553.15,    # stove wall where the device clamps on [K]
    ef=450.0,         # formaldehyde emission factor [mg/kg wood]
    ch3cho_ratio=0.5, # mol acetaldehyde per mol formaldehyde
    hours=3.0,        # cooking per day [h]
    V_room=30.0, ach=15.0,
    hood_eff=0.8,     # share of the ideal plume capture a real hood gets
    # sorbent
    K0=5000.0,        # Langmuir constant at 25 C [m3/mol]; the first study used 500
    dH=60.0e3, k_ldf=0.01, qmax=1.4e-3, ch3cho_q=0.714, ch3cho_K=0.7,
    Ea=76.0e3, T_onset=403.15,     # release starts (5% gone at 10 K/min) at 130 C
    rho=600.0, eps=0.40, phi=0.8,  # packed density [kg/m3], void fraction, sphericity
    # bake
    UA_dock=0.4, UA_loss=0.35, purge=0.7e-3, cp_bed=1000.0, m_shell=0.45, cp_shell=500.0,
    # thermoelectrics: 127 couples, two legs of ~200 uV/K each
    S=127 * 400e-6, R_el=3.0, K_teg=1.2, T_hot_max=453.15, R_if_min=0.3, R_sink=0.35,
    conv=0.85, fan_eff=0.30, P_ctrl=0.15,
    # air path
    d_duct=0.15, K_duct=3.0, dp_mesh=5.0,
)


def params(**kw):
    p = {**DEFAULTS, **kw}
    shape = np.broadcast_shapes(*(np.shape(v) for v in p.values()), (1,))
    return {k: np.broadcast_to(np.asarray(v, float), shape) for k, v in p.items()}


def desorption_prefactor(Ea, T_onset, ramp=10 / 60, lost=0.05):
    """Prefactor that makes a 10 K/min ramp release 5% by T_onset."""
    T = np.linspace(TA, T_onset, 200)
    integral = np.trapezoid(np.exp(-Ea[:, None] / (R * T.T)), T.T, axis=1) / ramp if np.ndim(T_onset) else \
        np.trapezoid(np.exp(-Ea / (R * T)), T) / ramp
    return -np.log(1 - lost) / integral


def plume(p):
    """Axisymmetric fire plume: mass flow [kg/s] and mean temperature at the hood."""
    Qc = p["wood"] / 3600 * p["LHV"] * p["f_conv"] / 1000
    m = 0.071 * Qc ** (1 / 3) * p["z"] ** (5 / 3) + 0.0018 * Qc
    return m, TA + Qc * 1000 / (m * CP)


def intake(p, Q):
    """Air entering the drum at volumetric flow Q: temperature, density, plume share caught."""
    m_pl, T_pl = plume(p)
    T = T_pl
    for _ in range(6):
        share = np.minimum(1.0, Q * 353.0 / T / m_pl)
        T = np.where(share < 1, T_pl, TA + (T_pl - TA) * m_pl / (Q * 353.0 / T))
    return T, 353.0 / T, share * p["hood_eff"]


def viscosity(T):
    return 1.81e-5 * (T / TA) ** 0.7


def pressure_drop(p, Q, T):
    A = np.pi * p["r"] * p["H"]
    u, mu, rho, d, e = Q / A, viscosity(T), 353.0 / T, p["dp"] * p["phi"], p["eps"]
    bed = (150 * mu * (1 - e) ** 2 * u / (e ** 3 * d ** 2) + 1.75 * rho * (1 - e) * u ** 2 / (e ** 3 * d)) * p["L"]
    v = Q / (np.pi / 4 * p["d_duct"] ** 2)
    return bed, p["K_duct"] * 0.5 * rho * v ** 2 + p["dp_mesh"] * Q / 0.03


def teg(p, Q, T_air):
    """Thermoelectric modules with Peltier and Joule heat, at matched load. Hot side held under its limit."""
    sink = p["R_sink"] * np.sqrt(0.03 / np.maximum(Q, 1e-4) * p["n_teg"] / 2)
    Th, Tc = np.full_like(T_air, 440.0), T_air + 40
    for _ in range(40):
        dT = np.maximum(Th - Tc, 0)
        I = p["S"] * dT / (2 * p["R_el"])
        Qh = p["S"] * Th * I + p["K_teg"] * dT - 0.5 * I ** 2 * p["R_el"]
        Pe = I ** 2 * p["R_el"]
        R_if = np.maximum(p["R_if_min"], (p["T_wall"] - p["T_hot_max"]) / np.maximum(Qh, 1e-6))
        Th = 0.6 * Th + 0.4 * (p["T_wall"] - Qh * R_if)
        Tc = 0.6 * Tc + 0.4 * (T_air + (Qh - Pe) * sink)
    return dict(P=Pe * p["n_teg"], Th=Th, Tc=Tc, Qh=Qh * p["n_teg"], R_if=R_if)


def operating_point(p):
    """Flow at which the fan uses exactly what the thermoelectrics make."""
    lo, hi = np.full_like(p["z"], 1e-4), np.full_like(p["z"], 0.12)
    for _ in range(40):
        Q = 0.5 * (lo + hi)
        T, _, _ = intake(p, Q)
        need = Q * sum(pressure_drop(p, Q, T)) / p["fan_eff"] + p["P_ctrl"]
        ok = teg(p, Q, T)["P"] * p["conv"] > need
        lo, hi = np.where(ok, Q, lo), np.where(ok, hi, Q)
    T, rho, share = intake(p, Q)
    bed, duct = pressure_drop(p, Q, T)
    return dict(Q=Q, T_in=T, share=share, dP_bed=bed, dP_duct=duct, **teg(p, Q, T))


def film(p, Q, T, D0):
    u = Q / (np.pi * p["r"] * p["H"])
    nu, D = viscosity(T) * T / 353.0, D0 * (T / TA) ** 1.75
    Sh = 2 + 1.1 * (u * p["dp"] / nu) ** 0.6 * (nu / D) ** (1 / 3)
    return Sh * D / p["dp"] * 6 * (1 - p["eps"]) / p["dp"], u


def sweep_bed(p, q, C_in, Q, T, dt, kdes, nx):
    """March the gas through the bed once and update the loading. q: [2][nx] mol/kg. Conserves moles."""
    KT = p["K0"] * np.exp(p["dH"] / R * (1 / T - 1 / TA))
    Ks, qm = (KT, KT * p["ch3cho_K"]), (p["qmax"] * 1000, p["qmax"] * 1000 * p["ch3cho_q"])
    C, dx = [C_in[0], C_in[1]], p["L"] / nx
    fl = [film(p, Q, T, D0) for D0 in (1.6e-5, 1.25e-5)]
    u = fl[0][1]
    for j in range(nx):
        free = np.maximum(1 - q[0][j] / qm[0] - q[1][j] / qm[1], 1e-6)
        for s in (0, 1):
            slope = Ks[s] * qm[s] * free                       # q per C at this loading
            Cs = q[s][j] / slope
            k = np.where(C[s] > Cs, p["k_ldf"], np.minimum(kdes, p["k_ldf"] * 10))
            Ka = 1 / (1 / fl[s][0] + 1 / (k * p["rho"] * slope))
            out = Cs + (C[s] - Cs) * np.exp(-Ka * dx / u)
            dq = (C[s] - out) * u * dt / (p["rho"] * dx)
            dq = np.maximum(dq, -q[s][j])
            out = C[s] - dq * p["rho"] * dx / (u * dt)
            q[s][j] = q[s][j] + dq
            C[s] = out
    return C


def bake_step(p, T, dt, m_bed):
    """Stove-heated cartridge. Purge air is preheated halfway to the wall temperature on its way in."""
    mc = m_bed * p["cp_bed"] + p["m_shell"] * p["cp_shell"]
    G = p["purge"] * 1.184 * CP
    T_pre = TA + 0.5 * (p["T_wall"] - TA)
    k = p["UA_dock"] + p["UA_loss"] + G
    Tss = (p["UA_dock"] * p["T_wall"] + p["UA_loss"] * TA + G * T_pre) / k
    return Tss + (T - Tss) * np.exp(-k * dt / mc)


def simulate(p, cycles=5, nx=16, dt=60.0, history=False):
    """Run several days to a repeating state and report the last one."""
    op = operating_point(p)
    Q, T = op["Q"], op["T_in"]
    E = [p["wood"] / 3600 * p["ef"] * 1e-3 / MW[0]]            # mol/s from the fire
    E.append(E[0] * p["ch3cho_ratio"])
    C_in = [op["share"] * e / Q for e in E]
    area = np.pi * p["r"] * p["H"]
    m_bed = p["rho"] * area * p["L"]
    A = desorption_prefactor(p["Ea"], p["T_onset"])
    k_cap = A * np.exp(-p["Ea"] / (R * T))
    zero = lambda: [[np.zeros_like(Q) for _ in range(nx)] for _ in range(2)]
    q, steps, hist = zero(), int(round(float(p["hours"].flat[0]) * 3600 / dt)), []
    for c in range(cycles):
        last, out = c == cycles - 1, np.zeros_like(Q)
        start = sum(q[0]) / nx
        for i in range(steps):
            C = sweep_bed(p, q, C_in, Q, T, dt, k_cap, nx)
            out = out + C[0]
            if last and history:
                hist.append(("capture", i * dt, (C[0] / C_in[0]).copy(), T.copy(), [x.copy() for x in q[0]]))
        full = sum(q[0]) / nx
        Tb, peak = T.copy(), T.copy()
        for i in range(steps):
            Tb = bake_step(p, Tb, dt, m_bed)
            kd = A * np.exp(-p["Ea"] / (R * Tb))
            q = [list(reversed(x)) for x in q]                  # purge runs the other way
            sweep_bed(p, q, [np.zeros_like(Q)] * 2, p["purge"] * Tb / TA, Tb, dt, kd, nx)
            q = [list(reversed(x)) for x in q]
            peak = np.maximum(peak, Tb)
            if last and history:
                hist.append(("bake", i * dt, np.zeros_like(Q), Tb.copy(), [x.copy() for x in q[0]]))
        empty = sum(q[0]) / nx
    bed_eff = 1 - out / steps / C_in[0]
    cut = op["share"] * bed_eff
    vent = p["V_room"] * p["ach"] / 3600
    room = E[0] * MW[0] * 1000 / vent                            # mg/m3 with no device
    return dict(**op, bed_eff=bed_eff, cut=cut, C_in_ppm=C_in[0] * R * T / 101325 * 1e6, T_bake=peak,
                released=1 - empty / np.maximum(full, 1e-12), loading=full, working=full - start,
                m_bed=m_bed, room_before=room, room_after=room * (1 - cut), caught_mg=cut * E[0] * MW[0] * 1000 * p["hours"] * 3600,
                history=hist)
