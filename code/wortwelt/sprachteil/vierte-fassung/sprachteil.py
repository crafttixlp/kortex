"""Sprachteil: ein kleines Netz, das für einen Gedanken die Worte findet. Es fängt leer an und lernt nur aus gehörten Sätzen, deren Sinn
Kortex selbst erkannt hat. Was gesagt wird, bestimmt es nicht: Der Gedanke kommt fertig herein.

Gedanke: {"v": tat, "wer": rolle, "wann": alter, "ding": wort, "ziel": wort oder None}
Dingwörter stehen im Satz als Platz ("{ding}"), damit es Sätze auch mit Dingen bilden kann, von denen es sie nie gehört hat."""
import random

import numpy as np

ANFANG, ENDE = "<", ">"
SCHRITTE = 18


class Sprachteil:
    MERKT = 3000            # so viele gehörte Sätze behält es zum Üben
    NOCHMAL = 1, 6          # so oft übt es bei jedem Satz: Mitgehörtes, Verstandenes
    ART = 2                 # so viele übliche Worte vor einem Ding zählen
    BREIT, WORT, TEMPO = 80, 16, .05

    def __init__(self, saat=0):
        self.r, self.z = random.Random(f"sprachteil{saat}"), np.random.default_rng(saat)
        self.worte, self.teile = {}, {}
        self.gehoert, self.n = ([], []), 0
        self.davor = {}                 # Dingwort -> {Wort, das davor stand: wie oft}: So merkt es sich, wie man von einem Ding spricht
        self.E = np.zeros((0, self.WORT))                       # wie ein Wort im Netz aussieht
        self.T = np.zeros((0, self.BREIT))                      # was ein Teil des Gedankens bewirkt
        self.H = self.z.normal(0, .2, (2 * self.WORT, self.BREIT))
        self.A = np.zeros((self.BREIT, 0))
        self.B = np.zeros(0)
        self.S = np.zeros((0, self.BREIT))                      # was schon gesagt ist
        for w in (ANFANG, ENDE):
            self._neu(w)

    def _neu(self, w):
        if w not in self.worte:
            self.worte[w] = len(self.worte)
            self.E = np.vstack([self.E, self.z.normal(0, .2, (1, self.WORT))])
            self.S = np.vstack([self.S, np.zeros((1, self.BREIT))])
            self.A = np.hstack([self.A, np.zeros((self.BREIT, 1))])
            self.B = np.append(self.B, -2.0)
        return self.worte[w]

    def _merkmale(self, g):
        aus = [f"{k}={x}" for k, x in g.items() if x is not None and k not in ("alter", "warum", "aussehen")] + [f"{k}+" for k in ("ding", "ziel") if g.get(k)] + ["immer"]
        for k in ("ding", "ziel"):              # "katze" kennt es mit "die", "oma" ohne: Dinge, von denen man gleich spricht, helfen einander
            d = self.davor.get(g.get(k), {})
            aus += [f"{k}~{w}" for w in sorted(d, key=lambda w: (-d[w], w))[:self.ART] if d[w] > 2]
        return aus

    def _teil(self, m, neu):
        if m not in self.teile:
            if not neu:
                return None
            self.teile[m] = len(self.teile)
            self.T = np.vstack([self.T, self.z.normal(0, .1, (1, self.BREIT))])
        return self.teile[m]

    def hoere(self, gedanke, satz):
        """satz: Worte, Dingwörter schon als "{ding}" und "{ziel}" """
        ohne = [w for w in satz if w != "{wie}"]
        for a, b in zip((ANFANG, *ohne), ohne):
            if b in ("{ding}", "{ziel}"):
                for k in (gedanke[b[1:-1]], (b, gedanke[b[1:-1]])):         # überhaupt, und an dieser Stelle im Gedanken ("dem hund" bekommt etwas)
                    d = self.davor.setdefault(k, {})
                    d[a] = d.get(a, 0) + 1
        w = [self._neu(x) for x in (ANFANG, ANFANG, *satz, ENDE)]
        fach = self.gehoert[gedanke["wer"] is not None]         # weiß es, was geschah, oder hat es nur mitgehört?
        fach.append(([self._teil(m, True) for m in self._merkmale(gedanke)], w, gedanke))
        del fach[:-self.MERKT]
        self.n += 1
        self._uebe(fach[-1])
        for f, k in zip(self.gehoert, self.NOCHMAL):            # und denkt an früher Gehörtes
            for b in self.r.choices(f, k=k) if f else ():
                self._uebe(b)

    FREMD = 15              # ab so vielen gehörten Sätzen über ein Ding fällt ihm auf, wenn etwas davor noch nie so klang

    FREMD_HIER = 6          # dasselbe für Dinge, die etwas bekommen oder bei denen etwas liegt
    SELTEN = .06            # seltener als so klingt es ihm wie ein Versprecher

    def _klingt(self, g, satz):
        """Steht vor jedem Ding ein Wort, das er dort schon gehört hat? "habe hund" klingt fremd, "dem hund" nicht."""
        ohne = [w for w in satz if w != "{wie}"]
        for a, b in zip((ANFANG, *ohne), ohne):
            if b in ("{ding}", "{ziel}"):
                for k, ab in ((g[b[1:-1]], self.FREMD), ((b, g[b[1:-1]]), self.FREMD_HIER)):
                    d = self.davor.get(k, {})
                    n = sum(d.values())
                    if n >= ab and max(d.values()) > .5 * n and d.get(a, 0) < self.SELTEN * n:       # vor "papa" steht alles Mögliche, vor "hund" fast immer "dem"
                        return False
        return True

    def neu_deuten(self, zeiten, gruende, beschreibt):
        """Nachts: Was es früh hörte, versteht es heute besser. zeiten, gruende, beschreibt(worte): Was nennt der Satz?"""
        self._neu("{wie}")
        namen = list(self.worte)
        for fach in self.gehoert:
            for i, (_, w, g) in enumerate(fach):
                j = next((j for j, k in enumerate(w) if namen[k] == "{ding}"), 0)
                if g.get("wer") and j > 2 and beschreibt([namen[w[j - 1]]]):
                    w, g = [*w[:j - 1], self._neu("{wie}"), *w[j:]], {**g, "wie": "+"}
                if g.get("alter"):
                    worte = [namen[k] for k in w[2:-1] if namen[k][0] != "{"]
                    g = {**g, "wann": g["alter"] if zeiten(worte) else None, "grund": g["warum"] if g.get("warum") in gruende(worte) else None}
                fach[i] = [self._teil(m, True) for m in self._merkmale(g)], w, g

    def _vor(self, teile, w, i):
        x = np.concatenate([self.E[w[i - 2]], self.E[w[i - 1]]])
        h = np.tanh(x @ self.H + self.T[teile].sum(0) + self.S[w[2:i]].sum(0))
        return x, h, h @ self.A + self.B

    def _uebe(self, b):
        teile, w, _ = b
        for i in range(2, len(w)):
            x, h, z = self._vor(teile, w, i)
            p = np.exp(z - z.max())
            p /= p.sum()
            p[w[i]] -= 1
            d = (self.A @ p) * (1 - h * h)
            t = self.TEMPO
            self.A -= t * np.outer(h, p)
            self.B -= t * p
            dx = self.H @ d
            self.H -= t * np.outer(x, d)
            self.T[teile] -= t * d
            np.subtract.at(self.S, w[2:i], t * d)
            self.E[w[i - 2]] -= t * dx[:self.WORT]
            self.E[w[i - 1]] -= t * dx[self.WORT:]

    def sage(self, gedanke, stimmt=None, breite=6, nie=()):
        """-> (satz mit Plätzen, wie sicher) oder None. stimmt(satz): Passt der Satz zu dem, was er sagen will? Er hört sich erst selbst zu."""
        teile = [t for m in self._merkmale(gedanke) if (t := self._teil(m, False)) is not None]
        muss = {"{" + k + "}" for k in ("ding", "ziel", "wie") if gedanke.get(k)} | ({"{wer}"} if gedanke["wer"] == "wer" else set())
        if not muss <= self.worte.keys():
            return None
        namen, start = list(self.worte), self.worte[ANFANG]
        offen, fertig = [(0.0, [start, start])], []
        for _ in range(SCHRITTE):
            neu = []
            for s, w in offen:
                z = self._vor(teile, w, len(w))[2]
                p = z - z.max()
                p -= np.log(np.exp(p).sum())
                for j in np.argsort(-p)[:breite + len(nie)]:
                    n = namen[j]
                    if n in nie or j == w[-1]:
                        continue                # daran denkt er nicht, oder er stottert
                    da = [namen[k] for k in w]
                    if n[0] == "{" and (n not in muss or n in da):
                        continue
                    (fertig if n == ENDE else neu).append((s + p[j], [*w, int(j)]))
            offen = sorted(neu, reverse=True)[:breite]
        gut = [(s / (len(w) - 2), [namen[k] for k in w[2:-1]]) for s, w in fertig if muss <= {namen[k] for k in w}]
        for s, satz in sorted(gut, reverse=True):
            if self._klingt(gedanke, satz) and (stimmt is None or stimmt(satz)):
                return satz, float(np.exp(s))
        return None


class Zaehler:
    """Vergleich: zählt nur, welches Wort bei gleicher Tat und gleicher Person auf die letzten zwei folgt"""

    def __init__(self, saat=0):
        self.d, self.n = {}, 0

    def hoere(self, g, satz):
        self.n += 1
        w = [ANFANG, ANFANG, *satz, ENDE]
        for a, b, c in zip(w, w[1:], w[2:]):
            for k in ((g["v"], g["wer"], g["wann"], a, b), (g["v"], g["wer"], a, b), (a, b), (b,)):
                f = self.d.setdefault(k, {})
                f[c] = f.get(c, 0) + 1

    def sage(self, g):
        w, muss = [ANFANG, ANFANG], {"{" + k + "}" for k in ("ding", "ziel") if g.get(k)} | ({"{wer}"} if g["wer"] == "wer" else set())
        for _ in range(SCHRITTE):
            a, b = w[-2:]
            f = next((x for k in ((g["v"], g["wer"], g["wann"], a, b), (g["v"], g["wer"], a, b), (a, b), (b,))
                      if (x := {c: n for c, n in self.d.get(k, {}).items() if c[0] != "{" or c in muss and c not in w})), None)
            if not f:
                return None
            c = max(sorted(f), key=f.get)
            if c == ENDE:
                return (w[2:], 1.0) if muss <= set(w) else None
            w.append(c)
