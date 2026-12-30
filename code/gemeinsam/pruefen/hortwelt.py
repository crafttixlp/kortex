"""Übungswelten mit Unterschlupf: Aus vier Blöcken Baustoff kann er sich verschanzen.

Drinnen trifft ihn nichts von draußen, er sieht nur Wände und keine Wesen. Essen, herstellen, warten und schlafen geht drinnen,
alles andere führt hinaus, und der Unterschlupf ist weg. Der Körper sagt nur, wann es geht. Dass es schützt, sagt er nicht.
"""
STOFF = "dirt", "cobblestone", "planks", "log"
MENGE = 4
DRINNEN = "warten", "schlafen", "essen", "herstellen", "ausruesten", "verschanzen"


def hort(Welt):
    class Hortwelt(Welt):
        drin, verschanzt, drinzeit = False, 0, 0

        def hallo(self):
            h = super().hallo()
            h["faehigkeiten"].append({"name": "verschanzen", "argumente": []})
            return h

        def _geht_hinein(self):
            return not self.drin and sum(self.inv.get(s, 0) for s in STOFF) >= MENGE

        def _verschanzen(self, _):
            if not self._geht_hinein():
                return False, 10
            n = MENGE
            for s in STOFF:
                k = min(n, self.inv.get(s, 0))
                if k:
                    self._gib(s, -k)
                    n -= k
            self.verschanzt += 1
            self.hinein = True
            return True, 60

        def handle(self, faehigkeit, arg=None):
            if self.drin and faehigkeit not in DRINNEN:
                self.drin = False
            self.hinein, t = False, self.t
            e, er = super().handle(faehigkeit, arg)
            if any(x["art"] == "tod" for x in er):
                self.drin = False
            elif self.drin:
                self.drinzeit += self.t - t
            elif self.hinein:
                self.drin = True
                if getattr(self, "da", None):
                    self.da = None              # draußen verliert der Verfolger das Interesse
            return e, er

        def _zeit(self, dauer):
            if self.drin:
                self._im_bett = True            # die Nacht kommt nicht herein
            super()._zeit(dauer)
            if self.drin and getattr(self, "da", None):
                self.da = None

        def wahrnehmung(self):
            w = super().wahrnehmung()
            if self.drin:
                w["wesen"] = []
                w["bloecke"] = [{"name": "wand", "pos": list(w["ich"]["pos"])}]
            w.setdefault("geht", {})["verschanzen"] = [None] if self._geht_hinein() else []
            return w
    return Hortwelt
