# ADR-002 — "Worth it" rule: Cohen's d plus a minimum gain (2026-12-07)

**Status:** applied in E3b, E4 and E5; pending team validation. Amends ADR-001 §6.

## Context
With 50 replications of 25,000–150,000 tags, the spread between replications is tiny. Cohen's d is 10–40
for almost every difference (median |d| ≈ 10 in E3b), so "d ≥ 0.5 with CI excluding 0" accepts nearly
every change, including gains no student would notice (K 6 → 7: +1.6 points under 1 min, d ≈ 11).

## Decision
A change is worth it only if, on a client criterion of `docs/GOAL.md`:
1. d ≥ 0.5 and its 95 % CI excludes 0 (paired d_z when variants share seeds);
2. the absolute gain is ≥ 2 percentage points on a share or rate, or ≥ 0.5 min on a time;
3. the hard criterion (p95 ≤ 5 min) is not made worse.

Both verdicts are kept in the result tables (`worth_it` and `worth_it_d_only` / `worth_it_d`).
Exception allowed, stated explicitly: criterion 2 asks for zero blank pages, so removing the last lost
results can be recommended below the minimum gain (E3b systematic backup).

## Consequences
- K = 6 is recommended (with a 1-point minimum the rule would pick K = 7).
- Implementations: `qsim.metrics.cohen_d` (bootstrap CI, E5), `experiments/effect_size.py` (exact CI, E4),
  local helper in E3b. Same signature; to be merged into one helper.
