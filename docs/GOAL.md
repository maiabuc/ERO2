# Project goal

Every issue, experiment and recommendation is judged against this page.

## 1. Validate the theory
Take the queueing models of the course (M/M/1, M/M/1/k, M/M/K, M/M/K → M/M/1 tandem) and check
by simulation that they hold, **only for stable configurations** (ρ < 1 at every stage).
Theory is the reference; the simulation error relative to it is reported for every point.

## 2. Decide whether a change is worth it
A change (buffer size, number of servers K, backup rule, queue organisation) is **worth it** only if,
on per-replication metrics (50 replications, paired seeds when possible):
- it improves at least one client criterion below, without breaking the hard one;
- the effect size **Cohen's d ≥ 0.5** (medium) and its 95 % CI excludes 0;
- the absolute gain is at least 2 percentage points or 0.5 min (ADR-002), reported next to d.

## 3. Client criteria (first-year students), in order
| # | Criterion | Metric | Threshold |
|---|---|---|---|
| 1 | Processed in under 5 min (hard) | p95 of end-to-end sojourn time; QoS = share delivered ≤ 5 min | p95 ≤ 5 min, QoS ≥ 95 % |
| 2 | No blank pages | blank pages / completed corrections; never-delivered after backup | as low as possible, ideally 0 |
| 3 | Clear rejections, as few as possible | refused tags / submitted tags (explicit refusal at entry, never a silent loss) | as low as possible |
| 4 | Answer ideally under 1 min | share delivered ≤ 1 min, median sojourn | as high as possible |

A blank page is worse than an explicit refusal: when a trade-off appears, prefer refusing at entry.

Units: 1 time unit = 1 minute (assumption, no real data). Constants live in `experiments/protocol.py`.
