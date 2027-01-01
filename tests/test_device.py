import numpy as np
from device.model import (DEFAULTS, R, TA, desorption_prefactor, film, operating_point, params, pressure_drop, simulate, sweep_bed)
from src.pressure_drop import ergun_pressure_drop


def bed(nx=12):
    return [[np.zeros(1) for _ in range(nx)] for _ in range(2)]


def test_no_formaldehyde_appears_or_vanishes():
    p, q, Q, got = params(), bed(), np.array([.03]), 0
    for _ in range(100):
        C = sweep_bed(p, q, [np.array([1e-4])] * 2, Q, np.array([310.]), 60., np.array([1e-6]), 12)
        got += (1e-4 - C[0]) * Q * 60
    held = sum(q[0]) / 12 * p["rho"] * np.pi * p["r"] * p["H"] * p["L"]
    assert np.allclose(got, held, rtol=1e-9)


def test_clean_strong_sorbent_hits_the_gas_film_limit():
    p, Q, T = params(K0=1e9, k_ldf=10.), np.array([.03]), np.array([310.])
    ka, u = film(p, Q, T, 1.6e-5)
    C = sweep_bed(p, bed(), [np.array([1e-4])] * 2, Q, T, 1., np.array([0.]), 12)
    assert np.allclose(C[0] / 1e-4, np.exp(-ka * p["L"] / u), rtol=1e-3)


def test_release_is_arrhenius_when_purge_is_clean():
    p, q, k = params(K0=1e-3, L=1e-4), bed(1), 1e-3
    q[0][0] = np.array([.01])
    for _ in range(100):
        sweep_bed(p, q, [np.zeros(1)] * 2, np.array([.05]), np.array([420.]), 1., np.array([k]), 1)
    assert np.allclose(q[0][0] / .01, np.exp(-k * 100), rtol=2e-3)


def test_ramp_releases_five_percent_by_the_onset():
    Ea, T = np.array([76e3]), np.linspace(TA, 403.15, 4000)
    A = desorption_prefactor(Ea, np.array([403.15]))
    assert np.isclose(np.exp(-np.trapezoid(A * np.exp(-Ea / (R * T)), T) * 6), .95, atol=1e-4)


def test_fan_uses_what_the_thermoelectrics_make():
    p = params()
    o = operating_point(p)
    need = o["Q"] * (o["dP_bed"] + o["dP_duct"]) / p["fan_eff"] + p["P_ctrl"]
    assert np.allclose(need, o["P"] * p["conv"], rtol=1e-4) and o["Th"] <= DEFAULTS["T_hot_max"] + .01


def test_pressure_drop_matches_the_first_study():
    p = params()
    bed_dp, _ = pressure_drop(p, np.array([.03]), np.array([TA]))
    u = .03 / (np.pi * .13 * .30)
    assert np.allclose(bed_dp, ergun_pressure_drop(u, .012, .003, .4, .8, 1.81e-5, 353 / TA), rtol=1e-6)


def test_answer_does_not_depend_on_the_grid():
    a, b = simulate(params())["cut"], simulate(params(), nx=48, dt=20.)["cut"]
    assert abs(a - b) < .005


def test_weak_binding_and_hot_air_both_hurt():
    K, z = simulate(params(K0=np.array([500., 5000., 50000.])))["cut"], simulate(params(z=np.array([.45, .8])))
    assert np.all(np.diff(K) > 0) and z["T_in"][0] > z["T_in"][1] and z["bed_eff"][0] < z["bed_eff"][1]
