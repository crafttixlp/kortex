"""Gefährliche Höhen: lernt aus Toden, in welcher Höhe es öfter stirbt, und wohin eine Handlung meistens führt.

Nichts ist vorgegeben, auch nicht, dass unten gefährlicher ist als oben. Es zählt nur der Vergleich mit dem eigenen Durchschnitt.
"""
from collections import deque

SCHICHT = 16        # so viele Blöcke Höhe gelten als eine Gegend
VORSCHUSS = 40      # so viele Handlungen lang zählt eine neue Schicht vor allem wie der Durchschnitt
GEDAECHTNIS = 60    # so viele letzte Höhenänderungen je Fähigkeit
SCHAERFE = 2        # doppelt so gefährlich: ein Viertel der Lust
DRANG = 0.6         # so sehr reizt höchstens, was aus einer gefährlichen Höhe herausführt
BEDENKLICH = 1.5    # so viel gefährlicher als der Durchschnitt muss eine Höhe dafür sein
SCHRITT = 4         # so viele Blöcke in die richtige Richtung reizen voll
SPRUNG = 100        # mehr Höhe auf einmal ist ein Neubeginn oder eine andere Welt, keine Folge der Handlung


class Gegend:
    def __init__(self):
        self.schicht = {}       # (dimension, schicht) -> [handlungen, tode]
        self.wohin = {}         # fähigkeit -> letzte Höhenänderungen
        self.n = self.tode = 0

    @staticmethod
    def _wo(ich, y=None):
        return ich.get("dimension"), int((ich["pos"][1] if y is None else y) // SCHICHT)

    def lerne(self, vor, handlung, nach, tot):
        s = self.schicht.setdefault(self._wo(vor["ich"]), [0, 0])
        s[0] += 1
        s[1] += tot
        self.n += 1
        self.tode += tot
        dy = nach["ich"]["pos"][1] - vor["ich"]["pos"][1]
        if not tot and vor["ich"].get("dimension") == nach["ich"].get("dimension") and abs(dy) <= SPRUNG:
            self.wohin.setdefault(handlung.partition(":")[0], deque(maxlen=GEDAECHTNIS)).append(dy)

    def gefahr(self, wo):
        """Tode je Handlung in dieser Schicht. Wenig bekannte Schichten zählen eher wie der Durchschnitt."""
        n, tode = self.schicht.get(wo, (0, 0))
        mittel = (self.tode + 0.5) / (self.n + 50)
        return (tode + VORSCHUSS * mittel) / (n + VORSCHUSS)

    def richtung(self, ich):
        """1 oder -1: dorthin liegt die nächste Höhe, in der es nicht öfter stirbt als sonst. 0: Es ist hier gut, oder es kennt keine bessere."""
        dim, hier = self._wo(ich)
        mittel = (self.tode + 0.5) / (self.n + 50)
        if not self.tode or self.gefahr((dim, hier)) < BEDENKLICH * mittel:
            return 0
        gut = [s for (d, s), (n, _) in self.schicht.items() if d == dim and n >= VORSCHUSS and self.gefahr((d, s)) <= mittel]
        return 0 if not gut else 1 if min(gut, key=lambda s: abs(s - hier)) > hier else -1

    def drang(self, ich, handlung):
        """Wie sehr reizt eine Handlung, weil sie erfahrungsgemäß aus der Gefahr führt?"""
        r, dy = self.richtung(ich), self.wohin.get(handlung.partition(":")[0])
        return DRANG * max(0.0, min(1.0, r * sum(max(-SCHRITT, min(SCHRITT, d)) for d in dy) / len(dy) / SCHRITT)) if r and dy else 0.0

    def lust(self, ich, handlung, ziel=None):
        """-> Faktor bis 1: Führt die Handlung dorthin, wo es öfter stirbt als sonst, lohnt sie sich weniger."""
        if not self.tode:
            return 1.0
        if ziel:
            g = self.gefahr(self._wo(ich, ziel[1]))
        else:
            y = ich["pos"][1]
            ys = [y + d for d in self.wohin.get(handlung.partition(":")[0], ())] + [y] * 3
            g = sum(self.gefahr(self._wo(ich, a)) for a in ys) / len(ys)
        return min(1.0, (self.tode + 0.5) / (self.n + 50) / g) ** SCHAERFE
