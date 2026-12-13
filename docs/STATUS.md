# Status: what is done, what is doable, what needs more information

Last updated 2026-12-13 (deck clarity pass: 11 main slides, annexes A1–A8, #7). Sources: the Moodle page of the course (`course/sujet.md`), the
evaluation grid, the slides of the first lecture and the course notebook. The TD sheets,
the videos, the second lecture and the TP have not been seen yet.

## In short

- The simulator, the benchmark harness and the five experiments covering every question of
  the subject are written, tested and run. Results are in `results/`, findings in
  [`ITERATIONS.md`](ITERATIONS.md).
- All results are expressed in **load ratios and run-time units**, with **placeholder**
  values for everything the subject does not give (ratio between populations, speed of the
  send server...). They show how the system behaves; they are not yet recommendations for
  the real moulinette.
- What is missing is mostly outside the code: the field study, real orders of magnitude,
  and a few points of the subject only the teaching staff can settle.

## Done

| Item | Where | State |
|---|---|---|
| Event-driven simulator (several stages, finite queues, populations, priorities, dam, backup with re-sending) | `qsim/engine.py`, `qsim/scenarios.py` | Tested; about 230,000 tags simulated per second per core |
| Exact formulas used as references (M/M/1, M/M/c, M/M/c/K, tandem, two-class single server) | `qsim/theory.py` | Tested |
| Metrics per run and per population | `qsim/metrics.py` | Draft ranking in `MODEL.md` |
| Benchmark harness: replications, sweeps, confidence intervals, one stamped folder per run | `qsim/bench.py`, `results/` | Runs stamped with the git commit |
| E0 validation against the formulas | `experiments/e0_validation.py` | Done |
| E1 Waterfall, infinite queues (subject: Waterfall 1) | `experiments/e1_waterfall.py` | Done |
| E2 Waterfall, finite queues (Waterfall 2) | `experiments/e2_finite_queues.py` | Done |
| E3 Backup, systematic or random (Waterfall 3) | `experiments/e3_backup.py` | Done, under our reading of "back-up" |
| E4 Two populations, dam, alternatives (Channels and dams) | `experiments/e4_channels_dams.py` | v2 done (2026-12-07): 50 paired replications, criteria per population, stability per population |
| Cohen's d comparison and decision matrix for E4 (#10) | `experiments/effect_size.py`, E4 `effects.csv`, `decision_matrix.csv`, `recommendation.csv` | Done: paired d_z with exact CI + minimum practical gain (2 pp / 0.5 min); recommendation per load in `ITERATIONS.md` §5 bis |
| E5 Sizing K: bounded Waterfall, K = 2..8, cost vs QoS, Cohen's d K vs K + 1, λ ± 20 % | `experiments/e5_sizing.py` | Done (2026-12-07): K_min = 4, recommended K = 6 (7 at +20 %) |
| Cohen's d with bootstrap CI | `qsim/metrics.py` (`cohen_d`) | Tested; reusable by the other comparisons |
| E3b Backup against the 5-min target: 13 configurations × 5 scenarios, Cohen's d vs no backup (issue #14) | `experiments/e3b_backup_5min.py` | Done (2026-12-07); recommendation in `ITERATIONS.md` §11 |
| Hypotheses and metric ranking | `MODEL.md` | Draft |
| Questionnaire and interview guide | `SURVEY.md` | Draft, not sent |
| Iteration log | `ITERATIONS.md` | Eleven iterations recorded, plus E4 v2 (§5 bis) |
| Q1 queue sizes over time, Q2 ks × kf grid at fixed K, Q3.1 backup on a Q2 scenario, M/M/1/k check | E1-D, E2-D, E3-C, E0 | Done (2026-11-17) |
| Theory vs simulation v2: 50 replications, stability per configuration, relative error and best replication (issue #12) | E0 `table_theory_vs_sim.csv`, E1, E2 | Done (2026-12-07), entry 9 of `ITERATIONS.md` |
| Defence deck (web, 15 min, 11 slides), reworked for a management audience after the teacher's feedback: slides 1–4 (live model named in Kendall notation with a symbol legend and why 1 time unit = 1 min, M/M/4 → M/M/1, theory vs simulation with 30 vs 50 replications and a labelled error table, Q1 with a reading line under each chart); from slide 5 each result leads with a decision and its effect for students, the technical proof (Kendall model, ρ, n = 50, 95 % CI, Cohen's d + minimum gain) underneath; new "Le besoin" and "Ce que la direction gagne" slides, the latter's notes ending with the one-sentence recommendation (#7). After "Merci", 8 appendix slides shown only if the jury asks (A1 technical summary table, A2 recommendation and 3 next steps for management, A3 method in 4 steps, A4 project timeline from runs and commits, A5 hypotheses H1–H10, A6 findings, A7 statistical method, A8 limits and next steps), outside the slide count, the progress line and the 15-min talk; their numbers come from `DATA` (`DATA.annex` for A3–A8) | `slides/`, data from `slides/build_data.py` | Draft for rehearsal (2026-12-13, PRs `feat/7-deck-comex`, `feat/7-deck-annexes`, `feat/7-deck-clarity`) |
| Report outline | `REPORT_OUTLINE.md` | Outline only |
| Course notebook repaired | `course/simuler-une-file-dattente.ipynb` | Opens in Jupyter |

## Doable now, not done yet

| Item | Why it can start now |
|---|---|
| Send the survey to first-year students and book the interviews | Only needs a form tool and a channel; it has the longest lead time |
| Arrivals that react to the system: re-tag after a refusal, rush before a deadline, limit of tags per student | The engine already re-injects jobs (backup); real behaviour will come from the survey, but the mechanism can be built and explored first |
| Dam variants: other open/closed ratios | Already a parameter (`open_ratio`); the refusing dam is run in E4 v2 (refuses 2/3 of ING tags) |
| Guarded priority to short runs (ageing or a cap on PREPA's wait) | E4 v2 recommends priority to ING at ρ 0.7–0.8, at a cost for PREPA; a guard is the next variant |
| E2/E3 with Cohen's d | Reuse `experiments/effect_size.py` (same signature as the `cohen_d` of PR #17) |
| Buffer settings at fixed K: smallest ks, kf meeting a target (e.g. under 1% of refused tags and of blank pages) | E2 part D already gives the grid; needs a target. K itself is sized in E5 (ADR-001) |
| Rerun E2-D/E3 at the shared reference scenario (open decision) | E5 used ks = kf = 10, μ_send = 10; E3b used the Q2 scenario (kf = 5, busy send server) |
| Report: sections 3 to 9 of the outline | The material is in `MODEL.md`, `ITERATIONS.md` and `results/` |
| Demonstration notebook for the defence | Everything is importable from `qsim` |

## Needs more information

| Missing | Why it matters | Who or what unblocks it | Meanwhile |
|---|---|---|---|
| Real orders of magnitude: tags per hour, duration of a test-suite, number of servers, queue sizes | Turns load ratios into seconds and servers; without them no recommendation can be stated for the real system | Interview with someone running the moulinette; forum | Sweeps in load ratios. Only anchor in the subject: "a few million correction cycles per year" |
| Shape of the execution-time distribution | Near saturation the sojourn time is 0.6 to 2.2 times what the exponential model predicts, depending on the shape (E1) | Same interview; any log of run durations | Four shapes simulated side by side |
| What first-years consider acceptable, and what they do after a refusal or a blank page | Sets the thresholds and the ranking of the metrics; decides whether arrivals can stay independent of the system state (H2) | Survey (`SURVEY.md`) | Draft ranking in `MODEL.md` |
| Real ratio between ING and PREPA (tag frequency, run length) | Every number of E4 depends on it; we use 10 to 1 and 1 to 5. With 1 unit = 1 min, PREPA's p95 cannot go under ~15 min (its run alone), so the 5 min SLA is out of reach for PREPA | Survey, staff | Placeholders, stated in H7 |
| Meaning of "blocage pour un temps tb, puis ouvert pour tb/2, etc." | Periodic gate (our reading) or shrinking intervals; hold or refuse the tags | Forum or first coaching session | H8; the alternative reading is one parameter away |
| Meaning of "back-up" | We assume a saved result is re-sent later; if it is only stored, blank pages remain and only the data is safe | Forum or first coaching session | H6 |
| Hand-in date and report format | The dates on the Moodle page are from previous years (hand-in 10/01/2025, defences in January 2026) | Forum | Plan for a report finished in December; defence in week 4 of 2027 according to the lecture's planning |
| Group size | Page says "binôme" and "quatre à six"; the lecture of 08/10/2026 says 5 or 6 | Probably settled by the lecture; confirm | Assume 5 or 6 |
| Content of the TD sheets, videos, second lecture, TP, formative evaluations | Notation and formulas the staff expect; possibly a reference simulator beyond the notebook | Download as they are released; raw files go in `course/raw/` | Standard queueing theory, checked numerically |

## Questions to post on the forum

1. Is the dam periodic (closed tb, open tb/2, closed tb...)? Are ING tags held or refused while it is closed?
2. Does the back-up allow a result to be sent again later, or only to be stored?
3. Hand-in date and expected format of the report for this year.
4. Can we get orders of magnitude for the real moulinette (servers, run durations, peak load)?
5. Confirmation of the group size (5 or 6).

## Next steps, in order

1. Send the survey and request the interviews (this week: it is the only part that depends on other people).
2. Post the forum questions.
3. Build the re-tag and deadline-rush behaviour, so that survey answers can be plugged in as they arrive.
4. Bring to the first coaching session (week 48): ranked metrics, validated baseline, E1 to E4, survey findings.
5. Rerun everything with real figures, then write the recommendations.
