"""Vergleichsfassung nach sprechen/regelfinder.py: statt einer geprüften Regel viele kleine gelernte Gewichte (Waehler, unverändert).
Gründe sind dieselben Vergleiche, die auch regeln.py anstellen kann."""
from kortex.regeln import Regeln
from regelfinder import Waehler


class Gewichte(Regeln):
    def _vermute(self, wo):
        self.alt = getattr(self, "alt", {})
        self.alt[wo] = None                     # erst lernen, wenn es gebraucht wird

    def _uebe(self, wo):
        fs = [f for x in self.faelle[wo].values() for f in x]
        bed, w = self._bedingungen(fs), Waehler()
        for _ in range(Waehler.RUNDEN):
            for f in fs:
                gr = self._gruende(bed, f.ding, f.hat)
                w.lerne([(gr, False), (gr, True)], int(f.y))
        return bed, w

    def _gruende(self, bed, ding, hat):
        return [("immer", 1.0)] + [((b, g), 1.0) for b in bed if (g := self._gilt(b, ding, hat)) is not None]

    def geprueft(self, wo):
        return []

    def aussicht(self, handlung, versucht, gelungen, sonst, wissen=None):
        verb, _, ding = handlung.partition(":")
        wo = verb, "gelingen"
        if wo not in getattr(self, "alt", {}):
            return super().aussicht(handlung, versucht, gelungen, sonst, wissen)
        if self.alt[wo] is None:
            self.alt[wo] = self._uebe(wo)
        bed, w = self.alt[wo]
        gr = self._gruende(bed, ding, self._dabei(ding))
        return w.chancen([(gr, False), (gr, True)])[1]
