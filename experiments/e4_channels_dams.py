"""E4 - Channels and dams: two populations on the same moulinette.

ING tags ten times more often than PREPA; a PREPA run is five times longer.

Parts:
A. shared FIFO queue (the Waterfall behaviour): who is penalised, and by which measure?
B. the dam: ING blocked for tb, open for tb / 2, against the length tb;
C. other queueing systems: priorities and dedicated channels.
"""
from __future__ import annotations
from experiments.protocol import n_rep_for

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from qsim.bench import ci_summary, flag_unstable, new_run_dir, save_config, save_table, sweep

from . import style

NAME = "e4_channels_dams"
BASE = {"K": 4, "mu_ing": 1.0, "mu_prepa": 0.2, "mu_send": 10.0}
ARRIVAL_RATIO = 10.0  # ING tags per PREPA tag
POLICIES = [
    ("fifo", {"policy": "fifo"}, "shared FIFO"),
    ("dam", {"policy": "dam", "tb": 1.0}, "dam on ING (tb = 1)"),
    ("priority_ing", {"policy": "priority_ing"}, "priority to ING (short runs)"),
    ("priority_prepa", {"policy": "priority_prepa"}, "priority to PREPA (long runs)"),
    ("dedicated_2", {"policy": "dedicated", "k_ing": 2}, "dedicated: 2 ING + 2 PREPA"),
    ("dedicated_3", {"policy": "dedicated", "k_ing": 3}, "dedicated: 3 ING + 1 PREPA"),
]
CLASSES = (("ING", style.BLUE), ("PREPA", style.ORANGE))


def rates(rho: float) -> dict[str, float]:
    """Arrival rates of the two classes giving a total load `rho` on the K test servers."""
    work_per_prepa_tag = ARRIVAL_RATIO / BASE["mu_ing"] + 1.0 / BASE["mu_prepa"]
    lam_prepa = rho * BASE["K"] / work_per_prepa_tag
    return {"lam_ing": ARRIVAL_RATIO * lam_prepa, "lam_prepa": lam_prepa}


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = 20_000 if quick else 150_000
    run_dir = new_run_dir(NAME, quick)
    horizon = lambda p: jobs / (p["lam_ing"] + p["lam_prepa"])

    grid = [{"rho": rho, **rates(rho)} for rho in (0.5, 0.6, 0.7, 0.8, 0.9)]
    reps_a = sweep("channels", {**BASE, "policy": "fifo"}, grid, n_rep, horizon)
    fifo = ci_summary(reps_a, ["rho", "lam_ing", "lam_prepa"])

    grid = [{"rho": rho, "tb": tb, **rates(rho)} for rho in (0.5, 0.7) for tb in (0.25, 0.5, 1, 2, 4, 8, 16, 32)]
    reps_b = sweep("channels", {**BASE, "policy": "dam"}, grid, n_rep, horizon)
    dam = ci_summary(reps_b, ["rho", "tb", "lam_ing", "lam_prepa"])
    dam["unstable"] = flag_unstable(dam)

    grid = [
        {"system": key, "label": label, "rho": rho, **params, **rates(rho)}
        for key, params, label in POLICIES
        for rho in (0.5, 0.7, 0.9)
    ]
    reps_c = sweep("channels", BASE, grid, n_rep, horizon)
    reps_c = reps_c.drop(columns=[c for c in ("policy", "tb", "k_ing") if c in reps_c])
    systems = ci_summary(reps_c, ["system", "label", "rho", "lam_ing", "lam_prepa"])
    systems["unstable"] = flag_unstable(systems)

    save_config(run_dir, experiment=NAME, base=BASE, arrival_ratio=ARRIVAL_RATIO, n_rep=n_rep, jobs_per_replication=jobs, quick=quick)
    reps = pd.concat([reps_a.assign(part="A"), reps_b.assign(part="B"), reps_c.assign(part="C")], ignore_index=True)
    save_table(run_dir, "replications", reps)
    save_table(run_dir, "summary_fifo", fifo)
    save_table(run_dir, "summary_dam", dam)
    save_table(run_dir, "summary_systems", systems)

    cols = ["rho", "ING_wait_exec_mean", "PREPA_wait_exec_mean", "ING_sojourn_mean", "PREPA_sojourn_mean", "ING_slowdown_mean", "PREPA_slowdown_mean"]
    print(fifo[cols].round(3).to_string(index=False))
    cols = ["rho", "tb", "ING_sojourn_mean", "PREPA_sojourn_mean", "sojourn_mean", "unstable"]
    print(dam[cols].round(3).to_string(index=False))
    cols = ["rho", "label", "sojourn_mean", "ING_sojourn_mean", "PREPA_sojourn_mean", "ING_sojourn_p95", "PREPA_sojourn_p95", "ING_slowdown_mean", "PREPA_slowdown_mean", "unstable"]
    print(systems.sort_values(["rho", "sojourn_mean"])[cols].round(2).to_string(index=False))
    return run_dir


def plot(run_dir: Path) -> None:
    fifo = pd.read_csv(run_dir / "summary_fifo.csv")
    dam = pd.read_csv(run_dir / "summary_dam.csv")
    systems = pd.read_csv(run_dir / "summary_systems.csv")
    style.apply()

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
    rhos = sorted(systems["rho"].unique())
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
