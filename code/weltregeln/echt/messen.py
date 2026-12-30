"""python messen.py <ordner mit mitschreiben-*.jsonl> <ausgabe.jsonl> <geprüfter Kortex,...> [laut]    Hürden: HUERDEN.md

Gelernt wird an den Aufzeichnungen aller anderen, geprüft an dem einen, von dem nichts gelernt wurde."""
import json
import sys
from pathlib import Path

import numpy as np

import daten as D
sys.path.append(str(Path(__file__).resolve().parents[1] / "fremdwelt"))
from abstimmung import Abstimmung, Liste            # noqa: E402
from vergleich import Netz, bewerte                 # noqa: E402

ALLE = ["Kortex"] + [f"Kortex{i}" for i in range(2, 11)]
MENGEN = (1000, 3000, None)                         # None = alles, was da ist


class Tabelle:
    """zählt je Schlüssel, was herauskam"""
    def __init__(self, k, schluessel, F, y):
        self.schluessel, self.z, self.g = schluessel, {}, (np.bincount(y, minlength=k) + .5) / (len(y) + .5 * k)
        for f, a in zip(F, y):
            self.z.setdefault(schluessel(f), np.zeros(k))[a] += 1

    def wahr(self, F):
        return np.array([(self.z.get(s, 0) + 2 * self.g) / (np.sum(self.z.get(s, 0)) + 2) for s in map(self.schluessel, F)])


TABELLEN = {
    "griffe": {"nichts": lambda f: 0,               # kennt nur, wie oft was geschieht
               "tabelle_nah": lambda f: (f[0], f[2][D.MITTE], max(map(abs, f[1]))),
               "tabelle": lambda f: (f[0], f[2][D.MITTE], f[2][D.UNTEN], f[2][D.OBEN])},      # aus dem Startprompt
    "wesen": {"nichts": lambda f: 0,
              "weiter": lambda f: f[3],             # macht weiter wie eben
              "tabelle": lambda f: (f[0], f[3])}}


def reihum(teile):
    """Alle Leben laufen nebeneinander: von jedem gleich viel des Anfangs zuerst"""
    return [f for _, _, f in sorted(((i / len(t), nr, f) for nr, t in enumerate(teile) for i, f in enumerate(t)), key=lambda x: x[:2])]


def miss(auf, faelle, wer, laut):
    lern = reihum([[(*f, n) for f in faelle[n]] for n in ALLE if n != wer])
    P = faelle[wer]
    spalte = 3 if auf == "griffe" else 5
    py = [f[spalte] for f in P]
    for m in MENGEN:
        F = lern[:m]
        aus = sorted({f[spalte] for f in F})
        nr = {a: i for i, a in enumerate(aus)}
        k, y, z = len(aus), np.array([nr[f[spalte]] for f in F]), np.array([nr.get(a, len(aus)) for a in py])
        fragen = D.fragen_an(auf, F)
        M, PM = D.merkmale(auf, fragen, F), D.merkmale(auf, fragen, P)
        gruppe = np.array([ALLE.index(f[-1]) for f in F])
        ab, ne = Abstimmung(M, y, k), Netz(M, y, k, gruppe, 1)
        p = {"abstimmung": ab.wahr(PM), "liste": Liste(M, y, k).wahr(PM), "netz": ne.wahr(PM)}
        p |= {n: Tabelle(k, s, F, y).wahr(P) for n, s in TABELLEN[auf].items()}
        o = {"aufgabe": auf, "wer": wer, "menge": m or "alle", "faelle": len(F), "geprueft": len(P), "fragen": len(fragen), "regeln": len(ab.regeln), "netzschritte": ne.schritte}
        for n, q in p.items():
            o[n] = bewerte(q, z)
            if auf == "griffe":
                o[n] |= aenderungen(q, z, aus.index("bleibt"), np.array([f[4] for f in P]))
        yield o
        if laut and not m:
            print("\n".join(list(ab.text(D.namen(fragen), aus))[:16]))


def aenderungen(p, z, bleibt, gewicht):
    """Nur Zellen, die sich änderten oder für die er eine Änderung ansagt (mehr als 50 % sicher, dass es nicht so bleibt)."""
    echt, sagt = z != bleibt, p[:, bleibt] < 0.5
    q = p.copy()
    q[:, bleibt] = 0
    richtig = echt & sagt & (q.argmax(1) == z)
    f1 = 2 * richtig.sum() / max(1, echt.sum() + sagt.sum())
    # Ruhige Zellen sind nur eine Stichprobe. Hochgerechnet auf alle sichtbaren: Wie viele Ansagen träfen zu?
    return {"f1": float(f1), "gefunden": float(richtig.sum() / max(1, echt.sum())), "ansagen": int(sagt.sum()),
            "stimmt": float(richtig.sum() / max(1, sagt.sum())), "stimmt_hochgerechnet": float((richtig * gewicht).sum() / max(1e-9, (sagt * gewicht).sum()))}


if __name__ == "__main__":
    ordner, ziel, wen = sys.argv[1:4]
    lade = {"griffe": D.griffe, "wesen": D.wesen}
    faelle = {a: {n: f(ordner, n) for n in ALLE} for a, f in lade.items()}
    with open(ziel, "a") as aus:
        for wer in wen.split(","):
            for auf in lade:
                for o in miss(auf, faelle[auf], wer, "laut" in sys.argv):
                    aus.write(json.dumps(o) + "\n")
                    aus.flush()
                    print(auf, wer, o["menge"], o["faelle"], o["fragen"], o["regeln"], o["netzschritte"], {k: f"{v['bits']:.3f}/{v.get('f1', v['treffer']):.2f}/{v['ehrlich']:.3f}" for k, v in o.items() if isinstance(v, dict)}, flush=True)
