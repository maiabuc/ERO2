"""Shared look of the figures: one palette, thin marks, recessive axes."""
from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap, to_hex  # noqa: E402
from matplotlib.ticker import FixedLocator, FuncFormatter, NullLocator  # noqa: E402

SURFACE = "#fcfcfb"
INK = "#0b0b0b"
INK_2 = "#52514e"
GRID = "#e4e3df"
CRITICAL = "#d03b3b"

# categorical slots, always used in this order
BLUE, ORANGE, AQUA, YELLOW = "#2a78d6", "#eb6834", "#1baf7a", "#eda100"
SERIES = [BLUE, ORANGE, AQUA, YELLOW]
# one-hue ramp for an ordered parameter (number of servers, load...), light to dark
_RAMP = ["#86b6ef", "#5598e7", "#2a78d6", "#1c5cab", "#104281", "#0d366b"]


def ramp(n: int) -> list[str]:
    """n evenly spaced steps of the one-hue ramp, light to dark."""
    cmap = LinearSegmentedColormap.from_list("ramp", _RAMP)
    return [to_hex(cmap(i / max(1, n - 1))) for i in range(n)] if n > 1 else [_RAMP[2]]


def plain_log_axis(axis, ticks) -> None:
    """Log axis labelled with ordinary numbers instead of powers of ten."""
    axis.set_major_locator(FixedLocator(ticks))
    axis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}"))
    axis.set_minor_locator(NullLocator())


def apply() -> None:
    plt.rcParams.update(
        {
            "figure.facecolor": SURFACE,
            "axes.facecolor": SURFACE,
            "savefig.facecolor": SURFACE,
            "savefig.dpi": 150,
            "savefig.bbox": "tight",
            "figure.constrained_layout.use": True,
            "figure.constrained_layout.w_pad": 0.12,
            "font.size": 10,
            "text.color": INK,
            "axes.labelcolor": INK_2,
            "axes.edgecolor": GRID,
            "axes.titlesize": 11,
            "axes.titleweight": "bold",
            "axes.titlelocation": "left",
            "axes.spines.top": False,
            "axes.spines.right": False,
            "axes.grid": True,
            "grid.color": GRID,
            "grid.linewidth": 0.8,
            "xtick.color": INK_2,
            "ytick.color": INK_2,
            "lines.linewidth": 2.0,
            "lines.markersize": 6.5,
            "legend.frameon": False,
            "legend.fontsize": 9,
        }
    )


def sim_points(ax, x, y, ci, color, label=None, line=False):
    """Simulation estimates with their 95% confidence interval."""
    ax.errorbar(
        x, y, yerr=ci, fmt="o-" if line else "o", color=color, label=label,
        markeredgecolor=SURFACE, markeredgewidth=1.2, elinewidth=1.2, capsize=0, zorder=3,
    )


def theory_curve(ax, x, y, color, label=None):
    ax.plot(x, y, color=color, linewidth=1.5, label=label, zorder=2)


def titled(ax, title: str, subtitle: str | None = None) -> None:
    ax.set_title(title, pad=22 if subtitle else 8)
    if subtitle:
        ax.text(0.0, 1.02, subtitle, transform=ax.transAxes, color=INK_2, fontsize=9, va="bottom")


def legend_below(ax, title: str | None = None, ncols: int = 5) -> None:
    """Legend under the plot, for panels whose curves leave no empty corner."""
    ax.legend(title=title, loc="upper center", bbox_to_anchor=(0.5, -0.17), ncols=ncols, columnspacing=1.2, handletextpad=0.3)


def mark_unstable(ax, x, y, label: bool = True) -> None:
    """A red cross where the system has no steady state (the value depends on the run length)."""
    ax.scatter(x, y, marker="x", s=70, linewidth=2, color=CRITICAL, zorder=4, label="unstable" if label else None)


def save(fig, run_dir: Path, name: str) -> Path:
    path = run_dir / f"{name}.png"
    fig.savefig(path)
    plt.close(fig)
    return path
