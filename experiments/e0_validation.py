"""E0 - Does the simulator reproduce the queues whose behaviour is known exactly?

Every other experiment relies on the engine, so it is first compared with closed-form
results on M/M/c, M/M/c/K and a two-class single-server queue (FIFO and priority).

M/M/1/k is the finite queue of the TD: k is the capacity of the system (in service
included), so k = 1 + waiting places. Its comparison is also saved as a standalone table,
`table_mm1k.csv`.
"""
from __future__ import annotations
from experiments.protocol import n_rep_for

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from qsim import theory
from qsim.bench import ci_summary, new_run_dir, save_config, save_table, sweep

from . import style

NAME = "e0_validation"


def _compare(rows, case, point, row, metric, theory_value):
    sim, ci = row[metric], row[f"{metric}_ci"]
    rows.append(
        {
            "case": case, **point, "metric": metric, "sim": sim, "ci95": ci, "theory": theory_value,
            "rel_err": (sim - theory_value) / theory_value, "theory_in_ci": abs(sim - theory_value) <= ci,
        }
    )


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = 20_000 if quick else 150_000  # jobs per replication
    run_dir = new_run_dir(NAME, quick)
    comparisons: list[dict] = []
    reps: list[pd.DataFrame] = []

    # M/M/c, infinite queue
    rhos = (0.2, 0.4, 0.6, 0.8, 0.9, 0.95)
    grid = [{"c": c, "rho": rho, "lam": rho * c} for c in (1, 2, 4, 8) for rho in rhos]
    r = sweep("single", {"mu": 1.0}, grid, n_rep, horizon=lambda p: jobs / p["lam"], independent_seeds=True)
    reps.append(r.assign(case="mmc"))
    mmc = ci_summary(r, ["c", "rho", "lam"])
    for _, row in mmc.iterrows():
        th = theory.mmc(row["lam"], 1.0, int(row["c"]))
        point = {"c": int(row["c"]), "rho": row["rho"]}
        _compare(comparisons, "M/M/c", point, row, "sojourn_mean", th["W"])
        _compare(comparisons, "M/M/c", point, row, "sojourn_var", th["var_W"])
        _compare(comparisons, "M/M/c", point, row, "L_sys", th["L"])

    # M/M/c/K, finite buffer, overload included: 4 servers, and 1 server (M/M/1/k of the TD)
    grid = [
        {"c": 4, "buffer": b, "rho": rho, "lam": rho * 4}
        for b in (0, 2, 5, 10, 20)
        for rho in (0.7, 0.9, 1.0, 1.2, 1.5)
    ] + [
        {"c": 1, "buffer": b, "rho": rho, "lam": rho}
        for b in (0, 1, 2, 4, 9, 19)  # k = 1, 2, 3, 5, 10, 20
        for rho in (0.5, 0.8, 0.95, 1.0, 1.2, 1.5)
    ]
    r = sweep("single", {"mu": 1.0}, grid, n_rep, horizon=lambda p: jobs / p["lam"], independent_seeds=True, seed0=10_000)
    reps.append(r.assign(case="mmck"))
    mmck = ci_summary(r, ["c", "buffer", "rho", "lam"])
    for _, row in mmck.iterrows():
        c = int(row["c"])
        th = theory.mmck(row["lam"], 1.0, c, int(row["buffer"]))
        point = {"c": c, "buffer": int(row["buffer"]), "rho": row["rho"]}
        case = "M/M/1/k" if c == 1 else "M/M/c/K"
        _compare(comparisons, case, point, row, "p_refused", th["p_block"])
        _compare(comparisons, case, point, row, "sojourn_mean", th["W"])
        _compare(comparisons, case, point, row, "L_sys", th["L"])

    # two classes on one server: short frequent jobs (ING) and long rare ones (PREPA)
    mu_ing, mu_prepa = 1.0, 0.2
    grid = [
        {"policy": pol, "rho": rho, "lam_ing": rho * 4 / 7, "lam_prepa": rho * 3 / 35}
        for pol in ("fifo", "priority_ing", "priority_prepa")
        for rho in (0.5, 0.7, 0.9)
    ]
    base = {"K": 1, "mu_ing": mu_ing, "mu_prepa": mu_prepa, "mu_send": 1e6}
    horizon = lambda p: jobs / (p["lam_ing"] + p["lam_prepa"])
    r = sweep("channels", base, grid, n_rep, horizon, independent_seeds=True, seed0=20_000)
    reps.append(r.assign(case="mg1"))
    mg1 = ci_summary(r, ["policy", "rho", "lam_ing", "lam_prepa"])
    for _, row in mg1.iterrows():
        ing = (row["lam_ing"], 1 / mu_ing, 2 / mu_ing**2)
        prepa = (row["lam_prepa"], 1 / mu_prepa, 2 / mu_prepa**2)
        if row["policy"] == "fifo":
            wq = dict(ING=theory.mg1_fifo([ing, prepa])["Wq"], PREPA=theory.mg1_fifo([ing, prepa])["Wq"])
        elif row["policy"] == "priority_ing":
            wq = dict(zip(("ING", "PREPA"), theory.mg1_priority([ing, prepa])["Wq"]))
        else:
            wq = dict(zip(("PREPA", "ING"), theory.mg1_priority([prepa, ing])["Wq"]))
        point = {"c": 1, "rho": row["rho"], "policy": row["policy"]}
        for cls in ("ING", "PREPA"):
            _compare(comparisons, "M/G/1 2 classes", point, row, f"{cls}_wait_exec_mean", wq[cls])

    comp = pd.DataFrame(comparisons)
    save_config(run_dir, experiment=NAME, n_rep=n_rep, jobs_per_replication=jobs, quick=quick)
    save_table(run_dir, "replications", pd.concat(reps, ignore_index=True))
    save_table(run_dir, "summary_mmc", mmc)
    save_table(run_dir, "summary_mmck", mmck)
    save_table(run_dir, "summary_mg1", mg1)
    save_table(run_dir, "comparison", comp)
    mm1k = mmck[mmck["c"] == 1]
    table = pd.DataFrame({
        "k": mm1k["buffer"].astype(int) + 1,
        "rho": mm1k["rho"],
        "p_refused_sim": mm1k["p_refused"],
        "p_refused_ci95": mm1k["p_refused_ci"],
        "p_refused_theory": [theory.mmck(r.lam, 1.0, 1, int(r.buffer))["p_block"] for r in mm1k.itertuples()],
        "n_arrivals_per_rep": mm1k["n_jobs"],
        "n_rep": mm1k["n_rep"],
    })
    table["theory_in_ci"] = (table["p_refused_sim"] - table["p_refused_theory"]).abs() <= table["p_refused_ci95"]
    # fewer than 10 expected refusals per replication: too rare to estimate, not a test
    table["estimable"] = table["p_refused_theory"] * table["n_arrivals_per_rep"] >= 10
    save_table(run_dir, "table_mm1k", table.sort_values(["k", "rho"]))

    cover = comp.groupby("case")["theory_in_ci"].agg(["mean", "size"])
    worst = comp.loc[comp["rel_err"].abs().idxmax()]
    print(f"[{NAME}] {len(comp)} comparisons, formula inside the 95% CI in {100 * comp['theory_in_ci'].mean():.1f}% of them")
    print(cover.to_string())
    seen = table[table["estimable"]]
    print(f"[{NAME}] M/M/1/k refusal share, theory inside the 95% CI at {seen['theory_in_ci'].sum()} of {len(seen)} estimable points ({len(table) - len(seen)} too rare)")
    print(f"[{NAME}] largest relative gap: {100 * worst['rel_err']:.2f}% ({worst['case']}, {worst['metric']}, rho={worst['rho']})")
    return run_dir


def plot(run_dir: Path) -> None:
    mmc = pd.read_csv(run_dir / "summary_mmc.csv")
    mmck = pd.read_csv(run_dir / "summary_mmck.csv")
    comp = pd.read_csv(run_dir / "comparison.csv")

    style.apply()
    fig, axes = plt.subplots(1, 4, figsize=(20, 4.6))

    ax = axes[0]
    for color, (c, g) in zip(style.ramp(4), mmc.groupby("c")):
        x = np.linspace(0.15, 0.96, 200)
        style.theory_curve(ax, x, [theory.mmc(v * c, 1.0, int(c))["W"] for v in x], color)
        label = f"{int(c)} server{'s' if c > 1 else ''}"
        style.sim_points(ax, g["rho"], g["sojourn_mean"], g["sojourn_mean_ci"], color, label=label)
    ax.set_yscale("log")
    style.plain_log_axis(ax.yaxis, [1, 2, 5, 10, 20])
    ax.set_xlabel("load per server  ρ = λ / (c·μ)")
    ax.set_ylabel("mean sojourn time (in mean service times)")
    ax.legend()
    style.titled(ax, "M/M/c: sojourn time", "line = formula, dots = simulation ± 95% CI")

    ax = axes[1]
    for color, (rho, g) in zip(style.ramp(5), mmck[mmck["c"] == 4].groupby("rho")):
        x = np.arange(0, 21)
        style.theory_curve(ax, x, [theory.mmck(rho * 4, 1.0, 4, int(b))["p_block"] for b in x], color)
        style.sim_points(ax, g["buffer"], g["p_refused"], g["p_refused_ci"], color, label=f"ρ = {rho:g}")
    ax.set_yscale("log")
    ax.set_xlabel("waiting places")
    ax.set_ylabel("share of refused arrivals")
    style.legend_below(ax, "load per server")
    style.titled(ax, "M/M/4 with a finite queue: refusals", "line = formula, dots = simulation ± 95% CI")

    ax = axes[2]
    one = mmck[mmck["c"] == 1]
    for color, (rho, g) in zip(style.ramp(one["rho"].nunique()), one.groupby("rho")):
        k = np.arange(1, 21)
        style.theory_curve(ax, k, [theory.mmck(rho, 1.0, 1, int(v) - 1)["p_block"] for v in k], color)
        g = g[g["p_refused"] > 0]
        style.sim_points(ax, g["buffer"] + 1, g["p_refused"], g["p_refused_ci"], color, label=f"ρ = {rho:g}")
    ax.set_yscale("log")
    ax.set_xlabel("capacity k (in service included)")
    ax.set_ylabel("share of refused arrivals")
    style.legend_below(ax, "load", ncols=6)
    style.titled(ax, "M/M/1/k (TD): refusals", "line = formula, dots = simulation ± 95% CI")

    # gap to the formula in units of the CI half-width: about 95% of the dots should fall within ±1
    ax = axes[3]
    cases = list(comp["case"].unique())
    ax.axhspan(-1, 1, color=style.GRID, alpha=0.6, zorder=1)
    ax.axhline(0, color=style.INK_2, linewidth=1, zorder=2)
    for i, (color, case) in enumerate(zip(style.SERIES, cases)):
        g = comp[comp["case"] == case]
        ax.scatter(
            g["rho"] + 0.012 * (i - 1.5), (g["sim"] - g["theory"]) / g["ci95"], s=38, color=color,
            edgecolor=style.SURFACE, linewidth=1.0, label=case, zorder=3,
        )
    ax.set_xlabel("load per server  ρ")
    ax.set_ylabel("(simulation − formula) / CI half-width")
    ax.legend()
    inside = 100 * comp["theory_in_ci"].mean()
    style.titled(ax, "Gap to the formulas, in CI half-widths", f"{inside:.0f}% of the {len(comp)} comparisons fall in the ±1 band")
    style.save(fig, run_dir, "fig_validation")
