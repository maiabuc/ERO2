"""Build slides/core/data.js (window.DATA) from the result folders and the survey.

Every number shown in the deck comes from here. Run from the project folder:

    uv run python slides/build_data.py

The result folders are pinned in RUNS below: change them when a newer run should be shown.
Theory values not stored in a run (M/M/c/K refusal, M/M/1/k blank pages) are computed with
qsim.theory, from the parameters of that run's config.json.
"""
from __future__ import annotations

import json
import math
import re
import subprocess
import sys
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from qsim import theory  # noqa: E402

RUNS = {
    "e0": "results/e0_validation/20261207-200643_9b2d58f",
    "e1": "results/e1_waterfall/20261207-202229_9b2d58f-dirty",
    "e2": "results/e2_finite_queues/20261207-203434_9b2d58f-dirty",
    "e3b": "results/e3b_backup_5min/20261207-153404_2defe91",
    "e4": "results/e4_channels_dams/20261207-153526_e3ba146",
    "e5": "results/e5_sizing/20261207-153228_3e3ed07",
}
SURVEY = "reponse-a-notre-enquete.xlsx"
OUT = ROOT / "slides" / "core" / "data.js"


def run(key: str) -> Path:
    return ROOT / RUNS[key]


def cfg(key: str) -> dict:
    return json.loads((run(key) / "config.json").read_text())


def r(v, n=5):
    """Round for JSON; inf and NaN become null."""
    if v is None:
        return None
    v = float(v)
    if math.isnan(v) or math.isinf(v):
        return None
    return float(f"{v:.{n}g}")


# ---------------------------------------------------------------- E0 theory vs simulation
E0_GOOD, E0_WARN = 0.005, 0.01  # relative error bands of the slide-3 table (0.5 % and 1 %)
def e0() -> dict:
    t = pd.read_csv(run("e0") / "table_theory_vs_sim.csv")
    t = t[t["stable"]]
    rows = [
        {"model": m.model, "K": int(m.K), "k": None if pd.isna(m.k) else int(m.k), "rho": r(m.rho),
         "metric": m.metric, "th": r(m.theory), "sim": r(m.sim_mean), "ci": r(m.sim_ci), "err": r(m.rel_error)}
        for m in t.itertuples()
    ]
    inside = int(((t["sim_mean"] - t["theory"]).abs() <= t["sim_ci"]).sum())
    worst = t.loc[t["rel_error"].abs().idxmax()]
    grid = (t.assign(abs_err=t["rel_error"].abs()).groupby(["model", "rho"], sort=False)["abs_err"].max().reset_index())
    c = cfg("e0")
    return {
        "rows": rows,
        "models": list(dict.fromkeys(t["model"])),
        "rhos": sorted(set(float(x) for x in t["rho"])),
        "maxErr": [{"model": g.model, "rho": r(g.rho), "err": r(g.abs_err)} for g in grid.itertuples()],
        "n": len(t), "inCi": inside,
        "worst": {"model": worst["model"], "rho": r(worst["rho"]), "metric": worst["metric"],
                  "th": r(worst["theory"]), "sim": r(worst["sim_mean"]), "err": r(worst["rel_error"])},
        "reps": int(t["n_rep"].iloc[0]),
        "jobs": int(c["theory_vs_sim"]["jobs_per_replication"]), "muF": c["theory_vs_sim"]["mu_send"],
        "run": Path(RUNS["e0"]).name,
        "conv": e0_convergence(),
        # colour bands of the error table on slide 3: green below "good", amber up to "warn"
        "bands": {"good": E0_GOOD, "warn": E0_WARN},
    }


def e0_convergence() -> list[dict]:
    """30 vs 50 replications at the same run length, on the theory-vs-simulation table (issue #22)."""
    cv = pd.read_csv(run("e0") / "convergence.csv")
    cv = cv[(cv["table"] == "theory_vs_sim") & (cv["run"] == Path(RUNS["e0"]).name)]
    return [{"reps": int(x.n_rep), "tags": int(x.tags_per_rep), "total": int(x.total_tags), "n": int(x.n_points),
             "meanErr": r(x.mean_rel_error), "maxErr": r(x.max_rel_error), "ci": r(x.mean_ci_halfwidth),
             "inCi": r(x.share_theory_in_ci)} for x in cv.itertuples()]


# ---------------------------------------------------------------- E1 Waterfall, infinite queues
def e1() -> dict:
    c = cfg("e1")
    tr = pd.read_csv(run("e1") / "trajectories.csv")
    st = tr[tr["case"] == "stable"]
    horizon = float(math.ceil(st["t"].max() / 100) * 100)
    series = {}
    peak = {}
    for q in ("exec", "send"):
        s = st[st["queue"] == q].sort_values("t")
        peak[q] = int(s["n_waiting"].max())
        # downsample a step function to 300 bins, keeping the maximum of each bin
        bins = pd.cut(s["t"], bins=300, labels=False)
        g = s.groupby(bins).agg(t=("t", "mean"), n=("n_waiting", "max"))
        series[q] = [[r(a, 4), int(b)] for a, b in zip(g["t"], g["n"])]
    first = st.iloc[0]
    load = pd.read_csv(run("e1") / "summary_load.csv")
    k4 = load[(load["K"] == 4) & (load["stable"])]
    curve = [{"rho": r(x.rho_exec), "lam": r(x.lam), "th": r(x.theory_W), "sim": r(x.sojourn_mean),
              "ci": r(x.sojourn_mean_ci), "err": r((x.sojourn_mean - x.theory_W) / x.theory_W), "p95": r(x.sojourn_p95, 4),
              "rhoF": r(x.rho_f)} for x in k4.itertuples()]
    # theory curve from the formula, for the drawing (same parameters as the run)
    mu_s, mu_f = c["base"]["mu_exec"], c["base"]["mu_send"]
    dense = [[r(rho, 4), r(theory.tandem(rho * 4 * mu_s, mu_s, 4, mu_f)["W"], 5)]
             for rho in [i / 100 for i in range(5, 97)]]
    inside = int(((k4["sojourn_mean"] - k4["theory_W"]).abs() <= k4["sojourn_mean_ci"]).sum())
    return {
        "K": 4, "muS": mu_s, "muF": mu_f,
        "traj": {"lam": r(first["lam"]), "muSend": r(first["mu_send"]), "rhoExec": r(first["rho_exec"]),
                 "rhoSend": r(first["rho_send"]), "horizon": horizon, "series": series, "peak": peak},
        "load": curve, "dense": dense, "inCi": inside, "n": len(k4),
        "reps": int(c["n_rep"]), "jobs": int(c["jobs_per_replication"]),
        "run": Path(RUNS["e1"]).name,
    }


# ---------------------------------------------------------------- E2 buffers ks x kf
E2_HEAT_MAX = 0.5  # share at which a heatmap cell of slide 6 reaches the full red
def e2() -> dict:
    c = cfg("e2")
    b = pd.read_csv(run("e2") / "summary_buffers.csv")
    cases = {}
    for case, d in b.groupby("case"):
        lam = float(d["lam"].iloc[0])
        cases[case] = {
            "lam": r(lam), "muSend": r(d["mu_send"].iloc[0], 4), "rhoExec": r(d["rho_s"].iloc[0]),
            "rhoSend": r(d["rho_f"].iloc[0]), "stable": bool(d["stable"].all()),
            "grid": [[int(x.ks), int(x.kf), r(x.p_refused), r(x.p_blank_exec), r(x.sojourn_p95, 4)] for x in d.itertuples()],
        }
    ks = sorted(set(int(v) for v in b["ks"]))
    kf = sorted(set(int(v) for v in b["kf"]))
    # theory: refusals depend on ks only, the first stage is an M/M/K/(K+ks)
    for case, d in cases.items():
        d["thRefused"] = {str(k): r(theory.mmck(d["lam"], c["mu_exec"], c["K"], k)["p_block"]) for k in ks}
    # retained buffers (ks = kf = 10, E5) and the widest ks, with their 95 % CI, for the proof line
    keep = {}
    for case, d in b.groupby("case"):
        keep[case] = {}
        for k in (10, max(ks)):
            x = d[(d["ks"] == k) & (d["kf"] == 10)].iloc[0]
            keep[case][str(k)] = {"p95": r(x.sojourn_p95, 4), "p95Ci": r(x.sojourn_p95_ci), "refused": r(x.p_refused),
                                  "refusedCi": r(x.p_refused_ci), "blank": r(x.p_blank_exec), "blankCi": r(x.p_blank_exec_ci)}
    return {"ks": ks, "kf": kf, "K": c["K"], "muS": c["mu_exec"], "cases": cases, "keep": keep,
            "heatMax": E2_HEAT_MAX,
            "reps": int(c["n_rep"]), "jobs": int(c["jobs_per_replication"]), "run": Path(RUNS["e2"]).name}


# ---------------------------------------------------------------- E5 sizing K
def e5() -> dict:
    c = cfg("e5")
    s = pd.read_csv(run("e5") / "summary_sizing.csv")
    e = pd.read_csv(run("e5") / "effects_sizing.csv")
    dec = pd.read_csv(run("e5") / "decision_sizing.csv")
    cases = {}
    for case, d in s.groupby("case", sort=False):
        cases[case] = [{
            "K": int(x.K), "rho": r(x.rho_exec), "rhoSend": r(x.rho_send), "hard": bool(x.meets_hard),
            "qos": r(x.qos), "qosCi": r(x.qos_ci), "p95": r(x.sojourn_p95, 4), "p95Ci": r(x.sojourn_p95_ci),
            "le1": r(x.sojourn_le_1), "le1Ci": r(x.sojourn_le_1_ci), "p50": r(x.sojourn_p50, 4),
            "refused": r(x.p_refused), "blank": r(x.p_blank_exec), "util": r(x.util_exec), "cost": r(x.cost),
        } for x in d.itertuples()]
    steps = []
    ref = e[e["case"] == "reference"]
    for k, d in ref.groupby("K"):
        crit = {x.criterion: {"gain": r(x.gain), "unit": x.gain_unit, "d": r(x.d, 4), "lo": r(x.d_low, 4),
                              "hi": r(x.d_high, 4), "worth": bool(x.worth_it)} for x in d.itertuples()}
        steps.append({"K": int(k), "next": int(d["K_next"].iloc[0]), "worth": bool(d["worth_it"].any()), "crit": crit})
    decisions = [{"case": x.case, "lam": r(x.lam), "Kmin": int(x.K_min), "Krec": int(x.K_recommended)} for x in dec.itertuples()]
    return {
        "lamRef": c["lam_ref"], "ks": c["buffers"]["ks"], "kf": c["buffers"]["kf"], "muS": c["mu_exec"],
        "muF": c["mu_send"], "minGain": c["min_gain"], "dMin": c["cohen_d_min"], "sla": c["sla_max_min"],
        "qosMin": c["qos_min_share"], "cases": cases, "steps": steps, "decisions": decisions,
        "reps": int(c["n_rep"]), "jobs": int(c["jobs_per_replication"]), "run": Path(RUNS["e5"]).name,
    }


# ---------------------------------------------------------------- E3b backup vs 5 min
def e3b() -> dict:
    c = cfg("e3b")
    s = pd.read_csv(run("e3b") / "summary.csv")
    cmp_ = pd.read_csv(run("e3b") / "comparison.csv")

    def row(x):
        return {"config": x.config, "p": r(x.backup_p), "delay": r(x.retry_mean), "qos": r(x.qos5_exec),
                "qosCi": r(x.qos5_exec_ci), "lost": r(x.p_unavailable_exec), "seen": r(x.p_send_refused_exec),
                "p95d": r(x.sojourn_p95, 4), "p95": r(x.p95_exec, 4), "le1": r(x.qos1_exec),
                "meets": bool(x.meets_sla), "worth": bool(x.worth_it), "worthD": bool(x.worth_it_d)}

    scen = []
    for name, lam, rho_send in c["scenarios"]:
        d = s[s["scenario"] == name]
        base = d[d["config"] == "no backup"].iloc[0]
        sysq = d[(d["backup_p"] == 1) & (d["retry_mean"] == 0.25)].iloc[0]
        worth = d[d["worth_it"] & (d["retry_mean"] == 0.25)]
        best = worth.sort_values("p_unavailable_exec").iloc[0] if len(worth) else None
        cc = cmp_[(cmp_["scenario"] == name) & (cmp_["config"] == sysq["config"])]
        eff = {x.metric: {"d": r(x.d, 4), "lo": r(x.d_lo, 4), "hi": r(x.d_hi, 4), "gain": r(x.gain)} for x in cc.itertuples()}
        K = c["base"]["K"]
        kf = c["base"]["kf"]
        scen.append({
            "name": name, "lam": r(lam), "rhoSend": r(rho_send), "rhoExec": r(lam / (K * c["base"]["mu_exec"])),
            # without backup a result is lost when the send queue is full: M/M/1/(1 + kf), Poisson input by Burke
            "thLost": r(theory.mmck(lam, lam / rho_send, 1, kf)["p_block"]),
            "none": row(base), "sys": row(sysq), "best": row(best) if best is not None else None,
            "sysEff": eff, "anyMeets": bool(d["meets_sla"].any()), "nMeets": int(d["meets_sla"].sum()), "nConfig": len(d),
        })
    ok = [x["rhoSend"] for x in scen if x["sys"]["meets"]]
    harm = [x["rhoSend"] for x in scen if x["sys"]["qos"] < x["none"]["qos"]]
    return {"sysOkMax": max(ok) if ok else None, "sysHarmMin": min(harm) if harm else None,
            "K": c["base"]["K"], "kf": c["base"]["kf"], "muBackup": c["base"]["mu_backup"], "scenarios": scen,
            "reps": int(c["n_rep"]), "jobs": int(c["jobs"]), "run": Path(RUNS["e3b"]).name}


# ---------------------------------------------------------------- E4 ING / PREPA
def e4() -> dict:
    c = cfg("e4")
    e = pd.read_csv(run("e4") / "effects.csv")
    rec = pd.read_csv(run("e4") / "recommendation.csv")
    a = json.loads((run("e4") / "analysis.json").read_text())
    rows = []
    for rho in sorted(e["rho"].unique()):
        d = e[e["rho"] == rho]
        out = {"rho": r(rho)}
        for sysname in ("priority_ing", "priority_prepa"):
            for pop in ("ING", "PREPA"):
                for m in ("sojourn_p95", "share_le5", "share_le1"):
                    x = d[(d["system"] == sysname) & (d["population"] == pop) & (d["metric"] == m)]
                    if not len(x):
                        continue
                    x = x.iloc[0]
                    out.setdefault("fifo", {}).setdefault(pop, {})[m] = r(x["base"], 4)
                    out.setdefault(sysname, {}).setdefault(pop, {})[m] = {
                        "v": r(x["alt"], 4), "gain": r(x["gain"], 4), "d": r(x["d_z"], 3), "lo": r(x["d_z_lo"], 3),
                        "hi": r(x["d_z_hi"], 3), "verdict": x["verdict_practical"]}
        rr = rec[rec["rho"] == rho].iloc[0]
        winners = dict(w.split(": ") for w in rr["winner_by_weighting"].split("; "))
        out["rec"] = {"system": rr["recommended"], "label": rr["label"], "robust": bool(rr["robust"]),
                      "equalPop": winners.get("rank-sum_equal")}
        rows.append(out)
    return {"K": c["base"]["K"], "muIng": c["base"]["mu_ing"], "muPrepa": c["base"]["mu_prepa"],
            "muF": c["base"]["mu_send"], "ratio": c["arrival_ratio"], "jobs": int(c["jobs_per_replication"]), "rows": rows, "minGain": a["min_practical_gain"], "dMin": a["cohen_d_min"],
            "weights": a["criterion_weights"]["rank-sum"], "popWeights": a["pop_weights"]["tag-share"],
            "reps": int(c.get("n_rep", 50)), "run": Path(RUNS["e4"]).name}


# ---------------------------------------------------------------- survey (xlsx read with the standard library)
def read_xlsx(path: Path) -> list[list[str]]:
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", ns):
                shared.append("".join(t.text or "" for t in si.iter("{%s}t" % ns["m"])))
        sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = []
    for row in sheet.find("m:sheetData", ns).findall("m:row", ns):
        cells = {}
        for cell in row.findall("m:c", ns):
            ref = cell.get("r")
            col = 0
            for ch in ref:
                if ch.isalpha():
                    col = col * 26 + ord(ch.upper()) - 64
            v = cell.find("m:v", ns)
            is_ = cell.find("m:is", ns)
            if cell.get("t") == "s" and v is not None:
                val = shared[int(v.text)]
            elif is_ is not None:
                val = "".join(t.text or "" for t in is_.iter("{%s}t" % ns["m"]))
            else:
                val = v.text if v is not None else ""
            cells[col - 1] = val
        rows.append([cells.get(i, "") for i in range(max(cells) + 1)] if cells else [])
    return rows


def survey() -> dict:
    rows = read_xlsx(ROOT / SURVEY)
    head, body = rows[0], [x + [""] * (len(rows[0]) - len(x)) for x in rows[1:] if any(x)]

    def col(start: str) -> list[str]:
        i = next(k for k, h in enumerate(head) if h.strip().startswith(start))
        return [x[i].strip() for x in body if x[i].strip()]

    def counts(start: str) -> tuple[list, int]:
        v = col(start)
        return [[k, n] for k, n in Counter(v).most_common()], len(v)

    out = {"n": len(body)}
    for key, start in [("cursus", "Dans quel cursus"), ("acceptable", "Hors de la dernière heure"),
                       ("improve", "Si une seule amélioration"), ("overload", "Quand la demande dépasse"),
                       ("resend", "Si aucun résultat"), ("rule", "À nombre de serveurs"), ("info", "Pendant l’attente")]:
        out[key], out[key + "N"] = counts(start)
    starts = [float(v) for v in col("Heure de début")]  # Excel serial days
    day = lambda v: (pd.Timestamp("1899-12-30") + pd.Timedelta(days=v)).strftime("%Y-%m-%d")
    out["dates"] = [day(min(starts)), day(max(starts))]
    tags = [float(v) for v in col("Pendant ta dernière séance")]
    out["tagsMedian"] = r(float(pd.Series(tags).median()))
    return out


# ---------------------------------------------------------------- annexes (A3-A8)
# Commits that mark the project's steps on the timeline of annex A4 (git log of main).
COMMITS = {
    "import": "944ec36",   # TD base imported (simulator qsim, E0-E4) and coaching-1 deck
    "adr001": "88408db",   # ADR-001: goal, units, 50 replications, sizing K in scope
    "adr002": "f86c87f",   # docs/RESULTS.md and ADR-002 (d + minimum gain)
    "rerun": "2086bd0",    # E0-E2 rerun at 50 x 150,000 tags, convergence 30 vs 50
    "deck": "c3e1f40",     # deck reworked for a management audience
}


def commit_date(rev: str) -> str | None:
    try:
        out = subprocess.run(["git", "show", "-s", "--format=%ad", "--date=short", rev], cwd=ROOT,
                             capture_output=True, text=True, check=True)
        return out.stdout.strip() or None
    except (OSError, subprocess.CalledProcessError):
        return None


def annex() -> dict:
    """Numbers of the appendix slides that are not already in the experiment blocks."""
    # every stamped run folder (UTC time and git revision in its name), for the timeline
    runs = []
    for d in sorted((ROOT / "results").glob("*/*")):
        m = re.match(r"(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})\d{2}_(.+)$", d.name)
        if d.is_dir() and not d.parent.name.startswith("_") and m:
            runs.append({"exp": d.parent.name.split("_")[0].upper(), "date": f"{m[1]}-{m[2]}-{m[3]}",
                         "time": f"{m[4]}:{m[5]}", "rev": m[6]})
    # Cohen's d over every comparison of E3b (ADR-002: median |d| about 10)
    cmp_ = pd.read_csv(run("e3b") / "comparison.csv")
    # E1-C: sojourn of each execution-time shape over the exponential formula, per load
    sh = pd.read_csv(run("e1") / "summary_shape.csv")
    shapes = [{"shape": x.shape, "rho": r(x.rho_exec), "ratio": r(x.sojourn_mean / x.theory_W, 3)} for x in sh.itertuples()]
    # E4: the dam that refuses, share of ING tags refused at entry (every load)
    sy = pd.read_csv(run("e4") / "summary_systems.csv")
    rej = sy[sy["system"] == "dam_reject"]["ING_p_refused_entry"]
    # E0: convergence on the M/M/1/k table, November, short 2026-12-07 run and rerun
    cv = pd.read_csv(run("e0") / "convergence.csv")
    mm1k = [{"run": x.run, "reps": int(x.n_rep), "tags": int(x.tags_per_rep), "total": int(x.total_tags),
             "n": int(x.n_points), "meanErr": r(x.mean_rel_error), "maxErr": r(x.max_rel_error),
             "ci": r(x.mean_ci_halfwidth), "inCi": r(x.share_theory_in_ci)} for x in cv[cv["table"] == "mm1k"].itertuples()]
    import inspect
    from experiments import protocol as pr
    from qsim import bench, metrics
    default = lambda f, k: inspect.signature(f).parameters[k].default
    return {
        "runs": runs,
        "commits": {k: {"rev": v, "date": commit_date(v)} for k, v in COMMITS.items()},
        "e3bMedianAbsD": r(cmp_["d"].abs().median(), 3), "e3bNComp": len(cmp_),
        "shapes": shapes,
        "damRejectIng": {"min": r(rej.min(), 4), "max": r(rej.max(), 4)},
        "mm1kConv": mm1k,
        "jobsPerRep": pr.JOBS_PER_REP, "warmup": default(bench.sweep, "warmup_frac"),
        "nBoot": default(metrics.cohen_d, "n_boot"),
    }


def goal() -> dict:
    """Client goal and decision thresholds (experiments/protocol.py, docs/GOAL.md, ADR-002)."""
    from experiments import protocol as pr
    g = cfg("e5")
    return {"sla": pr.SLA_MAX_MIN, "target": pr.TARGET_MIN, "qosMin": pr.QOS_MIN_SHARE, "dMin": pr.COHEN_D_MIN,
            "unitMin": pr.TIME_UNIT_MIN, "minGain": g["min_gain"], "reps": pr.N_REP}


def main() -> None:
    data = {
        "meta": {"unitMin": 1, "ci": 0.95, "reps": 50, "runs": RUNS}, "goal": goal(),
        "e0": e0(), "e1": e1(), "e2": e2(), "e5": e5(), "e3b": e3b(), "e4": e4(), "survey": survey(),
        "annex": annex(),
    }
    # extra theory points for the summary table (formula from qsim.theory, parameters of the runs)
    e5c = cfg("e5")
    k6 = next(x for x in data["e5"]["cases"]["reference"] if x["K"] == 6)
    data["e5"]["thRefusedK6"] = r(theory.mmck(e5c["lam_ref"], e5c["mu_exec"], 6, e5c["buffers"]["ks"])["p_block"])
    data["e5"]["thRefusedK4"] = r(theory.mmck(e5c["lam_ref"], e5c["mu_exec"], 4, e5c["buffers"]["ks"])["p_block"])
    assert k6["K"] == 6
    js = ("/* Every number shown in the deck. Generated by slides/build_data.py from the runs listed in\n"
          "   DATA.meta.runs and reponse-a-notre-enquete.xlsx. Do not edit by hand. */\n"
          "window.DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    OUT.write_text(js, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(js) // 1024} KB)")


if __name__ == "__main__":
    main()
