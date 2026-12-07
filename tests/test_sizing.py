import numpy as np

from qsim import simulate
from qsim.metrics import cohen_d, summarize
from qsim.scenarios import waterfall


def test_cohen_d_value_sign_and_interval():
    rng = np.random.default_rng(0)
    a = rng.normal(0.0, 1.0, 50)
    b = a + 1.0  # paired: same noise, shifted by one standard deviation of the population
    d, lo, hi = cohen_d(a, b, paired=True)
    s = np.sqrt((a.var(ddof=1) + b.var(ddof=1)) / 2)
    assert np.isclose(d, 1.0 / s) and lo > 0.5 and lo < d < hi
    d, lo, hi = cohen_d(a, rng.normal(0.0, 1.0, 50))  # same distribution: CI contains 0
    assert lo < 0 < hi
    assert cohen_d(np.zeros(5), np.zeros(5))[0] == 0.0


def test_deadline_shares_match_the_sojourn_times():
    res = simulate(waterfall(lam=3.2, K=4, ks=10, kf=10), 2000.0, seed=0)
    out = summarize(res, warmup=200.0)
    d = res.tops
    d = d[(d["t_arval_sys"] >= 200.0) & (d["outcome"] == "served")]
    sojourn = d["t_depart_sys"] - d["t_arval_sys"]
    assert np.isclose(out["sojourn_le_5"], (sojourn <= 5.0).mean())
    assert np.isclose(out["sojourn_le_1"], (sojourn <= 1.0).mean())
    assert 0 < out["sojourn_le_1"] < out["sojourn_le_5"] <= 1
