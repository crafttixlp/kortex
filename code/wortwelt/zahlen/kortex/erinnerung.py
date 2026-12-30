"""Erinnerung: findet frühere Texte wieder, die zum jetzigen passen. Seltene Wörter zählen mehr (BM25).

Jeder Text hat einen Kreis: alle, die dabei waren. Erinnert wird er nur, wenn alle jetzt Anwesenden damals dabei waren.
Was jemand allein erzählt hat, kommt so nie vor anderen zur Sprache.
"""
import math
import re

STAMM = 6                   # Wörter werden auf den Anfang gekürzt, damit Beugungen zusammenpassen


def woerter(text):
    return [w[:STAMM] for w in re.findall(r"\w{4,}", (text or "").lower())]


class Erinnerung:
    UEBLICH = 8             # Wörter; viele knappe Texte sollen lange nicht wegdrücken
    MINDEST = 2.0           # darunter passt es nicht gut genug

    def __init__(self):
        self.texte = []     # (nr, wer, kreis, text)
        self.stellen = {}   # wort -> {index: anzahl}
        self.laenge = []

    def merke(self, nr, wer, kreis, text):
        ws, i = woerter(text), len(self.texte)
        self.texte.append((nr, wer, frozenset(kreis), text))
        self.laenge.append(len(ws))
        for w in ws:
            d = self.stellen.setdefault(w, {})
            d[i] = d.get(i, 0) + 1

    def suche(self, text, kreis, anzahl=3, vor=None):
        """vor: nur Texte vor dieser Nummer (Jüngeres steht noch im Gespräch) -> [(nr, wer, text)]"""
        n, kreis, punkte = len(self.texte), set(kreis), {}
        if not n:
            return []
        mittel = max(self.UEBLICH, sum(self.laenge) / n)
        for w in sorted(set(woerter(text))):
            d = self.stellen.get(w, {})
            selten = math.log(1 + (n - len(d) + 0.5) / (len(d) + 0.5))
            for i, k in d.items():
                nr, _, damals, _ = self.texte[i]
                if kreis <= damals and (vor is None or nr < vor):
                    punkte[i] = punkte.get(i, 0) + selten * k * 2.2 / (k + 1.2 * (0.25 + 0.75 * self.laenge[i] / mittel))
        gut = sorted((i for i, p in punkte.items() if p >= self.MINDEST), key=lambda i: (-punkte[i], -i))
        return [(self.texte[i][0], self.texte[i][1], self.texte[i][3]) for i in gut[:anzahl]]
