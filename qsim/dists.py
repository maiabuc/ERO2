"""Service-time and inter-arrival distributions, described by their mean and shape.

Every distribution is parameterised by its mean so that a load ratio (rho) keeps the
same meaning whatever the shape; `cv` is the coefficient of variation (std / mean).
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Dist:
    kind: str  # "exp" | "det" | "erlang" | "lognorm" | "unif"
    mean: float
    cv: float = 1.0

    def sample(self, rng: np.random.Generator, n: int) -> np.ndarray:
        if self.kind == "exp":
            return rng.exponential(self.mean, n)
        if self.kind == "det":
            return np.full(n, self.mean)
        if self.kind == "erlang":
            k = max(1, round(1.0 / self.cv**2))
            return rng.gamma(k, self.mean / k, n)
        if self.kind == "lognorm":
            sigma2 = math.log(1.0 + self.cv**2)
            return rng.lognormal(math.log(self.mean) - sigma2 / 2.0, math.sqrt(sigma2), n)
        if self.kind == "unif":
            return rng.uniform(0.0, 2.0 * self.mean, n)
        raise ValueError(f"unknown distribution kind: {self.kind}")

    @property
    def effective_cv(self) -> float:
        if self.kind == "exp":
            return 1.0
        if self.kind == "det":
            return 0.0
        if self.kind == "erlang":
            return 1.0 / math.sqrt(max(1, round(1.0 / self.cv**2)))
        if self.kind == "unif":
            return 1.0 / math.sqrt(3.0)
        return self.cv

    @property
    def second_moment(self) -> float:
        return self.mean**2 * (1.0 + self.effective_cv**2)


def exp(mean: float) -> Dist:
    return Dist("exp", mean)


def det(mean: float) -> Dist:
    return Dist("det", mean, 0.0)


def erlang(mean: float, k: int) -> Dist:
    return Dist("erlang", mean, 1.0 / math.sqrt(k))


def lognorm(mean: float, cv: float) -> Dist:
    return Dist("lognorm", mean, cv)


def make(kind: str, mean: float, cv: float = 1.0) -> Dist:
    """Build a distribution from plain config values."""
    if kind == "det":
        return det(mean)
    if kind == "exp":
        return exp(mean)
    return Dist(kind, mean, cv)


class Sampler:
    """Draws one value at a time from a distribution, generating them in blocks."""

    __slots__ = ("dist", "rng", "block", "buf", "i")

    def __init__(self, dist: Dist, rng: np.random.Generator, block: int = 4096):
        self.dist = dist
        self.rng = rng
        self.block = block
        self.buf: list[float] = []
        self.i = 0

    def __call__(self) -> float:
        if self.i == len(self.buf):
            self.buf = self.dist.sample(self.rng, self.block).tolist()
            self.i = 0
        x = self.buf[self.i]
        self.i += 1
        return x
