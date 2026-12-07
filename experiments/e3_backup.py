"""E3 - Waterfall with a backup of the results before the send queue.

Model: a result is saved with probability p (p = 1: systematic backup). Saving goes through
one backup server. A saved result that finds the send queue full is sent again after a
random delay; an unsaved one becomes a blank page.

Parts:
A. share of blank pages and sojourn time against p, for three backup speeds;
B. load of the send server pushed past its capacity: what does the backup turn losses into?
C. (Q3.1) two scenarios of E2 that produce blank pages, rerun with identical parameters
   and seeds, with and without backup. Splits the finished corrections into results
   delivered at once, blank pages recovered thanks to the backup, and results still
   unavailable.
"""
from __future__ import annotations
from experiments.protocol import n_rep_for

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from qsim import theory
from qsim.bench import ci_summary, flag_unstable, new_run_dir, save_config, save_table, sweep

from . import style

NAME = "e3_backup"
BASE = {"K": 4, "lam": 3.6, "mu_exec": 1.0, "ks": 20, "kf": 5, "retry_mean": 1.0}
# part C: points of E2 part B (infinite execution queue, kf = 5), same parameters
Q2 = {"K": 4, "lam": 3.2, "mu_exec": 1.0, "ks": None, "kf": 5, "mu_backup": 20.0, "retry_mean": 1.0}
Q2_CASES = [(0.8, "E2-B, send load 0.8"), (0.95, "E2-B, send load 0.95")]
Q2_P = (0.0, 0.5, 1.0)
SPEEDS = [(20.0, "fast (20 per time unit)"), (5.0, "tight (5)"), (3.4, "too slow (3.4)")]


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs_a = 20_000 if quick else 150_000
    jobs_b = 10_000 if quick else 30_000  # shorter: retries make overloaded runs expensive
    run_dir = new_run_dir(NAME, quick)

    grid = [
        {"backup_p": p, "mu_backup": mu, "backup_speed": label}
        for mu, label in SPEEDS
        for p in (0.0, 0.25, 0.5, 0.75, 1.0)
    ]
    reps_a = sweep("waterfall", {**BASE, "mu_send": 4.0}, grid, n_rep, jobs_a / BASE["lam"])
    prob = ci_summary(reps_a, ["backup_p", "mu_backup", "backup_speed"])
    prob["unstable"] = flag_unstable(prob)

    grid = [
        {"backup_p": p, "rho_send": rho, "mu_send": BASE["lam"] / rho}
        for p in (0.0, 0.5, 1.0)
        for rho in (0.7, 0.8, 0.9, 1.0, 1.1)
    ]
    reps_b = sweep("waterfall", {**BASE, "mu_backup": 20.0}, grid, n_rep, jobs_b / BASE["lam"])
    over = ci_summary(reps_b, ["backup_p", "rho_send", "mu_send"])
    over["unstable"] = flag_unstable(over)

    # common seeds across backup_p: with and without backup face the same arrivals
    grid = [
        {"scenario": label, "rho_send": rho, "mu_send": Q2["lam"] / rho, "backup_p": p}
        for rho, label in Q2_CASES
        for p in Q2_P
    ]
    reps_c = sweep("waterfall", Q2, grid, n_rep, jobs_a / Q2["lam"], seed0=20_000)
    q2 = ci_summary(reps_c, ["scenario", "rho_send", "mu_send", "backup_p"])
    q2["unstable"] = flag_unstable(q2)
    # without backup the send queue is an M/M/1/(1+kf) fed by a Poisson stream (exact, see E2)
    q2["theory_p_blank_no_backup"] = [theory.mmck(Q2["lam"], r.mu_send, 1, Q2["kf"])["p_block"] for r in q2.itertuples()]

    save_config(run_dir, experiment=NAME, base=BASE, n_rep=n_rep, jobs_A=jobs_a, jobs_B=jobs_b, quick=quick,
                q2_base=Q2, q2_cases=Q2_CASES, q2_backup_p=Q2_P, q2_seed0=20_000)
    save_table(run_dir, "replications", pd.concat([reps_a.assign(part="A"), reps_b.assign(part="B"), reps_c.assign(part="C")], ignore_index=True))
    save_table(run_dir, "summary_q2", q2)
    save_table(run_dir, "summary_probability", prob)
    save_table(run_dir, "summary_overload", over)

    cols = ["backup_speed", "backup_p", "p_blank", "p_refused", "sojourn_mean", "sojourn_var", "sojourn_p95", "retries_mean", "util_backup", "unstable"]
    print(prob[cols].round(4).to_string(index=False))
    cols = ["backup_p", "rho_send", "p_blank", "sojourn_mean", "sojourn_var", "retries_mean", "L_sys", "unstable"]
    print(over[cols].round(4).to_string(index=False))
    cols = ["scenario", "backup_p", "n_executed", "n_send_refused", "n_recovered", "n_unavailable",
            "p_send_refused_exec", "p_recovered_exec", "p_unavailable_exec", "theory_p_blank_no_backup",
            "sojourn_mean", "sojourn_var", "sojourn_p95", "unstable"]
    print(f"[{NAME}] C: finished corrections at the send stage (counts are means per replication)")
    print(q2[cols].round(4).to_string(index=False))
    return run_dir


def plot(run_dir: Path) -> None:
    prob = pd.read_csv(run_dir / "summary_probability.csv")
    over = pd.read_csv(run_dir / "summary_overload.csv")
    style.apply()
    fig, axes = plt.subplots(1, 3, figsize=(15.5, 4.6))

    ax = axes[0]
    fast = prob[prob["mu_backup"] == SPEEDS[0][0]]
    p0 = fast.loc[fast["backup_p"] == 0.0, "p_blank"].iloc[0]
    ax.plot([0, 1], [p0, 0], color=style.INK_2, linewidth=1.2, label="(1 − p) × share without backup")
    style.sim_points(ax, fast["backup_p"], fast["p_blank"], fast["p_blank_ci"], style.BLUE, label="simulation ± 95% CI")
    ax.set_ylim(bottom=0)
    ax.set_xlabel("backup probability p")
    ax.set_ylabel("share of blank pages")
    ax.legend()
    style.titled(ax, "Blank pages against the backup probability", "fast backup server; re-sent results load the send queue")

    ax = axes[1]
    for color, (mu, label) in zip(style.SERIES, SPEEDS):
        g = prob[prob["mu_backup"] == mu]
        ok = g[~g["unstable"]]
        style.sim_points(ax, ok["backup_p"], ok["sojourn_mean"], ok["sojourn_mean_ci"], color, label=label, line=True)
        bad = g[g["unstable"]]
        style.mark_unstable(ax, bad["backup_p"], bad["sojourn_mean"], label=len(bad) > 0)
    ax.set_yscale("log")
    style.plain_log_axis(ax.yaxis, [3, 5, 10, 30, 100, 300, 1000])
    ax.set_xlabel("backup probability p")
    ax.set_ylabel("mean sojourn time")
    ax.legend(title="backup server", loc="upper left")
    style.titled(ax, "A slow backup server becomes the bottleneck", "unstable = no steady state, value grows with run length")

    ax = axes[2]
    labels = {0.0: "no backup", 0.5: "backup half of the results", 1.0: "systematic backup"}
    for color, (p, g) in zip(style.SERIES, over.groupby("backup_p")):
        ok = g[~g["unstable"]]
        style.sim_points(ax, ok["rho_send"], ok["sojourn_mean"], ok["sojourn_mean_ci"], color, label=labels[p], line=True)
    bad = over[over["unstable"]]
    style.mark_unstable(ax, bad["rho_send"], bad["sojourn_mean"], label=len(bad) > 0)
    ax.set_yscale("log")
    style.plain_log_axis(ax.yaxis, [3, 5, 10, 30, 100, 300, 1000])
    ax.set_xlabel("nominal load of the send server  λ / μ_send")
    ax.set_ylabel("mean sojourn time")
    ax.legend(loc="upper left")
    style.titled(ax, "Backup trades blank pages for delay", "kf = 5; without backup, overload is shed as blank pages")
    style.save(fig, run_dir, "fig_backup")
    if (run_dir / "summary_q2.csv").exists():
        plot_q2(run_dir)


def plot_q2(run_dir: Path) -> None:
    """Q3.1: what the backup changes for the results of the E2 scenarios."""
    q2 = pd.read_csv(run_dir / "summary_q2.csv")
    style.apply()
    fig, axes = plt.subplots(1, 2, figsize=(12.5, 4.6), gridspec_kw={"width_ratios": [1.5, 1]})

    ax = axes[0]
    parts = (
        ("delivered", "delivered at the first attempt", style.BLUE),
        ("p_recovered_exec", "blank page, then recovered by the backup", style.AQUA),
        ("p_unavailable_exec", "blank page, never delivered", style.ORANGE),
    )
    labels, y = [], []
    for i, row in enumerate(q2.itertuples()):
        y.append(i + (i // len(Q2_P)) * 0.6)
        labels.append(f"{row.scenario}  ·  p = {row.backup_p:g}")
    q2 = q2.assign(delivered=1.0 - q2["p_send_refused_exec"])
    left = pd.Series(0.0, index=q2.index)
    for col, label, color in parts:
        ax.barh(y, q2[col], left=left, color=color, height=0.75, label=label)
        left = left + q2[col]
    for yy, row in zip(y, q2.itertuples()):
        ax.text(1.005, yy, f"{100 * row.p_send_refused_exec:.1f}% blank first, {100 * row.p_unavailable_exec:.1f}% lost", va="center", fontsize=8.5, color=style.INK_2)
    ax.set_yticks(y, labels)
    ax.invert_yaxis()
    x0 = max(0.0, (int(10 * q2["delivered"].min()) - 1) / 10)
    ax.set_xlim(x0, 1.0)
    ax.set_xlabel(f"share of finished corrections (axis starts at {x0:g})")
    style.legend_below(ax, ncols=3)
    style.titled(ax, "Backup: blank pages seen vs results lost", "same parameters and seeds as E2 part B (K = 4, λ = 3.2, ks = ∞, kf = 5)")

    ax = axes[1]
    for color, ((rho, label), (_, g)) in zip(style.SERIES, zip(Q2_CASES, q2.groupby("rho_send", sort=True))):
        style.sim_points(ax, g["backup_p"], g["sojourn_mean"], g["sojourn_mean_ci"], color, label=label, line=True)
    ax.set_xlabel("backup probability p")
    ax.set_xticks(list(Q2_P))
    ax.set_ylabel("mean sojourn time (delivered results)")
    ax.legend(loc="upper left")
    style.titled(ax, "The price: delay", "recovered results include their retry delays")
    style.save(fig, run_dir, "fig_backup_q2")
