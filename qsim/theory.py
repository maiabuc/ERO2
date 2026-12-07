"""Closed-form results for the simple Markovian queues the simulator is validated against.

Notation: `lam` arrival rate, `mu` service rate of one server, `c` servers, `buffer`
waiting places (jobs in service excluded). W is the sojourn time, Wq the waiting time,
L the mean number of jobs in the system.
"""
from __future__ import annotations

import math

INF = math.inf


def stability(lam, mu_exec: float, servers=1, mu_send: float | None = None) -> dict:
    """Load of each stage and whether every stage is below 1 (ADR-001).

    rho_s = lam / (servers mu_exec), rho_f = lam / mu_send (NaN without a send stage).
    Works on scalars and on pandas Series alike. With infinite queues `stable` is the
    existence of a steady state; a finite queue always has one, so for M/M/c/K `stable`
    only records the ADR-001 scope (formula comparisons are reported for rho < 1).
    """
    rho_s = lam / (servers * mu_exec)
    if mu_send is None:
        return {"rho_s": rho_s, "rho_f": rho_s * math.nan, "stable": rho_s < 1.0}
    rho_f = lam / mu_send
    return {"rho_s": rho_s, "rho_f": rho_f, "stable": (rho_s < 1.0) & (rho_f < 1.0)}


def mm1(lam: float, mu: float) -> dict[str, float]:
    return mmc(lam, mu, 1)


def erlang_c(c: int, a: float) -> float:
    """Probability that an arriving job has to wait in M/M/c with offered load a = lam / mu."""
    if a >= c:
        return 1.0
    b = 1.0  # Erlang B, by the usual recursion on the number of servers
    for n in range(1, c + 1):
        b = a * b / (n + a * b)
    rho = a / c
    return b / (1.0 - rho * (1.0 - b))


def mmc(lam: float, mu: float, c: int) -> dict[str, float]:
    rho = lam / (c * mu)
    if rho >= 1.0:
        return {"rho": rho, "p_wait": 1.0, "Wq": INF, "W": INF, "L": INF, "var_W": INF}
    pw = erlang_c(c, lam / mu)
    theta = c * mu - lam  # rate of the exponential wait, given that the job waits
    wq = pw / theta
    # the wait is 0 with probability 1 - pw and Exp(theta) otherwise; service is independent
    var_wq = pw * (2.0 - pw) / theta**2
    w = wq + 1.0 / mu
    return {"rho": rho, "p_wait": pw, "Wq": wq, "W": w, "L": lam * w, "var_W": var_wq + 1.0 / mu**2}


def mmck(lam: float, mu: float, c: int, buffer: int) -> dict[str, float]:
    """M/M/c with `buffer` waiting places: arrivals that find the system full are lost."""
    a = lam / mu
    cap = c + buffer
    terms = [1.0]
    for n in range(1, cap + 1):
        terms.append(terms[-1] * a / min(n, c))
    total = sum(terms)
    p = [t / total for t in terms]
    p_block = p[cap]
    lam_eff = lam * (1.0 - p_block)
    mean_n = sum(n * pn for n, pn in enumerate(p))
    mean_q = sum((n - c) * pn for n, pn in enumerate(p) if n > c)
    return {
        "rho": lam / (c * mu),
        "p_block": p_block,
        "lam_eff": lam_eff,
        "util": lam_eff / (c * mu),
        "L": mean_n,
        "W": mean_n / lam_eff,
        "Wq": mean_q / lam_eff,
    }


def tandem(lam: float, mu_exec: float, servers: int, mu_send: float) -> dict[str, float]:
    """M/M/K followed by M/M/1, infinite buffers (a Jackson network).

    By Burke's theorem the first stage outputs a Poisson stream of rate lam, so the second
    stage is an M/M/1 queue. The two sojourn times are independent because the only
    multi-server stage is the first one, hence the variances add up.
    """
    first, second = mmc(lam, mu_exec, servers), mmc(lam, mu_send, 1)
    return {
        "rho_exec": first["rho"],
        "rho_send": second["rho"],
        "W": first["W"] + second["W"],
        "var_W": first["var_W"] + second["var_W"],
        "L": first["L"] + second["L"],
        "W_exec": first["W"],
        "W_send": second["W"],
    }


def mg1_fifo(classes: list[tuple[float, float, float]]) -> dict[str, float | list[float]]:
    """Single-server FIFO queue fed by several Poisson classes (Pollaczek-Khinchine).

    `classes` lists (arrival rate, mean service time, second moment of the service time).
    Every class has the same mean wait; only the service time differs.
    """
    rho = sum(lam * m for lam, m, _ in classes)
    if rho >= 1.0:
        return {"rho": rho, "Wq": INF, "W": [INF] * len(classes)}
    wq = sum(lam * m2 for lam, _, m2 in classes) / (2.0 * (1.0 - rho))
    return {"rho": rho, "Wq": wq, "W": [wq + m for _, m, _ in classes]}


def mg1_priority(classes: list[tuple[float, float, float]]) -> dict[str, float | list[float]]:
    """Single-server non-preemptive priority queue (Cobham), classes from highest to lowest."""
    rho = sum(lam * m for lam, m, _ in classes)
    w0 = sum(lam * m2 for lam, _, m2 in classes) / 2.0
    wq, sigma_prev = [], 0.0
    for lam, m, _ in classes:
        sigma = sigma_prev + lam * m
        wq.append(w0 / ((1.0 - sigma_prev) * (1.0 - sigma)) if sigma < 1.0 else INF)
        sigma_prev = sigma
    return {"rho": rho, "Wq": wq, "W": [w + m for w, (_, m, _) in zip(wq, classes)]}
