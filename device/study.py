"""Design search, uncertainty and comparisons for the whole device. Run: python -m device.study"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.stats import spearmanr
from device.model import DEFAULTS, TA, CP, desorption_prefactor, operating_point, params, simulate, sweep_bed, R

ROOT = Path(__file__).resolve().parents[1]
K_SET = (500.0, 5000.0, 50000.0)
r4 = lambda v: [float(f"{x:.4g}") for x in np.atleast_1d(v)]


def candidates(n=12000, seed=7):
    g = np.random.default_rng(seed)
    return dict(z=g.uniform(.45, 1.3, n), r=g.uniform(.09, .14, n), H=g.uniform(.18, .32, n), L=g.uniform(.006, .022, n),
                dp=g.uniform(.0015, .005, n), n_teg=g.integers(1, 7, n).astype(float))


def search_at(K):
    s = simulate(params(K0=K, **candidates()), cycles=4, nx=12, dt=120.)
    return s["cut"], 2 * s["m_bed"]


def choose(runs):
    d, cuts, mass = candidates(), np.array([r[0] for r in runs]), runs[0][1]
    best = []
    for k in range(1, 7):
        score = np.where((d["n_teg"] == k) & (mass <= 1.6), cuts.mean(0), -1)
        i = int(score.argmax())
        best.append(dict(n_teg=k, mean_cut=float(score[i]), cuts=r4(cuts[:, i]), sorbent_kg=float(mass[i]), **{a: float(b[i]) for a, b in d.items() if a != "n_teg"}))
    return best, dict(designs=len(mass), seed=7, max_sorbent_kg=1.6)


def height_row(design, K, zs):
    return simulate(params(**{**design, "z": zs}, K0=K), nx=12, dt=120.)["cut"]


def uncertainty(design, n=2000, seed=11):
    g = np.random.default_rng(seed)
    logu = lambda a, b: np.exp(g.uniform(np.log(a), np.log(b), n))
    x = dict(K0=logu(500, 50000), ef=g.uniform(180, 1165, n), T_wall=g.uniform(473, 618, n), hood_eff=g.uniform(.5, 1, n),
             f_conv=g.uniform(.25, .5, n), wood=g.uniform(1, 2.5, n), k_ldf=logu(.001, .05), qmax=g.uniform(.8e-3, 1.4e-3, n),
             T_onset=g.uniform(383, 423, n), Ea=g.uniform(57e3, 76e3, n), S=127 * g.uniform(360e-6, 440e-6, n),
             fan_eff=g.uniform(.2, .4, n), R_sink=g.uniform(.25, .6, n))
    s = simulate(params(**design, **x), cycles=5, nx=12, dt=120.)
    cut = s["cut"]
    rank = {k: float(spearmanr(v, cut)[0]) for k, v in x.items()}
    return dict(samples=n, seed=seed, p5=float(np.quantile(cut, .05)), median=float(np.median(cut)), p95=float(np.quantile(cut, .95)),
                over_20pct=float(np.mean(cut > .2)), fan_runs=float(np.mean(s["Q"] > .01)), baked_clean=float(np.mean(s["released"] > .95)),
                hist=np.histogram(cut, bins=np.linspace(0, .8, 33))[0].tolist(),
                rank=dict(sorted(rank.items(), key=lambda t: -abs(t[1]))),
                cloud=[[float(f"{a:.3g}"), float(f"{b:.3g}")] for a, b in zip(x["K0"][:600], cut[:600])])


def in_room(design, K0):
    """Same box standing in the room with no hood: clean cool air, but the smoke has already spread."""
    p = params(**design, K0=K0, f_conv=1e-6)
    op = operating_point(params(**design))
    Q, vent = op["Q"], p["V_room"] * p["ach"] / 3600
    E = p["wood"] / 3600 * p["ef"] * 1e-3 / 30.03
    T, nx, A = np.full_like(Q, 303.15), 16, desorption_prefactor(p["Ea"], p["T_onset"])
    q, room, eff = [[np.zeros_like(Q) for _ in range(nx)] for _ in range(2)], E / vent, []
    for _ in range(180):
        C = sweep_bed(p, q, [room, room * .5], Q, T, 60., A * np.exp(-p["Ea"] / (R * T)), nx)
        eff.append(1 - C[0] / room)
        room = E / (vent + Q * eff[-1])
    return float(np.mean([e * Q / (vent + e * Q) for e in eff]))


def main(pool):
    best, search_info = choose(list(pool.map(search_at, K_SET)))
    pick = best[3]                                       # four modules; see STUDY.md for why
    design = dict(z=round(pick["z"], 2), r=round(pick["r"], 3), H=round(pick["H"], 2), L=round(pick["L"], 3), dp=round(pick["dp"], 4), n_teg=4.0)
    spread, rooms = pool.submit(uncertainty, design), [pool.submit(in_room, design, K) for K in K_SET]
    s = simulate(params(**design), history=True)
    one = {k: float(v[0]) for k, v in s.items() if k != "history"}
    Ks = np.geomspace(100, 1e5, 31)
    zs = np.linspace(.4, 1.3, 31)
    kz = np.array(list(pool.map(height_row, [design] * len(Ks), Ks, [zs] * len(Ks))))
    fade = np.array([1, .8, .6, .4, .2])
    by_K = simulate(params(**design, K0=Ks))["cut"]
    heater = one["P"] * .95
    warm = heater / (DEFAULTS["UA_loss"] + DEFAULTS["purge"] * 1.184 * CP)
    fine = simulate(params(**design), nx=64, dt=15.)
    out = dict(
        design={**design, "sorbent_kg": 2 * one["m_bed"], "R_if": one["R_if"]}, nominal=one, search=dict(**search_info, by_modules=best),
        uncertainty=spread.result(), binding=dict(K=r4(Ks), cut=r4(by_K), needed_for_20pct=float(np.exp(np.interp(.2, by_K, np.log(Ks))))),
        height_map=dict(K=r4(Ks), z=r4(zs), cut=[r4(row) for row in kz]),
        compare=dict(hood=[float(simulate(params(**design, K0=K))["cut"][0]) for K in K_SET], in_room=[f.result() for f in rooms],
                     electric_bake_rise_K=float(warm), stove_bake_C=one["T_bake"] - 273.15,
                     stove_heat_used_W=one["Qh"] + DEFAULTS["UA_dock"] * (DEFAULTS["T_wall"] - one["T_bake"]),
                     fire_W=DEFAULTS["wood"] / 3600 * DEFAULTS["LHV"]),
        fade=dict(capacity_left=r4(fade), cut=r4(simulate(params(**design, qmax=1.4e-3 * fade))["cut"])),
        convergence=dict(nominal=one["cut"], fine_grid=float(fine["cut"][0])),
        first_study=dict(designs=1500, could_bake=0, median_rise_K=.295, best_rise_K=7.54, assumed_rise_K=80, inlet_ppm=[245, 2446]))
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "results/device_study.json").write_text(json.dumps(out, indent=1))
    hist = s["history"][::4]
    out["day"] = [dict(phase=a, t=b, slip=round(float(c[0]), 4), T=round(float(T[0]), 1), q=[float(f"{x[0]:.3g}") for x in q]) for a, b, c, T, q in hist]
    (ROOT / "site/data").mkdir(parents=True, exist_ok=True)
    (ROOT / "site/data/study.json").write_text(json.dumps(out, separators=(",", ":")))
    cases = [dict(), design, {**design, "K0": 500., "z": .6}, {**design, "wood": 2.5, "T_wall": 500., "n_teg": 2.}, {**design, "dp": .002, "L": .02, "K0": 20000.}]
    ref = []
    for c in cases:
        x = simulate(params(**c), cycles=3, nx=12, dt=120.)
        ref.append(dict(inputs=c, **{k: float(x[k][0]) for k in ("Q", "T_in", "P", "Th", "Tc", "cut", "bed_eff", "T_bake", "released", "loading")}))
    (ROOT / "site/data/reference.json").write_text(json.dumps(ref, indent=1))
    skip = ("height_map", "day")
    print(json.dumps({k: ({a: b for a, b in v.items() if a not in ("cloud", "hist")} if isinstance(v, dict) else v) for k, v in out.items() if k not in skip}, indent=None))


if __name__ == "__main__":
    with ProcessPoolExecutor(6) as workers:
        main(workers)
