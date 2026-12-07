import math

import pytest

from qsim import theory


def test_mm1_textbook_values():
    r = theory.mm1(4.0, 5.0)
    assert r["W"] == pytest.approx(1.0)
    assert r["L"] == pytest.approx(4.0)
    assert r["var_W"] == pytest.approx(1.0)  # the sojourn time is Exp(mu - lam)


def test_mmc_with_one_server_is_mm1():
    assert theory.mmc(0.7, 1.0, 1)["Wq"] == pytest.approx(0.7 / 0.3)


def test_erlang_c_known_value():
    # two servers, offered load 1: P(wait) = 1/3
    assert theory.erlang_c(2, 1.0) == pytest.approx(1.0 / 3.0)


def test_unstable_queue_has_infinite_sojourn():
    assert math.isinf(theory.mmc(5.0, 1.0, 4)["W"])


def test_mmck_tends_to_mmc_with_a_large_buffer():
    finite, infinite = theory.mmck(3.2, 1.0, 4, 400), theory.mmc(3.2, 1.0, 4)
    assert finite["p_block"] < 1e-12
    assert finite["W"] == pytest.approx(infinite["W"])


def test_mmck_without_buffer_is_erlang_b():
    # one server, no waiting place: blocked with probability a / (1 + a)
    assert theory.mmck(2.0, 1.0, 1, 0)["p_block"] == pytest.approx(2.0 / 3.0)


def test_priority_keeps_the_average_wait_of_fifo():
    # conservation law: priorities move the waiting between classes, not its work-weighted total
    classes = [(0.4, 1.0, 2.0), (0.06, 5.0, 50.0)]
    fifo = theory.mg1_fifo(classes)["Wq"]
    prio = theory.mg1_priority(classes)["Wq"]
    weighted = sum(lam * m * w for (lam, m, _), w in zip(classes, prio)) / sum(lam * m for lam, m, _ in classes)
    assert weighted == pytest.approx(fifo)
