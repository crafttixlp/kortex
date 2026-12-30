"""Muster: Unbekanntes nach Ähnlichem einschätzen.

Jeder Name wird zu einem Vektor aus seinen Teilen und Buchstabenfolgen. Was bei ähnlichen Dingen gelang, gelingt hier
vermutlich auch. Das ist nur eine Vermutung: Sobald es eigene Erfahrung mit dem Ding gibt, zählt nur noch die.
"""
import math


class Muster:
    ZWEIFEL = 1.0           # so viel wiegt der Durchschnitt aller gegenüber den Ähnlichen

    def __init__(self):
        self.v = {}

    def vektor(self, name):
        if name not in self.v:
            z = {}
            teile = name.split("_")
            for i, t in enumerate(teile):
                z["=" + t] = 2.0 + (i == len(teile) - 1)    # der letzte Teil sagt meist, was es ist
            s = f"<{name}>"
            for i in range(len(s) - 2):
                z[s[i:i + 3]] = z.get(s[i:i + 3], 0) + 0.5
            lang = math.sqrt(sum(x * x for x in z.values()))
            self.v[name] = {k: x / lang for k, x in z.items()}
        return self.v[name]

    def aehnlich(self, a, b):
        a, b = self.vektor(a), self.vektor(b)
        return sum(x * b[k] for k, x in a.items() if k in b)

    def aussicht(self, handlung, versucht, gelungen, sonst, wissen=None):
        """versucht, gelungen: Handlungen derselben Fähigkeit -> erwarteter Anteil des Gelingens"""
        arg, oben, unten = handlung.partition(":")[2], self.ZWEIFEL * sonst, self.ZWEIFEL
        for h in versucht:
            if h != handlung:
                s = self.aehnlich(arg, h.partition(":")[2]) ** 2
                oben, unten = oben + s * (h in gelungen), unten + s
        return oben / unten

    def gefahr(self, handlung, wissen, leben, sonst):
        verb, _, arg = handlung.partition(":")
        oben, unten = self.ZWEIFEL * sonst, self.ZWEIFEL
        for h, w in wissen.items():
            v, _, b = h.partition(":")
            if v == verb and h != handlung:
                s = self.aehnlich(arg, b) ** 2
                oben, unten = oben + s * w.risiko(leben), unten + s
        return oben / unten
