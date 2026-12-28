"""Regelland: ein Leben in einer Welt mit verborgenem Gesetz (gesetze.py). Nach 400 Handlungen Heimat kommt er mit leeren Händen
in ein Land, in dem alles neu ist: Dinge, Wesen, Stoffe und Werkzeuge, darunter stärkere, als er je hatte.
Dazu gibt es Rezepte für nutzlose Dinge aus denselben Stoffen.
Mit geht=True meldet der Körper wie in Minecraft, was gerade möglich ist und was Rezepte brauchen."""
import math

from gesetze import Gesetz
from uebungswelt import Welt

BLOECKE, WESEN, NUTZLOS = 16, 10, 6


class Regelland(Welt):
    def __init__(self, saat, art, geht=False, umbruch=False):
        super().__init__(saat, unscharf=False)
        self.art, self.geht, self.kennt = art, geht, set()
        g = Gesetz(saat, art)
        self.recht = {"heimat": g, "neuland": g}
        if umbruch:                             # im neuen Land gilt ein anderes Gesetz derselben Art
            self.recht["neuland"] = Gesetz(f"{saat}neu", art)
            self.recht["neuland"].vergeben = g.vergeben
        self.eigen, self.land, self.rezept, self.beute, self.gegner, self.essbar = {}, {}, {}, {}, {}, {}
        self.orte, self.vorrat, self.dinge = {}, {}, {}
        for land, staerken in (("heimat", (2.5, 4.0, 4.5)), ("neuland", (4.0, 6.0, 8.0))):
            self._fuelle(land, staerken)
            self._karte(land)
        self.besucht, self.inv, self.tode = {}, {}, 0
        self.ziehe_um("heimat")

    def _fuelle(self, land, staerken):
        g, r = self.recht[land], self.r
        a, b, beere, fleisch = (g.name() for _ in range(4))
        self.essbar.update({beere: 0.15, fleisch: 0.3})
        # Fünf weiche Dinge und die übrigen gemischt, damit es in jedem Land irgendwie losgeht
        dinge = [g.ding(g.weich * 0.9) for _ in range(5)] + [g.ding() for _ in range(BLOECKE - 5)]
        for d in dinge[:5]:
            g.klar.pop(d, None)
        for i, d in enumerate(dinge):
            self.beute[d] = beere if i < 2 else a if i < 5 else b
            if i < 5 and g.art == "keins":
                g.klar[d] = True
        *worte, ohne = r.sample("abcd" if g.wort_w == "fib" else "efgh", 4)
        for s, wort, zutaten in zip(staerken, worte, ({a: 3}, {a: 3, b: 2}, {a: 5, b: 3})):
            self.rezept[g.werkzeug(s, wort)] = (zutaten, None, None, 1)
        for _ in range(NUTZLOS):                # sieht aus wie Werkzeug, taugt aber wenig
            self.rezept[g.werkzeug(round(r.uniform(0.3, 1.5), 2), wort=ohne)] = ({a: r.randint(2, 4), b: r.randint(1, 4)}, None, None, 1)
        for i in range(WESEN):
            w = g.ding()
            g.klar.pop(w, None)
            boese = g.eigen[w][g.q] > 4 if g.art != "keins" else r.random() < 0.5
            self.gegner[w] = (0.6 if boese else 0, fleisch, 2)
            dinge.append(w)
        self.dinge[land] = dinge
        self.land.update({d: land for d in dinge})
        self.eigen.update(g.eigen)

    def _karte(self, land):
        r, ps = self.r, []
        while len(ps) < 25:
            p = (r.randint(-120, 120), 64, r.randint(-120, 120))
            if all(math.dist(p, q) >= 24 for q in ps):
                ps.append(p)
        self.orte[land] = {p: {} for p in ps}
        for d in self.dinge[land]:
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

    def _kann(self, ding, hat=None, ausnahme=True):
        hat = self.inv if hat is None else hat
        return self.recht[self.land[ding]].klappt(ding, [h for h in hat if h in self.rezept], ausnahme)

    def wahrnehmung(self):
        w = super().wahrnehmung()
        # Rezepte, von denen er schon eine Zutat kennt: Er sieht, wie das Ergebnis aussieht
        self.kennt.update(self.inv)
        bekannt = [x for x, (z, *_) in self.rezept.items() if self.kennt & z.keys()]
        w["eigenschaften"] = {d: self.eigen[d] for d in [*self._hier(), *self.inv, *bekannt] if d in self.eigen}
        if self.geht:
            w["braucht"] = {"herstellen": {x: {"hat": self.rezept[x][0]} for x in bekannt}}
            w["geht"] = {"abbauen": [d for d in self._hier() if d in self.beute and self._kann(d)],
                         "herstellen": [x for x, (z, *_) in self.rezept.items() if all(self.inv.get(k, 0) >= n for k, n in z.items())],
                         "essen": [x for x in self.essbar if x in self.inv] if self.hunger < 0.98 else []}
        return w

    def handle(self, faehigkeit, arg=None):
        dim = self.dim
        e = super().handle(faehigkeit, arg)
        if self.dim not in self.orte:
            self.dim, self.pos = dim, self.start
        return e

    def _zeit(self, dauer):
        nacht, self.nacht = self.nacht, lambda: False
        super()._zeit(dauer)
        self.nacht = nacht

    def _abbauen(self, block):
        if block not in self._hier() or block not in self.beute:
            return False, 20
        if not self._kann(block):
            return False, 80
        self._weg(block)
        self._gib(self.beute[block], 2)
        return True, 60
