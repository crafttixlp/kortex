"""Gefährliche Höhen: lernt aus Toden, in welcher Höhe es öfter stirbt, und wohin eine Handlung meistens führt.

Nichts ist vorgegeben, auch nicht, dass unten gefährlicher ist als oben. Es zählt nur der Vergleich mit dem eigenen Durchschnitt.
"""
from collections import Counter, deque

SCHICHT = 16        # so viele Blöcke Höhe gelten als eine Gegend
VORSCHUSS = 40      # so viele Handlungen lang zählt eine neue Schicht vor allem wie der Durchschnitt
GEDAECHTNIS = 60    # so viele letzte Höhenänderungen je Fähigkeit
SCHAERFE = 2        # doppelt so gefährlich: ein Viertel der Lust
DAHEIM = 0.2        # so oft muss ein Leben in einer Schicht angefangen haben, damit sie als daheim gilt
SPRUNG = 100        # mehr Höhe auf einmal ist ein Neubeginn oder eine andere Welt, keine Folge der Handlung


class Gegend:
    def __init__(self, heimkehr=False):
        self.heimkehr = heimkehr
        self.wach = Counter()   # (dimension, schicht) -> so oft fing dort ein Leben an
        self.reise, self.neu = set(), True      # Schichten seit dem letzten Mal daheim, noch kein Schritt in diesem Leben
        self.zurueck = {}       # (dimension, schicht) -> [Aufenthalte, davon lebend heimgekommen]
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
        self._heimweg(vor, nach, tot)
        self.n += 1
        self.tode += tot
        dy = nach["ich"]["pos"][1] - vor["ich"]["pos"][1]
        if not tot and vor["ich"].get("dimension") == nach["ich"].get("dimension") and abs(dy) <= SPRUNG:
            self.wohin.setdefault(handlung.partition(":")[0], deque(maxlen=GEDAECHTNIS)).append(dy)

    def _daheim(self, wo):
        """Daheim ist, wo seine Leben öfter anfangen."""
        return self.wach[wo] >= DAHEIM * self.wach.total()

    def _heimweg(self, vor, nach, tot):
        hier, dort = self._wo(vor["ich"]), self._wo(nach["ich"])
        if self.neu:
            self.wach[hier] += 1
        self.reise.add(hier)
        self.neu = bool(tot)
        if tot:
            heil = 0
        elif self._daheim(dort):
            heil = 1
        else:
            return
        for s in self.reise:
            z = self.zurueck.setdefault(s, [0, 0])
            z[0] += 1
            z[1] += heil
        self.reise = set()

    def rueckkehr(self, wo):
        """0..1: So oft kam es von dort lebend heim. Unbekanntes gilt als sicher, sonst ginge es nie irgendwohin."""
        if not self.wach or self._daheim(wo):
            return 1.0
        n, heil = self.zurueck.get(wo, (0, 0))
        return (heil + 1) / (n + 1)

    def _heil(self, ich, ziel, ys):
        """-> Faktor bis 1: Kommt es vom Ziel seltener heim als von hier?"""
        orte = [self._wo(ich, ziel[1])] if ziel else [self._wo(ich, y) for y in ys]
        return min(1.0, sum(map(self.rueckkehr, orte)) / len(orte) / self.rueckkehr(self._wo(ich)))

    def gefahr(self, wo):
        """Tode je Handlung in dieser Schicht. Wenig bekannte Schichten zählen eher wie der Durchschnitt."""
        n, tode = self.schicht.get(wo, (0, 0))
        mittel = (self.tode + 0.5) / (self.n + 50)
        return (tode + VORSCHUSS * mittel) / (n + VORSCHUSS)

    def lust(self, ich, handlung, ziel=None):
        """-> Faktor bis 1: Führt die Handlung dorthin, wo es öfter stirbt als sonst, lohnt sie sich weniger."""
        if not self.tode:
            return 1.0
        y = ich["pos"][1]
        ys = [y + d for d in self.wohin.get(handlung.partition(":")[0], ())] + [y] * 3
        heil = self._heil(ich, ziel, ys) if self.heimkehr else 1.0
        if ziel:
            g = self.gefahr(self._wo(ich, ziel[1]))
        else:
            g = sum(self.gefahr(self._wo(ich, a)) for a in ys) / len(ys)
        return heil * min(1.0, (self.tode + 0.5) / (self.n + 50) / g) ** SCHAERFE
