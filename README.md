# ERO2 — the moulinette as a queueing system

**Goal and client criteria:** [`docs/GOAL.md`](docs/GOAL.md). Decisions: [`docs/adr/`](docs/adr/).

Simulation study for the SAE "Recherche Opérationnelle 2" (EPITA): model the automatic
correction infrastructure as a queueing system, measure how it behaves, and recommend how
to size and organise it.

Where things stand, what is blocked and why: [`docs/STATUS.md`](docs/STATUS.md).

## Layout

| Path | Content |
|---|---|
| `qsim/` | The simulator: event-driven engine, scenarios, metrics, exact formulas, benchmark harness |
| `experiments/` | One script per experiment (E0 to E4); each simulates, saves tables, draws figures |
| `results/` | Raw results, one folder per run: `config.json`, `replications.csv`, `summary_*.csv`, figures |
| `tests/` | Checks of the engine and of the formulas |
| `docs/` | Status, model hypotheses and metrics, iteration log, survey, report outline |
| `course/` | The subject (`sujet.md`), the evaluation grid, the first lecture's slides, the course notebook |

`course/raw/` (not versioned) is where raw Moodle downloads go: the saved pages contain
personal session data.

## Running it

Requires [uv](https://docs.astral.sh/uv/). From the project folder:

```sh
uv sync                                   # create the environment
uv run pytest                             # 26 checks, about 15 s
uv run python -m experiments.run all --quick   # smoke test of every experiment, under a minute
uv run python -m experiments.run all           # full benchmark, 50 replications per point
uv run python -m experiments.run e4 --plot-only  # redraw the figures of the latest run (E4: also recomputes its analysis tables)
```

A full run writes to `results/<experiment>/<UTC time>_<git revision>/`; quick runs go to
`results/_quick/` and are not meant to be kept. Once the folder is a git repository, each
run is stamped with the commit it was produced from.

## Experiments

| | Question | Subject section |
|---|---|---|
| E0 | Does the simulator reproduce the queues whose behaviour is known exactly? Includes M/M/1/k of the TD (`table_mm1k.csv`) | prerequisite |
| E1 | Waterfall with infinite queues: behaviour against load, size of the two queues over time (`fig_queues`) | Waterfall 1 |
| E2 | Finite queues: refused tags and blank pages; part D crosses ks and kf at fixed K (`fig_buffers`) | Waterfall 2 |
| E3 | Backup of the results, systematic or random; part C reruns E2 scenarios with and without backup (`fig_backup_q2`) | Waterfall 3 |
| E4 | Two populations, the dam on ING, and alternative systems; per-population client criteria, paired Cohen's d against FIFO, decision matrix and recommendation per load (`effects.csv`, `decision_matrix.csv`, `recommendation.csv`) | Channels and dams |

## Using the simulator directly

```python
from qsim import simulate
from qsim.metrics import summarize
from qsim.scenarios import waterfall

result = simulate(waterfall(lam=3.2, K=4, ks=10, kf=5), horizon=20_000, seed=0)
result.tops                             # one row per tag: arrival, service start, departure per stage
summarize(result, warmup=2_000)         # sojourn time, refusal and blank-page shares, loads...
```

`qsim.metrics.staff_tops(result, "exec")` returns one stage with the column names of the
course notebook (`t_arval_queue`, `t_arval_srv`, `t_depart_sys`...).

"Is a change worth it?" (docs/GOAL.md): `experiments/effect_size.py` gives the paired Cohen's
d_z with an exact 95 % CI and the minimum practical gain (2 pp or 0.5 min) used next to it.

Time is counted in mean test-suite runs, not in seconds: see [`docs/MODEL.md`](docs/MODEL.md).
