"""Karge Übungswelt nach dem ersten Lauf auf dem echten Server: vieles ist aussichtslos, Hunger kommt schneller.

Dazu kommen fünf Fähigkeiten ohne Argument, die nie gelingen, und 40 Rezepte, für die es die Zutaten nicht gibt.
"""
from uebungswelt import Welt

SACKGASSEN = ["truhe_leeren", "dorf_angreifen", "dorf_pluendern", "platzieren", "fliehen"]


class Kargwelt(Welt):
    def __init__(self, saat, instinkt=False, hunger=3, karg=True, kaputt=0, **k):
        super().__init__(saat, **k)
        self.instinkt, self.hungertempo = instinkt, hunger
        self.kaputt = kaputt                    # so viele Handlungen lang scheitert jedes Abbauen, wie beim ersten Körper
        if karg:                                # Kühe nur an drei Orten, wie auf dem echten Server Essen selten war
            da = [p for p, o in self.orte["overworld"].items() if "cow" in o]
            for p in da[3:]:
                del self.orte["overworld"][p]["cow"]
                self.vorrat["overworld"][p].pop("cow", None)
        for i in range(40):
            self.rezept[f"kram{i}"] = ({f"teil{i}": 1 + i % 3}, None, None, 1)
        for name in SACKGASSEN:
            setattr(self, "_" + name, lambda _: (False, 20))

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"] += [{"name": n, "argumente": []} for n in SACKGASSEN]
        h["faehigkeiten"].append({"name": "ausruesten", "argumente": [{"name": "gegenstand", "art": "gegenstand"}]})
        if self.instinkt:
            next(f for f in h["faehigkeiten"] if f["name"] == "essen")["hilft"] = ["hunger"]
        return h

    def wahrnehmung(self):
        w = super().wahrnehmung()
        if self.instinkt:                       # wie das Rezeptbuch im Spiel: was mit dem Besitz jetzt geht
            w["geht"] = {"herstellen": [d for d, (zutaten, werkzeug, _, _) in self.rezept.items() if all(
                self.inv.get(k, 0) >= n for k, n in zutaten.items()) and (not werkzeug or werkzeug in self.inv)],
                         "abbauen": [b for b, (werkzeuge, _, _) in self.abbau.items() if b in self._hier() and (
                             not werkzeuge or any(x in self.inv for x in werkzeuge))], **{n: [] for n in SACKGASSEN}}
        return w

    def handle(self, faehigkeit, arg=None):
        self.kaputt -= 1
        return super().handle(faehigkeit, arg)

    def _abbauen(self, block):
        return (False, 60) if self.kaputt >= 0 else super()._abbauen(block)

    def _ausruesten(self, ding):                # gelingt immer, bewirkt nichts
        return ding in self.inv, 10

    def _zeit(self, dauer):
        schlaf = self._schlaf
        self.hunger = max(0.0, self.hunger - (self.hungertempo - 1) * (400 if schlaf else dauer) / 30000)
        super()._zeit(dauer)
