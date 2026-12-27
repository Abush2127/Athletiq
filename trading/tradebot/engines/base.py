from __future__ import annotations

from abc import ABC, abstractmethod

from ..config import Config
from ..models import Signal, Snapshot


class SignalEngine(ABC):
    """An engine reads one Snapshot and returns one Signal.

    It returns None (abstains) when it lacks the data to have a view. Abstaining is
    different from a neutral score: an abstaining engine is left out of the weighted vote.
    """

    name: str

    def __init__(self, cfg: Config):
        self.cfg = cfg

    @abstractmethod
    def evaluate(self, snap: Snapshot) -> Signal | None: ...

    def signal(
        self, snap: Snapshot, score: float, confidence: float, reason: str, **meta
    ) -> Signal:
        return Signal(self.name, snap.symbol, snap.as_of, score, confidence, reason, meta)
