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



def test_convergence_uses_the_first_seeds_and_stable_estimable_points_only():
    from experiments.e0_validation import accuracy_mm1k, first_seeds

    reps = pd.DataFrame({"rho": [0.5] * 4 + [0.8] * 4, "seed": [3, 0, 2, 1, 10, 13, 11, 12], "x": range(8)})
    assert sorted(first_seeds(reps, ["rho"], 2)["seed"]) == [0, 1, 10, 11]  # first 2 of 4, per point
    table = pd.DataFrame({
        "k": 3, "rho": [0.5, 0.8, 1.2, 0.5], "p_refused_sim": [0.11, 0.2, 0.9, 0.0],
        "p_refused_ci95": [0.02, 0.01, 0.5, 0.0], "p_refused_theory": [0.1, 0.2, 0.3, 1e-6],
        "n_arrivals_per_rep": 1000, "n_rep": 30, "theory_in_ci": [True, True, False, False],
        "estimable": [True, True, True, False],
    })
    acc = accuracy_mm1k(table)  # rho >= 1 and the too-rare point are left out
    assert acc["n_points"] == 2 and acc["share_theory_in_ci"] == 1.0
    assert acc["mean_rel_error"] == pytest.approx(0.05) and acc["max_rel_error"] == pytest.approx(0.1)
    assert acc["mean_ci_halfwidth"] == pytest.approx((0.2 + 0.05) / 2)
