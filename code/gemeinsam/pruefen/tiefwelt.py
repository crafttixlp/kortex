"""Karge Übungswelt mit Höhe, nach den R5-Tagebüchern vom echten Server (28.12.2026).

Graben führt manchmal hinab und bringt Erde oder Kies, hinauf kommt er nur mühsam. Unten gibt es Erz, aber keine Kühe und kein Holz.
gefahr: Tode je Handlung unter der Erde. 0 ist die Gegenprobe: Dann darf das Meiden nichts kosten.
zaeh: hinaus bringt ihn je Aufruf nur eine Viertelschicht höher und gilt bis oben als misslungen, wie auf dem Server.
falle: nach den R7-Tagebüchern. An vielen Orten ist eine Höhle offen: Er sieht von oben Gestein und Erz in der Tiefe und kann hinlaufen.
Hinauf kommt er noch viel seltener als mit zaeh, fast jeder Abstieg endet mit dem Tod.
"""
import random

from kargwelt import Kargwelt

HOCH = 16


class Tiefwelt(Kargwelt):
    def __init__(self, saat, gefahr=0.05, zaeh=False, falle=False, **k):
        super().__init__(saat, instinkt=True, **k)
        self.zaeh, self.stufe, self.falle = zaeh or falle, 0, falle
        self.gefahr, self.z = gefahr, random.Random(f"tief{saat}")
        self.tiefe, self.unten, self.tieftode, self.zuege_unten = 0, {}, 0, 0

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"] += [{"name": "graben", "argumente": []}, {"name": "hinaus", "argumente": []}]
        return h

    def _hier(self):
        if not self.tiefe or self.dim != "overworld":
            return super()._hier()
        k = self.pos, self.tiefe
        if k not in self.unten:
            z = random.Random(f"{self.pos}{self.tiefe}")
            self.unten[k] = {"stone": 99, "dirt": 9, **{n: m for n, p, m in (
                ("coal_ore", 0.3, 8), ("iron_ore", 0.25, 6), ("gravel", 0.3, 4)) if z.random() < p}}
        return self.unten[k]

    def wahrnehmung(self):
        w = super().wahrnehmung()
        y = 64 - HOCH * self.tiefe + 4 * self.stufe
        for x in (w["ich"], *w["bloecke"], *w["wesen"]):
            x["pos"] = [x["pos"][0], y, x["pos"][2]]
        if self.falle and not self.tiefe and self.dim == "overworld":
            z = random.Random(f"höhle{self.pos}")
            if z.random() < 0.5:
                t = z.randint(2, 5)
                w["bloecke"] += [{"name": n, "pos": [self.pos[0], 64 - HOCH * t, self.pos[2]]} for n, p in (
                    ("stone", 1), ("deepslate", 0.6), ("coal_ore", 0.4), ("iron_ore", 0.3), ("lapis_ore", 0.3)) if z.random() < p]
        w["geht"]["graben"], w["geht"]["hinaus"] = [None], [None] if self.tiefe else []
        return w

    def handle(self, faehigkeit, arg=None):
        war = self.tiefe if self.dim == "overworld" else 0
        self.zuege_unten += war > 0
        self.toedlich = war and self.z.random() < self.gefahr
        e, er = super().handle(faehigkeit, arg)
        if any(x["art"] == "tod" for x in er):
            self.tieftode += war > 0
            self.tiefe = self.stufe = 0
        elif self.dim != "overworld":
            self.tiefe = 0
        return e, er

    def _zeit(self, dauer):
        super()._zeit(dauer)
        if getattr(self, "toedlich", False):
            self._schaden(1.0)

    def _graben(self, _):
        if self.dim != "overworld":
            return False, 40
        if self.z.random() < 0.3:
            self.tiefe, self.stufe = min(5, self.tiefe + 1), 0
        self._gib("dirt" if self.z.random() < 0.7 else "gravel", 1)
        return True, 100

    def _hinaus(self, _):
        if not self.tiefe or self.z.random() > (0.5 if self.tiefe < 4 else 0.2) * (0.3 if self.falle else 1):
            return False, 100
        self.stufe += 1
        if self.zaeh and self.stufe < 4:        # höher gekommen, aber noch nicht draußen
            return False, 100
        self.tiefe, self.stufe = self.tiefe - 1, 0
        return not self.zaeh or not self.tiefe, 200

    def _erkunden(self, _):
        if not self.tiefe or self.dim != "overworld":
            return super()._erkunden(_)
        x, self.stufe = self.z.random(), 0
        self.tiefe = max(1, min(5, self.tiefe + (1 if x < 0.2 else -1 if x < 0.36 else 0)))
        t = self.tiefe
        r = super()._erkunden(_)            # derselbe Stollen, ein anderer Ort
        self.tiefe = t
        return r

    def _gehe_zu(self, ort):
        t = round((64 - ort[1]) / HOCH) if self.dim == "overworld" else 0
        if t != self.tiefe and self.z.random() > ((0.02 if self.falle else 0.15) if t < self.tiefe else 0.9 if self.falle else 0.5):
            return False, 100               # kein Weg
        r = super()._gehe_zu((ort[0], 64, ort[2]))
        if r[0]:
            self.tiefe, self.stufe = max(0, t), 0
        return r
