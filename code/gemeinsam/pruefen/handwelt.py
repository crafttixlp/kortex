"""Handwelt: Werkwelt, in der Griffe nur mit dem passenden Ding in der Hand etwas bewirken.

Welches Ding an welchem Ziel was bewirkt, wird je Saat ausgelost; aus Namen lässt sich nichts erraten. Von allen Paaren
aus Ziel und Ding wirken nur wenige. Wie der echte Körper: abbauen und angreifen nehmen selbst ein Werkzeug in die Hand,
ein Griff ohne Wirkung meldet "ging nicht", und "geht" nennt alles, was in Reichweite ist.
Handserver: dieselben Griffe in der Serverwelt.
griffe=False: dieselben Griffe, aber keiner bewirkt etwas. Das misst, was die zusätzliche Auswahl kostet.
"""
import random

from serverwelt import Serverwelt
from werkwelt import ART, HALTBAR, Werkwelt

FEST = "stone", "dirt", "log", "gravel", "crafting_table"
TIERE = "cow", "zombie", "spider"
DINGE = "stick", "planks", "bowl", "torch", "ladder", "door", "wooden_shovel", "wooden_axe", "cobblestone", "dirt", "stone_axe", "log"


class Griffe:
    """Der Teil mit den Griffen, für jede Welt, die auf Werkwelt aufbaut"""
    FEST, TIERE, DINGE = FEST, TIERE, DINGE

    def __init__(self, saat, griffe=True, **k):
        super().__init__(saat, **k)
        self.hand, self.wirkung, self.gewirkt = None, {}, {}
        r = random.Random(f"hand{saat}")
        if griffe:
            ziele = [("benutzen", z) for z in self.FEST] + [("nutzen_auf", z) for z in self.TIERE]
            r.shuffle(ziele)
            for i, ding in enumerate(r.sample(self.DINGE, 5)):       # fünf einzelne Wirkungen
                if (ziel := ziele[i])[1] == ding:
                    ziel = ziele[5]
                self.wirkung[ziel, ding] = f"fund{i}", r.random() < 0.5
            self.wirkung[ziele[6], "fund0"] = "fund5", True     # und eine, die eine andere voraussetzt
            self.wirkung[ziele[7], None] = "fund6", False       # und eine, bei der gleich ist, was er hält

    def hallo(self):
        h = super().hallo()
        for f in h["faehigkeiten"]:
            if f["name"] == "benutzen":
                f["argumente"][0]["haelt"] = True
        h["faehigkeiten"].append({"name": "nutzen_auf", "argumente": [{"name": "wesen", "art": "wesen", "haelt": True}]})
        return h

    def wahrnehmung(self):
        w = super().wahrnehmung()
        if self.hand not in self.inv:
            self.hand = None
        w["ich"]["hand"] = self.hand or ""
        w["geht"]["benutzen"] = [b["name"] for b in w["bloecke"]]
        w["geht"]["ausruesten"] = [d for d in self.inv if d != self.hand]
        return w

    def _nimm(self, art):
        """Der Körper wählt fürs Abbauen und Kämpfen selbst."""
        for stoff in reversed(HALTBAR):
            if f"{stoff}_{art}" in self.inv:
                self.hand = f"{stoff}_{art}"
                return

    def _ausruesten(self, ding):
        if ding not in self.inv or ding == self.hand:
            return False, 10
        self.hand = ding
        return True, 10

    def _griff(self, verb, ziel):
        for ding in (self.hand, None):
            if (treffer := self.wirkung.get(((verb, ziel), ding))) and (ding is None or ding in self.inv):
                fund, verbraucht = treffer
                if verbraucht and ding:
                    self._gib(ding, -1)
                self._gib(fund, 1)
                self.gewirkt[fund] = self.gewirkt.get(fund, 0) + 1
                return True, 40
        return None

    def _benutzen(self, block):
        if block not in self._hier():
            return False, 20
        return self._griff("benutzen", block) or super()._benutzen(block)

    def _nutzen_auf(self, art):
        if art not in self._wesen():
            return False, 20
        return self._griff("nutzen_auf", art) or (False, 20)

    def _abbauen(self, block):
        self._nimm(next((a for a in ART[:3] if block in {"axe": ("log", "planks"), "shovel": ("dirt", "gravel")}.get(a, ())), "pickaxe"))
        return super()._abbauen(block)

    def _angreifen(self, art):
        self._nimm("sword")
        return super()._angreifen(art)

    def _gib(self, k, n):
        super()._gib(k, n)
        if k == self.hand and k not in self.inv:
            self.hand = None


class Handwelt(Griffe, Werkwelt):
    pass


class Handserver(Griffe, Serverwelt):
    """Dasselbe in der Serverwelt: Ziele sind oft unerreichbar, Wesen bewegen sich und wehren sich, beim Tod ist alles weg.
    Der Körper bietet wie mit EXTRA=nutzen alles zum In-die-Hand-Nehmen an."""
    FEST = "stone", "log", "water", "crafting_table", "gravel"
    TIERE = "cow", "zombie", "drowned"
    DINGE = "dirt", "gravel", "sand", "coarse_dirt", "log", "planks", "stick", "cobblestone", "rotten_flesh", "crafting_table", "wooden_pickaxe", "bowl"

    def wahrnehmung(self):
        w = super().wahrnehmung()
        w["geht"]["nutzen_auf"] = sorted({x["art"] for x in w["wesen"]})
        return w

    def _benutzen(self, block):
        if block in self._hier() and not self._fest("nah" + block, self.w["erreichbar"]["benutzen"]):
            return Serverwelt._benutzen(self, block)
        return super()._benutzen(block)

    def _nutzen_auf(self, art):
        da = [f for f in self.feinde + self._leute() + self._tiere() if f["art"] == art and not f["hoch"]]
        if art != "cow" and not da or art == "cow" and "cow" not in self._hier():
            self.grund = "ziel_verloren"
            return False, 60
        hin = int(min((f["ab"] for f in da), default=5) * 9)
        self.grund = "keine_wirkung"
        ok, dauer = self._griff("nutzen_auf", art) or (False, 20)
        return ok, hin + dauer
