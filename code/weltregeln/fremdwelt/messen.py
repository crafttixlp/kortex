"""python messen.py <erste saat> <anzahl> <ausgabe.jsonl> [griffe|wesen|alles] [laut]    Hürden: HUERDEN.md"""
import json
import sys

import numpy as np

import welt as W
from abstimmung import Abstimmung, Liste
from vergleich import Netz, bewerte

MENGEN = (100, 300, 1000, 3000, 10000)
PRUEF = 10000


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
