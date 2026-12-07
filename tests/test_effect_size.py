import numpy as np
import pandas as pd

from experiments.e4_channels_dams import client_metrics
from experiments.effect_size import paired_effect


def test_paired_dz_formula_sign_and_ci():
    rng = np.random.default_rng(0)
    base = rng.normal(10.0, 1.0, 50)
    alt = base - 0.5 + rng.normal(0.0, 0.5, 50)  # lower is better: alt is better by ~0.5 min
    e = paired_effect(base, alt, higher_is_better=False)
    diff = base - alt
    assert np.isclose(e["d_z"], diff.mean() / diff.std(ddof=1))
    assert e["d_z"] > 0 and e["d_z_lo"] < e["d_z"] < e["d_z_hi"] and e["d_z_lo"] > 0
    assert e["verdict"] == "better" and np.isclose(e["gain"], diff.mean())
    # a consistent but tiny gain passes on d alone, not with the minimum practical gain
    tiny = paired_effect(base, base - 0.01, higher_is_better=False, min_gain=0.5)
    assert tiny["verdict"] == "better" and tiny["verdict_practical"] == "same"


def test_no_effect_is_not_worth_it():
    rng = np.random.default_rng(1)
    base = rng.normal(5.0, 1.0, 50)
    e = paired_effect(base, base + rng.normal(0.0, 1.0, 50), higher_is_better=False)
    assert e["d_z_lo"] < 0 < e["d_z_hi"] or abs(e["d_z"]) < 0.5
    assert e["verdict"] == "same"


def test_refused_tags_count_against_qos():
    # 4 tags: served in 0.5 and 3 min, one refused at entry, one still inside (censored)
    tops = pd.DataFrame({
        "cls": ["ING"] * 4,
        "t_arval_sys": [1.0, 2.0, 3.0, 4.0],
        "t_depart_sys": [1.5, 5.0, np.nan, np.nan],
        "outcome": ["served", "served", "gated", "in_system"],
    })
    m = client_metrics(tops, t0=0.0)
    assert np.isclose(m["ING_share_le5"], 2 / 3) and np.isclose(m["ING_share_le1"], 1 / 3)
    assert np.isclose(m["ING_p_refused_entry"], 1 / 4)
    assert np.isnan(m["PREPA_share_le5"])
