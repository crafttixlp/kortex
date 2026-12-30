"""Aufgabe 2: Wohin geht ein Wesen als Nächstes? Mit Zufall, also nie ganz vorhersagbar.

Jäger: kommt auf dich zu, wenn du näher als 8 bist. Schütze: hält 4 bis 6 Abstand. Sonst streunen sie. In einem von fünf Fällen tun sie irgendetwas.
Die Lernenden wissen nur: Art, wo du stehst (dx, dy) und welche Nachbarfelder frei sind. Regeln können Zahlen mit Grenzen und miteinander vergleichen (wie kortex/regeln.py)."""
import numpy as np

import netz
from regelfinder import finde, wende_an

WEG = np.array([(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)])
UNFUG = 0.2


def verteilung(art, d, frei):
    """Wahre Wahrscheinlichkeit je Schritt (stehen, +x, -x, +y, -y)"""
    n = len(art)
    offen = np.concatenate([np.ones((n, 1), bool), frei], 1)
    egal = offen / offen.sum(1, keepdims=True)
    ab = np.abs(d).sum(1)
    neu = np.abs(d[:, None] - WEG).sum(2) + 1e-3 * np.array([[1, 0, 0, 0, 0]])
    quer = np.abs(d)[:, [0, 0, 0, 1, 1]]                      # zuerst auf der längeren Seite
    neu = neu - 1e-2 * quer
    ziel = np.where((art == 0) & (ab < 8) | (art == 1) & (ab > 6) & (ab < 12), 1, np.where((art == 1) & (ab < 4), -1, 0))
    w = np.where(offen, ziel[:, None] * neu, np.inf)
    best = np.eye(5)[w.argmin(1)]
    halten = (art == 1) & (ab >= 4) & (ab <= 6)
    best[halten] = np.eye(5)[0]
    klar = (ziel != 0) | halten
    return np.where(klar[:, None], (1 - UNFUG) * best + UNFUG * egal, egal)


def erlebnisse(saat, n):
    rng = np.random.default_rng(saat)
    art, d, frei = rng.integers(0, 2, n), rng.integers(-9, 10, (n, 2)), rng.random((n, 4)) > 0.25
    p = verteilung(art, d, frei)
    return np.column_stack([art, d, frei]), (p.cumsum(1) > rng.random((n, 1))).argmax(1), p


GRENZEN = list(range(-9, 10))
_m = [("Art ist Jäger", lambda X: X[:, 0] == 0)] + [(f"Weg {i} frei", lambda X, i=i: X[:, 2 + i] == 1) for i in range(1, 5)]
_m += [(f"{s} >= {g}", lambda X, i=i, g=g: X[:, i] >= g) for i, s in ((1, "dx"), (2, "dy")) for g in GRENZEN[1:]]
_m += [(f"Abstand >= {g}", lambda X, g=g: np.abs(X[:, 1:3]).sum(1) >= g) for g in range(1, 19)]
_m += [("|dx| >= |dy|", lambda X: abs(X[:, 1]) >= abs(X[:, 2])), ("|dy| >= |dx|", lambda X: abs(X[:, 2]) >= abs(X[:, 1]))]


def merkmale(X):
    a = np.column_stack([f(X) for _, f in _m])
    return np.concatenate([a, ~a], 1)[:, None]


class Regeln:
    def __init__(self, X, y, saat):
        self.sonst = int(np.bincount(y, minlength=5).argmax())
        self.liste = finde(merkmale(X), y, self.sonst)

    def sage(self, X):
        return wende_an(self.liste, merkmale(X), self.sonst)

    def text(self):
        n = len(_m)
        return [f"Schritt {z}, wenn " + " und ".join(("" if j < n else "nicht ") + _m[j % n][0] for j in bed) + f"  ({p} von {a})" for bed, z, p, a in self.liste]


def _ein(X):
    ab = np.abs(X[:, 1:3])
    return np.column_stack([X[:, 0], X[:, 1:3] / 9, ab / 9, ab.sum(1) / 18, ab[:, 0] >= ab[:, 1], ab[:, 1] >= ab[:, 0], X[:, 3:]]).astype(np.float32)


class Netz:
    def __init__(self, X, y, saat, schritte=4000, abbau=.5, n=256):
        E, G = _ein(X), np.zeros((n, 5), np.float32)

        def ziehe(rng):
            f = rng.integers(0, len(X), n)
            return E[f], G, y[f].astype(np.int32)
        self.p = netz.lerne(ziehe, E.shape[1], 5, saat, schritte, abbau)

    def sage(self, X):
        return netz.wahr(self.p, _ein(X), np.zeros((len(X), 5), np.float32)).argmax(1)


class Tabelle:
    """häufigster Schritt je Art und grober Richtung"""
    def __init__(self, X, y):
        z = np.zeros((2, 3, 3, 5))
        np.add.at(z, (*self._k(X), y), 1)
        self.t = z.argmax(-1)

    @staticmethod
    def _k(X):
        return X[:, 0], np.sign(X[:, 1]) + 1, np.sign(X[:, 2]) + 1

    def sage(self, X):
        return self.t[self._k(X)]
