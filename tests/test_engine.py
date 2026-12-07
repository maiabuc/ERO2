import numpy as np
import pytest

from qsim import Gate, JobClass, Network, Station, det, exp, simulate, theory
from qsim.metrics import staff_tops, summarize
from qsim.scenarios import channels, single, waterfall


def test_deterministic_queue_is_exact():
    # one arrival per time unit, service 0.5: nobody waits
    net = Network((Station("q", 1, det(0.5)),), (JobClass("all", det(1.0), "q"),))
    tops = simulate(net, horizon=100.0).tops
    assert len(tops) == 100
    assert np.allclose(tops["t_depart_sys"] - tops["t_arval_sys"], 0.5)


def test_deterministic_overload_builds_a_fifo_backlog():
    # service 1.5 for one arrival per time unit: the n-th job waits 0.5 * (n - 1)
    net = Network((Station("q", 1, det(1.5)),), (JobClass("all", det(1.0), "q"),))
    tops = simulate(net, horizon=50.0).tops
    wait = tops["q_t_arval_srv"] - tops["q_t_arval_queue"]
    assert np.allclose(wait, 0.5 * np.arange(len(tops)))


def test_same_seed_same_run():
    a = simulate(waterfall(lam=3.0, ks=5, kf=2), 500.0, seed=3).tops
    b = simulate(waterfall(lam=3.0, ks=5, kf=2), 500.0, seed=3).tops
    assert a.equals(b)


def test_arrivals_do_not_depend_on_the_rest_of_the_system():
    # common random numbers: changing the servers must not change who arrives when
    a = simulate(waterfall(lam=3.0, K=2), 500.0, seed=1).tops
    b = simulate(waterfall(lam=3.0, K=8, kf=1), 500.0, seed=1).tops
    assert np.array_equal(a["t_arval_sys"], b["t_arval_sys"])


def test_every_job_has_one_outcome_and_buffers_are_respected():
    res = simulate(waterfall(lam=6.0, K=4, ks=3, kf=1, mu_send=5.0), 2000.0, seed=0)
    tops = res.tops
    assert set(tops["outcome"]) <= {"served", "refused", "blank"}
    assert (tops["outcome"] != "in_system").all()
    # a refused tag never reaches a test server, a blank page never reaches the send server
    assert tops.loc[tops["outcome"] == "refused", "exec_t_arval_srv"].isna().all()
    assert tops.loc[tops["outcome"] == "blank", "send_t_arval_srv"].isna().all()
    # never more than ks = 3 jobs waiting for a test server
    t = tops["exec_t_arval_queue"].to_numpy()
    waiting_at = lambda x: ((tops["exec_t_arval_queue"] <= x) & (tops["exec_t_arval_srv"] > x)).sum()
    assert max(waiting_at(x) for x in t[::50]) <= 3


def test_systematic_backup_removes_blank_pages():
    kwargs = dict(lam=3.6, K=4, mu_send=4.0, ks=20, kf=2)
    without = simulate(waterfall(**kwargs), 3000.0, seed=0).tops
    with_backup = simulate(waterfall(**kwargs, backup_p=1.0), 3000.0, seed=0).tops
    assert (without["outcome"] == "blank").mean() > 0.05
    assert (with_backup["outcome"] == "blank").sum() == 0
    assert with_backup["retries"].sum() > 0


def test_gate_holds_gated_class_only():
    gate = Gate(("ING",), t_closed=10.0, t_open=5.0)
    net = Network(
        (Station("exec", 20, det(0.1), gate=gate),),  # enough servers for the burst released at each opening
        (JobClass("ING", det(1.0), "exec"), JobClass("PREPA", det(1.0), "exec")),
    )
    tops = simulate(net, horizon=60.0).tops
    start = tops["exec_t_arval_srv"]
    ing = tops["cls"] == "ING"
    # the gate is closed on [0, 10), [15, 25), [30, 40)...: no ING run starts in those intervals
    assert ((start[ing] % 15.0) >= 10.0 - 1e-9).all()
    assert np.allclose(start[~ing], tops.loc[~ing, "exec_t_arval_queue"])


def test_priority_serves_the_favoured_class_first():
    res = simulate(channels(lam_ing=0.5, lam_prepa=0.08, K=1, policy="priority_ing"), 20000.0, seed=0)
    m = summarize(res, warmup=1000.0)
    assert m["ING_wait_exec_mean"] < m["PREPA_wait_exec_mean"]


def test_dedicated_channels_keep_classes_apart():
    tops = simulate(channels(lam_ing=1.0, lam_prepa=0.1, K=4, policy="dedicated", k_ing=3), 500.0, seed=0).tops
    assert tops.loc[tops["cls"] == "ING", "exec_prepa_t_arval_queue"].isna().all()
    assert tops.loc[tops["cls"] == "PREPA", "exec_ing_t_arval_queue"].isna().all()


@pytest.mark.parametrize("c,rho", [(1, 0.7), (4, 0.8)])
def test_mmc_matches_the_formula(c, rho):
    lam = rho * c
    runs = [summarize(simulate(single(lam, 1.0, c), 20000.0, seed=s), warmup=2000.0) for s in range(8)]
    sojourn = np.mean([r["sojourn_mean"] for r in runs])
    assert sojourn == pytest.approx(theory.mmc(lam, 1.0, c)["W"], rel=0.03)


def test_finite_queue_matches_the_blocking_formula():
    runs = [summarize(simulate(single(4.0, 1.0, 4, buffer=5), 20000.0, seed=s), warmup=2000.0) for s in range(8)]
    assert np.mean([r["p_refused"] for r in runs]) == pytest.approx(theory.mmck(4.0, 1.0, 4, 5)["p_block"], rel=0.05)


def test_staff_tops_has_the_course_notebook_columns():
    tops = staff_tops(simulate(single(0.5, 1.0, 1, buffer=2), 200.0), "q")
    assert list(tops.columns) == [
        "t_arval_queue", "t_arval_srv", "t_depart_sys", "t_sojourn", "t_waiting", "t_service", "blocked", "waited",
    ]


def test_send_metrics_split_blank_pages_into_recovered_and_lost():
    kwargs = dict(lam=3.2, K=4, mu_send=3.2 / 0.95, kf=5)
    without = summarize(simulate(waterfall(**kwargs), 5000.0, seed=0))
    half = summarize(simulate(waterfall(**kwargs, backup_p=0.5), 5000.0, seed=0))
    # infinite execution queue and full drain: every tag is a finished correction
    assert without["n_executed"] == without["n_jobs"]
    # without backup every blank page seen is final, and the shares match the counts
    assert without["n_recovered"] == 0
    assert without["n_send_refused"] == without["n_unavailable"] == without["n_blank"] > 0
    assert without["p_blank_exec"] == pytest.approx(without["n_blank"] / without["n_executed"])
    # with backup: blank pages seen = recovered + lost, and some are recovered
    assert half["n_recovered"] > 0
    assert half["n_send_refused"] == half["n_recovered"] + half["n_unavailable"]
    assert half["p_unavailable_exec"] < without["p_unavailable_exec"]


def test_rates_over_finished_corrections_exclude_refused_tags():
    m = summarize(simulate(waterfall(lam=6.0, K=4, ks=2, kf=1, mu_send=5.0), 2000.0, seed=0))
    assert m["n_executed"] == m["n_jobs"] - m["n_refused"]
    assert m["p_blank_exec"] > m["p_blank"]


def test_queue_length_counts_waiting_jobs_only():
    from qsim.metrics import queue_length

    # deterministic overload: one arrival per unit, service 1.5, so the queue grows by 1 every 3 units
    net = Network((Station("q", 1, det(1.5)),), (JobClass("all", det(1.0), "q"),))
    res = simulate(net, horizon=30.0, drain=False)
    t, n = queue_length(res, "q")
    assert n.min() >= 0
    assert n[-1] == (res.tops["outcome"] == "in_system").sum() - 1  # all present but the one in service
