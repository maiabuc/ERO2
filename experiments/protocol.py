"""Shared protocol and client goal (ADR-001). Every experiment reads its constants here."""

N_REP = 50                 # replications per point (coaching 1: 50-60)
N_REP_QUICK = 5            # smoke tests only
JOBS_PER_REP = 150_000     # tags simulated per replication in E0-E2, table_theory_vs_sim.csv included;
                           # the first 10 % are warm-up, so 135,000 are counted (same length as November).
                           # Precision follows the total tags per point (n_rep x tags), not n_rep alone:
                           # 50 x 25,000 (2026-12-07) was less precise than 30 x 150,000 (issue #22).
JOBS_QUICK = 20_000        # smoke tests only
TIME_UNIT_MIN = 1.0        # 1 simulation time unit = 1 minute (assumption, no real data)

# Client goal, in minutes (see docs/GOAL.md)
SLA_MAX_MIN = 5.0          # hard: p95 of sojourn time <= 5 min
TARGET_MIN = 1.0           # ideal: answer under 1 min (report share <= 1 min)
QOS_MIN_SHARE = 0.95       # share of delivered results within SLA_MAX_MIN

# "Is a change worth it?" (docs/GOAL.md)
COHEN_D_MIN = 0.5          # medium effect at least, on per-replication metrics
                           # and the 95 % CI of d must exclude 0


def n_rep_for(quick: bool, n_rep: int | None = None) -> int:
    return n_rep or (N_REP_QUICK if quick else N_REP)


def jobs_for(quick: bool, full: int = JOBS_PER_REP) -> int:
    return JOBS_QUICK if quick else full
