"""Run experiments and draw their figures, e.g. `python -m experiments.run all` or `... e0 e2 --quick`."""
from __future__ import annotations

import argparse
import importlib
import time

from qsim.bench import latest_run_dir

EXPERIMENTS = {
    "e0": "e0_validation",
    "e1": "e1_waterfall",
    "e2": "e2_finite_queues",
    "e3": "e3_backup",
    "e3b": "e3b_backup_5min",
    "e4": "e4_channels_dams",
    "e5": "e5_sizing",
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("names", nargs="+", choices=[*EXPERIMENTS, "all"])
    parser.add_argument("--quick", action="store_true", help="few short replications, to check that everything runs")
    parser.add_argument("--reps", type=int, default=None, help="replications per point (default 50, see experiments/protocol.py)")
    parser.add_argument("--plot-only", action="store_true", help="redraw the figures of the latest run")
    args = parser.parse_args()
    names = list(EXPERIMENTS) if "all" in args.names else args.names
    for name in names:
        t0 = time.time()
        module = importlib.import_module(f"experiments.{EXPERIMENTS[name]}")
        if args.plot_only:
            run_dir = latest_run_dir(module.NAME)
        else:
            run_dir = module.simulate(quick=args.quick, n_rep=args.reps)
        module.plot(run_dir)
        print(f"[{name}] done in {time.time() - t0:.0f}s -> {run_dir}\n")


if __name__ == "__main__":
    main()
