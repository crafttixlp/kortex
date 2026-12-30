"""Melden: In einer Runde mit mehreren entscheiden, ob es etwas sagt oder still bleibt.

Wer gemeint ist, antwortet immer. Sonst zählt, wie Melden in dieser Runde und Lage bisher ankam; Stillsein ist der Nullpunkt.
"""
from .wahl import Wahl


class Melden:
    START = {"ich": 0.4, "offen": 0.0, "andere": -0.3}      # vor jeder Erfahrung
    VIEL = 2                                                # so oft in den letzten 4 Anlässen gemeldet = redet gerade viel

    def __init__(self, neugier=True):
        self.wahl = Wahl(["rede"], neugier=neugier)
        self.letzte = {}                                    # runde -> zuletzt gemeldet?

    def _viel(self, runde):
        return sum(self.letzte.get(runde, ())) >= self.VIEL

    def _schaetze(self, lage, runde, viel):
        v, u = self.wahl.schaetze("rede", lage, runde, viel)
        return self.START[lage[0]] + v, u

    def entscheide(self, runde, lage, gemeint, zufall):
        """-> (reden?, warum)"""
        if gemeint == "ich":
            return True, "; ist gemeint"
        v, u = self._schaetze((gemeint, lage), runde, self._viel(runde))
        rede = v + (self.wahl.MUT * u * zufall.gauss(0, 1) if self.wahl.neugier else 0) > 0
        return rede, f"; {'meldet sich' if rede else 'bleibt still'}: erwartet {v:+.2f}"

    def anlass(self, runde, lage, gemeint, geredet):
        """-> was lerne() später braucht"""
        merk = (gemeint, lage), runde, self._viel(runde)
        self.letzte[runde] = (self.letzte.get(runde, []) + [geredet])[-4:]
        return merk

    def lerne(self, merk, geredet, wert, sicher):
        """Kam Stillsein schlecht an, spricht das fürs Reden."""
        lage, runde, viel = merk
        self.wahl.lerne("rede", lage, runde, viel, (wert if geredet else -wert) - self.START[lage[0]], sicher)
