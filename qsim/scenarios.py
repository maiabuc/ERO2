"""The systems studied in the SAE, built from plain parameters.

Time unit: the mean execution time of a standard test-suite (mu_exec = 1 by default), so
every rate is a multiple of "one test-suite run per server". The default values are
placeholders until real figures are available; see docs/HYPOTHESES.md.
"""
from __future__ import annotations

from .dists import exp, make
from .engine import Backup, Gate, JobClass, Network, Station


def single(lam: float, mu: float = 1.0, c: int = 1, buffer: int | None = None) -> Network:
    """One M/M/c queue with `buffer` waiting places, used to validate the engine."""
    return Network((Station("q", c, exp(1.0 / mu), buffer=buffer),), (JobClass("all", exp(1.0 / lam), "q"),))


def waterfall(
    lam: float,
    K: int = 4,
    mu_exec: float = 1.0,
    mu_send: float = 10.0,
    ks: int | None = None,
    kf: int | None = None,
    backup_p: float = 0.0,
    mu_backup: float = 20.0,
    retry_mean: float = 1.0,
    exec_kind: str = "exp",
    exec_cv: float = 1.0,
) -> Network:
    """Waterfall: test execution on K servers, then one server sends results to the front.

    `ks` and `kf` are the waiting places of the two queues (None = infinite). A tag refused
    by the first queue gets an error message ("refused"); a result refused by the second one
    is a blank page ("blank").

    With `backup_p` > 0 a result is saved with that probability before being sent: saving
    goes through a single backup server, and a saved result that finds the send queue full
    is sent again after a random delay instead of being lost.
    """
    stations = [
        Station("exec", K, make(exec_kind, 1.0 / mu_exec, exec_cv), buffer=ks, reject_outcome="refused", next="send"),
        Station("send", 1, exp(1.0 / mu_send), buffer=kf, reject_outcome="blank", retry_delay=exp(retry_mean)),
    ]
    backup = None
    if backup_p > 0.0:
        stations.append(Station("backup", 1, exp(1.0 / mu_backup), next="send"))
        backup = Backup(after="exec", station="backup", prob=backup_p)
    return Network(tuple(stations), (JobClass("all", exp(1.0 / lam), "exec"),), backup)


def channels(
    lam_ing: float,
    lam_prepa: float,
    K: int = 4,
    mu_ing: float = 1.0,
    mu_prepa: float = 0.2,
    mu_send: float = 10.0,
    policy: str = "fifo",
    tb: float | None = None,
    open_ratio: float = 0.5,
    gate_mode: str = "hold",
    k_ing: int | None = None,
    ks: int | None = None,
    kf: int | None = None,
) -> Network:
    """Channels and dams: two populations share the moulinette.

    ING tags often and its runs are short; PREPA tags rarely and its runs are long.

    Policies:
    - "fifo": one shared queue, first come first served (the Waterfall behaviour);
    - "dam": FIFO plus a gate on ING, closed for `tb` then open for `open_ratio * tb`;
    - "priority_ing" / "priority_prepa": shared servers, one class served first (no preemption);
    - "dedicated": `k_ing` servers reserved for ING and K - k_ing for PREPA (two channels).
    """
    service = {"ING": exp(1.0 / mu_ing), "PREPA": exp(1.0 / mu_prepa)}
    send = Station("send", 1, exp(1.0 / mu_send), buffer=kf, reject_outcome="blank")
    entry = {"ING": "exec", "PREPA": "exec"}

    if policy == "dedicated":
        if k_ing is None or not 0 < k_ing < K:
            raise ValueError("dedicated channels need 0 < k_ing < K")
        execs = [
            Station("exec_ing", k_ing, service, buffer=ks, next="send"),
            Station("exec_prepa", K - k_ing, service, buffer=ks, next="send"),
        ]
        entry = {"ING": "exec_ing", "PREPA": "exec_prepa"}
    elif policy in ("fifo", "dam", "priority_ing", "priority_prepa"):
        gate = None
        if policy == "dam":
            if tb is None:
                raise ValueError("the dam policy needs tb")
            gate = Gate(("ING",), t_closed=tb, t_open=open_ratio * tb, mode=gate_mode)
        priority = {"priority_ing": ("ING", "PREPA"), "priority_prepa": ("PREPA", "ING")}.get(policy, ())
        execs = [
            Station(
                "exec", K, service, buffer=ks, next="send", gate=gate,
                discipline="priority" if priority else "fifo", priority=priority,
            )
        ]
    else:
        raise ValueError(f"unknown policy {policy!r}")

    classes = (
        JobClass("ING", exp(1.0 / lam_ing), entry["ING"]),
        JobClass("PREPA", exp(1.0 / lam_prepa), entry["PREPA"]),
    )
    return Network((*execs, send), classes)


SCENARIOS = {"single": single, "waterfall": waterfall, "channels": channels}
