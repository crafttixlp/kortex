"""Enge: das Gefühl festzustecken. Angeboren ist nur das Gefühl. Was dagegen hilft, lernt es.

Das Gefühl: Seit vielen Handlungen kam es nirgends hin, wo es nicht eben schon war, und bekam auch nichts Neues.
Gelernt wird je Fähigkeit, wie weit sie zuletzt im Mittel in EINE Richtung führte. Hin und zurück hebt sich auf,
darum zählt Pendeln nichts. Ob hinauf, zur Seite oder ganz anders, ist nirgends vorgegeben.
"""
import math
from collections import deque

FRUEHESTENS = 30    # so viele Handlungen ohne Fortschritt sind noch normal
VOLL = 90           # nach so vielen ist das Gefühl am stärksten
WEIT = 16           # so viele Blöcke weg vom alten Fleck gelten als weggekommen
SCHRITT = 4         # so viele Blöcke je Handlung helfen voll
GEDAECHTNIS = 12    # so viele letzte Versuche je Fähigkeit
ZUVERSICHT = 1      # so viele gedachte gute Versuche hat jede Fähigkeit am Anfang
MERKT = 300         # so viele Handlungen lang gilt ein alter Fleck nicht als neu: Zwischen zweien pendeln ist kein Fortkommen
SPRUNG = 100        # weiter auf einmal ist ein Neubeginn, keine Folge der Handlung


class Enge:
    def __init__(self):
        self.flecke = []            # (dimension, ort, nr), wo es zuletzt war
        self.nr = 0
        self.seit = 0               # Handlungen seit dem letzten Fortschritt
        self.hatte = set()          # Dinge, die es seitdem schon hatte
        self.wege = {}              # fähigkeit -> letzte Verschiebungen
        self.bewegt = False         # brachte die letzte Handlung es ein Stück weiter?

    def lerne(self, vor, handlung, nach, tot, abgebrochen=False):
        a, b = vor["ich"], nach["ich"]
        weg = [y - x for x, y in zip(a["pos"], b["pos"])]
        gleich = a.get("dimension") == b.get("dimension") and not tot and math.hypot(*weg) <= SPRUNG
        self.bewegt = gleich and math.hypot(*weg) >= 1
        if gleich and not abgebrochen:
            self.wege.setdefault(handlung.partition(":")[0], deque(maxlen=GEDAECHTNIS)).append(weg)
        dinge = {k for k, n in (nach.get("inventar") or {}).items() if n}
        self.nr += 1
        if not self.flecke:
            self.flecke, self.hatte = [(a.get("dimension"), a["pos"], self.nr)], {k for k, n in (vor.get("inventar") or {}).items() if n}
        neu = dinge - self.hatte
        self.hatte |= dinge
        self.seit += 1
        if tot:
            self.flecke = []
        nah = [f[0] == b.get("dimension") and math.dist(f[1], b["pos"]) < WEIT for f in self.flecke]
        fort = not any(nah)
        self.flecke = [(*f[:2], self.nr) if n else f for f, n in zip(self.flecke, nah) if n or self.nr - f[2] < MERKT]
        if fort:
            self.flecke.append((b.get("dimension"), b["pos"], self.nr))
        if fort or neu:
            self.seit, self.hatte = 0, dinge

    def drang(self):
        """0..1: Wie dringend will es hier weg?"""
        return max(0.0, min(1.0, (self.seit - FRUEHESTENS) / (VOLL - FRUEHESTENS)))

    def hilft(self, handlung):
        """0..1: Wie weit führt diese Fähigkeit erfahrungsgemäß fort, wenn es dabei bleibt? Unbekanntes verdient einen Versuch."""
        w = self.wege.get(handlung.partition(":")[0], ())
        mittel = math.hypot(*(sum(v[i] for v in w) for i in range(3))) if w else 0.0
        return min(1.0, (mittel + ZUVERSICHT * SCHRITT) / (len(w) + ZUVERSICHT) / SCHRITT)
