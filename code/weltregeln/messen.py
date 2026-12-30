"""python messen.py <erste saat> <anzahl> <ausgabe.jsonl> [bloecke|trueb|wesen|alles]    Hürden: HUERDEN.md"""
import json
import sys
import time

import numpy as np

import bloecke as B
import wesen as W

MENGEN = {"bloecke": (1, 3, 10, 30, 100, 300), "wesen": (30, 100, 300, 1000, 3000)}


class Mischung:
    """Je Regel (und für "keine Regel gilt"): Wer lag bei Fällen, die er beim Lernen nicht kannte, öfter richtig, Regel oder Netz? Gleichstand: Regel.
    Dafür werden die Fälle geviertelt, jedes Viertel einmal zurückgelegt. Danach gelten Regeln und Netz, die aus allem gelernt haben."""
    def __init__(self, M, X, y, gruppe, regeln, netz, saat):
        self.r, self.n, rng = regeln, netz, np.random.default_rng(saat)
        teile = np.unique(gruppe)
        fach = rng.permutation(len(teile))[gruppe] % 4 if len(teile) >= 4 else rng.integers(0, 4, len(y))
        _, wer = regeln.sage(X)
        a, b = np.zeros(len(y), int), np.zeros(len(y), int)
        for i in range(4):
            t = fach == i
            a[t] = M.Regeln(X[~t], y[~t], saat).sage(X[t])[0]
            b[t] = M.Netz(X[~t], y[~t], saat).sage(X[t])
        self.netz_fuer = {int(i) for i in np.unique(wer) if ((b == y) & (wer == i)).sum() > ((a == y) & (wer == i)).sum()}

    def sage(self, X):
        a, wer = self.r.sage(X)
        t = np.isin(wer, list(self.netz_fuer))
        if t.any():
            a = a.copy()
            a[t] = self.n.sage(X[t])
        return a


def f1(x, y, r):
    echt, ges = y != x, r != x
    return float(2 * (echt & (r == y)).sum() / max(1, echt.sum() + ges.sum()))


def trueb(saat, laut=False):
    """Blockwelt mit Zufall: Jede fünfte Änderung bleibt aus, und jede 200. Zelle ändert sich ohne Grund. Geprüft wird am üblichen Verlauf."""
    yield from bloecke(saat, laut, True)


def bloecke(saat, laut=False, stoerung=False):
    alle_w, alle_y = B.erlebnisse(saat * 10, max(MENGEN["bloecke"]))
    if stoerung:
        rng = np.random.default_rng(saat * 10 + 3)
        alle_y = np.where(rng.random(alle_y.shape) < .2, alle_w, alle_y)
        alle_y = np.where(rng.random(alle_y.shape) < .005, rng.integers(0, B.K, alle_y.shape), alle_y)
    pw, py = B.erlebnisse(saat * 10 + 1, 40, (16, 16, 12))
    P, pz = B.umgebung(pw), py.ravel()
    for m in MENGEN["bloecke"]:
        X, y = B.umgebung(alle_w[:m]), alle_y[:m].ravel().astype(int)
        gruppe, z, zeit = np.repeat(np.arange(m), alle_w[0].size), {}, {}
        t = time.time(); r = B.Regeln(X, y, saat); zeit["regeln"] = time.time() - t
        t = time.time(); n = B.Netz(X, y, saat); zeit["netz"] = time.time() - t
        mix, tab = Mischung(B, X, y, gruppe, r, n, saat), B.Tabelle(X, y)
        f = {"regeln": lambda X: r.sage(X)[0], "netz": n.sage, "mischung": mix.sage, "tabelle": tab.sage}
        for k, g in f.items():
            z[k] = {"f1": f1(P[:, B.MITTE], pz, g(P))}
        rng = np.random.default_rng(saat * 10 + 2)                 # im Kopf weiterspielen, die eigenen Griffe sind bekannt
        echt, kopf = pw.copy(), {k: pw.copy() for k in f}
        for s in range(1, 21):
            a = B.aktionen(rng, echt, "AB")
            echt = B.schritt(echt, *a)
            for k in f:
                kopf[k] = f[k](B.umgebung(B.nach_griff(kopf[k], a))).reshape(pw.shape).astype(np.int8)
            if s in (5, 20):
                for k in f:
                    z[k][f"kopf{s}"] = float((kopf[k] != echt).sum() / (echt != pw).sum())
        yield {"aufgabe": "trueb" if stoerung else "bloecke", "saat": saat, "menge": m, "aenderungen": int((X[:, B.MITTE] != y).sum()), **z, "regelzahl": len(r.text()),
               "netz_statt_regel": len(mix.netz_fuer), "sekunden": {k: round(v, 1) for k, v in zeit.items()}}
        if laut:
            print("\n".join(r.text()))


def wesen(saat, laut=False):
    X0, y0, _ = W.erlebnisse(saat * 10 + 5, max(MENGEN["wesen"]))
    P, _, wahr = W.erlebnisse(saat * 10 + 6, 20000)
    i, best = np.arange(len(P)), wahr.max(1).mean()
    for m in MENGEN["wesen"]:
        X, y = X0[:m], y0[:m]
        r, n, tab = W.Regeln(X, y, saat), W.Netz(X, y, saat), W.Tabelle(X, y)
        mix = Mischung(W, X, y, np.arange(m), r, n, saat)
        f = {"regeln": lambda X: r.sage(X)[0], "netz": n.sage, "mischung": mix.sage, "tabelle": tab.sage, "steht": lambda X: np.zeros(len(X), int)}
        yield {"aufgabe": "wesen", "saat": saat, "menge": m, "moeglich": float(best), **{k: {"treffer": float(wahr[i, g(P)].mean())} for k, g in f.items()},
               "regelzahl": len(r.liste), "netz_statt_regel": len(mix.netz_fuer)}
        if laut:
            print("\n".join(r.text()))


if __name__ == "__main__":
    ab, n, was = int(sys.argv[1]), int(sys.argv[2]), sys.argv[4] if len(sys.argv) > 4 else "alles"
    with open(sys.argv[3], "a") as aus:
        for s in range(ab, ab + n):
            for g in (bloecke, trueb, wesen):
                if was in ("alles", g.__name__):
                    for z in g(s, "laut" in sys.argv):
                        aus.write(json.dumps(z) + "\n")
                        aus.flush()
                        print(z["aufgabe"], s, z["menge"], {k: {a: round(b, 3) for a, b in v.items()} for k, v in z.items() if isinstance(v, dict)}, z["regelzahl"], z["netz_statt_regel"], flush=True)
