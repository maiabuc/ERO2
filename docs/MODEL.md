# Model: hypotheses and metrics

Everything the simulations assume, in one place. Each hypothesis says where it is used and
what would make us change it. Values marked **placeholder** are not based on real data yet
(see `STATUS.md`).

## Hypotheses

| # | Hypothesis | Status |
|---|---|---|
| H1 | **Time unit** = mean execution time of one standard (ING) test-suite. Every rate is expressed in "runs per server". Results are therefore stated in load ratios, not in seconds. | Convention |
| H2 | **Arrivals** are Poisson with a constant rate, from an unlimited population, and do not react to the state of the system: no re-tag after a failure, no rush before a deadline. | To revise with the survey |
| H3 | **Execution times** are exponential by default. Constant, Erlang and log-normal times are tested in E1-C to measure how much this matters. | Tested |
| H4 | **Sending a result** takes 1/10 of a run on average, exponential, one server (`mu_send = 10`). | Placeholder |
| H5 | **Finite queues**: `ks` and `kf` count waiting places, jobs in service excluded. A job that finds the queue full is lost immediately: error message at the first queue, blank page at the second. | Our reading of the subject |
| H6 | **Backup**: each result is saved with probability `p` (`p = 1`: systematic) by one backup server, placed between execution and sending. A saved result that finds the send queue full is sent again after an exponential delay (mean 1) until it gets in; an unsaved one is a blank page. Backup storage is unlimited. | Our reading; to confirm |
| H7 | **Populations**: ING tags 10 times more often than PREPA; a PREPA run is 5 times longer. | Placeholder |
| H8 | **Dam**: periodic, closed for `tb` then open for `tb/2`, starting closed. While it is closed no ING run can start; ING tags wait in the queue (a variant refuses them instead: `gate_mode="reject"`). Runs already started finish normally. PREPA is never blocked. | Our reading; to confirm |
| H9 | No preemption, no server failure, no timeout on a run, no limit on tags per student. | Simplification |
| H10 | **Statistics**: 50 independent replications per point (`experiments/protocol.py`), 150,000 tags simulated each (`JOBS_PER_REP`, E0–E2 and E5; 135,000 counted after the first 10 % discarded as warm-up), 95 % Student confidence intervals over replications. Precision follows the total number of tags per point (n_rep × tags), not n_rep alone: at equal length, 50 replications instead of 30 narrow the intervals by √(30/50) ≈ 0.77 only (`convergence.csv` of E0, ITERATIONS §12). Earlier runs: 30 × 150,000 before 2026-12-07; 50 × 25,000 (100,000 for `table_theory_vs_sim.csv`) on 2026-12-07, superseded. Formulas are compared only where every stage has ρ < 1 (ADR-001). | Method |

Two seeding schemes are used, on purpose (`independent_seeds` in `qsim.bench.sweep`):

- **Comparing configurations** (dam or no dam, with or without backup...): replication *r*
  uses the same seed at every point, so all configurations face the same arrivals. Their
  differences are estimated more precisely, but the errors of the points move together: a
  whole curve can sit slightly above or below the truth.
- **Checking against a formula**: every point has its own seeds, otherwise "the formula is
  inside the interval at x% of the points" would not mean anything.

## Parameters

| Symbol | In the code | Meaning | Default |
|---|---|---|---|
| λ | `lam` | tags per time unit | swept |
| K | `K` | test servers | 4 |
| μs | `mu_exec` | runs per server per time unit | 1 |
| μf | `mu_send` | results sent per time unit | 10 |
| ks, kf | `ks`, `kf` | waiting places of the two queues | infinite |
| p | `backup_p` | backup probability | 0 |
| μb | `mu_backup` | backups per time unit | 20 |
| tb | `tb` | blocking time of the dam | swept |

Load ratios: `ρ_exec = λ / (K·μs)` and `ρ_send = λ / μf`. With infinite queues the system is
stable only if both are below 1.

## Metrics (draft ranking)

The ranking is ours for now. The survey of first-year students is what should confirm or
reorder it.

| Rank | Metric | Why | Who cares most |
|---|---|---|---|
| 1 | 95th percentile of the sojourn time | A student judges the moulinette on its bad moments, not on its average | Students |
| 2 | Share of blank pages | The run was paid for (servers, a tag out of a limited budget) and nothing comes back | Students, activity designers |
| 3 | Share of refused tags | Costs a retry, but the student is told at once | Students |
| 4 | Fairness between populations: mean slowdown (sojourn / own run time) per population | A short run stuck behind long ones is felt as unfair | Students, designers |
| 5 | Mean and variance of the sojourn time | Standard, comparable with the formulas, asked by the subject | Jury, us |
| 6 | Load of the servers and number of servers | Cost of the infrastructure | Infrastructure team |
| 7 | Growth of the backlog | Tells a stable system from one that only looks fine on a short run | Infrastructure team, us |

All of them are computed by `qsim.metrics.summarize`, per population when there are several.

## Rates and their denominators

Every rate is stored with the count it is computed from (mean per replication in the
`summary_*.csv` files, raw per replication in `replications.csv`).

| Column | Numerator | Denominator |
|---|---|---|
| `p_refused` | tags refused by the execution queue (`n_refused`) | tags submitted (`n_jobs`) |
| `p_blank` | final blank pages (`n_blank`) | tags submitted (`n_jobs`) |
| `p_blank_exec` | final blank pages | finished corrections (`n_executed`) |
| `p_send_refused_exec` | finished corrections whose result was refused at least once by the send queue: the student **sees a blank page first** (`n_send_refused`) | finished corrections |
| `p_recovered_exec` | of those, results delivered later thanks to the backup (`n_recovered`) | finished corrections |
| `p_unavailable_exec` | finished corrections never delivered: unsaved blank page, or saved result still waiting at the end of the run (`n_unavailable`) | finished corrections |

A finished correction is a tag whose test-suite run ended. Without backup,
`n_send_refused = n_recovered + n_unavailable` holds with `n_recovered = 0`; with backup
it holds with both terms possibly non-zero.

**Sojourn time** (`sojourn_mean`, `sojourn_var`, percentiles): computed on delivered results
only, from the tag to the delivery. Recovered results are included, with their retry
delays. Refused tags and blank pages never delivered are excluded: they have no delivery
time, and are counted by the rates above instead.

**Deadline shares** (`sojourn_le_1`, `sojourn_le_5`): share of delivered results whose
sojourn is at most 1 or 5 minutes (1 time unit = 1 min, ADR-001). `sojourn_le_5` is the QoS
of `GOAL.md`. E5 also reports `qos_submitted = sojourn_le_5 × p_served`, where refused tags
and blank pages count as late.

## Is a change worth it? (`qsim.metrics.cohen_d`)

Cohen's d = (mean B − mean A) / pooled standard deviation, one value per replication. The
95 % CI is a percentile bootstrap (2,000 resamples), resampling replications as pairs when
both configurations used the same seeds. With about 150,000 tags per replication the
between-replication spread is tiny, so d is often above 10 for gains nobody would notice:
d ≥ 0.5 is necessary, never sufficient. E5 adds a materiality threshold on the absolute gain
(see `ITERATIONS.md`, section 10).
