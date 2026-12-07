"""Metrics computed from the per-job table produced by the simulator."""
from __future__ import annotations

import numpy as np
import pandas as pd

from .engine import SimResult

OUTCOMES = ("served", "refused", "blank", "gated", "in_system")
# delivery deadlines (time units = minutes, ADR-001) reported as `sojourn_le_<x>`:
# share of delivered results whose sojourn is <= x. Same values as experiments/protocol.py.
DEADLINES = (1.0, 5.0)


def _clipped_time(start: np.ndarray, end: np.ndarray, t0: float, t1: float) -> float:
    """Total time spent in [t0, t1] by the intervals [start, end]; open intervals end at t1."""
    start = np.where(np.isnan(start), np.inf, start)
    end = np.where(np.isnan(end), np.inf, end)
    return float(np.clip(np.minimum(end, t1) - np.maximum(start, t0), 0.0, None).sum())


def _ratio(num: int, den: int) -> float:
    return num / den if den else np.nan


def _send_metrics(df: pd.DataFrame, stations: list[str], prefix: str, out: dict) -> None:
    """What happens to finished corrections at the send stage, with the counts behind each rate.

    A finished correction is a job whose test-suite run ended (any `exec*` station). When
    the send queue refuses its result the student sees a blank page. Without backup that
    page is final. With backup, a saved result is re-sent later: it is "recovered" once it
    is delivered after at least one refusal. A result is "unavailable" if it was never
    delivered: unsaved blank page, or saved result still waiting to be re-sent at the end.
    """
    execs = [s for s in stations if s.startswith("exec")]
    if not execs:
        return
    executed = np.zeros(len(df), dtype=bool)
    for s in execs:
        executed |= df[f"{s}_t_depart"].notna().to_numpy()
    served = (df["outcome"] == "served").to_numpy()
    blank = (df["outcome"] == "blank").to_numpy()
    resent = df["retries"].to_numpy() > 0  # saved result refused at least once by the send queue

    counts = {
        "n_executed": int(executed.sum()),
        "n_send_refused": int((executed & (blank | resent)).sum()),  # blank page seen at first
        "n_recovered": int((executed & resent & served).sum()),
        "n_unavailable": int((executed & ~served).sum()),
    }
    out[f"{prefix}n_refused"] = int((df["outcome"] == "refused").sum())
    out[f"{prefix}n_blank"] = int(blank.sum())
    for key, value in counts.items():
        out[f"{prefix}{key}"] = value
    n_exec = counts["n_executed"]
    out[f"{prefix}p_blank_exec"] = _ratio(int((executed & blank).sum()), n_exec)
    out[f"{prefix}p_send_refused_exec"] = _ratio(counts["n_send_refused"], n_exec)
    out[f"{prefix}p_recovered_exec"] = _ratio(counts["n_recovered"], n_exec)
    out[f"{prefix}p_unavailable_exec"] = _ratio(counts["n_unavailable"], n_exec)


def _job_metrics(df: pd.DataFrame, stations: list[str], span: float, prefix: str, out: dict) -> None:
    n = len(df)
    out[f"{prefix}n_jobs"] = n
    out[f"{prefix}arrival_rate"] = n / span
    for label in OUTCOMES:
        out[f"{prefix}p_{label}"] = float((df["outcome"] == label).mean()) if n else np.nan
    _send_metrics(df, stations, prefix, out)

    served = df[df["outcome"] == "served"]
    sojourn = (served["t_depart_sys"] - served["t_arval_sys"]).to_numpy()
    if len(sojourn) > 1:
        out[f"{prefix}sojourn_mean"] = float(sojourn.mean())
        out[f"{prefix}sojourn_var"] = float(sojourn.var(ddof=1))
        p50, p95, p99 = np.percentile(sojourn, [50, 95, 99])
        out[f"{prefix}sojourn_p50"], out[f"{prefix}sojourn_p95"], out[f"{prefix}sojourn_p99"] = p50, p95, p99
        service = sum(
            (served[f"{s}_t_depart"] - served[f"{s}_t_arval_srv"]).fillna(0.0).to_numpy() for s in stations
        )
        out[f"{prefix}slowdown_mean"] = float((sojourn / service).mean())
    else:
        for k in ("sojourn_mean", "sojourn_var", "sojourn_p50", "sojourn_p95", "sojourn_p99", "slowdown_mean"):
            out[f"{prefix}{k}"] = np.nan
    for x in DEADLINES:
        out[f"{prefix}sojourn_le_{x:g}"] = float((sojourn <= x).mean()) if len(sojourn) else np.nan

    for s in stations:
        wait = (df[f"{s}_t_arval_srv"] - df[f"{s}_t_arval_queue"]).dropna()
        out[f"{prefix}wait_{s}_mean"] = float(wait.mean()) if len(wait) else np.nan


def summarize(res: SimResult, warmup: float = 0.0) -> dict[str, float]:
    """Metrics of one run, measured on the window [warmup, horizon].

    Job-based metrics (sojourn time, refusal rates...) cover the jobs that arrive in the
    window. Rates named `p_<outcome>` are over all tags submitted (`n_jobs`); rates ending
    in `_exec` are over finished corrections (`n_executed`). Sojourn times cover delivered
    results only, recovered ones included (their retry delays count). Time-based metrics (utilisation, number in system) are time averages over it.
    `sojourn_le_<x>` is the share of delivered results with sojourn <= x (see DEADLINES):
    `sojourn_le_5` is the QoS of docs/GOAL.md, `sojourn_le_1` the "under 1 min" criterion.
    Per-class variants are prefixed with the class name when there are several classes.
    """
    d = res.tops
    t0, t1 = warmup, res.horizon
    span = t1 - t0
    stations = list(res.stations)
    window = d[d["t_arval_sys"] >= t0]

    out: dict[str, float] = {}
    _job_metrics(window, stations, span, "", out)
    if len(res.classes) > 1:
        for c in res.classes:
            _job_metrics(window[window["cls"] == c], stations, span, f"{c}_", out)

    out["backup_frac"] = float(window["backed_up"].mean()) if len(window) else np.nan
    out["retries_mean"] = float(window["retries"].mean()) if len(window) else np.nan
    out["throughput"] = float((window["outcome"] == "served").sum()) / span

    for s, c in res.stations.items():
        busy = _clipped_time(d[f"{s}_t_arval_srv"].to_numpy(), d[f"{s}_t_depart"].to_numpy(), t0, t1)
        out[f"util_{s}"] = busy / (c * span)

    t_in, t_out = d["t_arval_sys"].to_numpy(), d["t_depart_sys"].to_numpy()
    out["L_sys"] = _clipped_time(t_in, t_out, t0, t1) / span
    t_out_open = np.where(np.isnan(t_out), np.inf, t_out)
    present = lambda t: int(((t_in <= t) & (t_out_open > t)).sum())
    # net accumulation of jobs per unit of time: about 0 when stable, > 0 when the system diverges
    out["n_sys_growth"] = (present(t1) - present(t0)) / span
    return out


def occupancy(res: SimResult) -> tuple[np.ndarray, np.ndarray]:
    """Number of jobs in the system over time, as a step function (times, counts)."""
    d = res.tops
    t_in = d["t_arval_sys"].to_numpy()
    t_out = d["t_depart_sys"].dropna().to_numpy()
    times = np.concatenate([t_in, t_out])
    steps = np.concatenate([np.ones(len(t_in)), -np.ones(len(t_out))])
    order = np.argsort(times, kind="stable")
    return times[order], np.cumsum(steps[order])


def queue_length(res: SimResult, station: str) -> tuple[np.ndarray, np.ndarray]:
    """Jobs waiting at `station` (in service excluded) over time, as a step function.

    A job waits from its arrival at the station to the start of its service. Jobs refused
    on arrival never wait; jobs still waiting at the end of the run count until the end.
    For a saved result re-sent after a refusal, the time between the first refusal and
    the re-sending is counted as waiting too (the result is held, not in the buffer).
    """
    d = res.tops
    t_q = d[f"{station}_t_arval_queue"].to_numpy()
    t_s = d[f"{station}_t_arval_srv"].to_numpy()
    still_there = (d["outcome"] == "in_system").to_numpy()
    came = ~np.isnan(t_q)
    end = np.where(np.isnan(t_s), np.where(still_there, np.inf, np.nan), t_s)
    waited = came & ~np.isnan(end) & (end > t_q)
    t_in, t_out = t_q[waited], end[waited]
    t_out = t_out[np.isfinite(t_out)]
    times = np.concatenate([t_in, t_out])
    steps = np.concatenate([np.ones(len(t_in)), -np.ones(len(t_out))])
    order = np.argsort(times, kind="stable")
    return times[order], np.cumsum(steps[order])


def staff_tops(res: SimResult, station: str) -> pd.DataFrame:
    """One station's records with the column names of the course notebook (after `posttreat`)."""
    d = res.tops
    tops = pd.DataFrame(
        {
            "t_arval_queue": d[f"{station}_t_arval_queue"],
            "t_arval_srv": d[f"{station}_t_arval_srv"],
            "t_depart_sys": d[f"{station}_t_depart"],
        }
    )
    tops["t_sojourn"] = tops["t_depart_sys"] - tops["t_arval_queue"]
    tops["t_waiting"] = tops["t_arval_srv"] - tops["t_arval_queue"]
    tops["t_service"] = tops["t_depart_sys"] - tops["t_arval_srv"]
    tops["blocked"] = tops["t_arval_srv"].isna()
    tops["waited"] = tops["t_waiting"] > 0
    return tops


def cohen_d(
    a, b, paired: bool = False, level: float = 0.95, n_boot: int = 2000, seed: int = 0
) -> tuple[float, float, float]:
    """Cohen's d of `b` against `a`, with a percentile bootstrap confidence interval.

    d = (mean(b) - mean(a)) / s, with s the pooled standard deviation of the two samples
    (one value per replication). Positive d means b is larger. The scale is the same paired
    or not; `paired=True` (same seeds, a[i] and b[i] from replication i) only changes the
    bootstrap, which then resamples replications as pairs and so keeps their correlation.
    Returns (d, low, high). If both samples are constant, d is 0 when the means are equal
    and +-inf otherwise. Used by the "is a change worth it" rule (docs/GOAL.md:
    d >= 0.5 and the CI excludes 0, with the absolute gain reported beside it).
    """
    a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    if paired and len(a) != len(b):
        raise ValueError("paired samples must have the same length")

    def d_of(x: np.ndarray, y: np.ndarray) -> np.ndarray:
        # x, y: (n_samples, n) -> one d per row
        nx, ny = x.shape[1], y.shape[1]
        pooled = ((nx - 1) * x.var(axis=1, ddof=1) + (ny - 1) * y.var(axis=1, ddof=1)) / (nx + ny - 2)
        diff = y.mean(axis=1) - x.mean(axis=1)
        with np.errstate(divide="ignore", invalid="ignore"):
            d = diff / np.sqrt(pooled)  # +-inf or nan where both samples are constant
        return np.where(pooled > 0, d, np.where(diff == 0, 0.0, d))

    d = float(d_of(a[None, :], b[None, :])[0])
    rng = np.random.default_rng(seed)
    ia = rng.integers(0, len(a), size=(n_boot, len(a)))
    ib = ia if paired else rng.integers(0, len(b), size=(n_boot, len(b)))
    boot = d_of(a[ia], b[ib])
    tail = 100 * (1 - level) / 2
    low, high = np.percentile(boot, [tail, 100 - tail])
    return d, float(low), float(high)
