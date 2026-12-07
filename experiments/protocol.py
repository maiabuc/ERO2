"""Shared protocol and client goal (ADR-001). Every experiment reads its constants here."""

N_REP = 50                 # replications per point (coaching 1: 50-60)
N_REP_QUICK = 5            # smoke tests only
JOBS_PER_REP = 25_000      # tags per replication in the sweeps (was 150,000 with 30 reps):
                           # 50 x 25,000 keeps E0-E2 under 30 min on 2 cores
JOBS_THEORY = 100_000      # tags per replication for table_theory_vs_sim.csv (16 points, more precision)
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
