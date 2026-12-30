"""Plotzwelt: die Übungswelt, in der mitten in einer Handlung plötzlich etwas passiert.

Mehrere Signale tauchen zugleich auf. Welche gefährlich, nützlich oder egal sind, ist je Saat anders;
die Namen verraten nichts.
Mit lagen=True ist manches nur beim Gehen gefährlich und manches nur im Stehen. Gefährliches trifft erst leicht (Schmerz), kurz darauf schwer.
"""
import pickle
import random

from uebungswelt import Welt

SORTEN = ("schwer",) * 3 + ("piekst",) + ("nutzen",) * 2 + ("egal",) * 14
SORTEN_LAGE = ("schwer", "gehend", "gehend", "stehend", "stehend", "piekst") + ("nutzen",) * 2 + ("egal",) * 12
GEHEN = ("erkunden", "gehe_zu")
SCHRITT = 40            # Ticks zwischen zwei Blicken
FEST = {"p", "zaehler", "sorte", "haeufig", "rezept", "abbau", "gegner", "vorrat", "essbar"}
ALLE = 1000             # im Mittel so viele Ticks bis zum nächsten plötzlichen Ereignis


class Plotzwelt(Welt):
    def __init__(self, saat, lagen=False, **k):
        super().__init__(saat, **k)
        p = self.p = random.Random(f"plotz{saat}")
        sorten = list(SORTEN_LAGE if lagen else SORTEN)
        p.shuffle(sorten)
        self.sorte = {f"signal{i}": s for i, s in enumerate(sorten)}
        self.haeufig = {n: p.uniform(0.3, 1.0) * (0.4 if s in ("schwer", "gehend", "stehend") else 1) for n, s in self.sorte.items()}
        self.naechstes = p.expovariate(1 / ALLE)
        self.zaehler = dict(vorfaelle=0, schwer=0, getroffen=0, plotztode=0, geholt=0, abbrueche=0, umsonst=0)

    def handle_wach(self, faehigkeit, arg, wache):
        """wie handle, fragt aber bei plötzlichen Ereignissen wache(signale, schmerz) -> None, "weg" oder ("hin", name).
        -> (ergebnis, ereignisse, unterbrochen)"""
        if faehigkeit == "schlafen" or self.t + 2500 < self.naechstes:
            return *self._ende(self.handle(faehigkeit, arg)), False
        p = self.p                              # das eigene Würfeln der Ereignisse wird nicht zurückgedreht
        vorher = pickle.dumps({k: v for k, v in self.__dict__.items() if k not in FEST}, -1)
        leben = self.leben
        t0, tode = self.t, self.tode
        erg, ereignisse = self.handle(faehigkeit, arg)
        if self.t <= self.naechstes or self.tode > tode:
            return *self._ende((erg, ereignisse)), False
        beginn = max(self.naechstes, t0)
        self.naechstes = beginn + p.expovariate(1 / ALLE) + 5 * SCHRITT
        schaden, reaktion, dauer = self._vorfall(wache, leben, faehigkeit)
        if reaktion:                            # die Handlung ist abgebrochen: alles davon zurück, nur die Zeit ist weg
            self.__dict__.update(pickle.loads(vorher))
            self.naechstes = beginn + p.expovariate(1 / ALLE) + 5 * SCHRITT
            self.zaehler["abbrueche"] += 1
            self.ereignisse = []
            self._zeit(int(beginn - t0) + dauer)
            erg = {"typ": "ergebnis", "ok": False, "grund": "abgebrochen", "t": self.t}
            ereignisse = self.ereignisse
            if reaktion != "weg" and self.sorte[reaktion[1]] == "nutzen":
                self.zaehler["geholt"] += 1
                self._gib("bread" if p.random() < 0.5 else "iron_ingot", 1)
        else:
            self.ereignisse = ereignisse
        self._schaden(schaden)
        if self.leben <= 0:
            if schaden:
                self.zaehler["plotztode"] += 1
            erg["ok"] = False
            self.tode += 1
            self.ereignisse.append({"art": "tod", "daten": {}})
            self.inv, self.leben, self.hunger = {}, 1.0, 1.0
            self.dim, self.pos = "overworld", self.start
        return erg, self.ereignisse, bool(reaktion)

    def _ende(self, x):
        self.naechstes = max(self.naechstes, self.t)
        return x

    def _vorfall(self, wache, leben, faehigkeit=""):
        """-> (schaden, reaktion, dauer bis zum Ende der Reaktion)"""
        p = self.p
        namen = list(self.sorte)
        n = p.randint(1, 8)
        da = sorted(set(p.choices(namen, [self.haeufig[x] for x in namen], k=n)))
        p.shuffle(da)
        boese = "schwer", "gehend" if faehigkeit in GEHEN else "stehend"
        ernst = [x for x in da if self.sorte[x] in boese and p.random() < 0.8]
        klein = p.uniform(0.04, 0.08) if ernst or any(self.sorte[x] == "piekst" for x in da) else 0.0
        gross, glueck = p.uniform(0.2, 0.45) * self._schutz(), p.random()
        z = self.zaehler
        z["vorfaelle"] += 1
        z["schwer"] += bool(ernst)
        r = wache(da, 0.0, leben)
        if r == "weg":
            z["umsonst"] += not ernst
            s = klein + gross if ernst and glueck > 0.9 else 0.0
            z["getroffen"] += s > 0
            return s, r, 3 * SCHRITT
        if r and not ernst:
            return klein, r, 2 * SCHRITT
        if klein and not r:
            r = wache(da, klein, leben - klein)
            if r == "weg":
                z["umsonst"] += not ernst
                s = klein + (gross if ernst and glueck > 0.6 else 0.0)
                z["getroffen"] += s > klein
                return s, r, 4 * SCHRITT
        z["getroffen"] += bool(ernst)
        return klein + (gross if ernst else 0.0), r, 3 * SCHRITT
