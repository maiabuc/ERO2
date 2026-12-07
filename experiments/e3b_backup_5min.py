"""E3 v2 (issue #14) - which backup rule, if any, keeps the return time under 5 minutes?

Starts from the E2/Q2 scenarios that produce blank pages (the ones E3 part C reran):
K = 4, lambda = 3.2, infinite execution queue, kf = 5, send load 0.8 and 0.95. In both the
execution stage alone already breaks the 5-minute target, so three more scenarios lower
the test load (lambda = 2.4, test load 0.6) with send load 0.8, 0.7 and 0.6: they isolate
the backup's effect and show from which send load the target becomes reachable.

Configurations, all on the same seeds (common random numbers) within a scenario:
- no backup (p = 0);
- random backup p = 0.25, 0.5, 0.75 and systematic backup p = 1;
- each backup rule with a mean recovery (re-send) delay of 0.25, 1 and 4 minutes.

1 time unit = 1 minute (ADR-001). Which jobs enter which statistic:
- counts and shares at the send stage are over **finished corrections** (tags whose test
  run ended, after warm-up): blank page seen first, recovered, never delivered;
- `sojourn_*` (mean, variance, p50, p95) are over **delivered results only**, recovered
  ones included with their re-send delays; never-delivered results are excluded;
- `qos5_exec`, `qos1_exec` are over **finished corrections**: a never-delivered result
  counts as "not within 5 (1) min". `p95_exec` is the 95th percentile over finished
  corrections with never-delivered = infinite: `p95_exec <= 5` iff `qos5_exec >= 0.95`;
- `p_refused` is over tags submitted (always 0 here: the execution queue is infinite).

The constraint "p95 <= 5 min" is checked on finished corrections (`meets_sla`): a result
that never arrives is not returned within 5 minutes. The delivered-only check is kept
beside it (`meets_p95_delivered`).

Each configuration is compared to "no backup" of the same scenario with Cohen's d on the
per-replication metrics (docs/GOAL.md): worth it if one client criterion improves with
d >= 0.5 and a 95 % CI excluding 0 **and** an absolute gain of at least 2 percentage points
(shares) or 0.5 min (times), without the hard criterion (`qos5_exec`) getting worse by the
same standard. The verdict with d alone is kept beside it (`worth_it_d`).
"""
from __future__ import annotations

import os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

from experiments.protocol import COHEN_D_MIN, QOS_MIN_SHARE, SLA_MAX_MIN, TARGET_MIN, n_rep_for
from qsim import simulate as run_sim
from qsim.bench import ci_summary, flag_unstable, new_run_dir, save_config, save_table
from qsim.metrics import summarize
from qsim.scenarios import waterfall

from . import style

NAME = "e3b_backup_5min"
BASE = {"K": 4, "mu_exec": 1.0, "ks": None, "kf": 5, "mu_backup": 20.0}
SCENARIOS = [  # (label, lam, send load); the first two are E2-B / E3-C
    ("Q2, send load 0.8", 3.2, 0.8),
    ("Q2, send load 0.95", 3.2, 0.95),
    ("λ = 2.4, send load 0.8", 2.4, 0.8),
    ("λ = 2.4, send load 0.7", 2.4, 0.7),
    ("λ = 2.4, send load 0.6", 2.4, 0.6),
]
BACKUP_P = (0.25, 0.5, 0.75, 1.0)
RETRY_MEAN = (0.25, 1.0, 4.0)
SEED0 = 20_000  # same seeds as E3 part C

# metric -> +1 if higher is better, -1 if lower is better (client criteria, docs/GOAL.md)
CRITERIA = {
    "qos5_exec": +1,             # 1 (hard): returned within 5 min, over finished corrections
    "sojourn_p95": -1,           # 1: p95 of the return time of delivered results
    "p_unavailable_exec": -1,    # 2: never delivered
    "p_send_refused_exec": -1,   # 2: blank page seen first
    "qos1_exec": +1,             # 4: returned within 1 min
}
HARD = "qos5_exec"


def configs() -> list[dict]:
    out = [{"config": "no backup", "backup_p": 0.0, "retry_mean": 1.0}]
    for p in BACKUP_P:
        rule = "systematic" if p == 1.0 else f"random p={p:g}"
        out += [{"config": f"{rule}, delay {d:g}", "backup_p": p, "retry_mean": d} for d in RETRY_MEAN]
    return out


def return_metrics(res, warmup: float) -> dict[str, float]:
    """Return-time shares over finished corrections (never delivered = infinite time)."""
    d = res.tops
    d = d[(d["t_arval_sys"] >= warmup) & d["exec_t_depart"].notna()]
    t = np.where(d["outcome"] == "served", d["t_depart_sys"] - d["t_arval_sys"], np.inf)
    served = np.isfinite(t)
    rec = served & (d["retries"].to_numpy() > 0)
    return {
        "qos5_exec": float((t <= SLA_MAX_MIN).mean()),
        "qos1_exec": float((t <= TARGET_MIN).mean()),
        "qos5_delivered": float((t[served] <= SLA_MAX_MIN).mean()),
        "p95_exec": float(np.percentile(t, 95, method="inverted_cdf")) if len(t) else np.nan,  # inf if > 5 % never delivered
        "recovered_return_mean": float(t[rec].mean()) if rec.any() else np.nan,
    }


def _run(task: tuple) -> dict:
    params, horizon, seed, point = task
    res = run_sim(waterfall(**params), horizon, seed=seed)
    warmup = 0.1 * horizon
    return {**point, "seed": seed, **summarize(res, warmup), **return_metrics(res, warmup)}


# smallest gain that matters in practice (coordination note, 2026-12-07): with 50 long
# replications d is huge even for tiny gains, so d alone accepts almost everything
MIN_GAIN = {"qos5_exec": 0.02, "qos1_exec": 0.02, "p_unavailable_exec": 0.02,
            "p_send_refused_exec": 0.02, "sojourn_p95": 0.5}  # shares: 2 points; times: 0.5 min


def cohen_d(a, b, paired: bool = False, level: float = 0.95) -> tuple[float, float, float]:
    """Cohen's d of a against b (mean(a) - mean(b) over the pooled SD), with its CI.

    Same signature as `qsim.metrics.cohen_d` of PR #17, so it can be swapped once merged.
    `paired` is accepted for that reason; d always uses the pooled SD (the classic d, not
    d_z). CI from the large-sample normal approximation of the SE of d (Hedges & Olkin);
    PR #17 uses a bootstrap, which gives close intervals at n = 50.
    """
    a, b = np.asarray(a, float), np.asarray(b, float)
    n1, n2 = len(a), len(b)
    sp = np.sqrt(((n1 - 1) * a.var(ddof=1) + (n2 - 1) * b.var(ddof=1)) / (n1 + n2 - 2))
    diff = a.mean() - b.mean()
    if sp == 0:
        d = 0.0 if diff == 0 else float(np.sign(diff) * np.inf)
        return d, d, d
    d = float(diff / sp)
    se = np.sqrt((n1 + n2) / (n1 * n2) + d**2 / (2 * (n1 + n2)))
    z = stats.norm.ppf(0.5 + level / 2)
    return d, d - z * se, d + z * se


def paired_gain(a, b, level: float = 0.95) -> tuple[float, float]:
    """Mean of a - b over paired replications (same seed) and its Student CI half-width."""
    diff = np.asarray(a, float) - np.asarray(b, float)
    return float(diff.mean()), float(stats.t.ppf(0.5 + level / 2, len(diff) - 1) * diff.std(ddof=1) / np.sqrt(len(diff)))


def compare(reps: pd.DataFrame) -> pd.DataFrame:
    """Every backup configuration against no backup, scenario by scenario.

    d and the gain are oriented so that a positive value means "better for the student".
    `better_d` / `worse_d`: |d| >= 0.5 with a CI excluding 0 (docs/GOAL.md).
    `better` / `worse`: the same, and an absolute gain of at least MIN_GAIN.
    """
    rows = []
    for scen, g in reps.groupby("scenario", sort=False):
        base = g[g["backup_p"] == 0.0].sort_values("seed")
        for cfg, c in g[g["backup_p"] > 0].groupby("config", sort=False):
            c = c.sort_values("seed")
            for metric, sense in CRITERIA.items():
                x, y = sense * c[metric].to_numpy(), sense * base[metric].to_numpy()
                d, lo, hi = cohen_d(x, y, paired=True)
                gain, gain_ci = paired_gain(x, y)
                rows.append({"scenario": scen, "config": cfg, "backup_p": c["backup_p"].iloc[0],
                             "retry_mean": c["retry_mean"].iloc[0], "metric": metric,
                             "base": base[metric].mean(), "value": c[metric].mean(),
                             "d": d, "d_lo": lo, "d_hi": hi, "gain": gain, "gain_ci": gain_ci,
                             "min_gain": MIN_GAIN[metric]})
    out = pd.DataFrame(rows)
    out["better_d"] = (out["d"] >= COHEN_D_MIN) & (out["d_lo"] > 0)
    out["worse_d"] = (out["d"] <= -COHEN_D_MIN) & (out["d_hi"] < 0)
    out["better"] = out["better_d"] & (out["gain"] >= out["min_gain"])
    out["worse"] = out["worse_d"] & (-out["gain"] >= out["min_gain"])
    return out


def verdict(summary: pd.DataFrame, comp: pd.DataFrame) -> pd.DataFrame:
    """One line per configuration: constraint met, criteria improved, worth it.

    `worth_it`: one criterion `better` (d rule + minimum gain), the hard criterion not
    `worse`, steady state. `worth_it_d`: the same with the d rule alone.
    """
    out = summary.copy()
    out["meets_sla"] = out["qos5_exec"] >= QOS_MIN_SHARE
    out["meets_p95_delivered"] = out["sojourn_p95"] <= SLA_MAX_MIN
    key = ["scenario", "config"]
    hard = comp[comp["metric"] == HARD].set_index(key)
    for suffix in ("", "_d"):
        imp = comp[comp[f"better{suffix}"]].groupby(key)["metric"].agg(", ".join).rename(f"improves{suffix}")
        out = out.join(imp, on=key).join(hard[f"worse{suffix}"].rename(f"hard_worse{suffix}"), on=key)
        out[f"improves{suffix}"] = out[f"improves{suffix}"].fillna("")
        out[f"hard_worse{suffix}"] = out[f"hard_worse{suffix}"].astype("boolean").fillna(False).astype(bool)
        out[f"worth_it{suffix}"] = ((out["backup_p"] > 0) & (out[f"improves{suffix}"] != "")
                                    & ~out[f"hard_worse{suffix}"] & ~out["unstable"])
    return out


KEYS = ["scenario", "lam", "rho_send", "config", "backup_p", "retry_mean"]


def analyse(run_dir: Path) -> pd.DataFrame:
    """Summary and comparison tables from the raw replications of a run."""
    reps = pd.read_csv(run_dir / "replications.csv")
    order = {c["config"]: i for i, c in enumerate(configs())}
    summary = ci_summary(reps, KEYS)
    summary["unstable"] = flag_unstable(summary)
    comp = compare(reps)
    summary = verdict(summary, comp)
    summary = summary.sort_values(["scenario", "config"], key=lambda col: col.map(order) if col.name == "config"
                                  else col.map({lab: i for i, (lab, _, _) in enumerate(SCENARIOS)}))
    save_table(run_dir, "summary", summary)
    save_table(run_dir, "comparison", comp)
    return summary


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = 20_000 if quick else 150_000
    run_dir = new_run_dir(NAME, quick)
    tasks = []
    for label, lam, rho in SCENARIOS:
        for cfg in configs():
            point = {"scenario": label, "lam": lam, "rho_send": rho, **cfg}
            params = {**BASE, "lam": lam, "mu_send": lam / rho, "backup_p": cfg["backup_p"], "retry_mean": cfg["retry_mean"]}
            tasks += [(params, jobs / lam, SEED0 + r, point) for r in range(n_rep)]
    workers = os.cpu_count() or 1
    with ProcessPoolExecutor(workers) as pool:
        reps = pd.DataFrame(pool.map(_run, tasks, chunksize=max(1, len(tasks) // (workers * 8))))

    save_config(run_dir, experiment=NAME, base=BASE, scenarios=SCENARIOS, backup_p=BACKUP_P, retry_mean=RETRY_MEAN,
                n_rep=n_rep, jobs=jobs, seed0=SEED0, quick=quick, sla_min=SLA_MAX_MIN, cohen_d_min=COHEN_D_MIN,
                min_gain=MIN_GAIN)
    save_table(run_dir, "replications", reps)
    summary = analyse(run_dir)

    cols = ["scenario", "config", "n_send_refused", "n_recovered", "n_unavailable", "sojourn_mean", "sojourn_var",
            "sojourn_p95", "qos5_exec", "qos1_exec", "p_refused", "meets_sla", "meets_p95_delivered", "worth_it", "worth_it_d", "unstable"]
    with pd.option_context("display.width", 250, "display.max_columns", 30):
        print(summary[cols].round(4).to_string(index=False))
    return run_dir


def plot(run_dir: Path) -> None:
    s = pd.read_csv(run_dir / "summary.csv")
    style.apply()
    labels = [lab for lab, _, _ in SCENARIOS]
    fig, axes = plt.subplots(2, len(labels), figsize=(3.6 * len(labels), 8.4), sharex=True)
    colors = style.ramp(len(RETRY_MEAN))
    panels = (
        ("sojourn_p95", "p95 of the return time, delivered results (min)", SLA_MAX_MIN, "5-min target"),
        ("qos5_exec", "share of finished corrections returned ≤ 5 min", QOS_MIN_SHARE, "95 % target"),
    )
    for col, scen in enumerate(labels):
        g = s[s["scenario"] == scen]
        base = g[g["backup_p"] == 0.0].iloc[0]
        for row, (metric, ylabel, target, tlabel) in enumerate(panels):
            ax = axes[row, col]
            ax.axhline(target, color=style.CRITICAL, linewidth=1.0, linestyle="--", label=tlabel)
            for color, delay in zip(colors, RETRY_MEAN):
                h = pd.concat([base.to_frame().T, g[g["retry_mean"] == delay].loc[lambda x: x["backup_p"] > 0]])
                h = h.astype({"backup_p": float, metric: float, f"{metric}_ci": float})
                style.sim_points(ax, h["backup_p"], h[metric], h[f"{metric}_ci"], color, label=f"re-send delay {delay:g} min", line=True)
                bad = h[h["unstable"].astype(bool)]
                style.mark_unstable(ax, bad["backup_p"], bad[metric], label=False)
            ax.set_ylabel(ylabel if col == 0 else "")
            if row == 1:
                ax.set_xlabel("backup probability p (1 = systematic)")
                ax.set_xticks([0, *BACKUP_P])
            if row == 0:
                style.titled(ax, scen, "K = 4, ks = ∞, kf = 5, 1 unit = 1 min")
            if row == 0 and col == 0:
                ax.legend(loc="upper left")
    style.save(fig, run_dir, "fig_backup_5min")
