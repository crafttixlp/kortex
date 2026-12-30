"""Eigene Begriffe: Kortex fasst Fakten selbst zu neuen Fakten zusammen und denkt dann mit ihnen.

- Und-Begriff: eine Gefahrenlage, z. B. tut:angreifen und ziel_zahl > 0.5 und nicht hat:iron_sword.
  Entsteht aus dem Schaden aller Fähigkeiten zusammen. Er zählt nur, wenn er zurückgehaltene Fälle klar besser
  vorhersagt als die Regel, und nur dort, wo kein Netz mitredet.
"""
import numpy as np

AB, BLATT, TIEFE, GEWINN, SPEICHER = 60, 15, 3, 0.02, 3000


class UndBegriffe:
    """Zerlegt alle Erfahrungen in wenige Lagen mit ähnlichem Schaden. Jede Lage ist eine Und-Kette aus Fakten."""

    def __init__(self, saat=0):
        self.saat, self.x, self.y, self.regel = saat, [], [], []
        self.naechste, self.lagen = AB, []      # lagen: [(kette, schäden)], kette: ((merkmal, grenze, darüber?), ...)

    @staticmethod
    def _voll(handlung, x):
        verb, _, arg = handlung.partition(":")
        return {**x, "tut:" + verb: 1.0, **({"womit:" + arg: 1.0} if arg else {})}

    def lerne(self, handlung, x, verlust, regel_verlust):
        self.x.append(self._voll(handlung, x))
        self.y.append(min(1.0, verlust))
        self.regel.append(regel_verlust)
        if len(self.y) >= self.naechste:
            self.naechste = int(len(self.y) * 1.3)
            self._finde()

    def _finde(self):
        x, y, r = self.x[-SPEICHER:], np.array(self.y[-SPEICHER:]), np.array(self.regel[-SPEICHER:])
        self.lagen = []
        if y.std() == 0:
            return
        namen = sorted({k for m in x for k in m})
        a = np.array([[m.get(k, 0.0) for k in namen] for m in x])
        fragen = []
        for j, k in enumerate(namen):
            werte = np.unique(a[:, j])
            if len(werte) > 1:
                mitte = (werte[1:] + werte[:-1]) / 2
                fragen += [(j, g) for g in np.unique(np.quantile(mitte, (0.1, 0.3, 0.5, 0.7, 0.9), method="nearest"))]
        ja = np.array([a[:, j] > g for j, g in fragen]).T.astype(float)
        teil = np.random.default_rng([self.saat, len(self.y)]).permutation(len(y)) % 4
        aus, fremd = np.zeros(len(y)), np.zeros(len(y))
        for t in range(4):
            ueb, pr = np.flatnonzero(teil != t), np.flatnonzero(teil == t)
            fremd[pr] = y[ueb].mean()
            for kette, wer in self._teile(ja, y, ueb):
                drin = pr[np.all([ja[pr, f] == s for f, s in kette], axis=0)] if kette else pr
                aus[drin] = y[wer].mean()
        for fr in ((r - y) ** 2, (fremd - y) ** 2):
            d = fr - (aus - y) ** 2
            if d.mean() < 0.1 * fr.mean() or d.mean() < 1.65 * d.std() / len(d) ** 0.5:
                return
        self.lagen = [(tuple((namen[fragen[f][0]], float(fragen[f][1]), bool(s)) for f, s in kette), np.sort(y[wer]))
                      for kette, wer in self._teile(ja, y, np.arange(len(y)))]

    @staticmethod
    def _teile(ja, y, alle):
        ganz, fertig, offen = ((y[alle] - y[alle].mean()) ** 2).sum(), [], [((), alle)]
        while offen:
            kette, wer = offen.pop()
            n, z = len(wer), y[wer] - y[wer].mean()
            if len(kette) < TIEFE and n >= 2 * BLATT:
                m = ja[wer]
                n1 = m.sum(0)
                s1 = z @ m
                gut = (n1 >= BLATT) & (n - n1 >= BLATT)
                g = np.where(gut, s1 ** 2 / np.maximum(n1, 1) + s1 ** 2 / np.maximum(n - n1, 1), 0)
                f = int(g.argmax())
                if g[f] > GEWINN * ganz:
                    offen += [(kette + ((f, s),), wer[m[:, f] == s]) for s in (0.0, 1.0)]
                    continue
            fertig.append((kette, wer))
        return fertig

    def risiko(self, handlung, x, leben):
        """Anteil der Fälle in dieser Lage, die mit dem jetzigen Leben tödlich gewesen wären, oder None."""
        if not self.lagen:
            return None
        x = self._voll(handlung, x)
        for kette, y in self.lagen:
            if all((x.get(k, 0.0) > g) == s for k, g, s in kette):
                return float((y >= leben).mean())
        return None
