# ADR-001 — Goal, units, protocol and scope (2026-12-07)

**Status:** accepted (coaching 1 feedback)

## Decisions
1. The project goal and client criteria are those of [`docs/GOAL.md`](../GOAL.md).
2. 1 simulation time unit = 1 minute. Assumption, stated wherever a time is shown.
3. Replications: 50 per point by default (`experiments/protocol.py`), was 30.
4. Theory/simulation comparisons only on stable configurations (ρ_s < 1, ρ_f < 1).
5. Sizing by varying K moves from *Won't have* to *Must have* (coach request). K = 4 stays
   the reference for every other comparison.
6. "Worth it" rule: Cohen's d ≥ 0.5 with CI excluding 0, plus absolute gain, on a client criterion. Minimum gain set in [ADR-002](ADR-002-decision-rule.md).

## Consequences
- Older runs (30 replications, E4 from October) are kept but superseded by v2 runs.
- `ERO2_priorites_et_livrables.md` and `docs/STATUS.md` updated accordingly.
