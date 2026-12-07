"""E1 - Waterfall with infinite queues: K test servers, then one server sending results.

Parts:
A. load sweep for several numbers of servers, against the Jackson-network formulas;
B. demand and servers growing together: where does the bottleneck go?
C. shape of the execution time: how far does the exponential model hold?
D. size of the two queues over time, K = 4 fixed: stable, test servers overloaded,
   send server overloaded. Shows which stage saturates.

Every summary records rho_s = lam / (K mu_exec), rho_f = lam / mu_send and `stable`
(both below 1, ADR-001); formula columns are left empty where the system is unstable.
"""
from __future__ import annotations
from experiments.protocol import jobs_for, n_rep_for

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from qsim import simulate as run_simulation
from qsim import theory
from qsim.bench import ci_summary, flag_unstable, new_run_dir, save_config, save_table, sweep
from qsim.metrics import queue_length
from qsim.scenarios import waterfall

from . import style

NAME = "e1_waterfall"
BASE = {"mu_exec": 1.0, "mu_send": 10.0}
SHAPES = [
    ("det", 0.0, "constant"),
    ("erlang", 0.5, "Erlang, cv 0.5"),
    ("exp", 1.0, "exponential, cv 1"),
    ("lognorm", 2.0, "log-normal, cv 2"),
]
# part D: K = 4 throughout; rho_exec = lam / (K mu_exec), rho_send = lam / mu_send
TRAJ = [
    ("stable", {"lam": 3.2, "mu_send": 10.0}, "stable (ρ_exec 0.8, ρ_send 0.32)"),
    ("exec_overload", {"lam": 4.8, "mu_send": 10.0}, "test servers overloaded (ρ_exec 1.2, ρ_send 0.48)"),
    ("send_overload", {"lam": 3.2, "mu_send": 2.8}, "send server overloaded (ρ_exec 0.8, ρ_send 1.14)"),
]


def _with_stability(summary: pd.DataFrame, servers, mu_send: float) -> pd.DataFrame:
    """Add rho_s, rho_f and stable; blank the formula columns of unstable rows."""
    out = summary.assign(**theory.stability(summary["lam"], BASE["mu_exec"], servers, mu_send))
    theory_cols = [c for c in out.columns if c.startswith("theory_")]
    out.loc[~out["stable"], theory_cols] = np.nan
    return out


def simulate(quick: bool = False, n_rep: int | None = None) -> Path:
    n_rep = n_rep_for(quick, n_rep)
    jobs = jobs_for(quick)
    run_dir = new_run_dir(NAME, quick)
    horizon = lambda p: jobs / p["lam"]

    grid = [{"K": k, "rho_exec": rho, "lam": rho * k} for k in (1, 2, 4, 8) for rho in (0.1, 0.3, 0.5, 0.7, 0.8, 0.9, 0.95)]
    reps_a = sweep("waterfall", BASE, grid, n_rep, horizon, independent_seeds=True)
    load = ci_summary(reps_a, ["K", "rho_exec", "lam"])
    th = [theory.tandem(r.lam, BASE["mu_exec"], int(r.K), BASE["mu_send"]) for r in load.itertuples()]
    for key in ("W", "var_W", "L", "W_exec", "W_send"):
        load[f"theory_{key}"] = [t[key] for t in th]
    load = _with_stability(load, load["K"], BASE["mu_send"])

    grid = [{"K": k, "lam": 0.9 * k} for k in (2, 4, 6, 8, 9, 10, 11, 12)]
    reps_b = sweep("waterfall", BASE, grid, n_rep, horizon)
    scale = ci_summary(reps_b, ["K", "lam"])
    scale["unstable"] = flag_unstable(scale)  # observed: the backlog grows
    scale = _with_stability(scale, scale["K"], BASE["mu_send"])  # predicted

    grid = [
        {"exec_kind": kind, "exec_cv": cv, "shape": label, "rho_exec": rho, "lam": rho * 4}
        for kind, cv, label in SHAPES
        for rho in (0.5, 0.7, 0.8, 0.9, 0.95)
    ]
    reps_c = sweep("waterfall", {**BASE, "K": 4}, grid, n_rep, horizon)
    shape = ci_summary(reps_c, ["exec_kind", "exec_cv", "shape", "rho_exec", "lam"])
    shape["theory_W"] = [theory.tandem(r.lam, 1.0, 4, BASE["mu_send"])["W"] for r in shape.itertuples()]
    shape = _with_stability(shape, 4, BASE["mu_send"])

    traj = []
    for case, params, _ in TRAJ:
        res = run_simulation(waterfall(K=4, mu_exec=BASE["mu_exec"], **params), horizon=500 if quick else 3000, seed=0, drain=False)
        for stage in ("exec", "send"):
            t, n = queue_length(res, stage)
            keep = np.unique(np.linspace(0, len(t) - 1, 1500).astype(int)) if len(t) else []
            traj.append(pd.DataFrame({"case": case, **params, "rho_exec": params["lam"] / 4, "rho_send": params["lam"] / params["mu_send"],
                                      "queue": stage, "t": t[keep], "n_waiting": n[keep]}))

    save_config(run_dir, experiment=NAME, base=BASE, n_rep=n_rep, jobs_per_replication=jobs, quick=quick,
                trajectories={"K": 4, "cases": {c: p for c, p, _ in TRAJ}, "seed": 0})
    reps = pd.concat([reps_a.assign(part="A"), reps_b.assign(part="B"), reps_c.assign(part="C")], ignore_index=True)
    save_table(run_dir, "replications", reps)
    save_table(run_dir, "summary_load", load)
    save_table(run_dir, "summary_scale", scale)
    save_table(run_dir, "summary_shape", shape)
    save_table(run_dir, "trajectories", pd.concat(traj, ignore_index=True))

    gap = ((load["sojourn_mean"] - load["theory_W"]).abs() <= load["sojourn_mean_ci"]).mean()
    print(f"[{NAME}] A: Jackson formula inside the 95% CI of the mean sojourn at {100 * gap:.0f}% of {len(load)} points")
    print(scale[["K", "lam", "util_exec", "util_send", "wait_exec_mean", "wait_send_mean", "sojourn_mean", "unstable"]].round(3).to_string(index=False))
    pivot = shape.assign(ratio=shape["sojourn_mean"] / shape["theory_W"]).pivot(index="shape", columns="rho_exec", values="ratio")
    print(f"[{NAME}] C: mean sojourn / exponential-model formula\n{pivot.round(3).to_string()}")
    return run_dir


def plot(run_dir: Path) -> None:
    load = pd.read_csv(run_dir / "summary_load.csv")
    scale = pd.read_csv(run_dir / "summary_scale.csv")
    shape = pd.read_csv(run_dir / "summary_shape.csv")
    traj = pd.read_csv(run_dir / "trajectories.csv")
    style.apply()

    # mean and variance of the sojourn time against the load
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.6))
    x = np.linspace(0.05, 0.96, 200)
    for color, (k, g) in zip(style.ramp(4), load.groupby("K")):
        th = [theory.tandem(v * k, BASE["mu_exec"], int(k), BASE["mu_send"]) for v in x]
        label = f"K = {int(k)}"
        style.theory_curve(axes[0], x, [t["W"] for t in th], color)
        style.sim_points(axes[0], g["rho_exec"], g["sojourn_mean"], g["sojourn_mean_ci"], color, label=label)
        style.theory_curve(axes[1], x, [t["var_W"] for t in th], color)
        style.sim_points(axes[1], g["rho_exec"], g["sojourn_var"], g["sojourn_var_ci"], color, label=label)
    for ax, ylabel, ticks in ((axes[0], "mean sojourn time", [1, 2, 5, 10, 20]), (axes[1], "variance of the sojourn time", [1, 10, 100, 400])):
        ax.set_yscale("log")
        style.plain_log_axis(ax.yaxis, ticks)
        ax.set_xlabel("load of the test servers  ρ = λ / (K·μ)")
        ax.set_ylabel(ylabel)
        ax.legend()
    style.titled(axes[0], "Waterfall: mean sojourn time", "line = Jackson formula, dots = simulation ± 95% CI")
    style.titled(axes[1], "Waterfall: variance of the sojourn time", "infinite queues; time unit = one mean test-suite run")
    style.save(fig, run_dir, "fig_load")

    fig, axes = plt.subplots(1, 2, figsize=(11, 4.6))

    # where the waiting happens when servers follow the demand
    ax = axes[0]
    stable = scale[~scale["unstable"]]
    for color, stage, label in ((style.BLUE, "exec", "waiting for a test server"), (style.ORANGE, "send", "waiting for the send server")):
        style.sim_points(ax, stable["K"], stable[f"wait_{stage}_mean"], stable[f"wait_{stage}_mean_ci"], color, label=label, line=True)
    if scale["unstable"].any():
        k0 = scale.loc[scale["unstable"], "K"].min()
        ax.axvspan(k0 - 0.5, scale["K"].max() + 1.5, color=style.CRITICAL, alpha=0.08, linewidth=0)
        ax.text(k0 - 0.35, 0.5, f"K ≥ {int(k0)}:\nunstable", transform=ax.get_xaxis_transform(), va="center", color=style.INK_2, fontsize=9)
    ax.set_xlim(scale["K"].min() - 0.6, scale["K"].max() + 1.5)
    ax.set_yscale("log")
    style.plain_log_axis(ax.yaxis, [0.02, 0.1, 0.5, 2, 10])
    ax.set_xlabel("test servers K  (arrival rate λ = 0.9·K)")
    ax.set_ylabel("mean wait")
    ax.legend(loc="upper center")
    style.titled(ax, "More servers move the queue downstream", "test servers kept at 90% load; send capacity 10")

    # how much the exponential assumption matters
    ax = axes[1]
    ax.axhline(1.0, color=style.INK_2, linewidth=1)
    for color, (_, _, label) in zip(style.SERIES, SHAPES):
        g = shape[shape["shape"] == label]
        style.sim_points(ax, g["rho_exec"], g["sojourn_mean"] / g["theory_W"], g["sojourn_mean_ci"] / g["theory_W"], color, label=label, line=True)
    ax.set_xlabel("load of the test servers  ρ")
    ax.set_ylabel("mean sojourn / exponential-model formula")
    ax.legend(title="execution time", loc="upper left")
    style.titled(ax, "Effect of the execution-time shape", "K = 4, same mean execution time; 1 = exponential formula")

    style.save(fig, run_dir, "fig_limits")

    # size of the two queues over time: which stage saturates?
    fig, axes = plt.subplots(1, len(TRAJ), figsize=(15.5, 4.4), sharey=False)
    for ax, (case, _, title) in zip(axes, TRAJ):
        g = traj[traj["case"] == case]
        for color, stage, label in ((style.BLUE, "exec", "execution queue (K = 4 test servers)"), (style.ORANGE, "send", "send queue (1 server)")):
            q = g[g["queue"] == stage]
            ax.step(q["t"], q["n_waiting"], where="post", color=color, linewidth=1.3, label=label)
        ax.set_xlabel("time (mean test-suite runs)")
        ax.set_ylabel("jobs waiting")
        ax.set_ylim(bottom=0)
        style.titled(ax, title, "K = 4, infinite queues, one run")
    axes[0].legend(loc="upper left")
    style.save(fig, run_dir, "fig_queues")
