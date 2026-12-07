"""Event-driven simulator for open queueing networks with several job classes.

A network is a set of stations (servers + waiting buffer) that jobs cross one after the
other. The simulator keeps a calendar of future events and jumps from one event to the
next, so its cost grows with the number of events rather than with simulated time.

The output is one row per job, in the spirit of the `tops` dataframe of the course
notebook: arrival time, service start and departure for every station crossed.
"""
from __future__ import annotations

import heapq
import zlib
from collections import deque
from dataclasses import dataclass
from math import isnan

import numpy as np
import pandas as pd

from .dists import Dist, Sampler

NAN = float("nan")
_ARRIVAL, _DEPART, _GATE, _RETRY = 0, 1, 2, 3


@dataclass(frozen=True)
class Gate:
    """Periodic dam on some classes: closed for `t_closed`, open for `t_open`, and so on.

    The gate starts closed at t = 0. Jobs already in service when it closes finish normally.
    """

    classes: tuple[str, ...]
    t_closed: float
    t_open: float
    mode: str = "hold"  # "hold": gated jobs wait in the buffer; "reject": they are refused


@dataclass(frozen=True)
class Station:
    name: str
    servers: int
    service: Dist | dict[str, Dist]  # one distribution, or one per job class
    buffer: int | None = None  # waiting places, jobs in service excluded; None = infinite
    discipline: str = "fifo"  # "fifo" | "priority"
    priority: tuple[str, ...] = ()  # classes from highest to lowest priority
    reject_outcome: str = "refused"  # label given to jobs lost on a full buffer
    retry_delay: Dist | None = None  # backed-up jobs refused here come back after this delay
    gate: Gate | None = None
    next: str | None = None  # station that follows; None = the job leaves the system


@dataclass(frozen=True)
class JobClass:
    name: str
    interarrival: Dist
    entry: str  # first station


@dataclass(frozen=True)
class Backup:
    """After service at `after`, a job is saved with probability `prob` and sent through `station`."""

    after: str
    station: str
    prob: float


@dataclass(frozen=True)
class Network:
    stations: tuple[Station, ...]
    classes: tuple[JobClass, ...]
    backup: Backup | None = None

    def __post_init__(self):
        names = {s.name for s in self.stations}
        if len(names) != len(self.stations):
            raise ValueError("station names must be unique")
        for s in self.stations:
            if s.next is not None and s.next not in names:
                raise ValueError(f"station {s.name!r} routes to unknown station {s.next!r}")
            if s.discipline not in ("fifo", "priority"):
                raise ValueError(f"unknown discipline {s.discipline!r}")
            if s.gate is not None and s.gate.mode not in ("hold", "reject"):
                raise ValueError(f"unknown gate mode {s.gate.mode!r}")
        for c in self.classes:
            if c.entry not in names:
                raise ValueError(f"class {c.name!r} enters at unknown station {c.entry!r}")
        if self.backup is not None and not {self.backup.after, self.backup.station} <= names:
            raise ValueError("backup refers to an unknown station")


@dataclass
class SimResult:
    tops: pd.DataFrame  # one row per job
    stations: dict[str, int]  # station name -> number of servers
    classes: tuple[str, ...]
    horizon: float
    seed: int


def simulate(net: Network, horizon: float, seed: int = 0, drain: bool = True) -> SimResult:
    """Simulate `net` with arrivals on [0, horizon].

    With `drain`, jobs still present at the horizon are processed to completion (no new
    arrivals), so every job has a final outcome. Without it the run stops at the horizon
    and those jobs are reported as "in_system".

    Each random source has its own stream derived from `seed` and the source's name, so two
    configurations run with the same seed see the same arrivals (common random numbers).
    """

    def stream(key: str) -> np.random.Generator:
        return np.random.default_rng([seed, zlib.crc32(key.encode())])

    stations = net.stations
    names = [s.name for s in stations]
    sidx = {n: i for i, n in enumerate(names)}
    cnames = [c.name for c in net.classes]
    cidx = {n: i for i, n in enumerate(cnames)}
    n_st, n_cl = len(names), len(cnames)

    servers = [s.servers for s in stations]
    cap = [s.buffer for s in stations]
    nxt = [sidx[s.next] if s.next is not None else -1 for s in stations]
    reject_outcome = [s.reject_outcome for s in stations]
    svc = [
        [
            Sampler(s.service[c] if isinstance(s.service, dict) else s.service, stream(f"svc/{s.name}/{c}"))
            for c in cnames
        ]
        for s in stations
    ]
    retry = [Sampler(s.retry_delay, stream(f"retry/{s.name}")) if s.retry_delay else None for s in stations]
    prio = [
        ([cidx[c] for c in s.priority] + [i for i, c in enumerate(cnames) if c not in s.priority])
        if s.discipline == "priority"
        else None
        for s in stations
    ]
    gated = [[s.gate is not None and c in s.gate.classes for c in cnames] for s in stations]
    gate_open = [s.gate is None for s in stations]
    gate_reject = [s.gate is not None and s.gate.mode == "reject" for s in stations]

    arr = [Sampler(c.interarrival, stream(f"arr/{c.name}")) for c in net.classes]
    entry = [sidx[c.entry] for c in net.classes]
    if net.backup is not None:
        bk_after, bk_station, bk_prob = sidx[net.backup.after], sidx[net.backup.station], net.backup.prob
        coin = Sampler(Dist("unif", 0.5), stream("backup"))
    else:
        bk_after, bk_station, bk_prob, coin = -1, -1, 0.0, None

    # state
    busy = [0] * n_st
    waiting = [[deque() for _ in range(n_cl)] for _ in range(n_st)]
    n_wait = [0] * n_st
    n_active = 0  # jobs currently in the system
    arrivals_left = n_cl  # classes that still have an arrival scheduled

    # per-job records
    cls: list[int] = []
    t_in: list[float] = []
    t_out: list[float] = []
    outcome: list[str] = []
    backed: list[bool] = []
    retries: list[int] = []
    t_q = [[] for _ in range(n_st)]  # first arrival at the station
    t_s = [[] for _ in range(n_st)]  # service start
    t_d = [[] for _ in range(n_st)]  # service end

    heap: list[tuple] = []
    seq = 0

    def push(t, kind, a, b=0):
        nonlocal seq
        seq += 1
        heapq.heappush(heap, (t, seq, kind, a, b))

    def finish(j, t, label):
        nonlocal n_active
        t_out[j] = t
        outcome[j] = label
        n_active -= 1

    def start(s, j, t):
        busy[s] += 1
        t_s[s][j] = t
        push(t + svc[s][cls[j]](), _DEPART, s, j)

    def dispatch(s, t):
        """Give free servers to waiting jobs that are allowed to start."""
        queues = waiting[s]
        is_open = gate_open[s]
        while busy[s] < servers[s] and n_wait[s] > 0:
            best = -1
            if prio[s] is not None:
                for c in prio[s]:
                    if queues[c] and (is_open or not gated[s][c]):
                        best = c
                        break
            else:
                head = None
                for c in range(n_cl):
                    q = queues[c]
                    if q and (is_open or not gated[s][c]) and (head is None or q[0] < head):
                        head = q[0]
                        best = c
            if best < 0:
                return
            _, j = queues[best].popleft()
            n_wait[s] -= 1
            start(s, j, t)

    def enter(s, j, t):
        c = cls[j]
        if isnan(t_q[s][j]):
            t_q[s][j] = t
        held = gated[s][c] and not gate_open[s]
        if held and gate_reject[s]:
            finish(j, t, "gated")
        elif busy[s] < servers[s] and not held:
            start(s, j, t)
        elif cap[s] is None or n_wait[s] < cap[s]:
            waiting[s][c].append((t, j))
            n_wait[s] += 1
        elif backed[j] and retry[s] is not None:
            retries[j] += 1
            push(t + retry[s](), _RETRY, s, j)
        else:
            finish(j, t, reject_outcome[s])

    for c in range(n_cl):
        t0 = arr[c]()
        if t0 <= horizon:
            push(t0, _ARRIVAL, c)
        else:
            arrivals_left -= 1
    for s, st in enumerate(stations):
        if st.gate is not None:
            push(st.gate.t_closed, _GATE, s)

    while heap:
        t, _, kind, a, b = heapq.heappop(heap)
        if not drain and t > horizon:
            break
        if kind == _DEPART:
            s, j = a, b
            t_d[s][j] = t
            busy[s] -= 1
            dispatch(s, t)
            n = nxt[s]
            if s == bk_after and coin() < bk_prob:
                backed[j] = True
                n = bk_station
            if n < 0:
                finish(j, t, "served")
            else:
                enter(n, j, t)
        elif kind == _ARRIVAL:
            c = a
            j = len(cls)
            cls.append(c)
            t_in.append(t)
            t_out.append(NAN)
            outcome.append("in_system")
            backed.append(False)
            retries.append(0)
            for s in range(n_st):
                t_q[s].append(NAN)
                t_s[s].append(NAN)
                t_d[s].append(NAN)
            n_active += 1
            enter(entry[c], j, t)
            t_next = t + arr[c]()
            if t_next <= horizon:
                push(t_next, _ARRIVAL, c)
            else:
                arrivals_left -= 1
        elif kind == _RETRY:
            enter(a, b, t)
        else:  # _GATE
            s = a
            gate_open[s] = not gate_open[s]
            if gate_open[s]:
                dispatch(s, t)
            if arrivals_left > 0 or n_active > 0:
                g = stations[s].gate
                push(t + (g.t_open if gate_open[s] else g.t_closed), _GATE, s)

    data = {
        "cls": pd.Categorical.from_codes(cls, categories=cnames),
        "t_arval_sys": t_in,
        "t_depart_sys": t_out,
        "outcome": outcome,
        "backed_up": backed,
        "retries": retries,
    }
    for s, name in enumerate(names):
        data[f"{name}_t_arval_queue"] = t_q[s]
        data[f"{name}_t_arval_srv"] = t_s[s]
        data[f"{name}_t_depart"] = t_d[s]
    return SimResult(
        tops=pd.DataFrame(data),
        stations=dict(zip(names, servers)),
        classes=tuple(cnames),
        horizon=horizon,
        seed=seed,
    )
