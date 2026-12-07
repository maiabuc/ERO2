import numpy as np
import pytest

from experiments.e3b_backup_5min import cohen_d, paired_gain, return_metrics
from qsim import simulate
from qsim.scenarios import waterfall


def test_cohen_d_and_paired_gain():
    rng = np.random.default_rng(0)
    base = rng.normal(10.0, 1.0, 50)
    lower = base - 1.0 + rng.normal(0.0, 0.1, 50)  # paired, about one SD lower
    d, lo, hi = cohen_d(lower, base)
    assert d == pytest.approx(-1.0, abs=0.15) and lo < d < hi < 0
    assert cohen_d(base, lower)[0] == pytest.approx(-d)
    gain, half = paired_gain(base, lower)
    assert gain == pytest.approx(1.0, abs=0.05) and 0 < half < 0.05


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
