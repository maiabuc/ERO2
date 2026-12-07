"""Effect sizes for "is a change worth it?" (docs/GOAL.md, ADR-001), on per-replication metrics.

Unit of analysis: one replication (one simulated run of ~150,000 tags). Tags of a same run
are not independent (they share the queue), so each run is reduced to one number per metric
(mean, p95, share...) and the statistics below work on those numbers.

Design: paired. Replication r of every scenario uses the same seed, hence the same arrivals
(common random numbers). The paired variant of Cohen's d is then

    diff_r = sign * (alt_r - base_r)        sign = +1 if higher is better, -1 if lower is better
    d_z    = mean(diff) / sd(diff)          sd with ddof = 1

so d_z > 0 always means "the alternative is better". `cohen_d(a, b, paired, level)` is the raw
helper, with the signature of `qsim.metrics.cohen_d` proposed in PR #17 (so it can be swapped
later): d = (mean(a) - mean(b)) / s, s = sd of the differences if paired, pooled sd otherwise. Its 95 % CI is exact: t = d_z * sqrt(n)
follows a noncentral t with n - 1 degrees of freedom and noncentrality d_z * sqrt(n); the
bounds are the noncentralities that put t_obs at the 97.5 % and 2.5 % quantiles, divided by
sqrt(n) (Cumming & Finch 2001).

Caveat: d_z measures how consistently the alternative wins on the same arrivals, not how big
the gain is. Common random numbers make sd(diff) small, so d_z can be large for a gain of a
few seconds. That is why the absolute gain is always reported next to it, and why d_av
(mean difference over the average of the two between-replication sds, comparable to an
independent-groups d) is reported too. And since d_z alone accepts almost any systematic
difference with 50 long replications, a change is only called "better" in practice if the
gain also reaches a minimum practical size (MIN_GAIN: 2 percentage points on a share or
rate, 0.5 min on a time). Both verdicts are kept: `verdict` (d only) and `verdict_practical`.
"""
from __future__ import annotations

import numpy as np
from scipy import optimize, stats


def dz_ci(d: float, n: int, level: float = 0.95) -> tuple[float, float]:
    """Exact CI of a paired Cohen's d_z from the noncentral t distribution."""
    if not np.isfinite(d) or n < 3:
        return np.nan, np.nan
    df, t_obs, a = n - 1, d * np.sqrt(n), (1 - level) / 2
    cdf = lambda nc: stats.nct.cdf(t_obs, df, nc)
    span = abs(t_obs) + 10.0 + 2.0 * abs(t_obs) ** 0.5
    try:
        lo = optimize.brentq(lambda nc: cdf(nc) - (1 - a), t_obs - span, t_obs + span)
        hi = optimize.brentq(lambda nc: cdf(nc) - a, t_obs - span, t_obs + span)
    except ValueError:  # extreme t: normal approximation of the standard error
        se = np.sqrt(1 / n + d**2 / (2 * n))
        z = stats.norm.ppf(1 - a)
        return d - z * se, d + z * se
    return lo / np.sqrt(n), hi / np.sqrt(n)


MIN_GAIN = {"pp": 2.0, "min": 0.5}  # minimum practical gain: percentage points, minutes


def cohen_d(a, b, paired: bool = False, level: float = 0.95) -> tuple[float, float, float]:
    """Cohen's d of a against b with its CI: (d, low, high). d > 0 when mean(a) > mean(b).

    paired: d_z = mean(a - b) / sd(a - b), exact noncentral-t CI.
    independent: d = (mean(a) - mean(b)) / pooled sd, noncentral-t CI with n_a + n_b - 2 df.
    """
    a, b = np.asarray(a, float), np.asarray(b, float)
    if paired:
        diff = a - b
        sd = diff.std(ddof=1)
        d = diff.mean() / sd if sd > 0 else np.nan
        return (d, *dz_ci(d, len(diff), level))
    na, nb = len(a), len(b)
    sp = np.sqrt(((na - 1) * a.var(ddof=1) + (nb - 1) * b.var(ddof=1)) / (na + nb - 2))
    d = (a.mean() - b.mean()) / sp if sp > 0 else np.nan
    scale = np.sqrt(na * nb / (na + nb))  # t = d * scale
    lo, hi = dz_ci(d * scale / np.sqrt(na + nb - 1), na + nb - 1, level)  # same root-finding, df = na + nb - 2
    f = np.sqrt(na + nb - 1) / scale
    return d, lo * f, hi * f


def paired_effect(base, alt, higher_is_better: bool, d_min: float = 0.5, level: float = 0.95, min_gain: float = 0.0) -> dict:
    """Paired comparison of one metric: gains, Cohen's d_z with exact CI, d_av, verdict.

    `gain` is signed like d: positive = the alternative is better. `verdict` is "better" if
    d_z >= d_min and its CI excludes 0, "worse" if d_z <= -d_min and its CI excludes 0,
    "same" otherwise. `verdict_practical` also requires |gain| >= `min_gain` (in the units
    of the inputs). Pairs where either value is missing are dropped.
    """
    base, alt = np.asarray(base, float), np.asarray(alt, float)
    keep = np.isfinite(base) & np.isfinite(alt)
    base, alt = base[keep], alt[keep]
    n = len(base)
    sign = 1.0 if higher_is_better else -1.0
    diff = sign * (alt - base)
    out = {"n_pairs": n, "base": np.nan, "alt": np.nan, "gain": np.nan, "gain_ci": np.nan, "gain_rel": np.nan,
           "d_z": np.nan, "d_z_lo": np.nan, "d_z_hi": np.nan, "d_av": np.nan, "verdict": "n/a", "verdict_practical": "n/a"}
    if n < 3:
        return out
    m, sd = diff.mean(), diff.std(ddof=1)
    out.update(base=base.mean(), alt=alt.mean(), gain=m)
    out["gain_ci"] = stats.t.ppf(0.5 + level / 2, n - 1) * sd / np.sqrt(n)
    out["gain_rel"] = m / abs(base.mean()) if base.mean() != 0 else np.nan
    if sd == 0:  # identical on every replication (e.g. both zero)
        out.update(d_z=0.0 if m == 0 else np.sign(m) * np.inf, verdict="same" if m == 0 else ("better" if m > 0 else "worse"))
    else:
        d, lo, hi = cohen_d(diff, np.zeros(n), paired=True, level=level)
        s_av = (base.std(ddof=1) + alt.std(ddof=1)) / 2
        out.update(d_z=d, d_z_lo=lo, d_z_hi=hi, d_av=m / s_av if s_av > 0 else np.nan)
        out["verdict"] = "better" if (d >= d_min and lo > 0) else "worse" if (d <= -d_min and hi < 0) else "same"
    out["verdict_practical"] = out["verdict"] if abs(m) >= min_gain else "same"
    return out
