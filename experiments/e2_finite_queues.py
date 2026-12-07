"""E2 - Waterfall with finite queues: refused tags and blank pages.

Parts:
A. refusals at the execution queue against its size ks, with the exact M/M/K/(K+ks) formula;
B. blank pages at the send queue against its size kf, and the quality of the usual
   "Poisson input" approximation when the first stage already loses jobs;
C. (annex) heavy demand, more and more test servers: what happens to the failures?
   It varies K, which the comparisons of the project keep fixed: kept as an annex.
D. both buffers at once, K = 4 fixed: ks x kf grid in two load cases (test servers near
   saturation, send server near saturation). Refused tags over tags submitted, blank
   pages over finished corrections: which buffer to change for which problem.

Every summary records rho_s = lam / (K mu_exec), rho_f = lam / mu_send and `stable`
(both below 1, ADR-001). Here every queue that matters is finite, so the system has a
steady state at any load and the M/M/K/(K+ks) formula of part A still holds at rho >= 1:
those rows are kept as an overload check, outside the ADR-001 scope (stable = False).
"""
from __future__ import annotations
from experiments.protocol import jobs_for, n_rep_for

from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, LogNorm
import numpy as np
import pandas as pd

from qsim import theory
from qsim.bench import ci_summary, new_run_dir, save_config, save_table, sweep

from . import style

NAME = "e2_finite_queues"
K, MU_EXEC = 4, 1.0
SHIFT = {"lam": 12.0, "ks": 10, "kf": 10, "mu_send": 10.0}  # part C
BUFFERS = (0, 1, 2, 5, 10, 20)  # part D, both queues
GRID_CASES = [  # part D: K = 4, rho_exec = lam / K, rho_send = lam / mu_send
    ("exec_bound", {"lam": 3.8, "mu_send": 7.6}, "test servers near saturation (ρ_exec 0.95, ρ_send 0.5)"),
    ("send_bound", {"lam": 3.2, "mu_send": 3.2 / 0.95}, "send server near saturation (ρ_exec 0.8, ρ_send 0.95)"),
]


def _blank_poisson(lam: float, servers: int, ks: int | None, mu_send: float, kf: int) -> float:
    """Share of all tags ending as a blank page if the send queue saw Poisson arrivals."""
    p_ref = 0.0 if ks is None else theory.mmck(lam, MU_EXEC, servers, ks)["p_block"]
    return (1.0 - p_ref) * theory.mmck(lam * (1.0 - p_ref), mu_send, 1, kf)["p_block"]


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = jobs_for(quick)
    run_dir = new_run_dir(NAME, quick)
    horizon = lambda p: jobs / p["lam"]

    grid = [
        {"ks": ks, "rho_exec": rho, "lam": rho * K}
        for ks in (0, 1, 2, 5, 10, 20, 50)
        for rho in (0.5, 0.8, 0.95, 1.2, 2.0)
    ]
    reps_a = sweep("waterfall", {"K": K, "mu_exec": MU_EXEC, "mu_send": 10.0}, grid, n_rep, horizon, independent_seeds=True)
    refusals = ci_summary(reps_a, ["ks", "rho_exec", "lam"])
    refusals["theory_p_refused"] = [theory.mmck(r.lam, MU_EXEC, K, int(r.ks))["p_block"] for r in refusals.itertuples()]
    refusals["expected_refusals"] = refusals["theory_p_refused"] * refusals["n_jobs"]  # per replication
    refusals = refusals.assign(**theory.stability(refusals["lam"], MU_EXEC, K, 10.0))

    lam = 0.8 * K
    grid = [
        {"first_queue": label, "ks": ks, "kf": kf, "rho_send": rho, "mu_send": lam / rho, "lam": lam}
        for label, ks in (("infinite", None), ("none (ks = 0)", 0))
        for kf in (0, 1, 2, 5, 10, 20)
        for rho in (0.5, 0.8, 0.95, 1.2)
    ]
    reps_b = sweep("waterfall", {"K": K, "mu_exec": MU_EXEC}, grid, n_rep, horizon, independent_seeds=True, seed0=10_000)
    blank = ci_summary(reps_b.drop(columns=["ks"]), ["first_queue", "kf", "rho_send", "mu_send", "lam"])
    blank["approx_p_blank"] = [
        _blank_poisson(r.lam, K, None if r.first_queue == "infinite" else 0, r.mu_send, int(r.kf))
        for r in blank.itertuples()
    ]
    blank = blank.assign(**theory.stability(blank["lam"], MU_EXEC, K, blank["mu_send"]))

    grid = [{"K": k} for k in (2, 4, 6, 8, 10, 12, 14, 16)]
    reps_c = sweep("waterfall", {"mu_exec": MU_EXEC, **SHIFT}, grid, n_rep, lambda p: jobs / SHIFT["lam"])
    shift = ci_summary(reps_c, ["K"])
    shift["theory_p_refused"] = [theory.mmck(SHIFT["lam"], MU_EXEC, int(k), SHIFT["ks"])["p_block"] for k in shift["K"]]
    shift = shift.assign(lam=SHIFT["lam"], **theory.stability(SHIFT["lam"], MU_EXEC, shift["K"], SHIFT["mu_send"]))

    # common seeds across the grid: every (ks, kf) faces the same arrivals
    grid = [
        {"case": case, **params, "rho_exec": params["lam"] / K, "rho_send": params["lam"] / params["mu_send"], "ks": ks, "kf": kf}
        for case, params, _ in GRID_CASES
        for ks in BUFFERS
        for kf in BUFFERS
    ]
    reps_d = sweep("waterfall", {"K": K, "mu_exec": MU_EXEC}, grid, n_rep, horizon, seed0=30_000)
    buffers = ci_summary(reps_d, ["case", "lam", "mu_send", "rho_exec", "rho_send", "ks", "kf"])
    buffers = buffers.assign(**theory.stability(buffers["lam"], MU_EXEC, K, buffers["mu_send"]))

    save_config(run_dir, experiment=NAME, K=K, mu_exec=MU_EXEC, shift=SHIFT, n_rep=n_rep, jobs_per_replication=jobs, quick=quick,
                buffers=BUFFERS, grid_cases={c: p for c, p, _ in GRID_CASES}, grid_seed0=30_000)
    reps = pd.concat([reps_a.assign(part="A"), reps_b.assign(part="B"), reps_c.assign(part="C"), reps_d.assign(part="D")], ignore_index=True)
    save_table(run_dir, "replications", reps)
    save_table(run_dir, "summary_refusals", refusals)
    save_table(run_dir, "summary_blank", blank)
    save_table(run_dir, "summary_shift", shift)
    save_table(run_dir, "summary_buffers", buffers)

    seen = refusals[refusals["expected_refusals"] >= 10]  # below that the event is too rare to estimate
    inside = ((seen["p_refused"] - seen["theory_p_refused"]).abs() <= seen["p_refused_ci"]).mean()
    print(f"[{NAME}] A: exact formula inside the 95% CI of the refusal share at {100 * inside:.0f}% of {len(seen)} points")
    seen = blank[blank["approx_p_blank"] > 1e-4]
    ratio = seen.assign(ratio=seen["p_blank"] / seen["approx_p_blank"]).groupby("first_queue")["ratio"].agg(["min", "median", "max"])
    print(f"[{NAME}] B: simulated blank pages / Poisson approximation\n{ratio.round(3).to_string()}")
    print(shift[["K", "p_served", "p_refused", "p_blank", "sojourn_mean", "util_exec", "util_send"]].round(3).to_string(index=False))
    for case, _, title in GRID_CASES:
        g = buffers[buffers["case"] == case]
        print(f"[{NAME}] D: {title}")
        for metric in ("p_refused", "p_blank_exec"):
            print(f"  {metric} (%), rows ks, columns kf\n" + (100 * g.pivot(index="ks", columns="kf", values=metric)).round(3).to_string())
    return run_dir


def plot(run_dir: Path) -> None:
    refusals = pd.read_csv(run_dir / "summary_refusals.csv")
    blank = pd.read_csv(run_dir / "summary_blank.csv")
    shift = pd.read_csv(run_dir / "summary_shift.csv")
    style.apply()

    fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.6))

    ax = axes[0]
    x = np.arange(0, 51)
    for color, (rho, g) in zip(style.ramp(5), refusals.groupby("rho_exec")):
        style.theory_curve(ax, x, [theory.mmck(rho * K, MU_EXEC, K, int(b))["p_block"] for b in x], color)
        g = g[g["p_refused"] > 0]
        style.sim_points(ax, g["ks"], g["p_refused"], g["p_refused_ci"], color, label=f"ρ = {rho:g}")
    ax.set_yscale("log")
    ax.set_ylim(1e-5, 1)
    ax.set_xlabel("size of the execution queue  ks")
    ax.set_ylabel("share of refused tags")
    style.legend_below(ax, "load of the test servers")
    style.titled(ax, "Refused tags against the queue size", "K = 4; line = exact formula, dots = simulation ± 95% CI")

    ax = axes[1]
    g_inf = blank[blank["first_queue"] == "infinite"]
    x = np.arange(0, 21)
    for color, (rho, g) in zip(style.ramp(4), g_inf.groupby("rho_send")):
        mu_send = g["mu_send"].iloc[0]
        style.theory_curve(ax, x, [_blank_poisson(g["lam"].iloc[0], K, None, mu_send, int(b)) for b in x], color)
        g = g[g["p_blank"] > 0]
        style.sim_points(ax, g["kf"], g["p_blank"], g["p_blank_ci"], color, label=f"ρ = {rho:g}")
    ax.set_yscale("log")
    ax.set_ylim(1e-5, 1)
    ax.set_xlabel("size of the send queue  kf")
    ax.set_xticks([0, 5, 10, 15, 20])
    ax.set_ylabel("share of blank pages")
    style.legend_below(ax, "load of the send server")
    style.titled(ax, "Blank pages against the send queue size", "infinite execution queue; line = formula, dots = simulation")

    ax = axes[2]
    series = (("p_served", "result delivered", style.BLUE), ("p_refused", "tag refused (error message)", style.ORANGE), ("p_blank", "blank page", style.AQUA))
    for metric, label, color in series:
        style.sim_points(ax, shift["K"], shift[metric], shift[f"{metric}_ci"], color, label=label, line=True)
    ax.set_ylim(0, 1)
    ax.set_xlabel("test servers K")
    ax.set_ylabel("share of tags")
    ax.legend(loc="center right")
    style.titled(ax, "Annex: extra servers turn refusals into blank pages", "varies K; λ = 12, send capacity 10, ks = kf = 10")
    style.save(fig, run_dir, "fig_finite")
    if (run_dir / "summary_buffers.csv").exists():
        plot_buffers(run_dir)


def plot_buffers(run_dir: Path) -> None:
    """Part D: one grid per (case, metric); rows ks, columns kf, value in each cell."""
    buffers = pd.read_csv(run_dir / "summary_buffers.csv")
    style.apply()
    cmap = LinearSegmentedColormap.from_list("seq", ["#eef4fc", *style.ramp(6)])
    metrics = (
        ("p_refused", "refused tags / tags submitted"),
        ("p_blank_exec", "blank pages / finished corrections"),
    )
    floor = 1e-5  # below this share the estimate is not meaningful (see E0)
    fig, axes = plt.subplots(len(GRID_CASES), len(metrics), figsize=(11.5, 9.2))
    for row, (case, _, title) in enumerate(GRID_CASES):
        g = buffers[buffers["case"] == case]
        for col, (metric, label) in enumerate(metrics):
            ax = axes[row, col]
            grid = g.pivot(index="ks", columns="kf", values=metric).reindex(index=list(BUFFERS), columns=list(BUFFERS))
            values = grid.to_numpy()
            norm = LogNorm(vmin=floor, vmax=1.0)
            ax.imshow(np.clip(values, floor, 1.0), cmap=cmap, norm=norm, aspect="auto")
            for i in range(values.shape[0]):
                for j in range(values.shape[1]):
                    v = values[i, j]
                    text = "<0.001%" if v < floor else f"{100 * v:.2g}%"
                    dark = v >= floor and norm(v) > 0.6
                    ax.text(j, i, text, ha="center", va="center", fontsize=8.5, color=style.SURFACE if dark else style.INK)
            ax.set_xticks(range(len(BUFFERS)), [str(b) for b in BUFFERS])
            ax.set_yticks(range(len(BUFFERS)), [str(b) for b in BUFFERS])
            ax.set_xlabel("send queue  kf")
            ax.set_ylabel("execution queue  ks")
            ax.grid(False)
            for spine in ax.spines.values():
                spine.set_visible(False)
            style.titled(ax, label, title)
    fig.suptitle("Which buffer to change? K = 4 fixed, mean of the replications", x=0.01, ha="left", fontweight="bold")
    style.save(fig, run_dir, "fig_buffers")
