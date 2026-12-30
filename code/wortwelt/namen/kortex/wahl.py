"""Wahl: Welche Möglichkeit kommt bei wem in welcher Lage gut an? Lernt aus abgestuften Rückmeldungen (-1..1).

Ergänzt das Weltmodell: Dort zählt, ob etwas gelingt und was es bewirkt; hier, WIE gut es war.
Geschätzt wird vom Allgemeinen zum Besonderen. Jede Ebene lernt nur, was die Ebenen darüber nicht erklären,
und zählt umso mehr, je öfter sie erlebt wurde. So weiß Kortex auch bei Unbekannten schon etwas.
"""
import math


class Wahl:
    ZUG = 4.0               # so viele Rückmeldungen wiegt der Zweifel an jeder Ebene
    VERGESSEN = 0.995       # Altes zählt langsam weniger, denn Vorlieben ändern sich
    ZUG_ALLE = 20.0         # dasselbe für das, was für alle gilt
    VERGESSEN_ALLE = 0.9998 # was für alle gilt, ändert sich kaum; sonst prägt nur, wer zuletzt da war
    MUT = 0.5               # wie stark Unsicheres lockt

    def __init__(self, optionen, vermutung=None, neugier=True):
        """vermutung: {lage oder "": {option: wert}}, Startwerte ohne eigene Erfahrung"""
        self.optionen, self.vermutung, self.neugier = list(optionen), vermutung or {}, neugier
        self.ebenen = {}    # schlüssel -> [summe der reste, gewicht]
        self.streuung = 0.3

    @staticmethod
    def _schluessel(o, lage, wer, wieder):
        return (("lage", lage), ("wer", wer), ("o", o), ("o,lage", o, lage), ("o,wer", o, wer),
                ("o,lage,wer", o, lage, wer), ("wieder", wieder))

    def _zug(self, k):
        return self.ZUG_ALLE if k[0] in ("o", "o,lage") else self.ZUG

    def _start(self, o, lage):
        return self.vermutung.get(lage, {}).get(o, self.vermutung.get("", {}).get(o, 0.0))

    def schaetze(self, o, lage, wer, wieder=False):
        """-> (erwartete Rückmeldung, Unsicherheit)"""
        v, offen = self._start(o, lage), 0.0
        for k in self._schluessel(o, lage, wer, wieder):
            s, n = self.ebenen.get(k, (0.0, 0.0))
            v += s / (n + self._zug(k))
            if k[0] in ("o,wer", "o,lage,wer"):
                offen += 1 / (n + self.ZUG)
        return v, self.streuung * math.sqrt(offen)

    def lerne(self, o, lage, wer, wieder, wert, sicher=1.0):
        v = self._start(o, lage)
        self.streuung += 0.02 * sicher * (abs(wert - self.schaetze(o, lage, wer, wieder)[0]) - self.streuung)
        for k in self._schluessel(o, lage, wer, wieder):
            e = self.ebenen.setdefault(k, [0.0, 0.0])
            f = self.VERGESSEN_ALLE if k[0] in ("o", "o,lage") else self.VERGESSEN
            e[0] = e[0] * f + sicher * (wert - v)
            e[1] = e[1] * f + sicher
            v += e[0] / (e[1] + self._zug(k))

    def waehle(self, lage, wer, zuletzt, zufall, erlaubt=None):
        """-> (option, erwartet). Neugier: zieht aus dem, was noch möglich ist, statt nur das Beste zu nehmen."""
        moeglich = [o for o in self.optionen if erlaubt is None or o in erlaubt]
        if not moeglich:
            raise ValueError("Keine erlaubte Möglichkeit")
        best = None
        for o in moeglich:
            v, u = self.schaetze(o, lage, wer, o in zuletzt)
            x = v + (self.MUT * u * zufall.gauss(0, 1) if self.neugier else 0) + 1e-9 * zufall.random()
            if best is None or x > best[0]:
                best = x, o, v
        return best[1], best[2]
