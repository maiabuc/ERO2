"""E4 - Channels and dams: two populations on the same moulinette (protocol v2, ADR-001).

ING tags ten times more often than PREPA; a PREPA run is five times longer. K = 4.
1 time unit = 1 minute (assumption). Infinite buffers, as in the subject's "Channels and
dams": nothing is refused except by the "dam_reject" variant, and there is no blank page.

Parts:
A. shared FIFO queue (the Waterfall behaviour): who is penalised, and by which measure?
B. the dam: ING blocked for tb, open for tb / 2, against the length tb;
C. other queueing systems: priorities and dedicated channels, at five loads;
D. (#10) every scenario against shared FIFO, per population, on per-replication metrics:
   paired Cohen's d_z with 95 % CI, absolute and relative gains, then a decision matrix
   following the client criteria of docs/GOAL.md and a recommendation per load.

Replication r uses seed r in every scenario at a given load (same arrivals): all
comparisons are paired.
"""
from __future__ import annotations

import os
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from experiments.effect_size import MIN_GAIN, paired_effect
from experiments.protocol import COHEN_D_MIN, QOS_MIN_SHARE, SLA_MAX_MIN, TARGET_MIN, n_rep_for
from qsim import simulate as run_sim
from qsim.bench import ci_summary, git_revision, new_run_dir, save_config, save_table
from qsim.metrics import summarize
from qsim.scenarios import channels

from . import style

NAME = "e4_channels_dams"
BASE = {"K": 4, "mu_ing": 1.0, "mu_prepa": 0.2, "mu_send": 10.0}
ARRIVAL_RATIO = 10.0  # ING tags per PREPA tag
LOADS = (0.5, 0.6, 0.7, 0.8, 0.9)
DAM_LOADS = (0.5, 0.7)
DAM_TB = (0.25, 0.5, 1, 2, 4, 8, 16, 32)
REFERENCE = "fifo"
POLICIES = [
    ("fifo", {"policy": "fifo"}, "shared FIFO"),
    ("dam", {"policy": "dam", "tb": 1.0}, "dam on ING (tb = 1)"),
    ("dam_reject", {"policy": "dam", "tb": 1.0, "gate_mode": "reject"}, "dam on ING, refuse (tb = 1)"),
    ("priority_ing", {"policy": "priority_ing"}, "priority to ING (short runs)"),
    ("priority_prepa", {"policy": "priority_prepa"}, "priority to PREPA (long runs)"),
    ("dedicated_2", {"policy": "dedicated", "k_ing": 2}, "dedicated: 2 ING + 2 PREPA"),
    ("dedicated_3", {"policy": "dedicated", "k_ing": 3}, "dedicated: 3 ING + 1 PREPA"),
]
LABELS = {key: label for key, _, label in POLICIES}
CLASSES = (("ING", style.BLUE), ("PREPA", style.ORANGE))
POPS = ("ING", "PREPA", "all")
UNSTABLE_TOL = 0.01  # unstable if the backlog grows faster than 1 % of the arrival rate
STABILITY_REPS = 10  # replications rerun to check stability per population

# client criteria (docs/GOAL.md), in order, and the metric used for each
#   (metric, higher_is_better, criterion number, unit of the gain)
CRITERIA = [
    ("sojourn_p95", False, 1, "min"),
    ("share_le5", True, 1, "pp"),
    ("p_blank", False, 2, "pp"),
    ("p_refused_entry", False, 3, "pp"),
    ("share_le1", True, 4, "pp"),
    ("sojourn_mean", False, 4, "min"),
]
# decision-matrix weightings: rank-sum weights follow the GOAL order; the others test sensitivity
CRITERION_WEIGHTS = {"rank-sum": (0.4, 0.3, 0.2, 0.1), "equal": (0.25, 0.25, 0.25, 0.25), "lexicographic": (1e6, 1e4, 1e2, 1)}
POP_WEIGHTS = {"tag-share": {"ING": ARRIVAL_RATIO / (ARRIVAL_RATIO + 1), "PREPA": 1 / (ARRIVAL_RATIO + 1)}, "equal": {"ING": 0.5, "PREPA": 0.5}}
DEFAULT_WEIGHTING = ("rank-sum", "tag-share")


def rates(rho: float) -> dict[str, float]:
    """Arrival rates of the two classes giving a total load `rho` on the K test servers."""
    work_per_prepa_tag = ARRIVAL_RATIO / BASE["mu_ing"] + 1.0 / BASE["mu_prepa"]
    lam_prepa = rho * BASE["K"] / work_per_prepa_tag
    return {"lam_ing": ARRIVAL_RATIO * lam_prepa, "lam_prepa": lam_prepa}


def client_metrics(tops: pd.DataFrame, t0: float) -> dict[str, float]:
    """Per-replication client metrics not in `summarize`: QoS shares and refusals at entry.

    Shares are over tags that left the system (still inside at the end are censored and
    left out): a refused tag counts as "not delivered within 5 min", so a system cannot look
    better by refusing. Refusals at entry are tags refused by a full queue or by a closed
    "reject" dam, over submitted tags.
    """
    w = tops[tops["t_arval_sys"] >= t0]
    out = {}
    for pop in POPS:
        d = w if pop == "all" else w[w["cls"] == pop]
        prefix = "" if pop == "all" else f"{pop}_"
        done = d[d["outcome"] != "in_system"]
        soj = np.where(done["outcome"] == "served", done["t_depart_sys"] - done["t_arval_sys"], np.inf)
        out[f"{prefix}share_le5"] = float((soj <= SLA_MAX_MIN).mean()) if len(soj) else np.nan
        out[f"{prefix}share_le1"] = float((soj <= TARGET_MIN).mean()) if len(soj) else np.nan
        out[f"{prefix}p_refused_entry"] = float(d["outcome"].isin(["refused", "gated"]).mean()) if len(d) else np.nan
    return out


def _run(task: tuple) -> dict:
    params, horizon, seed, point = task
    res = run_sim(channels(**params), horizon, seed=seed)
    warmup = 0.1 * horizon
    return {**point, "seed": seed, **summarize(res, warmup), **client_metrics(res.tops, warmup)}


def _points() -> list[dict]:
    points = [
        {"scenario": key, "system": key, "rho": rho, **params, **rates(rho)}
        for key, params, _ in POLICIES for rho in LOADS
    ]
    points += [
        {"scenario": f"dam_tb{tb:g}", "system": "dam_sweep", "rho": rho, "policy": "dam", "tb": tb, **rates(rho)}
        for rho in DAM_LOADS for tb in DAM_TB
    ]
    return points


def _sweep(points: list[dict], n_rep: int, jobs: int, run=None) -> pd.DataFrame:
    """n_rep replications of every point; replication r uses seed r everywhere (paired)."""
    accepted = {"K", "mu_ing", "mu_prepa", "mu_send", "policy", "tb", "open_ratio", "gate_mode", "k_ing", "lam_ing", "lam_prepa"}
    tasks = []
    for p in points:
        params = {**BASE, **{k: v for k, v in p.items() if k in accepted}}
        horizon = jobs / (p["lam_ing"] + p["lam_prepa"])
        tasks += [(params, horizon, r, p) for r in range(n_rep)]
    workers = os.cpu_count() or 1
    with ProcessPoolExecutor(workers) as pool:
        rows = list(pool.map(run or _run, tasks, chunksize=max(1, len(tasks) // (workers * 8))))
    return pd.DataFrame(rows)


def class_growth(tops: pd.DataFrame, t0: float, t1: float) -> dict[str, float]:
    """Net accumulation of each population's tags over [t0, t1], relative to its arrival rate.

    About 0 when the population is stable, > 0 when its backlog grows without bound. Runs are
    drained (every tag finishes), so a tag is "present" at t if it arrived and departs after t.
    """
    out = {}
    for cls, _ in CLASSES:
        d = tops[tops["cls"] == cls]
        t_in, t_out = d["t_arval_sys"].to_numpy(), d["t_depart_sys"].fillna(np.inf).to_numpy()
        present = lambda t: int(((t_in <= t) & (t_out > t)).sum())
        rate = ((t_in >= t0) & (t_in <= t1)).sum() / (t1 - t0)
        out[f"{cls}_growth_rel"] = (present(t1) - present(t0)) / (t1 - t0) / rate if rate else np.nan
    return out


def _run_stability(task: tuple) -> dict:
    params, horizon, seed, point = task
    res = run_sim(channels(**params), horizon, seed=seed)
    return {**point, "seed": seed, **class_growth(res.tops, 0.1 * horizon, horizon)}


def stability_check(run_dir: Path, n_rep: int, jobs: int) -> pd.DataFrame:
    """Per-population stability on the first `n_rep` replications (same seeds, so same runs).

    A separate pass because `summarize` only measures the overall accumulation, which hides
    a small population diverging (PREPA is 1 tag in 11). Saved as stability_by_class.csv.
    """
    reps = _sweep(_points(), n_rep, jobs, _run_stability)
    out = reps.groupby(["scenario", "rho"], as_index=False)[[f"{c}_growth_rel" for c, _ in CLASSES]].mean()
    save_table(run_dir, "stability_by_class", out)
    return out


def stability(summary: pd.DataFrame, by_class: pd.DataFrame) -> pd.DataFrame:
    """Stability flags, overall and per population: backlog growing faster than 1 % of arrivals."""
    g = summary[["scenario", "rho"]].merge(by_class, on=["scenario", "rho"], how="left")
    g.index = summary.index
    out = pd.DataFrame(index=summary.index)
    out["unstable_all"] = summary["n_sys_growth"] > UNSTABLE_TOL * summary["arrival_rate"]
    for cls, _ in CLASSES:
        out[f"{cls}_growth_rel"] = g[f"{cls}_growth_rel"]
        out[f"unstable_{cls}"] = g[f"{cls}_growth_rel"] > UNSTABLE_TOL
    out["unstable"] = out[["unstable_all", *[f"unstable_{c}" for c, _ in CLASSES]]].any(axis=1)
    return out


def compare(reps: pd.DataFrame, keys: list[str]) -> pd.DataFrame:
    """Every scenario against shared FIFO at the same load, per population and criterion metric."""
    rows = []
    base_all = reps[reps["scenario"] == REFERENCE]
    for (rho, *rest), g in reps[reps["scenario"] != REFERENCE].groupby(["rho", *keys], sort=False):
        base = base_all[base_all["rho"] == rho].set_index("seed")
        alt = g.set_index("seed").loc[base.index.intersection(g["seed"])]
        b = base.loc[alt.index]
        for pop in POPS:
            prefix = "" if pop == "all" else f"{pop}_"
            for metric, higher, crit, unit in CRITERIA:
                col = f"{prefix}{metric}"
                scale = 100.0 if unit == "pp" else 1.0
                e = paired_effect(b[col] * scale, alt[col] * scale, higher, COHEN_D_MIN, min_gain=MIN_GAIN[unit])
                rows.append({"rho": rho, **dict(zip(keys, rest)), "population": pop, "criterion": crit,
                             "metric": metric, "unit": unit, "higher_is_better": higher, **e})
    return pd.DataFrame(rows)


def decision_matrix(systems: pd.DataFrame, effects: pd.DataFrame) -> pd.DataFrame:
    """One row per (load, system): hard filter, verdicts against FIFO, weighted scores and ranks.

    Hard criterion (eliminatory): the system is stable for both populations, and a population
    meeting the SLA under FIFO (p95 <= 5 min and QoS >= 95 %) still meets it. PREPA cannot meet it under H7 (a PREPA run
    alone has p95 = 5 ln 20 = 15 min), so for PREPA criterion 1 is scored, not eliminatory.
    Worth it (docs/GOAL.md): passes the hard filter and is "better" (d_z >= 0.5, CI > 0, and
    gain >= 2 pp or 0.5 min) on at least one criterion metric for one population;
    `worth_it_d_only` drops the minimum gain, for comparison. `status`: "worth it" (no
    practical loss on criterion 1 for either population), "trade-off" (worth it for one
    population at a criterion-1 cost for the other), "not worth it", "eliminated". Score: sum over populations and
    criteria of weight x value, values in [0, 1]: share <= 5 min, 1 - blank share,
    1 - refusal share, share <= 1 min.
    """
    m = systems.copy()
    for cls, _ in CLASSES:
        m[f"{cls}_meets_sla"] = (m[f"{cls}_sojourn_p95"] <= SLA_MAX_MIN) & (m[f"{cls}_share_le5"] >= QOS_MIN_SHARE)
    ref = m[m["system"] == REFERENCE].set_index("rho")
    for cls, _ in CLASSES:
        ref_ok = m["rho"].map(ref[f"{cls}_meets_sla"]).astype(bool)
        m[f"{cls}_breaks_sla"] = ref_ok & ~m[f"{cls}_meets_sla"]
    m["hard_ok"] = ~m["unstable"] & ~m["ING_breaks_sla"] & ~m["PREPA_breaks_sla"]

    e = effects[effects["population"] != "all"]
    for col, tag in (("verdict_practical", ""), ("verdict", "_d_only")):
        for verdict in ("better", "worse"):
            hits = e[e[col] == verdict].assign(tag=lambda x: x["population"] + " " + x["metric"])
            lists = hits.groupby(["rho", "system"])["tag"].agg(lambda s: "; ".join(s))
            m[verdict + tag] = [lists.get((r, s), "") for r, s in zip(m["rho"], m["system"])]
        m.loc[m["system"] == REFERENCE, ["better" + tag, "worse" + tag]] = "(reference)"
        m["worth_it" + tag] = m["hard_ok"] & (m["system"] != REFERENCE) & (m["better" + tag] != "")
    # does the gain for one population cost the other one on criterion 1 (practical verdicts)?
    crit1 = e[(e["criterion"] == 1) & (e["verdict_practical"] == "worse")].groupby(["rho", "system"]).size()
    costs1 = pd.Series([(r, s) in crit1.index for r, s in zip(m["rho"], m["system"])], index=m.index)
    m["status"] = np.select(
        [m["system"] == REFERENCE, ~m["hard_ok"], m["worth_it"] & costs1, m["worth_it"]],
        ["reference", "eliminated", "trade-off", "worth it"], "not worth it",
    )

    for (cw_name, cw), (pw_name, pw) in [(a, b) for a in CRITERION_WEIGHTS.items() for b in POP_WEIGHTS.items()]:
        score = 0.0
        for cls, _ in CLASSES:
            values = (m[f"{cls}_share_le5"], 1 - m[f"{cls}_p_blank"], 1 - m[f"{cls}_p_refused_entry"], m[f"{cls}_share_le1"])
            score = score + pw[cls] * sum(w * v for w, v in zip(cw, values))
        col = f"score_{cw_name}_{pw_name}"
        m[col] = score.where(m["hard_ok"])
        m[f"rank_{cw_name}_{pw_name}"] = m.groupby("rho")[col].rank(ascending=False, method="min")
    return m


def recommend(matrix: pd.DataFrame) -> pd.DataFrame:
    """Per load: best worth-it system under the default weighting (else FIFO), and its robustness.

    Candidates are FIFO and the systems that are worth it (trade-offs included); the winner
    under every other weighting is listed to show how sensitive the ranking is.
    """
    rows = []
    default = "_".join(DEFAULT_WEIGHTING)
    for rho, g in matrix.groupby("rho"):
        cand = g[g["worth_it"] | (g["system"] == REFERENCE)]
        best = cand.loc[cand[f"score_{default}"].idxmax()]
        winners = {c[6:]: cand.loc[cand[c].idxmax(), "system"] for c in cand if c.startswith("score_") and cand[c].notna().any()}
        rows.append({
            "rho": rho, "recommended": best["system"], "label": LABELS[best["system"]], "status": best["status"],
            "winner_by_weighting": "; ".join(f"{k}: {v}" for k, v in winners.items()),
            "robust": len(set(winners.values())) == 1,
            **{f"{cls}_{k}": best[f"{cls}_{k}"] for cls, _ in CLASSES for k in ("sojourn_mean", "sojourn_p95", "share_le5", "share_le1", "p_refused_entry")},
            "costs": best["worse"],
        })
    return pd.DataFrame(rows)


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = 20_000 if quick else 150_000
    run_dir = new_run_dir(NAME, quick)

    reps = _sweep(_points(), n_rep, jobs)
    reps["tb"] = reps["tb"] if "tb" in reps else np.nan
    keys = ["scenario", "system", "rho", "tb", "lam_ing", "lam_prepa"]
    drop = [c for c in ("policy", "k_ing", "gate_mode") if c in reps]
    reps = reps.drop(columns=drop)

    save_config(
        run_dir, experiment=NAME, base=BASE, arrival_ratio=ARRIVAL_RATIO, n_rep=n_rep, jobs_per_replication=jobs,
        warmup_frac=0.1, loads=LOADS, dam_tb=DAM_TB, seeds="replication r uses seed r in every scenario (paired)", quick=quick,
    )
    save_table(run_dir, "replications", reps)
    stability_check(run_dir, min(n_rep, STABILITY_REPS), jobs)
    return run_dir  # tables and figures: plot(run_dir), called next by experiments.run


def analyse(run_dir: Path) -> None:
    """Summaries, effect sizes, decision matrix and recommendation, from replications.csv only.

    Cheap: rerun by `plot` (hence by `--plot-only`), so a change of the decision rules does
    not need a new simulation. The rules used are written to analysis.json.
    """
    reps = pd.read_csv(run_dir / "replications.csv")
    keys = ["scenario", "system", "rho", "tb", "lam_ing", "lam_prepa"]
    summary = ci_summary(reps, keys)
    summary = pd.concat([summary, stability(summary, pd.read_csv(run_dir / "stability_by_class.csv"))], axis=1).copy()
    systems = summary[summary["system"] != "dam_sweep"].assign(label=lambda d: d["system"].map(LABELS))
    fifo = systems[systems["system"] == REFERENCE]
    dam = summary[summary["system"] == "dam_sweep"]

    effects = compare(reps, ["scenario"])
    effects["system"] = effects["scenario"].where(~effects["scenario"].str.startswith("dam_tb"), "dam_sweep")
    matrix = decision_matrix(systems, effects[effects["system"] != "dam_sweep"])
    reco = recommend(matrix)

    rules = {
        "analysis_git_revision": git_revision(), "reference": REFERENCE, "effect_size": "paired Cohen's d_z, exact noncentral-t 95 % CI",
        "cohen_d_min": COHEN_D_MIN, "min_practical_gain": MIN_GAIN, "unstable_tol": UNSTABLE_TOL,
        "criteria": CRITERIA, "criterion_weights": CRITERION_WEIGHTS, "pop_weights": POP_WEIGHTS, "default_weighting": DEFAULT_WEIGHTING,
    }
    (run_dir / "analysis.json").write_text(json.dumps(rules, indent=2) + "\n")
    save_table(run_dir, "summary_fifo", fifo)
    save_table(run_dir, "summary_dam", dam)
    save_table(run_dir, "summary_systems", systems)
    save_table(run_dir, "effects", effects)
    save_table(run_dir, "decision_matrix", matrix)
    save_table(run_dir, "recommendation", reco)

    pd.set_option("display.width", 250)
    cols = ["rho", "system", "unstable", "ING_sojourn_mean", "ING_sojourn_p95", "ING_share_le5", "ING_share_le1",
            "PREPA_sojourn_mean", "PREPA_sojourn_p95", "PREPA_share_le5", "PREPA_share_le1", "p_refused_entry"]
    print(systems[cols].round(3).to_string(index=False))
    print(matrix[["rho", "system", "status", "worth_it", "worth_it_d_only", "better", "worse"]].to_string(index=False))
    print(reco.round(3).to_string(index=False))


def plot(run_dir: Path) -> None:
    analyse(run_dir)
    fifo = pd.read_csv(run_dir / "summary_fifo.csv")
    dam = pd.read_csv(run_dir / "summary_dam.csv")
    systems = pd.read_csv(run_dir / "summary_systems.csv")
    style.apply()
    plot_criteria(run_dir, systems)
    plot_effects(run_dir, pd.read_csv(run_dir / "effects.csv"))

    # A. the same wait, very different experiences
    fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.4))
    panels = (
        ("wait_exec_mean", "mean wait for a test server", "Both populations wait the same time", "shared FIFO queue, K = 4"),
        ("sojourn_mean", "mean sojourn time", "PREPA stays longer: its runs are longer", "a PREPA run lasts 5 time units, an ING run 1"),
        ("slowdown_mean", "mean sojourn / own service time", "ING loses the most relative to its run", "slowdown: 1 = no waiting at all"),
    )
    for ax, (metric, ylabel, title, subtitle) in zip(axes, panels):
        for cls, color in CLASSES:
            style.sim_points(ax, fifo["rho"], fifo[f"{cls}_{metric}"], fifo[f"{cls}_{metric}_ci"], color, label=cls, line=True)
        ax.set_ylim(bottom=0)
        ax.set_xlabel("total load of the test servers  ρ")
        ax.set_ylabel(ylabel)
        ax.legend(loc="upper left")
        style.titled(ax, title, subtitle)
    style.save(fig, run_dir, "fig_fifo")

    # B. the dam
    rhos = sorted(dam["rho"].unique())
    fig, axes = plt.subplots(1, len(rhos), figsize=(5.6 * len(rhos), 4.6), squeeze=False)
    for ax, rho in zip(axes[0], rhos):
        g = dam[dam["rho"] == rho]
        ref = fifo[fifo["rho"] == rho].iloc[0]
        for cls, color in CLASSES:
            ax.axhline(ref[f"{cls}_sojourn_mean"], color=color, linewidth=1.0, alpha=0.55)
            ok = g[~g["unstable"]]
            style.sim_points(ax, ok["tb"], ok[f"{cls}_sojourn_mean"], ok[f"{cls}_sojourn_mean_ci"], color, label=cls, line=True)
        bad = g[g["unstable"]]
        if len(bad):
            ax.axvspan(bad["tb"].min() / 1.25, g["tb"].max() * 1.3, color=style.CRITICAL, alpha=0.08, linewidth=0)
            ax.text(bad["tb"].min(), 0.96, "unstable:\nING backlog grows\nwithout bound", transform=ax.get_xaxis_transform(), va="top", fontsize=9, color=style.INK_2)
        ax.set_xscale("log")
        ax.set_yscale("log")
        style.plain_log_axis(ax.xaxis, sorted(g["tb"].unique()))
        style.plain_log_axis(ax.yaxis, [1, 2, 5, 10, 20, 50, 100])
        ax.set_xlim(g["tb"].min() / 1.3, g["tb"].max() * 1.3)
        ax.set_xlabel("blocking time tb  (gate open for tb / 2)")
        ax.set_ylabel("mean sojourn time")
        ax.legend(loc="center left")
        style.titled(ax, f"Dam on ING at total load ρ = {rho:g}", "thin horizontal lines = same population without the dam")
    style.save(fig, run_dir, "fig_dam")

    # C. alternatives, one panel per load
    rhos = [r for r in (0.5, 0.7, 0.9) if r in set(systems["rho"])]
    order = [label for _, _, label in POLICIES][::-1]
    fig, axes = plt.subplots(1, len(rhos), figsize=(5.2 * len(rhos), 4.2), sharey=True)
    for ax, rho in zip(axes, rhos):
        g = systems[systems["rho"] == rho].set_index("label")
        for y, label in enumerate(order):
            r = g.loc[label]
            if r["unstable"]:
                ax.scatter(1.15, y, marker="x", s=60, linewidth=2, color=style.CRITICAL, zorder=4)
                ax.text(1.35, y, "unstable", va="center", fontsize=9, color=style.INK_2)
                continue
            ax.plot([r["ING_sojourn_mean"], r["PREPA_sojourn_mean"]], [y, y], color=style.GRID, linewidth=2, zorder=1)
            for cls, color in CLASSES:
                ax.errorbar(
                    r[f"{cls}_sojourn_mean"], y, xerr=r[f"{cls}_sojourn_mean_ci"], fmt="o", color=color,
                    markeredgecolor=style.SURFACE, markeredgewidth=1.2, elinewidth=1.2, zorder=3,
                )
            ax.plot(r["sojourn_mean"], y, marker="|", markersize=13, markeredgewidth=2, color=style.INK, zorder=4)
        ax.set_xscale("log")
        style.plain_log_axis(ax.xaxis, [1, 2, 5, 10, 20, 50])
        ax.set_xlim(0.9, 80)
        ax.set_yticks(range(len(order)), order)
        ax.tick_params(axis="y", colors=style.INK)
        ax.grid(axis="y", visible=False)
        ax.set_xlabel("mean sojourn time")
        style.titled(ax, f"Total load ρ = {rho:g}")
    handles = [plt.Line2D([], [], marker="o", linestyle="", color=c, markeredgecolor=style.SURFACE, label=cls) for cls, c in CLASSES]
    handles.append(plt.Line2D([], [], marker="|", linestyle="", markersize=13, markeredgewidth=2, color=style.INK, label="all tags"))
    fig.legend(handles=handles, loc="outside lower center", ncols=3)
    fig.suptitle("Mean sojourn time per population under each queueing system", x=0.01, ha="left", fontweight="bold", fontsize=12)
    style.save(fig, run_dir, "fig_systems")


SYSTEM_COLORS = {
    "fifo": style.INK, "dam": style.CRITICAL, "dam_reject": "#e89a9a", "priority_ing": style.BLUE,
    "priority_prepa": style.ORANGE, "dedicated_2": style.AQUA, "dedicated_3": style.YELLOW,
}


def plot_criteria(run_dir: Path, systems: pd.DataFrame) -> None:
    """Criterion 1 per population: p95 sojourn and share delivered within 5 min, against load."""
    fig, axes = plt.subplots(2, 2, figsize=(12.5, 8.2), sharex=True)
    for col, (cls, _) in enumerate(CLASSES):
        for key, _, label in POLICIES:
            g = systems[systems["system"] == key].sort_values("rho")
            ok = g[~g["unstable"]]
            for row, (metric, scale) in enumerate((("sojourn_p95", 1.0), ("share_le5", 100.0))):
                ax = axes[row, col]
                ax.errorbar(ok["rho"], ok[f"{cls}_{metric}"] * scale, yerr=ok[f"{cls}_{metric}_ci"] * scale, fmt="o-",
                            color=SYSTEM_COLORS[key], label=label if (row, col) == (0, 0) else None, markersize=4.5,
                            linewidth=1.6, elinewidth=1.0, markeredgecolor=style.SURFACE)
        axes[0, col].axhline(SLA_MAX_MIN, color=style.CRITICAL, linewidth=1.0, linestyle="--")
        axes[0, col].set_yscale("log")
        style.plain_log_axis(axes[0, col].yaxis, [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000])
        axes[0, col].set_ylabel("p95 sojourn (min)")
        style.titled(axes[0, col], f"{cls}: 95th percentile of sojourn", "dashed: client limit 5 min; unstable points omitted")
        axes[1, col].axhline(QOS_MIN_SHARE * 100, color=style.CRITICAL, linewidth=1.0, linestyle="--")
        axes[1, col].set_ylim(0, 101)
        axes[1, col].set_ylabel("delivered within 5 min (%)")
        axes[1, col].set_xlabel("total load of the test servers  ρ")
        style.titled(axes[1, col], f"{cls}: QoS, share delivered ≤ 5 min", "dashed: target 95 %")
    fig.legend(loc="outside lower center", ncols=4)
    style.save(fig, run_dir, "fig_criteria")


def plot_effects(run_dir: Path, effects: pd.DataFrame) -> None:
    """Paired Cohen's d_z against shared FIFO, per population, for the criterion-1 and -4 metrics."""
    e = effects[(effects["population"] != "all") & ~effects["scenario"].astype(str).str.startswith("dam_tb")]
    metrics = [("sojourn_p95", "p95 sojourn"), ("share_le5", "share ≤ 5 min"), ("share_le1", "share ≤ 1 min")]
    rhos = sorted(e["rho"].unique())
    order = [k for k, _, _ in POLICIES if k != REFERENCE][::-1]
    fig, axes = plt.subplots(len(metrics), len(rhos), figsize=(3.3 * len(rhos), 3.0 * len(metrics)), sharey=True, sharex=True)
    lim = 6.0
    for i, (metric, mlabel) in enumerate(metrics):
        for j, rho in enumerate(rhos):
            ax = axes[i, j]
            ax.axvspan(-COHEN_D_MIN, COHEN_D_MIN, color=style.GRID, alpha=0.6, linewidth=0)
            ax.axvline(0, color=style.INK_2, linewidth=0.8)
            for k, (cls, color) in enumerate(CLASSES):
                g = e[(e["rho"] == rho) & (e["metric"] == metric) & (e["population"] == cls)].set_index("scenario")
                for y, key in enumerate(order):
                    if key not in g.index:
                        continue
                    r = g.loc[key]
                    d, lo, hi = (np.clip(r[c], -lim, lim) for c in ("d_z", "d_z_lo", "d_z_hi"))
                    yy = y + (0.15 if k == 0 else -0.15)
                    ax.plot([lo, hi], [yy, yy], color=color, linewidth=1.2)
                    ax.plot(d, yy, "o", color=color, markersize=4.5, markeredgecolor=style.SURFACE,
                            label=cls if (i, j, y) == (0, 0, 0) else None)
            ax.set_xlim(-lim - 0.3, lim + 0.3)
            ax.set_yticks(range(len(order)), [LABELS[k] for k in order], fontsize=8)
            ax.grid(axis="y", visible=False)
            if i == 0:
                style.titled(ax, f"ρ = {rho:g}")
            if j == 0:
                ax.set_ylabel(mlabel, fontsize=10, color=style.INK)
            if i == len(metrics) - 1:
                ax.set_xlabel("Cohen's d_z vs FIFO (> 0 = better)")
    fig.legend(loc="outside lower center", ncols=2)
    fig.suptitle(f"Paired effect sizes with 95 % CI (grey band: |d| < {COHEN_D_MIN}; clipped at ±{lim:g})",
                 x=0.01, ha="left", fontweight="bold", fontsize=12)
    style.save(fig, run_dir, "fig_effects")
