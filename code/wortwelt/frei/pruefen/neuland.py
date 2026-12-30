"""Neuland: Nach einer Lehrzeit in der Heimat kommt Kortex mit leeren Händen in ein Land, in dem er kein Ding je gesehen hat.

Alles gehört zu verborgenen Familien (Holz, Erz, Beeren, Raubtiere ...). Der Körper meldet nur Eigenschaften, nie die Familie.
Farbe und Klang sind bedeutungslos. Jedes fünfte neue Ding täuscht: Es sieht aus wie eine Familie und verhält sich wie eine andere.
Namen: "sprechend" (gemeinsame Endung wie bei echten Spielen) oder "stumm" (sinnlose Silben).
"""
import math
import random

from uebungswelt import Welt

# familie: (stoff, härte, breite, höhe) der Dinge; was sie tun, steht in Neuland._fuelle
BLOECKE = {"holz": ("faserig", 2, 1, 1), "erde": ("krümelig", 0.5, 1, 1), "stein": ("mineral", 1.5, 1, 1),
           "erz": ("mineral", 3, 1, 1), "strauch": ("blatt", 0.2, 0.8, 0.8), "nessel": ("blatt", 0.4, 0.6, 1.6)}
WESEN = {"weidetier": ("fell", 1, 1.1, 1.3), "raubtier": ("fell", 1, 0.6, 1.95), "riese": ("panzer", 5, 1.6, 2.9), "kleintier": ("fell", 1, 0.4, 0.5)}
FARBEN = ["rot", "grün", "blau", "gelb", "braun", "grau", "weiß", "schwarz"]
KLANG = ["hell", "dumpf", "leise", "laut", "rau"]
JE = 4                          # Arten je Familie und Land


class Neuland(Welt):
    def __init__(self, saat, namen="sprechend", taeuschung=0.2):
        super().__init__(saat, unscharf=False)
        r = self.r = random.Random(f"neuland{saat}")
        self.rezept = {"axt": ({"stab": 3}, None, None, 1), "hacke": ({"stab": 2, "brocken": 3}, None, None, 1),
                       "bett": ({"stab": 4, "fell": 2}, None, None, 1)}
        self.abbau, self.gegner, self.essbar, self.gift = {}, {}, {}, {}
        self.familie, self.taeuscht, self.eigen, self.stich, self.land = {}, set(), {}, {}, {}
        self.vergeben = set()
        self.dinge = {}
        for land in ("heimat", "neuland"):
            self._fuelle(land, r, namen, taeuschung if land == "neuland" else 0.0)
        self.orte, self.vorrat = {}, {}
        for land in ("heimat", "neuland"):
            self._karte(land, r)
        self.besucht, self.inv, self.tode = {}, {}, 0
        self.ziehe_um("heimat")

    def _name(self, r, familie, namen):
        while True:
            silben = "".join(r.choice("bdfgklmnprstvz") + r.choice("aeiou") for _ in range(3))
            if silben not in self.vergeben:
                self.vergeben.add(silben)
                return f"{silben}_{familie}" if namen == "sprechend" else silben

    def _aussehen(self, r, vorbild):
        stoff, haerte, breite, hoehe = vorbild
        streu = lambda x: round(x * r.uniform(0.85, 1.18), 2)
        return {"stoff": stoff, "härte": streu(haerte), "breite": streu(breite), "höhe": streu(hoehe),
                "farbe": r.choice(FARBEN), "klang": r.choice(KLANG), "glanz": round(r.random(), 2)}

    def _fuelle(self, land, r, namen, taeuschung):
        self.dinge[land] = []
        for tafel in (BLOECKE, WESEN):
            for f in tafel:
                for _ in range(JE):
                    schein = f
                    if r.random() < taeuschung:
                        schein = r.choice([x for x in tafel if x != f])
                    d = self._name(r, schein, namen)
                    self.eigen[d], self.familie[d], self.land[d] = self._aussehen(r, tafel[schein]), f, land
                    if schein != f:
                        self.taeuscht.add(d)
                    self.dinge[land].append(d)
                    if f == "holz":
                        self.abbau[d] = ((), "stab", 2)
                    elif f == "erde":
                        self.abbau[d] = ((), "krume", 1)
                    elif f == "stein":
                        self.abbau[d] = (("axt", "hacke"), "brocken", 2)
                    elif f == "erz":
                        self.abbau[d] = (("hacke",), "metall", 1)
                    elif f in ("strauch", "nessel"):
                        self.abbau[d] = ((), "beere", 2)
                        self.stich[d] = 0.35 if f == "nessel" else 0
                    else:
                        self.gegner[d] = {"weidetier": (0, "fleisch", 2), "raubtier": (0.5, "fell", 1),
                                          "riese": (1.2, "horn", 1), "kleintier": (0, "fell", 1)}[f]
        self.essbar = {"beere": 0.15, "fleisch": 0.3}

    def _karte(self, land, r):
        ps = []
        while len(ps) < 25:
            p = (r.randint(-120, 120), 64, r.randint(-120, 120))
            if all(math.dist(p, q) >= 24 for q in ps):
                ps.append(p)
        self.orte[land] = {p: {} for p in ps}
        for d in self.dinge[land]:              # jedes Ding an sechs Orten
            for p in r.sample(ps, 6):
                self.orte[land][p][d] = 3 if d in self.gegner else 6
        self.vorrat[land] = {p: dict(v) for p, v in self.orte[land].items()}

    def ziehe_um(self, land):
        self.dim, self.pos = land, next(iter(self.orte[land]))
        self.start, self.inv, self.leben, self.hunger = self.pos, {}, 1.0, 1.0

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"] = [f for f in h["faehigkeiten"] if f["name"] not in ("angeln", "benutzen")]
        for f in h["faehigkeiten"]:
            if f["name"] == "herstellen":
                f["argumente"][0]["werte"] = sorted(self.rezept)
            if f["name"] == "essen":
                f["hilft"] = ["hunger"]
        return h

    def _wesen(self):
        return {k: n for k, n in self._hier().items() if k in self.gegner}

    def wahrnehmung(self):
        w = super().wahrnehmung()
        w["eigenschaften"] = {d: self.eigen[d] for d in self._hier()}
        return w

    def handle(self, faehigkeit, arg=None):
        dim = self.dim
        e = super().handle(faehigkeit, arg)
        if self.dim not in self.orte:           # gestorben: im selben Land wieder aufwachen
            self.dim, self.pos = dim, self.start
        return e

    def _zeit(self, dauer):
        nacht, self.nacht = self.nacht, lambda: False       # hier zählt nur, was er selbst anstellt
        super()._zeit(dauer)
        self.nacht = nacht

    def _abbauen(self, block):
        ok, dauer = super()._abbauen(block)
        if ok and self.stich.get(block):
            self._schaden(self.stich[block] * self.r.uniform(0.7, 1.3))
        return ok, dauer
