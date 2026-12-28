"""Drang: Kortex entscheidet selbst, ob ihm ein Gedanke wichtig genug ist, um davon zu schreiben.

Drang = Wichtigkeit x Neuheit + was er über die Art Gedanken gelernt hat - wie sehr er sich gerade schon mitgeteilt hat.
Mehrere Kortexe schreiben demselben Leser. Jeder entscheidet für sich, bekommt aber mit, was die anderen schrieben
und wie es ankam. Es gibt keine feste Zahl von Nachrichten. Ungelesenes zählt nicht: Dann war nur niemand da.
"""

SCHWELLE = 0.5
GESTILLT = 0.35         # so viel Drang nimmt ihm eine eigene Nachricht
GEHOERT = 0.1           # so viel nimmt ihm die Nachricht eines anderen
ABKLINGEN = 1800        # nach so vielen Sekunden ist davon noch die Hälfte übrig
NEU_NACH = 4 * 3600     # so schnell wird etwas wieder erzählenswert (halbe Ermüdung)
NACHSICHT = 3 * 86400   # so schnell verblasst, dass etwas nicht interessiert hat (Hälfte)
ZWEIFEL = {"": 8.0, "art": 3.0}     # so viele Antworten wiegt der Zweifel: am Schreiben überhaupt, an dieser Art
VERGESSEN = 0.99        # alte Antworten zählen langsam weniger


class Drang:
    def __init__(self, lernt=True):
        self.lernt = lernt
        self.gelernt = {}       # "" (Schreiben überhaupt) oder Art -> [Summe, Gewicht]
        self.gestillt, self.seit = 0.0, 0.0
        self.erzaehlt = {}      # worüber -> [wie oft, abklingend, wann]
        self.zuletzt = {}       # Art -> wann zuletzt davon geschrieben

    def _rest(self, t):
        return self.gestillt * 0.5 ** (max(0, t - self.seit) / ABKLINGEN)

    def _oft(self, worueber, t):
        n, wann = self.erzaehlt.get(worueber, (0.0, t))
        return n * 0.5 ** (max(0, t - wann) / NEU_NACH)

    def erwartet(self, art, t):
        """Wie gut kam diese Art Nachricht bisher an? Nach langer Zeit versucht er es auch mit Ungeliebtem wieder."""
        if not self.lernt:
            return 0.0
        v = self._mittel("", "") + self._mittel(art, "art")
        return v if v >= 0 else v * 0.5 ** (max(0, t - self.zuletzt.get(art, self.seit)) / NACHSICHT)

    def _mittel(self, was, ebene):
        summe, n = self.gelernt.get(was, (0.0, 0.0))
        return summe / (n + ZWEIFEL[ebene])

    def staerke(self, k, t):
        return k["wichtig"] / (1 + self._oft(k["worueber"], t)) + self.erwartet(k["art"], t) - self._rest(t)

    def waehle(self, kandidaten, t):
        """-> der Gedanke, von dem er jetzt schreiben will, oder None"""
        if not kandidaten:
            return None
        k = max(kandidaten, key=lambda k: self.staerke(k, t))
        return k if self.staerke(k, t) > SCHWELLE else None

    def geschrieben(self, k, t, selbst=True):
        self.gestillt, self.seit = self._rest(t) + (GESTILLT if selbst else GEHOERT), t
        self.erzaehlt[k["worueber"]] = (self._oft(k["worueber"], t) + (1 if selbst else 0.5), t)
        self.zuletzt[k["art"]] = t
        if len(self.erzaehlt) > 300:
            del self.erzaehlt[min(self.erzaehlt, key=lambda w: self.erzaehlt[w][1])]

    def reaktion(self, art, wert, sicher=1.0):
        """wert -1..1: Wie kam es an?"""
        rest = wert
        for was, ebene in (("", ""), (art, "art")):     # die Art lernt nur, was nicht fürs Schreiben überhaupt gilt
            summe, n = self.gelernt.get(was, (0.0, 0.0))
            self.gelernt[was] = summe * VERGESSEN + sicher * rest, n * VERGESSEN + sicher
            rest -= self._mittel(was, ebene)
