"""Benchmark harness: replicated runs, parameter sweeps and versioned result folders."""
from __future__ import annotations

import inspect
import itertools
import json
import os
import platform
import subprocess
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

import numpy as np
import pandas as pd
from scipy import stats

from .engine import simulate
from .metrics import summarize
from .scenarios import SCENARIOS

RESULTS = Path(__file__).resolve().parent.parent / "results"


def run_one(task: tuple) -> dict:
    scenario, params, horizon, warmup, seed, point = task
    res = simulate(SCENARIOS[scenario](**params), horizon, seed=seed)
    return {**point, "seed": seed, **summarize(res, warmup)}


def sweep(
    scenario: str,
    base: dict,
    grid: dict[str, list] | list[dict],
    n_rep: int,
    horizon: float | Callable[[dict], float],
    warmup_frac: float = 0.1,
    seed0: int = 0,
    independent_seeds: bool = False,
    workers: int | None = None,
) -> pd.DataFrame:
    """Run `n_rep` independent replications for every point of `grid`.

    `grid` is either {parameter: values} (full cartesian product) or an explicit list of
    points. A point may carry keys that are not parameters of the scenario (a load ratio
    the rates were derived from, for instance): they are kept as labels in the output.
    `horizon` may depend on the point, to simulate a comparable number of jobs everywhere;
    the first `warmup_frac` of each run is discarded.

    By default replication r uses seed `seed0 + r` at every point, so points are compared
    on the same arrival streams (common random numbers): differences between configurations
    are estimated more precisely, but the errors of neighbouring points move together.
    With `independent_seeds` every point gets its own seeds instead, which is what a check
    against a formula needs. Returns one row per (point, replication).
    """
    if isinstance(grid, dict):
        keys = list(grid)
        points = [dict(zip(keys, values)) for values in itertools.product(*grid.values())]
    else:
        points = list(grid)
    accepted = set(inspect.signature(SCENARIOS[scenario]).parameters)
    tasks = []
    for i, point in enumerate(points):
        params = {**base, **{k: v for k, v in point.items() if k in accepted}}
        h = horizon(point) if callable(horizon) else horizon
        first = seed0 + (i * n_rep if independent_seeds else 0)
        tasks += [(scenario, params, h, warmup_frac * h, first + r, point) for r in range(n_rep)]
    workers = workers or os.cpu_count() or 1
    if workers == 1 or len(tasks) == 1:
        rows = [run_one(t) for t in tasks]
    else:
        with ProcessPoolExecutor(workers) as pool:
            rows = list(pool.map(run_one, tasks, chunksize=max(1, len(tasks) // (workers * 8))))
    return pd.DataFrame(rows)


def ci_summary(reps: pd.DataFrame, by: list[str], level: float = 0.95) -> pd.DataFrame:
    """Mean over replications and half-width of the Student confidence interval.

    For each metric `m` the result has columns `m` (mean) and `m_ci` (half-width).
    """
    metrics = [c for c in reps.columns if c not in by and c != "seed"]
    groups = reps.groupby(by, dropna=False, sort=False)
    mean, std, n = groups[metrics].mean(), groups[metrics].std(ddof=1), groups[metrics].count()
    half = stats.t.ppf(0.5 + level / 2.0, (n - 1).clip(lower=1)) * std / np.sqrt(n)
    out = pd.concat([groups.size().rename("n_rep"), mean, half.add_suffix("_ci")], axis=1)
    return out.reset_index()


def git_revision() -> str:
    try:
        root = Path(__file__).resolve().parent.parent
        rev = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"], cwd=root, capture_output=True, text=True, check=True
        ).stdout.strip()
        dirty = subprocess.run(
            # results/ is excluded: each run rewrites its LATEST pointer, which is tracked
            ["git", "status", "--porcelain", "--untracked-files=no", "--", ".", ":!results"],
            cwd=root, capture_output=True, text=True,
        ).stdout
        return rev + ("-dirty" if dirty.strip() else "")
    except (OSError, subprocess.CalledProcessError):
        return "nogit"


def new_run_dir(experiment: str, quick: bool = False) -> Path:
    """results/<experiment>/<UTC timestamp>_<git revision>/, recorded as the latest run.

    Quick runs are smoke tests: they go to results/_quick/ and are not meant to be kept.
    """
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    parent = RESULTS / "_quick" / experiment if quick else RESULTS / experiment
    run_dir = parent / f"{stamp}_{git_revision()}"
    run_dir.mkdir(parents=True, exist_ok=False)
    (parent / "LATEST").write_text(run_dir.name + "\n")
    return run_dir


def latest_run_dir(experiment: str) -> Path:
    return RESULTS / experiment / (RESULTS / experiment / "LATEST").read_text().strip()


def save_config(run_dir: Path, **config) -> None:
    meta = {
        "created_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "git_revision": git_revision(),
        "python": platform.python_version(),
        "numpy": np.__version__,
        "pandas": pd.__version__,
    }
    (run_dir / "config.json").write_text(json.dumps({**meta, **config}, indent=2, default=str) + "\n")


def save_table(run_dir: Path, name: str, df: pd.DataFrame) -> None:
    df.to_csv(run_dir / f"{name}.csv", index=False, float_format="%.6g")


def flag_unstable(summary: pd.DataFrame, tolerance: float = 0.01) -> pd.Series:
    """True where jobs pile up faster than `tolerance` times the arrival rate.

    In that regime the system has no steady state: sojourn times grow with the length of
    the run and their averages only describe that particular horizon.
    """
    return summary["n_sys_growth"] > tolerance * summary["arrival_rate"]


def compare_to_theory(long: pd.DataFrame, by: list[str], level: float = 0.95) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Theory as the reference: relative error of every replication and of every point.

    `long` has one row per (point, metric, replication) with the columns of `by`, `metric`,
    `seed`, `sim`, `theory` and `stable`. Unstable points get no theory (NaN), hence no error.
    Returns the replications with `rel_error` and `best` (the replication closest to the
    formula, one per point and metric), and the table with one row per point and metric:
    theory, sim_mean, sim_ci (Student half-width), rel_error of the mean, n_rep, stable and
    best_rep_seed.
    """
    reps = long.copy()
    reps.loc[~reps["stable"].astype(bool), "theory"] = np.nan
    reps["rel_error"] = (reps["sim"] - reps["theory"]) / reps["theory"]
    keys = [*by, "metric"]
    dist = reps["rel_error"].abs().fillna(np.inf)
    best_idx = dist.groupby([reps[k] for k in keys], dropna=False, sort=False).idxmin()
    reps["best"] = False
    reps.loc[best_idx.to_numpy(), "best"] = True
    reps.loc[reps["theory"].isna(), "best"] = False

    groups = reps.groupby(keys, dropna=False, sort=False)
    table = groups.agg(
        theory=("theory", "first"), sim_mean=("sim", "mean"), sim_std=("sim", "std"),
        n_rep=("sim", "count"), stable=("stable", "all"),
    ).reset_index()
    t = stats.t.ppf(0.5 + level / 2.0, (table["n_rep"] - 1).clip(lower=1))
    table["sim_ci"] = t * table.pop("sim_std") / np.sqrt(table["n_rep"])
    table["rel_error"] = (table["sim_mean"] - table["theory"]) / table["theory"]
    best = reps.loc[reps["best"], [*keys, "seed"]].rename(columns={"seed": "best_rep_seed"})
    table = table.merge(best, on=keys, how="left")  # pandas matches NaN keys (k of an infinite queue)
    table["best_rep_seed"] = table["best_rep_seed"].astype("Int64")
    return reps, table
