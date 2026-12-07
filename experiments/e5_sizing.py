"""E5 - Sizing K: bounded Waterfall, quality against cost.

Bounded Waterfall (ks, kf retained from E2 part D), K = 2..8 test servers, at the reference
load and at +-20 %. For each K: client criteria of docs/GOAL.md (minutes, 1 unit = 1 min),
server use and cost. Then the decision rule:

1. K_min = smallest K meeting the hard criterion, conservatively: upper CI bound of the p95
   sojourn <= 5 min and lower CI bound of the QoS (share delivered <= 5 min) >= 95 %;
2. from K_min, add one server while it is worth it: on at least one client criterion,
   Cohen's d >= 0.5 with a 95 % CI excluding 0 (paired seeds: K and K + 1 see the same
   arrivals) AND an absolute gain of at least MIN_GAIN per unit of cost of the extra
   server. The large samples make d large for gains nobody would notice, hence this
   materiality threshold; scaling it by the cost makes dearer servers harder to justify.
"""
from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from experiments.protocol import COHEN_D_MIN, QOS_MIN_SHARE, SLA_MAX_MIN, TARGET_MIN, n_rep_for
from qsim.bench import ci_summary, flag_unstable, new_run_dir, save_config, save_table, sweep
from qsim.metrics import cohen_d

from . import style

NAME = "e5_sizing"
KS = list(range(2, 9))
LAM_REF = 3.2           # reference load: rho_exec = 0.8 at the reference K = 4 (E2 part D, README)
LAM_CASES = {"low (-20%)": 0.8 * LAM_REF, "reference": LAM_REF, "high (+20%)": 1.2 * LAM_REF}
BUFFERS = {"ks": 10, "kf": 10}  # retained from E2 part D, see docs/ITERATIONS.md section 10
MU_EXEC, MU_SEND = 1.0, 10.0
COST_PER_SERVER = 1.0   # unit cost of one test server (assumption; the send server is common to every K)
SEED0 = 50_000

# client criteria in the order of docs/GOAL.md: (column, label, +1 if higher is better, kind)
CRITERIA = [
    ("sojourn_p95", "p95 sojourn (min)", -1, "minutes"),
    ("qos", "QoS: share delivered <= 5 min", +1, "share"),
    ("p_blank_exec", "blank pages / completed corrections", -1, "share"),
    ("p_refused", "refused tags / submitted", -1, "share"),
    ("sojourn_le_1", "share delivered <= 1 min", +1, "share"),
    ("sojourn_p50", "median sojourn (min)", -1, "minutes"),
]
# smallest gain one unit of cost must buy: 2 percentage points or 30 s (assumption, see docs/ITERATIONS.md)
MIN_GAIN = {"share": 0.02, "minutes": 0.5}


def _qos_columns(reps: pd.DataFrame) -> pd.DataFrame:
    reps = reps.copy()
    reps["qos"] = reps["sojourn_le_5"]
    reps["qos_submitted"] = reps["sojourn_le_5"] * reps["p_served"]  # refused and blank count as late
    reps["cost"] = reps["K"] * reps["cost_per_server"]
    return reps


def effects(reps: pd.DataFrame) -> pd.DataFrame:
    """K against K + 1 for every criterion: oriented absolute gain, Cohen's d and its CI."""
    rows = []
    for case, g in reps.groupby("case", sort=False):
        by_k = {k: gk.sort_values("seed") for k, gk in g.groupby("K")}
        for k in sorted(by_k)[:-1]:
            a, b = by_k[k], by_k[k + 1]
            extra_cost = b["cost"].iloc[0] - a["cost"].iloc[0]
            for col, label, sign, kind in CRITERIA:
                x, y = a[col].to_numpy(), b[col].to_numpy()
                if np.isnan(x).any() or np.isnan(y).any():
                    continue
                d, lo, hi = cohen_d(x, y, paired=True)
                # orient so that positive = K + 1 is better for the student
                d, lo, hi = sign * d, *sorted((sign * lo, sign * hi))
                gain = sign * (y.mean() - x.mean())
                significant = d >= COHEN_D_MIN and lo > 0
                material = gain >= MIN_GAIN[kind] * extra_cost
                rows.append({
                    "case": case, "lam": a["lam"].iloc[0], "K": k, "K_next": k + 1, "extra_cost": extra_cost, "criterion": col, "label": label,
                    "gain": gain, "gain_unit": "min" if kind == "minutes" else "share", "d": d, "d_low": lo, "d_high": hi,
                    "significant": significant, "material": material, "worth_it": significant and material,
                })
    return pd.DataFrame(rows)


def decide(summary: pd.DataFrame, eff: pd.DataFrame) -> pd.DataFrame:
    """K_min (hard criterion) and recommended K (add servers while worth it), per load case."""
    rows = []
    for case, g in summary.groupby("case", sort=False):
        ok = g[g["meets_hard"]].sort_values("K")
        k_min = int(ok["K"].iloc[0]) if len(ok) else None
        k_rec, reasons = k_min, []
        while k_rec is not None and k_rec < max(KS):
            e = eff[(eff["case"] == case) & (eff["K"] == k_rec) & eff["worth_it"]]
            nxt = g[g["K"] == k_rec + 1]
            if e.empty or not nxt["meets_hard"].iloc[0]:
                break
            first = e.iloc[0]  # criteria are stored in client order: the first one is the reason
            reasons.append(f"K{k_rec}->{k_rec + 1}: {first['criterion']} gain {first['gain']:.3g} (d {first['d']:.2f})")
            k_rec += 1
        row = {"case": case, "lam": g["lam"].iloc[0], "K_min": k_min, "K_recommended": k_rec, "why_more": "; ".join(reasons)}
        if k_rec is not None:
            r = g[g["K"] == k_rec].iloc[0]
            row.update({c: r[c] for c, *_ in CRITERIA} | {"cost": r["cost"], "util_exec": r["util_exec"], "util_send": r["util_send"]})
        rows.append(row)
    return pd.DataFrame(rows)


def simulate(quick: bool = False, n_rep: int | None = None, cost_per_server: float = COST_PER_SERVER) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = 20_000 if quick else 150_000
    run_dir = new_run_dir(NAME, quick)
    grid = [
        {"case": case, "lam": lam, "K": k, "rho_exec": lam / (k * MU_EXEC), "rho_send": lam / MU_SEND}
        for case, lam in LAM_CASES.items()
        for k in KS
    ]
    # common seeds: every K of a load case faces the same arrivals (paired comparison K vs K + 1)
    reps = sweep("waterfall", {"mu_exec": MU_EXEC, "mu_send": MU_SEND, **BUFFERS}, grid, n_rep, lambda p: jobs / p["lam"], seed0=SEED0)
    reps = _qos_columns(reps.assign(cost_per_server=cost_per_server))

    summary = ci_summary(reps.drop(columns=["cost_per_server"]), ["case", "lam", "K", "rho_exec", "rho_send"])
    summary["unstable"] = flag_unstable(summary)
    summary["meets_hard"] = (summary["sojourn_p95"] + summary["sojourn_p95_ci"] <= SLA_MAX_MIN) & (
        summary["qos"] - summary["qos_ci"] >= QOS_MIN_SHARE
    )
    eff = effects(reps)
    decision = decide(summary, eff)

    save_config(run_dir, experiment=NAME, Ks=KS, lam_ref=LAM_REF, lam_cases=LAM_CASES, buffers=BUFFERS, mu_exec=MU_EXEC,
                mu_send=MU_SEND, cost_per_server=cost_per_server, min_gain=MIN_GAIN, cohen_d_min=COHEN_D_MIN,
                sla_max_min=SLA_MAX_MIN, qos_min_share=QOS_MIN_SHARE, target_min=TARGET_MIN, n_rep=n_rep,
                jobs_per_replication=jobs, seed0=SEED0, quick=quick)
    save_table(run_dir, "replications", reps)
    cols = ["case", "lam", "K", "rho_exec", "rho_send", "n_rep", "unstable", "meets_hard", "cost"]
    for c in ("qos", "sojourn_p95", "sojourn_le_1", "sojourn_p50", "p_refused", "p_blank_exec", "qos_submitted", "sojourn_mean", "util_exec", "util_send"):
        cols += [c, f"{c}_ci"]
    save_table(run_dir, "summary_sizing", summary[cols])
    save_table(run_dir, "effects_sizing", eff)
    save_table(run_dir, "decision_sizing", decision)

    with pd.option_context("display.width", 200):
        print(summary[["case", "K", "rho_exec", "meets_hard", "qos", "sojourn_p95", "p_refused", "p_blank_exec", "sojourn_le_1", "util_exec", "unstable"]].round(4).to_string(index=False))
        print(decision.drop(columns=["why_more"]).round(4).to_string(index=False))
        for r in decision.itertuples():
            print(f"[{NAME}] {r.case}: K_min {r.K_min}, recommended {r.K_recommended}. {r.why_more}")
    return run_dir


def plot(run_dir: Path) -> None:
    summary = pd.read_csv(run_dir / "summary_sizing.csv")
    decision = pd.read_csv(run_dir / "decision_sizing.csv")
    style.apply()
    cases = list(LAM_CASES)
    colors = dict(zip(cases, style.ramp(3)))
    fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.8))

    ax = axes[0]
    for case in cases:
        g = summary[summary["case"] == case].sort_values("K")
        style.sim_points(ax, g["cost"], 100 * g["qos"], 100 * g["qos_ci"], colors[case], label=f"{case}, λ = {g['lam'].iloc[0]:.2f}", line=True)
        for r in g.itertuples() if case == "reference" else ():
            ax.annotate(f"K={r.K}", (r.cost, 100 * r.qos), textcoords="offset points", xytext=(4, -11), fontsize=7.5, color=style.INK_2)
        rec = decision[decision["case"] == case]["K_recommended"].iloc[0]
        if pd.notna(rec):
            r = g[g["K"] == rec].iloc[0]
            ax.scatter([r["cost"]], [100 * r["qos"]], s=160, facecolors="none", edgecolors=style.ORANGE, linewidths=2, zorder=5)
    ax.axhline(100 * QOS_MIN_SHARE, color=style.CRITICAL, linewidth=1, linestyle="--")
    ax.set_xlabel(f"cost (test servers x unit cost {summary['cost'].iloc[0] / summary['K'].iloc[0]:g})")
    ax.set_ylabel("QoS: % of results delivered within 5 min")
    style.legend_below(ax, "load", ncols=3)
    style.titled(ax, "Cost against QoS", "dashed: 95 % target; circled: recommended K; labels: reference load")

    ax = axes[1]
    for case in cases:
        g = summary[summary["case"] == case].sort_values("K")
        style.sim_points(ax, g["K"], g["sojourn_p95"], g["sojourn_p95_ci"], colors[case], label=case, line=True)
    ax.axhline(SLA_MAX_MIN, color=style.CRITICAL, linewidth=1, linestyle="--")
    ax.set_xlabel("test servers K")
    ax.set_ylabel("p95 of the sojourn time (min)")
    style.legend_below(ax, "load", ncols=3)
    style.titled(ax, "Hard criterion: p95 <= 5 min", f"ks = {BUFFERS['ks']}, kf = {BUFFERS['kf']}; dashed: 5 min")

    ax = axes[2]
    g = summary[summary["case"] == "reference"].sort_values("K")
    series = (
        ("p_refused", "refused tags / submitted", style.ORANGE),
        ("p_blank_exec", "blank pages / completed", style.AQUA),
        ("sojourn_le_1", "delivered within 1 min", style.BLUE),
        ("util_exec", "test-server utilisation", style.YELLOW),
    )
    for metric, label, color in series:
        style.sim_points(ax, g["K"], 100 * g[metric], 100 * g[f"{metric}_ci"], color, label=label, line=True)
    ax.set_ylim(0, 100)
    ax.set_xlabel("test servers K")
    ax.set_ylabel("%")
    style.legend_below(ax, ncols=2)
    style.titled(ax, "Other criteria, reference load", f"λ = {LAM_REF:g}; blank pages stay near 0 with kf = {BUFFERS['kf']}")
    style.save(fig, run_dir, "fig_sizing")
