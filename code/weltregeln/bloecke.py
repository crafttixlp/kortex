"""Aufgabe 1: Was wird aus jedem Block im nächsten Schritt? Welt aus kortex-versuch/blockwelt.py.

Alle Fassungen sehen die Welt gleich NACH der eigenen Handlung (die Folge des eigenen Griffs sieht der Körper sofort) und
sagen voraus, was die Welt daraus macht. Sie sehen je Zelle 25 Zellen (Abstand höchstens 2) und wissen, dass links, rechts, vorne und hinten gleich funktionieren."""
import sys
from pathlib import Path

import numpy as np

import netz
from regelfinder import finde, wende_an
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "kortex-versuch"))
from blockwelt import K, LUFT, aktionen, daten, neue_welten, schritt          # noqa: E402,F401

R = 2
OFF = [(a, b, c) for a in range(-R, R + 1) for b in range(-R, R + 1) for c in range(-R, R + 1) if abs(a) + abs(b) + abs(c) <= R]
MITTE = OFF.index((0, 0, 0))
DREH = np.array([[OFF.index(f(*o)) for o in OFF] for f in (lambda x, y, z: (x, y, z), lambda x, y, z: (-y, x, z), lambda x, y, z: (-x, -y, z), lambda x, y, z: (y, -x, z))])
O = np.array(OFF)
NAMEN = ["Luft", "Stein", "Sand", "Wasser", "Lava", "Holz", "Rand"]
VIEL = 6000             # so viele Fälle je Blockart sieht der Regelfinder höchstens (alle Änderungen zuerst)


def nach_griff(w, a):
    ziel, was = a
    w, i = w.copy(), np.arange(len(w))
    x, y, z = ziel.T
    alt = w[i, x, y, z]
    w[i, x, y, z] = np.where(was == 0, LUFT, np.where(alt == LUFT, was, alt))
    return w


def umgebung(w, idx=None):
    p = np.pad(w, ((0, 0), (R, R), (R, R), (R, R)), constant_values=K)
    i, x, y, z = idx if idx is not None else [q.ravel() for q in np.indices(w.shape)]
    return p[i[:, None], x[:, None] + O[:, 0] + R, y[:, None] + O[:, 1] + R, z[:, None] + O[:, 2] + R]


def erlebnisse(saat, n, groesse=(10, 10, 8)):
    w, a, y = daten(np.random.default_rng(saat), n, groesse, "AB")
    return nach_griff(w, a), y


def merkmale(X):
    """je Ansicht und Zelle: ist es Block k, ist es nicht Block k"""
    e = np.eye(K + 1, dtype=bool)[X[:, DREH]].reshape(len(X), 4, -1)
    return np.concatenate([e, ~e], 2)


def bedingung(j):
    n = len(OFF) * (K + 1)
    o, k = divmod(j % n, K + 1)
    return f"{OFF[o]} {'ist' if j < n else 'ist nicht'} {NAMEN[k]}"


class Regeln:
    def __init__(self, X, y, saat):
        rng, self.listen = np.random.default_rng(saat), {}
        for c in range(K):
            f = np.nonzero(X[:, MITTE] == c)[0]
            anders, gleich = f[y[f] != c], f[y[f] == c]
            anders = rng.permutation(anders)[:VIEL // 2]
            f = np.concatenate([anders, rng.permutation(gleich)[:VIEL - len(anders)]])
            self.listen[c] = finde(merkmale(X[f]), y[f], c) if len(anders) else []

    def sage(self, X):
        r, wer = X[:, MITTE].copy(), np.full(len(X), -1)
        for c, liste in self.listen.items():
            f = np.nonzero(X[:, MITTE] == c)[0]
            if liste and len(f):
                for s in range(0, len(f), 20000):
                    t = f[s:s + 20000]
                    a, b = wende_an(liste, merkmale(X[t]), c)
                    r[t], wer[t] = a, np.where(b < 0, -1, b + 100 * c)
        return r, wer

    def text(self):
        return [f"{NAMEN[c]} wird {NAMEN[z]}, wenn " + " und ".join(map(bedingung, bed)) + f"  ({p} von {a})" for c, l in self.listen.items() for bed, z, p, a in l]


EINS = np.eye(K + 1, dtype=np.float32)


class Netz:
    def __init__(self, X, y, saat, schritte=3000, abbau=.5, n=512):
        anders = np.nonzero(X[:, MITTE] != y)[0]

        def ziehe(rng):
            f = np.concatenate([rng.choice(anders, n // 2) if len(anders) else rng.integers(0, len(X), n // 2), rng.integers(0, len(X), n // 2)])
            Z = X[f[:, None], DREH[rng.integers(0, 4, n)]]                # auch das Netz lernt aus gedrehten Fällen
            return EINS[Z].reshape(n, -1), 4 * EINS[Z[:, MITTE], :K], y[f].astype(np.int32)
        self.p = netz.lerne(ziehe, len(OFF) * (K + 1), K, saat, schritte, abbau)

    def sage(self, X):
        return np.concatenate([netz.wahr(self.p, EINS[Z].reshape(len(Z), -1), 4 * EINS[Z[:, MITTE], :K]).argmax(1) for Z in np.array_split(X, max(1, len(X) // 65536))])


class Tabelle:
    """häufigstes Ergebnis je (Block, darunter, darüber)"""
    def __init__(self, X, y):
        u, o = OFF.index((0, 0, -1)), OFF.index((0, 0, 1))
        self.i, z = (MITTE, u, o), np.zeros((K + 1, K + 1, K + 1, K))
        np.add.at(z, (X[:, MITTE], X[:, u], X[:, o], y), 1)
        self.t, leer = z.argmax(-1), z.sum(-1) == 0
        self.t[leer] = np.broadcast_to(np.arange(K + 1)[:, None, None], self.t.shape)[leer]

    def sage(self, X):
        return self.t[tuple(X[:, i] for i in self.i)]
