"""Nur zum Einstellen: dasselbe Wortlernen ohne den Rest des Kerns, freie Zeit ist Zufall."""
import random
import sys
from concurrent.futures import ProcessPoolExecutor

import leben
from kortex.lage import lage_aus
from kortex.worte import Worte
from zuhause import Zuhause


class Kern:
    def __init__(self, hallo, saat, klasse=Worte):
        self.faehig = {f["name"]: (f["argumente"] or [None])[0] for f in hallo["faehigkeiten"]}
        self.arten = {n: a["arten"] for n, a in self.faehig.items() if a}
        self.worte, self.r, self.nr = klasse(self.faehig, saat, sprache=hallo.get("sprache")), random.Random(saat), 0

    def wahrnehmen(self, w):
        self.w = w

    def entscheide(self):
        h = self.worte.schritt(lage_aus(self.w, {}))
        h = h or self.worte.sprechen and self.worte.sprechen.nochmal()
        if not h and self.worte.sprechen and (rede := self.worte.sprechen.will(self.w, self.arten, self.nr)):
            return f"sage:{rede[0]}|{' '.join(rede[1])}", "sage", {"worte": rede[1]}
        if not h:
            z, d = self.worte.moegliche(self.w, self.arten)
            v = self.r.choice(sorted(z))
            if self.w["inventar"] and self.r.random() < .5:
                v = self.r.choice([v for v in z if self.faehig[v].get("haelt")])
            h = f"{v}:{self.r.choice(z[v])}"
        v, _, a = h.partition(":")
        return h, v, {"ziel": a} if a else {}

    def erlebe(self, h, erg, nach, er):
        self.worte.erlebe(self.w, h, erg["ok"], er, nach, sum(e["daten"].get("menge", 0) for e in er if e["art"] == "schaden"), self.nr, self.arten, erg.get("grund"))
        self.w, self.nr = nach, self.nr + 1


NORMAL = {k: v for k, v in vars(Worte).items() if k.isupper()}


def lauf(a):
    saat, schritte, werte, art = a
    for k, v in {**NORMAL, **werte}.items():
        setattr(Worte, k, v)
    z = Zuhause(saat)
    g = Kern(z.hallo(), saat, leben.Stur if art == "stur" else Worte)
    g.worte.ordnung = art != "sack"
    g.wahrnehmen(z.wahrnehmung())
    leben.lebe(g, z, schritte)
    leben.TEILE.clear()
    e = leben.pruefe(g, z, saat)
    t = leben.TEILE[:40]
    return [e["neu"], e["reihenfolge"], e["neues wort"], *(sum(x[j] for x in t) / 40 for j in range(3)), sum(g.worte.gelobt[-80:]) / 80]


def vergleiche(fassungen, saaten=range(1000, 1012), schritte=3000):
    with ProcessPoolExecutor(4) as p:
        auf = [(s, schritte, w, a) for w, a in fassungen for s in saaten]
        aus = list(p.map(lauf, auf))
    n = len(saaten)
    print("neu reihe wort | tat ding ziel | lob")
    for i, (w, a) in enumerate(fassungen):
        q = aus[i * n:(i + 1) * n]
        print(*(f"{sum(x[j] for x in q) / n:.2f}" for j in range(7)), a, w, flush=True)


if __name__ == "__main__":
    vergleiche([({}, "kortex"), ({}, "sack"), ({}, "stur"), ({"ZWEIFEL": 4}, "kortex")])
