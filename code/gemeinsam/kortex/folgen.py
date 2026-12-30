"""Folgen: Jemand bittet es um etwas, und es entscheidet selbst, ob es das tut.

Was die Bitte heißt, kommt von dem, der zuhört, als kurzes Zeichen ("komm", "lass:angreifen"). Vorgegeben ist nur, dass es
Bitten überhaupt erwägt und Unbekannten ein wenig entgegenkommt. Der Rest ist Erfahrung: ob ihm diese Person guttut
(bekannte.py) und was bei ihr herauskam, wenn es folgte oder nicht. Not geht vor. Auch ein Versprechen überdenkt es, wenn die
Person ihm wehtut.
"""
import math

from .bekannte import LASSEN
from .rufe import Rufe
from .wahl import Wahl

FOLGEN, NEIN = "folgen", "nein"


class Folgen:
    FRIST = 1200                # Ticks: so lange danach zählt, was die Person tut
    ENTGEGEN = 0.15             # so viel kommt es jedem entgegen
    LIEB = 2.0                  # wie stark zählt, ob ihm die Person guttut
    MUT = 0.5                   # wie oft es bei Unsicherem etwas anderes versucht
    NOT = 0.5                   # ab dieser Dringlichkeit geht es nirgends mehr hin, weil jemand ruft

    def __init__(self, bekannte):
        self.bekannte = bekannte
        self.wahl = Wahl([FOLGEN, NEIN], neugier=False)
        self.offen = {}         # wer -> [Bitte, was es tat, seit wann, Folge]

    def mag(self, wer):
        return max(-1.0, min(1.0, self.LIEB * self.bekannte.erwartet(LASSEN, wer)))

    def neigung(self, will, wer):
        """-> (über 0: es will, Unsicherheit)"""
        (ja, a), (nein, b) = (self.wahl.schaetze(o, will, wer) for o in (FOLGEN, NEIN))
        return self.ENTGEGEN + self.mag(wer) + ja - nein, math.hypot(a, b)

    def entscheide(self, will, wer, not_, zufall):
        if not will.startswith("lass") and not_ >= self.NOT:
            return NEIN
        v, u = self.neigung(will, wer)
        return FOLGEN if v + self.MUT * u * zufall.gauss(0, 1) > 0 else NEIN

    def erlebe(self, d, t):
        """Etwas kam von einer Person. Eine Bitte trägt schon, was es entschied: d["folgt"]"""
        self._schliesse(t)
        wer = d["wer"]
        if (o := self.offen.get(wer)) and (wert := Rufe._wert(d)):
            o[3] += wert
        if d.get("will") and "folgt" in d:
            self._schliesse(math.inf, wer)
            self.offen[wer] = [d["will"], FOLGEN if d["folgt"] else NEIN, t, 0.0]

    def _schliesse(self, t, wer=None):
        for x in [wer] if wer else list(self.offen):
            if x in self.offen and not 0 <= t - self.offen[x][2] <= self.FRIST:      # siehe rufe.py
                will, tat, _, wert = self.offen.pop(x)
                self.wahl.lerne(tat, will, x, False, max(-1.0, min(1.0, wert)))
