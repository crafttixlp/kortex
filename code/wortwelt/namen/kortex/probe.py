"""Probe: prüft eine neue Regel im Vergleich mit/ohne, bevor sie dauerhaft gilt.

Verglichen wird, wie viel besser als erwartet es lief. Angenommen wird nur, was sich deutlich vom Zufall abhebt.
"""
import math


class Probe:
    MINDEST, HOECHSTENS = 20, 100       # Versuche je Seite
    DEUTLICH = 2.6                      # Abstand in Standardfehlern; streng, weil laufend nachgesehen wird

    def __init__(self, regel):
        self.regel = regel
        self.seiten = {True: [0, 0.0, 0.0], False: [0, 0.0, 0.0]}   # anzahl, mittel, quadratsumme

    def lerne(self, mit, wert):
        s = self.seiten[mit]
        s[0] += 1
        d = wert - s[1]
        s[1] += d / s[0]
        s[2] += d * (wert - s[1])

    def urteil(self):
        """True = annehmen, False = verwerfen, None = weiter prüfen"""
        (n, m, q), (k, o, r) = self.seiten[True], self.seiten[False]
        if min(n, k) < self.MINDEST:
            return None
        fehler = math.sqrt(q / (n - 1) / n + r / (k - 1) / k) or 1e-9
        z = (m - o) / fehler
        if z > self.DEUTLICH:
            return True
        return False if z < -1 or min(n, k) >= self.HOECHSTENS else None
