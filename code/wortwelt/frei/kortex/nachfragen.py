"""Nachfragen: gezielte Neugier auf Lücken im Wissen über jemanden. Gleiche Formel wie neugier.py: Neues x Lernbarkeit².

Neu ist ein Thema, solange nichts darüber bekannt ist. Lernbar ist es, wenn Fragen danach beantwortet werden.
Ob der Moment passt, lernt es aus den Rückmeldungen: Kommt Fragen in dieser Lage schlechter an als Nichtfragen, lässt es das.
"""


class Nachfragen:
    REIZ = 0.35             # was neues Wissen höchstens wert ist, in Rückmeldung gerechnet
    TAKT = 0.02             # so viel muss übrig bleiben, sonst wird Fragen zur Belästigung
    ABSTAND = 2             # mindestens so viele Anlässe zwischen zwei Fragen

    def __init__(self, themen):
        self.themen = list(themen)
        self.wissen = {}    # (wer, thema) -> wert
        self.fragen = {}    # (wer, thema) -> [beantwortet, gefragt]
        self.zuletzt = {}   # wer -> Anlässe seit der letzten Frage

    def wert(self, wer, thema):
        if (wer, thema) in self.wissen:
            return 0.0
        def quote(paare, a, b):
            ps = list(paare)
            return (sum(p[0] for p in ps) + a) / (sum(p[1] for p in ps) + b)
        andere = quote((v for (w, t), v in self.fragen.items() if t == thema and w != wer), 2, 3)
        j, n = self.fragen.get((wer, thema), (0, 0))
        return ((j + andere) / (n + 1)) ** 2

    def waehle(self, wer, stoert, zufall):
        """stoert: gelernter Verlust an Rückmeldung, wenn jetzt gefragt wird -> thema oder None"""
        if self.zuletzt.get(wer, self.ABSTAND) < self.ABSTAND:
            return None
        liste = [(self.wert(wer, t), zufall.random(), t) for t in self.themen]
        w, _, t = max(liste, default=(0, 0, None))
        return t if w and self.REIZ * w > max(0, stoert) + self.TAKT else None

    def anlass(self, wer, thema):
        """Ein Anlass ist vorbei, thema: wonach dabei gefragt wurde (oder None)."""
        self.zuletzt[wer] = 0 if thema else self.zuletzt.get(wer, self.ABSTAND) + 1
        if thema:
            self.fragen.setdefault((wer, thema), [0, 0])[1] += 1

    def gelernt(self, wer, thema, wert, auf_frage):
        self.wissen[wer, thema] = wert
        if auf_frage:
            self.fragen.setdefault((wer, thema), [0, 1])[0] += 1
