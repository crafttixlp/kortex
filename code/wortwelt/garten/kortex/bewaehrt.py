"""Bewährt: viele kleine Gründe statt einer Regel, aber auch sie müssen sich erst durch Vorhersagen bewähren.

Jeder Vergleich aus regeln.py ist ein Grund mit einem gelernten Gewicht. Vor jedem Lernen sagen die Gewichte den neuen Fall voraus.
Wer dabei besser ist als bloßes Mitzählen, sammelt Bits auf einem Konto; wer schlechter ist, verliert sie. Erst ab PROBE zählen
die Gewichte mit. Geprüfte Regeln und Gewichte ergeben zusammen eine Aussicht, jeder nach seinem Konto.
Ohne numpy bleibt es bei den Regeln.
"""
import math

from .regeln import Regeln

try:
    import numpy as np
except ImportError:
    np = None


class Meinung:
    """Was es zu einem Fall sagt"""
    def __init__(self, p, menge=0.0):
        self.p, self.sagt, self.menge = p, p >= 0.5, menge
        self.konto = self.guete = 0.0


class Bewaehrt(Regeln):
    ZUEGEL = 1.0            # wie stark Gewichte klein bleiben
    VERGESSEN = 0.95        # so viel zählt ein Ding noch, wenn ein neueres dazukommt
    VERLUST = 0.93          # so viel vom Konto bleibt je Probe: Altes Vertrauen trägt nicht ewig
    KLAR = 0.8              # ab so viel Zuversicht ist es eine Aussage
    PROBE_G = 3.0           # so viele Bits brauchen die Gewichte, bis sie mitreden

    def __init__(self, namen=True, pruefen=True, reiz=True):
        super().__init__(namen, pruefen, reiz)
        self.gewicht = {}                   # (fähigkeit, frage) -> [bedingungen, gewichte, veraltet?, schon geschätzte Fälle]
        self.konten = {}                    # (fähigkeit, frage) -> Bits
        self.proben = {}                    # (fähigkeit, frage) -> {ding oder (ding, "wende")}

    # --- Gewichte -------------------------------------------------------------------

    def _reihe(self, bed, ding, hat):
        r = [1.0]
        for b in bed:
            g = self._gilt(b, ding, hat)
            r.append(0.0 if g is None else 1.0 if g else -1.0)
        return r

    def _vermute(self, wo):
        super()._vermute(wo)
        if wo in self.gewicht:
            self.gewicht[wo][2] = True

    def _uebe(self, wo):
        """Lernt alle Gewichte neu aus den gemerkten Fällen (logistische Regression)"""
        faelle, wert = [], []
        n = len(self.faelle.get(wo, ()))
        for i, fs in enumerate(self.faelle.get(wo, {}).values()):
            for f in fs:
                faelle.append(f)
                wert.append(self.VERGESSEN ** (n - 1 - i))
        if np is None or n < 4 or len({f.y for f in faelle}) < 2:
            return None
        bed = self._bedingungen(faelle)
        x = np.array([self._reihe(bed, f.ding, f.hat) for f in faelle])
        y, s = np.array([float(f.y) for f in faelle]), np.array(wert)
        # Im Raum der Fälle rechnen: davon gibt es meist weniger als Gründe
        k = x @ x.T / (len(bed) + 1) * 6 / self.ZUEGEL
        a = np.zeros(len(y))
        for _ in range(12):
            z = np.clip(k @ a, -20, 20)
            p = 1 / (1 + np.exp(-z))
            h = np.maximum(s * p * (1 - p), 1e-6)
            neu = np.linalg.solve(k + np.diag(1 / h), z + s * (y - p) / h)
            if np.abs(neu - a).max() < 1e-4:
                a = neu
                break
            a = neu
        return [bed, x.T @ a * 6 / self.ZUEGEL / (len(bed) + 1), False, {}]

    def _schaetze(self, wo, ding, hat):
        g = self.gewicht.get(wo)
        if g is None or g[2]:
            g = self._uebe(wo)
            if g is None:
                self.gewicht.pop(wo, None)
                return None
            self.gewicht[wo] = g
        if (ding, hat, self.stand) not in g[3]:
            z = sum(a * b for a, b in zip(self._reihe(g[0], ding, hat), g[1].tolist()) if a)
            g[3][ding, hat, self.stand] = min(0.97, max(0.03, 1 / (1 + math.exp(-max(-20, min(20, z))))))
        return g[3][ding, hat, self.stand]

    def _weiss(self, wo):
        return self.konten.get(wo, 0.0) >= self.PROBE_G or super()._weiss(wo)

    def _pruefe(self, wo, ding, hat, y):
        bekannt = self.faelle.get(wo, {}).get(ding)
        ys = {f.y for f in bekannt or ()}
        gesehen = self.proben.setdefault(wo, set())
        marke = (ding, "wende") if bekannt else ding
        if marke not in gesehen and len(ys) < 2 and (p := self._schaetze(wo, ding, hat)) is not None:
            # Ein bekanntes Ding ist nur eine Probe, wenn die Gewichte das Gegenteil von allem Bisherigen sagen
            if not bekannt or (p >= 0.5) not in ys:
                gesehen.add(marke)
                grund = self._anteil(wo, y)
                self.konten[wo] = max(-self.PROBE_G, min(self.HOECHST, self.konten.get(wo, 0.0) * self.VERLUST
                                                        + math.log2((p if y else 1 - p) / grund)))
        super()._pruefe(wo, ding, hat, y)

    # --- Zusammen --------------------------------------------------------------------

    def meinung(self, handlung, frage, hat=None):
        """-> Aussicht 0..1 aus geprüften Regeln und bewährten Gewichten, oder None"""
        verb, _, ding = handlung.partition(":")
        if not self.kennt(handlung):
            return None
        wo, hat = (verb, frage), self._dabei(ding) if hat is None else frozenset(hat)
        stimmen = []
        if self.konten.get(wo, 0.0) >= self.PROBE_G and (p := self._schaetze(wo, ding, hat)) is not None:
            # "Das geht nicht" gilt nur für das, womit es das schon versucht hat
            if p >= 0.5 or frage != "gelingen" or hat <= self.benutzt.get(verb, set()):
                stimmen.append((self.konten[wo], p))
        if r := super().sagt(handlung, frage, hat):
            stimmen.append((r.konto, 0.95 if r.sagt else 0.05))
        if not stimmen:
            return None
        s = sum(k for k, _ in stimmen)
        return 1 / (1 + math.exp(-sum(k / s * math.log(p / (1 - p)) for k, p in stimmen)))

    def sagt(self, handlung, frage, hat=None):
        p = self.meinung(handlung, frage, hat)
        if p is None or 1 - self.KLAR < p < self.KLAR:
            return None
        menge = 0.0
        if frage == "gefahr" and p >= 0.5:
            m = [f.menge for fs in self.faelle.get((handlung.partition(":")[0], frage), {}).values() for f in fs if f.y]
            menge = sum(m) / len(m) if m else 0.0
        return Meinung(p, menge)

    def aussicht(self, handlung, versucht, gelungen, sonst, wissen=None):
        p = self.meinung(handlung, "gelingen") if wissen is not None else None
        return super(Regeln, self).aussicht(handlung, versucht, gelungen, sonst, wissen) if p is None else p
