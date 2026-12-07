import numpy as np
import pytest

from experiments.e3b_backup_5min import cohen_d, return_metrics
from qsim import simulate
from qsim.scenarios import waterfall


def test_cohen_d_is_oriented_towards_improvement():
    rng = np.random.default_rng(0)
    base = rng.normal(10.0, 1.0, 50)
    lower = base - 1.0 + rng.normal(0.0, 0.1, 50)  # paired, about one SD lower
    r = cohen_d(lower, base, higher_is_better=False)
    assert r["d"] == pytest.approx(1.0, abs=0.15)
    assert r["d_lo"] > 0 and r["gain"] == pytest.approx(1.0, abs=0.1)
    assert cohen_d(lower, base, higher_is_better=True)["d"] == pytest.approx(-r["d"])


def test_never_delivered_results_count_against_the_5_minute_share():
    kwargs = dict(lam=3.2, K=4, mu_send=3.2 / 0.95, kf=5)
    res = simulate(waterfall(**kwargs), 5000.0, seed=0)
    m = return_metrics(res, 0.0)
    lost = (res.tops["outcome"] == "blank").mean()
    assert lost > 0.05
    assert m["qos5_exec"] <= 1.0 - lost + 1e-12  # a blank page is never "within 5 min"
    assert m["qos5_delivered"] > m["qos5_exec"]
    assert m["p95_exec"] == np.inf  # more than 5 % never delivered
    saved = return_metrics(simulate(waterfall(**kwargs, backup_p=1.0), 5000.0, seed=0), 0.0)
    assert np.isfinite(saved["p95_exec"]) and saved["recovered_return_mean"] > 0
