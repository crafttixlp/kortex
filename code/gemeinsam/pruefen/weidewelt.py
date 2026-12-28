"""Karge Übungswelt, die wie der Körper auf dem Server meldet (nach den Tagebüchern vom 28.12.2026).

"geht" enthält auch angreifen, essen und benutzen, also nur, was hier und jetzt geht. Tiere laufen umher und sind oft
gerade nicht zu sehen, obwohl sie in der Nähe sind.
"""
import random

from kargwelt import Kargwelt


class Weidewelt(Kargwelt):
    SICHTBAR = 0.5      # so oft ist ein Tier in der Nähe wirklich zu sehen
    TAKT = 400          # so lange bleibt es stehen und sichtbar oder nicht

    def __init__(self, saat, **k):
        super().__init__(saat, instinkt=True, unscharf=True, **k)
        self.wo = f"weide{saat}"

    def _sicht(self, art):
        """-> Versatz des Tiers von seinem Platz oder None, wenn es gerade verdeckt ist"""
        z = random.Random(f"{self.wo}{self.dim}{self.pos}{art}{self.t // self.TAKT}")
        return None if z.random() > self.SICHTBAR else (z.uniform(-9, 9), z.uniform(-9, 9))

    def wahrnehmung(self):
        w, tiere = super().wahrnehmung(), {"cow", "villager"}
        da = []
        for x in w["wesen"]:
            if x["art"] in tiere:
                v = self._sicht(x["art"])
                if v is None:
                    continue
                x["pos"] = [round(x["pos"][0] + v[0], 1), x["pos"][1], round(x["pos"][2] + v[1], 1)]
            da.append(x)
        w["wesen"] = da
        w["geht"].update(angreifen=sorted({x["art"] for x in da}), benutzen=[b["name"] for b in w["bloecke"]],
                         essen=sorted(d for d in self.inv if d in self.essbar) if self.hunger <= 0.98 else [])
        return w
