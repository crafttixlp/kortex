"""python messen.py <erste saat> <anzahl> <ausgabe.jsonl> [griffe|wesen|alles] [laut]    Hürden: HUERDEN.md"""
import json
import sys
from pathlib import Path

import numpy as np

import welt as W
from abstimmung import Abstimmung, Liste
sys.path.append(str(Path(__file__).resolve().parents[1]))
import netz as N            # noqa: E402

MENGEN = (100, 300, 1000, 3000, 10000)
PRUEF = 10000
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


class Tabelle:
    """zählt je (Handlung, was davorsteht) bzw. je (Art, grobe Richtung)"""
    def __init__(self, auf, X, y, k):
        self.auf, self.z, self.g = auf, {}, (np.bincount(y, minlength=k) + .5) / (len(y) + .5 * k)
        for s, a in zip(self._k(X), y):
            self.z.setdefault(s, np.zeros(k))[a] += 1

    def _k(self, X):
        return list(map(tuple, X[:, :2] if self.auf == "griffe" else np.column_stack([X[:, 0], np.sign(X[:, 1:3])])))

    def wahr(self, X):
        return np.array([(self.z.get(s, 0) + 2 * self.g) / (np.sum(self.z.get(s, 0)) + 2) for s in self._k(X)])


def bewerte(p, y):
    """treffer; bits = mittlere Überraschung (kleiner ist besser); ehrlich = Abstand zwischen gesagter und wirklicher Sicherheit (0 = ehrlich)"""
    k = p.shape[1]
    w = np.where(y < k, p[np.arange(len(y)), np.minimum(y, k - 1)], 0)      # nie gesehener Ausgang
    sagt, stimmt = p.max(1), p.argmax(1) == y
    fach = np.minimum((sagt * 10).astype(int), 9)
    ehrlich = sum(abs(sagt[fach == i].mean() - stimmt[fach == i].mean()) * (fach == i).mean() for i in np.unique(fach))
    return {"treffer": float(stimmt.mean()), "bits": float(-np.log2(np.maximum(w, 1e-3)).mean()), "ehrlich": float(ehrlich)}


def miss(auf, saat, laut=False):
    d = {"griffe": (max(MENGEN), 0), "wesen": (0, max(MENGEN))}[auf]
    i = 0 if auf == "griffe" else 1
    X0, y0, l0 = W.erlebnisse(saat * 2, *d)[i]
    P, py, _ = W.erlebnisse(saat * 2 + 1, *(PRUEF if x else 0 for x in d))[i]
    PM = W.merkmale(auf, P)
    selten = np.array([y != "nichts" and y != "bewegt" for y in py])
    for m in MENGEN:
        aus = sorted(set(y0[:m]))
        nr = {a: j for j, a in enumerate(aus)}
        k, X, y = len(aus), X0[:m], np.array([nr[a] for a in y0[:m]])
        z = np.array([nr.get(a, k) for a in py])
        M = W.merkmale(auf, X)
        ab, li, ne = Abstimmung(M, y, k), Liste(M, y, k), Netz(M, y, k, l0[:m], saat)
        p = {"abstimmung": ab.wahr(PM), "ohne_konto": Abstimmung(M, y, k, -1e9).wahr(PM), "liste": li.wahr(PM), "netz": ne.wahr(PM), "tabelle": Tabelle(auf, X, y, k).wahr(P)}
        o = {"aufgabe": auf, "saat": saat, "menge": m, "leben": int(l0[m - 1]) + 1, "ausgaenge": k, **{n: bewerte(q, z) for n, q in p.items()},
             "vermutet": ab.vermutet, "regeln": len(ab.regeln), "netzschritte": ne.schritte}
        if auf == "griffe":                                 # nur Fälle, in denen wirklich etwas geschah
            for n, q in p.items():
                o[n]["selten"] = bewerte(q[selten], z[selten])["treffer"]
        yield o
        if laut and m in (1000, 10000):
            print("\n".join(list(ab.text(W.namen(auf), aus))[:14]))


if __name__ == "__main__":
    ab, n, was = int(sys.argv[1]), int(sys.argv[2]), sys.argv[4] if len(sys.argv) > 4 else "alles"
    with open(sys.argv[3], "a") as aus:
        for s in range(ab, ab + n):
            for auf in ("griffe", "wesen"):
                if was in ("alles", auf):
                    for z in miss(auf, s, "laut" in sys.argv):
                        aus.write(json.dumps(z) + "\n")
                        aus.flush()
                        print(auf, s, z["menge"], {k: " ".join(f"{b:.3f}" for b in v.values()) for k, v in z.items() if isinstance(v, dict)}, z["ausgaenge"], z["vermutet"], z["regeln"], z["netzschritte"], flush=True)
