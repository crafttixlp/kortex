"""python messen.py <ordner mit folgen-*.jsonl> <umschalten in Unixsekunden> <ausgabe.jsonl>    Hürden: HUERDEN.md

Gelernt wird an vier Kortexen in den Lernräumen, geprüft am fünften in den Prüfräumen. Reihum, jeder einmal."""
import json
import sys
from pathlib import Path

import numpy as np

import folgen as F
sys.path.append(str(Path(__file__).resolve().parents[1] / "fremdwelt"))
from abstimmung import Abstimmung, Liste            # noqa: E402
from vergleich import Netz                          # noqa: E402

RAUM = 800              # Ticks: Fälle aus derselben Zeitspanne gehören zusammen (Bootstrap)


class Tabelle:
    def __init__(self, k, schluessel, X, y):
        self.schluessel, self.z, self.g = schluessel, {}, (np.bincount(y, minlength=k) + .5) / (len(y) + .5 * k)
        for f, a in zip(X, y):
            self.z.setdefault(schluessel(f), np.zeros(k))[a] += 1

    def wahr(self, X):
        return np.array([(self.z.get(s, 0) + 2 * self.g) / (np.sum(self.z.get(s, 0)) + 2) for s in map(self.schluessel, X)])


def vorhersagen(L, P, gruppe, laut=False):
    aus = sorted({f["dann"] for f in L})
    nr = {a: i for i, a in enumerate(aus)}
    k, y = len(aus), np.array([nr[f["dann"]] for f in L])
    fragen = F.fragen_an(L)
    M, PM = F.merkmale(fragen, L), F.merkmale(fragen, P)
    ab = Abstimmung(M, y, k)
    p = {"regeln": ab.wahr(PM), "liste": Liste(M, y, k).wahr(PM), "netz": Netz(M, y, k, gruppe, 1).wahr(PM)}
    p |= {n: Tabelle(k, s, L, y).wahr(P) for n, s in F.TABELLEN.items()}
    if laut:
        print("\n".join(list(ab.text(F.namen(fragen), aus))[:25]))
    return aus, p


def faelle(wer, P, aus, p):
    """je Fall eine Zeile: Überraschung und Ansage jedes Verfahrens"""
    nr = {a: i for i, a in enumerate(aus)}
    raeume = {}
    for f in P:
        raeume.setdefault(f["t"] // RAUM, []).append(f)
    harmlos = {r for r, fs in raeume.items() if not any(F._art(b) in F.WELT for f in fs for b in [*f["vor"].values(), f["dann"]])}
    for i, f in enumerate(P):
        z = nr.get(f["dann"])
        o = {"wer": wer, "raum": f["t"] // RAUM, "harmlos": f["t"] // RAUM in harmlos, "stoff": sorted(F.stoff(f)), "dann": f["dann"], "verdeckt": F.verdeckt(f)}
        for n, q in p.items():
            sagt = aus[int(q[i].argmax())]
            o[n] = [round(float(-np.log2(max(q[i][z], 1e-3) if z is not None else 1e-3)), 4), sagt]
        yield o


if __name__ == "__main__":
    ordner, um, ziel = sys.argv[1], int(float(sys.argv[2]) * 20), sys.argv[3]
    lern, pruef = F.ordner(ordner, bis=um), F.ordner(ordner, von=um)
    with open(ziel, "w") as datei:
        for wer in sorted(pruef):
            andere = [n for n in sorted(lern) if n != wer]
            # nebeneinander gelebt, also nach der Zeit geordnet
            L = sorted(((f["t"], n, f) for n in andere for f in lern[n]), key=lambda x: x[:2])
            aus, p = vorhersagen([f for *_, f in L], pruef[wer], np.array([andere.index(n) for _, n, _ in L]), "laut" in sys.argv and wer == sorted(pruef)[0])
            for o in faelle(wer, pruef[wer], aus, p):
                datei.write(json.dumps(o) + "\n")
            print(wer, len(L), len(pruef[wer]), flush=True)
