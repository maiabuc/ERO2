# Iteration log

One entry per iteration: the question, what was run, what the metrics said, what we decided.
Numbers come from the runs listed in each entry (30 replications of about 150,000 tags per
point, 95% confidence intervals; see `MODEL.md` for the hypotheses and the units).
Everything below uses placeholder parameters: read the behaviours, not the absolute values.

## 0. Which simulator?

**Question.** Can the course notebook carry the project?

**What we did.** Ran its `QS` class on M/M/1 and M/M/1 with a finite queue.

**Result.** It matches the formulas within noise, at about 3,000 agents per second. It
handles one queue only and computes each agent's times in arrival order, so priorities, a
timed gate and several stages do not fit.

**Decision.** Write an event-driven engine (`qsim/engine.py`, about 230,000 tags per second
per core) and keep the notebook's per-agent table as output format
(`qsim.metrics.staff_tops`).

## 1. Can the simulator be trusted? (E0)

Run: `results/e0_validation/20261013-100354_747fbfe`

**What we did.** 165 comparisons with exact formulas: M/M/c (1 to 8 servers, load 0.2 to
0.95), M/M/4 with a finite queue (load 0.7 to 1.5), and two classes on one server under FIFO
and priorities.

**Result.**

- The formula falls inside the 95% interval in 92.7% of the comparisons (95% expected).
- Median relative gap 0.14%; 90% of the gaps are below 1.4%.
- The largest miss (M/M/4 with 2 waiting places at load 1) was 1.7 half-widths. Rerun with
  480 replications: refusal share 0.191614 simulated against 0.191617 exact. Chance, not bias.
- Limit: very rare events. A refusal share around 1 in 10,000 is estimated to within 15% only.

**What went wrong first.** The first version used the same seeds at every point. Whole
groups of points then deviated together, which looked like a bias. Formula checks now use
independent seeds per point; shared seeds are kept for comparing configurations.

**Decision.** The engine is the reference for the rest. Never read a share below about
1 in 10,000 from these runs.

**Added later (M/M/1/k, the queue of the TD).** Run `results/e0_validation/20261117-124600_5bf27d1`,
table `table_mm1k.csv`. Single server, capacity k = 1 to 20, load 0.5 to 1.5. The exact
refusal share falls inside the 95% interval at 34 of the 35 points with enough events;
the miss is 1.21 half-widths away (k = 2, ρ = 0.95: 0.3156 simulated, 0.3164 exact). The
36th point (k = 20, ρ = 0.5, share 5 × 10⁻⁷) has almost no refusals and is flagged as not
estimable; it is also the "largest relative gap" the script prints. Over all 273
comparisons the formula is inside the interval in 94.9% of them.

## 2. Waterfall with infinite queues (E1)

Run: `results/e1_waterfall/20261013-100633_747fbfe` — figures `fig_load.png`, `fig_limits.png`

**What we did.** K test servers then one send server (10 results per time unit). Load
sweep for K = 1, 2, 4, 8; servers growing with demand; four shapes of execution time.

**Result.**

- Mean and variance of the sojourn time follow the Jackson-network formulas (M/M/K then
  M/M/1): inside the interval at 28 points out of 28 for the mean.
- Stability needs both λ < K·μs and λ < μf. Keeping the test servers at 90% load while
  adding servers, the wait for a test server falls from 4.28 (K = 2) to 0.60 (K = 11), but
  the wait for the send server rises from 0.02 to 11.4, and at K = 12 the system has no
  steady state. The best total sojourn is around K = 8 (2.24).
- The exponential model is not neutral. At 95% load, constant execution times give 0.60
  times the formula's sojourn; log-normal times with a coefficient of variation of 2 give
  2.25 times. At 50% load the gap is within 6%.

**Decision.** The single send server is the hard ceiling of the architecture: track
`ρ_send` as closely as `ρ_exec`. Get the real distribution of run durations before quoting
any sojourn time near saturation.

## 3. Finite queues: refused tags and blank pages (E2)

Run: `results/e2_finite_queues/20261013-101013_747fbfe` — figure `fig_finite.png`

**Result.**

- Refused tags follow the exact M/M/K/(K+ks) formula (inside the interval at 31 of the 32
  points with enough events).
- Below saturation every waiting place divides refusals: at 50% load, 9.5% with no queue,
  0.27% with 5 places, 0.009% with 10. Above saturation the queue size does nothing: the
  refusal share tends to 1 − 1/ρ (17% at ρ = 1.2, 50% at ρ = 2).
- Blank pages: with an infinite execution queue the M/M/1/(1+kf) formula is exact (ratio
  0.98 to 1.01). When the execution queue itself refuses tags, its output is more regular
  than a Poisson stream and the formula overestimates blank pages, by a factor 2 at
  kf = 5 and 80% send load (0.79% simulated, 1.70% predicted).
- Heavy demand (λ = 12, send capacity 10, ks = kf = 10): going from 4 to 16 test servers
  takes refusals from 66.7% to 0.3% and blank pages from 0 to 18.6%. The share of delivered
  results levels off around 81% from K = 12 on.

**Decision.** Past the send capacity, extra test servers replace an immediate error message
by a blank page that cost a full run. Size the send stage first. Rank blank pages above
refusals in the metrics (to be confirmed by the survey).

## 4. Backup of the results (E3)

Run: `results/e3_backup/20261013-101540_747fbfe` — figure `fig_backup.png`

Setting: K = 4, λ = 3.6 (90% load), ks = 20, kf = 5, send capacity 4 unless stated.

**Result.**

- Without backup: 9.65% of blank pages, mean sojourn 3.20, variance 3.61, 95th percentile 6.78.
- Systematic backup: no blank page, but mean sojourn 4.68 (+46%), variance 12.87 (3.6 times
  more), 95th percentile 10.75. Each result is re-sent 1.15 times on average.
- Random backup protects less than its probability suggests: with p = 0.5 blank pages only
  fall to 6.95% (not 4.8%), with p = 0.75 to 4.66% (not 2.4%). Re-sent results occupy the
  send queue, so unsaved results are refused more often.
- The backup server is a new stage that can saturate. At 3.4 backups per time unit, below
  the flow of results (3.56), a systematic backup has no steady state; p = 0.75 keeps it
  stable (mean sojourn 4.71).
- Send server overloaded (nominal load 1.1): without backup the overload is shed as about 18%
  of blank pages and the sojourn stays at 3.56; with a systematic backup nothing is lost and
  the backlog grows without bound. At nominal load 1.0 it is already 19.5 on average with a
  variance of 608.

**Decision.** A backup changes losses into delay; it does not add capacity. It is only safe
with margin on the send server. A random backup is a way to cap the load of the backup
stage, at the price of unequal treatment between students. All of this depends on our
reading of "back-up" (H6).

## 5. Two populations, the dam and the alternatives (E4)

Run: `results/e4_channels_dams/20261013-101809_747fbfe` (30 replications, superseded by
§5 bis) — figures `fig_fifo.png`, `fig_dam.png`, `fig_systems.png`

Setting: K = 4; ING tags 10 times more often; a PREPA run is 5 times longer.

**Result.**

- In a shared FIFO queue both populations wait exactly as long (0.753 and 0.753 at 70%
  load). What differs is the sojourn time (1.88 for ING, 5.87 for PREPA) and, in the other
  direction, the slowdown relative to one's own run (3.0 for ING, 1.6 for PREPA; 12.9
  against 4.7 at 90% load). "Who is penalised" depends on the metric.
- The dam never helps ING and helps PREPA very little. At 70% load with tb = 1: ING sojourn
  4.41 instead of 1.88 (+135%), PREPA 5.39 instead of 5.87 (−8%).
- With long blocking times ING can only use the servers a third of the time, so its
  throughput is capped near K/3 runs per time unit. At 70% load (ING needs 1.87 servers)
  the ING backlog grows without bound from tb = 4 on. At 50% load ING sits exactly at the
  cap (1.33) and its sojourn keeps growing with tb (112 at tb = 32).
- Alternatives, against shared FIFO (paired differences, all significant):

  | System | All tags, ρ = 0.5 / 0.7 / 0.9 | ING at ρ = 0.9 | PREPA at ρ = 0.9 |
  |---|---|---|---|
  | Priority to ING (short runs) | −1.4% / −9.2% / −38.7% | −57% | +71% (95th percentile doubled) |
  | Priority to PREPA (long runs) | +1.3% / +7.4% / +24.1% | +36% | −43% |
  | Dedicated channels, 2 + 2 | +38% / +252% / unstable | | |
  | Dedicated channels, 3 + 1 | +51% / +249% / unstable | | |

  At 90% load ING needs 2.4 servers and PREPA 1.2: no split of 4 servers fits both.

**Decision.** If the objective is the mean sojourn over all tags, serve short runs first
(no preemption): it is the best system at every load tested. Its cost falls on PREPA, so it
needs a guard (a cap on PREPA's wait, or ageing) before being recommended. The dam as
described is not recommended. Dedicated channels lose the benefit of sharing servers.

**Open.** Which objective do students actually hold (mean, worst case, fairness)? The real
ratio between the populations. Whether a gate that refuses instead of holding behaves
differently.

### 5 bis. E4 v2: 50 replications, client criteria per population, Cohen's d (#15, #10)

Run: `results/e4_channels_dams/20261207-153526_e3ba146` — tables `summary_systems.csv`,
`effects.csv`, `decision_matrix.csv`, `recommendation.csv`, `stability_by_class.csv`;
figures `fig_criteria.png`, `fig_effects.png` (plus `fig_fifo`, `fig_dam`, `fig_systems`).
Rules used for the analysis: `analysis.json` (rerun with `--plot-only`, no new simulation).

Setting: K = 4, H7 populations, infinite buffers, 1 unit = 1 min, 50 replications of
150,000 tags, 10 % warm-up, loads ρ = 0.5 to 0.9. Replication r uses seed r in every
scenario: all comparisons are **paired** (same arrivals). Scenarios: shared FIFO (base),
dam on ING tb = 1 (hold), the same dam refusing ING tags while closed, priority to ING,
priority to PREPA, dedicated 2 + 2 and 3 + 1; dam tb sweep 0.25 to 32 at ρ = 0.5 and 0.7
kept as raw results.

**Method (#10).**

- Unit of analysis: one replication. Metrics per population (ING, PREPA, all): mean and
  p95 sojourn, share delivered ≤ 5 min and ≤ 1 min **over tags that left the system**
  (a refused tag counts as not delivered, so refusing cannot buy QoS), refusals at entry,
  blank pages.
- Effect size: paired Cohen's d_z = mean(diff) / sd(diff), diff = alternative − FIFO
  signed so that **d_z > 0 = better**; 95 % CI exact from the noncentral t distribution
  (`experiments/effect_size.py`). d_av (mean difference over the mean of the two sds) is
  reported too. Gains in minutes and percentage points with their 95 % paired CI.
- Worth it: d_z ≥ 0.5 with CI excluding 0 **and** a minimum practical gain of 2 pp (share,
  rate) or 0.5 min (time). With 50 long runs, d_z is between 5 and 40 for nearly every
  difference (between-replication sd of a run average is tiny): d alone accepts gains of a
  few seconds. The matrix keeps both verdicts (`worth_it`, `worth_it_d_only`).
- Stability per population: backlog growth over the measured window relative to each
  population's arrival rate, > 1 % = unstable (`stability_by_class.csv`, first 10
  replications, same seeds). The overall check missed PREPA diverging under dedicated 3 + 1
  at ρ = 0.8 (PREPA is 1 tag in 11).
- Decision matrix: (0) stable for both populations; (1) hard: a population meeting the SLA
  under FIFO (p95 ≤ 5 min and QoS ≥ 95 %) still meets it; then score = Σ population weight ×
  Σ criterion weight × value, values share ≤ 5 min, 1 − blank, 1 − refused, share ≤ 1 min.
  Default weights: rank-sum on the GOAL order (0.4, 0.3, 0.2, 0.1) and populations by tag
  share (ING 10/11). Sensitivity: equal and lexicographic criterion weights, equal
  population weights. Candidates: FIFO and the systems worth it.

**Result.**

- **PREPA can never meet the hard criterion** under H7: a PREPA run alone lasts 5 min on
  average, its p95 is 5 ln 20 ≈ 15 min. FIFO PREPA p95: 15.3 to 24.9 min. For PREPA,
  criterion 1 is scored, not eliminatory.
- FIFO meets the ING SLA up to ρ = 0.6 (p95 4.19 min, QoS 97.1 %) and misses it from 0.7
  (p95 5.55, QoS 93.5 %; 0.8: 8.68, 84.4 %; 0.9: 17.9, 61.0 %).
- Priority to ING (short runs), against FIFO:

  | ρ | ING p95 (min) | ING QoS ≤ 5 min | PREPA p95 (min) | PREPA QoS ≤ 5 min |
  |---|---|---|---|---|
  | 0.6 | 4.19 → 3.74 (−0.45, d_z 10.8) | 97.1 → 98.3 % (+1.3 pp) | 15.6 → 16.5 (+0.9, d_z −7.2) | 58.9 → 56.8 % (−2.2 pp) |
  | 0.7 | 5.55 → **4.23** (−1.32, d_z 13.0 [10.5, 15.6]) | 93.5 → **97.3 %** (+3.8 pp, d_z 13.8 [11.1, 16.5]) | 16.3 → 18.7 (+2.5, d_z −11.0) | 55.3 → 51.2 % (−4.1 pp, d_z −19.7) |
  | 0.8 | 8.68 → **4.96** (−3.72, d_z 11.4 [9.1, 13.6]) | 84.4 → **95.1 %** (+10.7 pp, d_z 16.0 [12.8, 19.2]) | 18.0 → 25.1 (+7.1, d_z −10.7) | 48.0 → 41.6 % (−6.4 pp, d_z −21.6) |
  | 0.9 | 17.9 → 5.99 (−11.9, d_z 6.8 [5.4, 8.2]) | 61.0 → 90.6 % (+29.6 pp, d_z 17.7) | 24.9 → 49.4 (+24.4, d_z −7.2) | 32.9 → 25.7 % (−7.2 pp, d_z −21.4) |

- Priority to PREPA mirrors it: at ρ = 0.8 PREPA QoS +11.8 pp, ING QoS −4.6 pp and ING p95
  8.68 → 11.9 min. It is the only alternative "worth it" without a criterion-1 cost
  (ρ = 0.6: PREPA QoS +2.3 pp, ING changes below the practical floor).
- Dam on ING (tb = 1, hold): costs ING at every load (ρ = 0.7: p95 5.55 → 14.0 min, QoS −21.5
  pp, share ≤ 1 min −24.7 pp), helps PREPA a little (QoS +4.7 pp), unstable for ING at 0.9.
  Eliminated at 0.6 (breaks the ING SLA). Not recommended, as in October.
- Dam that refuses: refuses **66.7 % of ING tags** at every load (the gate is closed 2/3 of
  the time). Low p95 for the ING tags that get in, but ING QoS falls to 33 %. Eliminated at
  0.5 and 0.6, last on the score elsewhere.
- Dedicated channels: 2 + 2 breaks the ING SLA from ρ = 0.5 and is unstable for ING from 0.8;
  3 + 1 helps ING (ρ = 0.7: p95 3.89, QoS 98.2 %) but PREPA p95 goes to 45 min at 0.5 and
  214 min at 0.7, unstable for PREPA from 0.8.
- d_z with minimum gain vs d alone: at ρ = 0.5 every alternative except the eliminated ones
  is "worth it" on d alone; none is with the practical floor.

**Decision (recommendation per load range).**

| Load ρ | Recommended | Why | Robust to weights? |
|---|---|---|---|
| ≤ 0.6 | **Keep shared FIFO** | ING SLA met; no alternative gains ≥ 2 pp / 0.5 min | 0.5 yes; 0.6 no: equal population weights pick priority to PREPA |
| 0.7–0.8 | **Priority to ING (short runs), no preemption** | Only rule bringing ING back within the SLA (p95 ≤ 5 min, QoS ≥ 95 %) | No: with equal population weights priority to PREPA wins |
| 0.9 | Priority to ING, **and add servers** | Best rule, yet ING still misses the SLA (p95 5.99, QoS 90.6 %) | Yes |

The cost of priority to ING falls on PREPA (1 tag in 11): +2.5 min of p95 at 0.7, +7.1 at
0.8, and its QoS −4 to −7 pp. Whether that is acceptable is a fairness choice the
tag-weighted score makes implicitly; the ranking flips with equal population weights. A
guard (ageing, or a cap on PREPA's wait) is the natural next variant.

**Open.** Guarded priority (ageing). Real ING/PREPA ratio (H7). Sizing K for ρ ≥ 0.9.
Buffers and backup are not varied here (E2, E3).

## 6. Which stage saturates? Size of the two queues (E1, part D)

Run: `results/e1_waterfall/20261117-123718_3624022` — figure `fig_queues.png`

**Question.** The plan asks to show, with the size of each queue over time, which stage
saturates. The first version only plotted the total number of jobs.

**What we did.** K = 4 fixed, infinite queues, one run of 3,000 time units per case:
stable (λ = 3.2, ρ_exec 0.8, ρ_send 0.32), test servers overloaded (λ = 4.8, ρ_exec 1.2),
send server overloaded (λ = 3.2, μ_send = 2.8, ρ_send 1.14).

**Result.**

- Stable: both queues come back to zero; the execution queue peaks at 29, the send queue at 7.
- Test servers overloaded: the execution queue grows steadily (2,642 jobs at t = 3,000;
  the drift λ − K·μ = 0.8 predicts 2,400) while the send queue stays below 8.
- Send server overloaded: the send queue grows (1,358 at t = 3,000; drift 0.4 predicts
  1,200) while the execution queue behaves as in the stable case.
- Both gaps to the drift are within 1.5 standard deviations of a single run.

**Decision.** The stage whose load exceeds 1 is the only one whose queue grows; the other
one is unaffected. For the oral: one figure, three panels, stability condition on each stage.

## 7. Which buffer to change? ks × kf at fixed K (E2, part D)

Run: `results/e2_finite_queues/20261117-125006_5bf27d1` — figure `fig_buffers.png`,
table `summary_buffers.csv`

**What we did.** K = 4 fixed, ks and kf in {0, 1, 2, 5, 10, 20}, common seeds over the grid,
two cases: test servers near saturation (λ = 3.8, ρ_exec 0.95, ρ_send 0.5) and send server
near saturation (λ = 3.2, ρ_exec 0.8, ρ_send 0.95). Refused tags are counted over tags
submitted; blank pages over finished corrections (see the denominators in `MODEL.md`).

**Result.**

- Refused tags depend on ks only: kf has no effect at all (identical to every digit
  across a row, since a full send queue never blocks a test server). From ks = 0 to 20:
  29.1% → 2.3% in the first case, 22.8% → 0.14% in the second.
- Blank pages fall fast with kf: with ks = 5, from 30.8% (kf = 0) to 0.30% (kf = 5) in the
  first case, from 47.4% to 0.99% (kf = 20) in the second.
- Raising ks **increases** blank pages: the extra tags it accepts are tested and then lost
  at the send queue. Send server near saturation, kf = 20: 0.004% of blank pages with
  ks = 0, 2.5% with ks = 20.

**Decision.** Too many refused tags → raise ks. Too many blank pages → raise kf, and do not
raise ks without checking the send stage. When the send server is near saturation, a
larger ks turns error messages into blank pages that cost a full run.

## 8. Backup on a scenario of Q2 (E3, part C)

Run: `results/e3_backup/20261117-130003_5ff8764` — figure `fig_backup_q2.png`,
table `summary_q2.csv`

**What we did.** Two points of E2 part B with blank pages (K = 4, λ = 3.2, ks infinite,
kf = 5, send load 0.8 and 0.95), rerun with backup probability 0, 0.5 and 1 on the same
seeds. A saved result refused by the send queue is re-sent after an exponential delay of
mean 1 (H6). Each finished correction is classed as delivered at once, blank page then
recovered, or never delivered. About 135,000 finished corrections per replication.

**Result.**

| Send load | Backup p | Blank page seen first | Recovered | Never delivered | Mean sojourn | Variance |
|---|---|---|---|---|---|---|
| 0.8 | 0 | 6.64% | 0 | 6.64% | 2.47 | 2.65 |
| 0.8 | 0.5 | 9.06% | 4.53% | 4.53% | 2.62 | 3.00 |
| 0.8 | 1 | 16.4% | 16.4% | 0 | 3.10 | 5.29 |
| 0.95 | 0 | 12.2% | 0 | 12.2% | 2.75 | 2.85 |
| 0.95 | 0.5 | 18.6% | 9.31% | 9.30% | 3.09 | 3.88 |
| 0.95 | 1 | 57.6% | 57.6% | 0 | 7.90 | 95.5 |

- Without backup the simulation reproduces E2 and the M/M/1/(1+kf) formula (6.64% vs
  6.63%, 12.22% vs 12.18%).
- A systematic backup removes every definitive loss, but more students see a blank page
  first: re-sent results take places in the send queue. At send load 0.95 it goes from
  12% to 58%, and the mean sojourn is multiplied by 2.9 (variance by 34).
- With p = 0.5 half of the blank pages seen are recovered, but more pages are seen, so
  losses only fall from 12.2% to 9.3% at load 0.95 (not to 6.1%).

**Decision.** Report three numbers, not one: blank pages seen, recovered, lost. The backup
protects the result, not the student's first experience, and the cost grows sharply as
the send server approaches saturation.
