"""Gemeinsames für die Vergleiche hier und in ../echt: das Netz, das selbst wählt, wie lange es lernt, und die Bewertung."""
import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).resolve().parents[1]))
import netz as N            # noqa: E402

STUFEN = (100, 300, 1000, 3000)
ABBAU = 1.0


class Netz:
    """Zwei Schichten wie in ../netz.py. Wie lange es lernt, entscheidet es an einem zurückgelegten Viertel der Leben (bzw. der Fälle), dann noch einmal mit allem."""
    def __init__(self, M, y, k, gruppe, saat):
        E, n = M[:, :M.shape[1] // 2].astype(np.float32), 256        # die Verneinungen braucht ein Netz nicht
        self.grund = np.log((np.bincount(y, minlength=k) + .5) / (len(y) + .5 * k)).astype(np.float32)
        teile, rng = np.unique(gruppe), np.random.default_rng(saat)
        t = np.isin(gruppe, rng.permutation(teile)[:len(teile) // 4]) if len(teile) >= 4 else rng.random(len(y)) < .25

        def lerne(f, schritte):
            z = lambda r: (E[i := f[r.integers(0, len(f), n)]], np.tile(self.grund, (n, 1)), y[i].astype(np.int32))
            return N.lerne(z, E.shape[1], k, saat, schritte, ABBAU)
        self.p = None
        wert = [(self._verlust(np.exp(np.tile(self.grund, (t.sum(), 1))), y[t]), 0)]
        for s in STUFEN:
            self.p = lerne(np.nonzero(~t)[0], s)
            wert.append((self._verlust(self.wahr(M[t]), y[t]), s))
        self.schritte = min(wert)[1]
        self.p = lerne(np.arange(len(y)), self.schritte) if self.schritte else None

    @staticmethod
    def _verlust(p, y):
        return float(-np.log2(np.maximum(p[np.arange(len(y)), y], 1e-6)).mean())

    def wahr(self, M):
        g = np.tile(self.grund, (len(M), 1))
        if self.p is None:
            p = np.exp(g)
            return p / p.sum(1, keepdims=True)
        return N.wahr(self.p, M[:, :M.shape[1] // 2].astype(np.float32), g)


def bewerte(p, y):
    """treffer; bits = mittlere Überraschung (kleiner ist besser); ehrlich = Abstand zwischen gesagter und wirklicher Sicherheit (0 = ehrlich)"""
    k = p.shape[1]
    w = np.where(y < k, p[np.arange(len(y)), np.minimum(y, k - 1)], 0)      # nie gesehener Ausgang
    sagt, stimmt = p.max(1), p.argmax(1) == y
    fach = np.minimum((sagt * 10).astype(int), 9)
    ehrlich = sum(abs(sagt[fach == i].mean() - stimmt[fach == i].mean()) * (fach == i).mean() for i in np.unique(fach))
    return {"treffer": float(stimmt.mean()), "bits": float(-np.log2(np.maximum(w, 1e-3)).mean()), "ehrlich": float(ehrlich)}
