# Results and decisions — what we chose and why

The single entry point for the defence and the report. Each line links to the run that proves it.
Details: hypotheses in [`MODEL.md`](MODEL.md), iterations in [`ITERATIONS.md`](ITERATIONS.md),
goal in [`GOAL.md`](GOAL.md), decisions in [`adr/`](adr/). Last updated 2026-12-07 (E0–E2 rerun, issue #22).

## 1. Method in four steps

| Step | What we do | Tool |
|---|---|---|
| 1. Model | Name the queue in Kendall notation, state the hypotheses (H1–H10 in `MODEL.md`) | `qsim/scenarios.py` |
| 2. Stability | Check ρ < 1 at every stage before any comparison; unstable configurations get no formula | `qsim.theory.stability` |
| 3. Theory vs simulation | Theory is the reference; 50 replications per point, 95 % Student CI, relative error per point | `qsim.bench.compare_to_theory`, E0–E2 |
| 4. Decision | Compare variants on the client criteria; a change is kept only if it is significant **and** material (§2) | `qsim.metrics.cohen_d`, `experiments/effect_size.py` |

Units: 1 time unit = 1 minute = mean duration of one test run (assumption, no real data).

## 2. Decision rule

Client criteria, in order ([`GOAL.md`](GOAL.md)):

1. **Hard:** p95 of end-to-end time ≤ 5 min, QoS (share delivered ≤ 5 min) ≥ 95 %.
2. No blank pages (results lost after correction).
3. Refusals explicit at entry, as few as possible.
4. Ideally an answer in under 1 min.

A change (buffer, K, backup rule, queue organisation) is **worth it** when, on per-replication metrics:

- **Cohen's d** = (mean_B − mean_A) / pooled SD over the 50 replications is ≥ 0.5, with a 95 % CI excluding 0 (paired d_z when both variants share seeds);
- **and** the absolute gain is ≥ 2 percentage points (shares) or ≥ 0.5 min (times) — see [ADR-002](adr/ADR-002-decision-rule.md).

Why both: with long runs the spread between replications is tiny, so d is 10–40 even for gains a student
would not notice. d proves the gain is real; the minimum gain decides whether it matters.

## 3. Models used

| Question | Model (Kendall) | Exact formula? | How we answer |
|---|---|---|---|
| Course check (TD) | M/M/1, **M/M/1/k** (refusal = π_k, PASTA), M/M/K | Yes | Simulation vs formula (E0) |
| Waterfall, unlimited queues (Q1) | Tandem **M/M/K → M/M/1**, ρ_s = λ/(Kμ_s), ρ_f = λ/μ_f | Yes (Burke + Jackson) | E1 |
| Waterfall, limited queues (Q2) | **M/M/K/(K+k_s) → M/M/1/(1+k_f)** | Stage 1 exact (Erlang loss); stage 2 approximate (its input is not Poisson once stage 1 refuses); tandem: simulation | E2 |
| Number of servers | Same bounded tandem, K = 2…8 | Stage 1 only | E5 |
| Backup (Q3) | Bounded tandem + backup server + re-sending (H6) | No | E3, E3b |
| ING / PREPA (Channels and dams) | Two classes, shared M/M/K, periodic dam or priority | No | E4 |

## 4. Results and choices

| Question | Result | Choice | Proof |
|---|---|---|---|
| Is the theory valid? | 36 of 36 stable values (4 models × ρ 0.1/0.4/0.7/0.9, metrics L, W, π_k) inside the 95 % CI; mean error 0.20 %, worst 0.97 % (tandem, ρ = 0.9: long tail near saturation, inside the CI). 50 × 135,000 tags per point; at equal length 50 replications instead of 30 narrow the CI by 25 % (√(30/50) expected) | **Yes, the models hold** | `results/e0_validation/20261207-200643_9b2d58f/table_theory_vs_sim.csv`, `convergence.csv`, ITERATIONS §12 |
| Buffers (Q2) | ks = 10 keeps p95 at 4.8 min near saturation (6.7 min with ks = 20); kf = 10 keeps blank pages < 0.01 % | **k_s = k_f = 10** | `results/e2_finite_queues/20261207-203434_9b2d58f-dirty`, ITERATIONS §7, §12 |
| Number of servers | K = 4 is the smallest meeting the hard criterion (p95 4.13 min, QoS 97.9 %). 4→5 worth it (p95 −0.72 min, d 31.6); 5→6 worth it (+5.0 pts under 1 min, d 23.3); 6→7 not (+1.6 pts, below the minimum gain) | **K = 6** (K = 7 if load +20 %): p95 3.2 min, 55 % under 1 min, 0.01 % refused | `results/e5_sizing/20261207-153228_3e3ed07`, ITERATIONS §10 |
| Backup | The 5-min target is a capacity problem: no backup rule meets it when the send server is ≥ 70 % busy. Where it is met (send load 0.6), systematic backup with a ~15 s re-send takes lost results from 1.9 % to 0 (d 45) for +0.26 min of p95. At send load 0.95 systematic backup drops QoS from 79 % to 50 % | **Systematic backup, short re-send, only when send load ≤ 0.6**; never at ≥ 0.8 | `results/e3b_backup_5min/20261207-153404_2defe91`, ITERATIONS §11 |
| ING / PREPA | Dams (hold or refuse) and dedicated servers are eliminated. Priority to ING brings ING p95 from 8.7 to 5.0 min at ρ = 0.8; PREPA pays (18 → 25 min) | **Shared FIFO up to ρ 0.6; priority to ING at 0.7–0.8; add servers at 0.9** | `results/e4_channels_dams/20261207-153526_e3ba146`, ITERATIONS §5 bis |

**Recommended system:** bounded Waterfall, 6 test servers, buffers of 10, systematic backup only while the
send server has spare capacity, priority to ING under heavy load.

## 5. Known limits and open decisions

| Item | State | Impact |
|---|---|---|
| Accuracy of E0–E2 | Rerun at 50 × 135,000 tags per point (6.75 M, `JOBS_PER_REP`). M/M/1/k table, stable estimable points: mean error 0.29 % (short 2026-12-07 run 50 × 22,500: 0.96 %; November 30 × 135,000: 0.59 %). Precision follows total tags (CI ∝ 1/√total); 30 → 50 replications at equal length is a modest gain (CI −25 %, mean error 0.37 → 0.29 %) | Closed (issue #22). Remaining error is noise: every value of the theory table is inside its CI; one point is not a convergence measure, the CI half-width is |
| Reference scenario | E5 uses ks = kf = 10 and a fast send server; E3b uses the Q2 scenario (kf = 5, busy send server) | To unify (team decision) |
| QoS denominator | E3b and E4 count refused / never-delivered tags as late; E5 counts delivered only (reports both) | To unify; recommendation: count them as late |
| Fairness ING / PREPA | Populations weighted by tag share; equal weights flip the 0.7–0.8 choice to priority to PREPA | Team decision; show both in the defence |
| Placeholders | λ, run duration, send rate, ING/PREPA ratios are not real figures (MODEL H4, H7) | Results are relative, not a sizing of the real moulinette |
