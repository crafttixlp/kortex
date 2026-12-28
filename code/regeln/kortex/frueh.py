"""Früh: glaubt nicht an eine einzelne Regel, sondern fragt alle zugleich.

Aus wenigen Dingen lässt sich oft nicht sagen, welche Regel stimmt, wohl aber, dass alle passenden dasselbe voraussagen.
Jede Frage an ein Ding (regeln.py) ist eine mögliche Regel. Ihr Gewicht ist, wie gut sie alles Bisherige erklärt; "es gibt keine
Regel" ist eine davon und hat vorab das halbe Gewicht. Gesprochen wird erst, wenn "keine Regel" unwahrscheinlich geworden ist.
Das gilt nur, bis es zur selben Frage geprüfte Regeln oder bewährte Gewichte gibt.
"""
import math

from .bewaehrt import Bewaehrt


class Frueh(Bewaehrt):
    KLARHEIT = 0.1          # kleiner = eine Regel muss schärfer trennen
    SICHER = 0.85           # so sicher muss es sein, dass es überhaupt eine Regel gibt

    def __init__(self, namen=True, pruefen=True, reiz=True):
        super().__init__(namen, pruefen, reiz)
        self.mischung = {}                  # (fähigkeit, frage) -> [(gewicht, bedingungen, p wenn ja, p wenn nein)], p ohne regel, sicherheit

    def _vermute(self, wo):
        super()._vermute(wo)
        self.mischung.pop(wo, None)

    def _beleg(self, ja, nein, a):
        """log-Wahrscheinlichkeit, diese Fälle in irgendeiner Reihenfolge zu sehen, Häufigkeit unbekannt"""
        g = math.lgamma
        return g(ja + a) + g(nein + a) - g(ja + nein + 2 * a) + g(2 * a) - 2 * g(a)

    def _mische(self, wo):
        faelle = []
        for fs in self.faelle.get(wo, {}).values():     # je Ding zählt jeder Ausgang einmal
            faelle += {f.y: f for f in fs}.values()
        ja = sum(f.y for f in faelle)
        if len(faelle) < 4 or not 0 < ja < len(faelle):
            return None
        alle = (1 << len(faelle)) - 1
        gut = sum(1 << i for i, f in enumerate(faelle) if f.y)
        a, familien, spalten = self.KLARHEIT, {}, []

        def teile_auf(familie, bed, m, n):      # m: Fälle, auf die es zutrifft, n: auf die nicht
            if m and n:
                z = [((k & gut).bit_count(), (k & ~gut).bit_count()) for k in (m, n, alle & ~m & ~n)]
                familien.setdefault(familie, []).append((self._beleg(*z[0], a) + self._beleg(*z[1], a) + self._beleg(*z[2], 0.5), bed,
                                                         *((j + a) / (j + k + 2 * a) for j, k in z[:2])))
        for b in self._bedingungen(faelle):
            m = n = 0
            for i, f in enumerate(faelle):
                g = self._gilt(b, f.ding, f.hat)
                m |= (g is True) << i
                n |= (g is False) << i
            familie = b[0] if b[0] == "hat" or b[0].startswith("paar") else b[:2]
            spalten.append((familie, b, m, n))
            teile_auf(familie, ((b, True),), m, n)
        for fa, x, m, n in spalten:             # "ein solches Ding und ich habe (nicht) so etwas"
            if x[0].startswith("ding"):
                for fb, y, k, l in spalten:
                    if not y[0].startswith("ding"):
                        for w, p, q in ((True, m, n), (False, n, m)):
                            for v, r, s in ((True, k, l), (False, l, k)):
                                teile_auf((fa, fb), ((x, w), (y, v)), p & r, q | s)
        if not familien:
            return None
        ohne = self._beleg(ja, len(faelle) - ja, 0.5)
        einfach = {f for f, *_ in spalten}
        zahl = [len(familien.keys() & einfach), len(familien.keys() - einfach)]
        # Einfache und zusammengesetzte Regeln haben vorab je das halbe Gewicht
        alle = [(e - math.log(len(fam) * zahl[k not in einfach] * (2 if zahl[1] else 1)), b, p, q) for k, fam in familien.items() for e, b, p, q in fam]
        hoch = max(ohne, max(x[0] for x in alle))
        teile = [(math.exp(e - hoch), b, p, q) for e, b, p, q in alle]
        summe = sum(t[0] for t in teile)
        grund = math.exp(ohne - hoch)
        return [(g / summe, *r) for g, *r in teile if g > 1e-4 * summe], summe / (summe + grund)

    def _alle(self, teile, ding, hat):
        ws = [None if (g := self._gilt(b, ding, hat)) is None else g is w for b, w in teile]
        return False if False in ws else None if None in ws else True

    def _frueh(self, wo, ding, hat):
        if wo not in self.mischung:
            self.mischung[wo] = self._mische(wo)
        m = self.mischung[wo]
        if not m or m[1] < self.SICHER:
            return None
        p = n = 0.0
        for g, b, wenn, sonst in m[0]:
            if (t := self._alle(b, ding, hat)) is not None:
                p += g * (wenn if t else sonst)
                n += g
        return min(0.95, max(0.05, p / n)) if n > 0.5 else None

    def _weiss(self, wo):
        if wo not in self.mischung:
            self.mischung[wo] = self._mische(wo)
        m = self.mischung[wo]
        return bool(m and m[1] >= self.SICHER) or super()._weiss(wo)

    def meinung(self, handlung, frage, hat=None):
        p = super().meinung(handlung, frage, hat)
        verb, _, ding = handlung.partition(":")
        # Nur bis zur ersten geprüften Regel: Schweigt dann das Geprüfte, ist es wirklich unklar
        if p is not None or not self.kennt(handlung) or super()._weiss((verb, frage)):
            return p
        hat = self._dabei(ding) if hat is None else frozenset(hat)
        p = self._frueh((verb, frage), ding, hat)
        if p is None or 1 - self.KLAR < p < self.KLAR or p < 0.5 and frage == "gelingen" and not hat <= self.benutzt.get(verb, set()):
            return None
        return p
