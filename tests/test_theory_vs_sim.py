import math

import pandas as pd
import pytest

from qsim import theory
from qsim.bench import compare_to_theory


def test_stability_needs_every_stage_below_one():
    assert theory.stability(3.6, 1.0, 4, 10.0)["stable"]          # rho_s 0.9, rho_f 0.36
    assert not theory.stability(4.8, 1.0, 4, 10.0)["stable"]      # test servers overloaded
    assert not theory.stability(3.2, 1.0, 4, 2.8)["stable"]       # send server overloaded
    one = theory.stability(0.7, 1.0)
    assert one["stable"] and math.isnan(one["rho_f"])


def test_theory_is_the_reference_and_unstable_points_are_not_compared():
    long = pd.DataFrame({
        "model": "M/M/1", "rho": [0.5] * 3 + [1.2] * 3, "metric": "mean_sojourn",
        "seed": [0, 1, 2, 3, 4, 5], "sim": [1.9, 2.05, 2.3, 50.0, 60.0, 70.0],
        "theory": [2.0] * 3 + [math.inf] * 3, "stable": [True] * 3 + [False] * 3,
    })
    reps, table = compare_to_theory(long, ["model", "rho"])
    assert len(reps) == 6  # every replication is kept
    assert reps.loc[reps["best"], "seed"].tolist() == [1]  # closest to the formula, stable point only
    stable, unstable = table.set_index("rho").loc[0.5], table.set_index("rho").loc[1.2]
    assert stable["rel_error"] == pytest.approx((6.25 / 3 - 2) / 2) and stable["best_rep_seed"] == 1
    assert math.isnan(unstable["theory"]) and math.isnan(unstable["rel_error"]) and pd.isna(unstable["best_rep_seed"])

