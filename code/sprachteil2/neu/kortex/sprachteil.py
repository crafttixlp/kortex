"""Sprachteil: ein kleines Netz, das für einen Gedanken die Worte findet. Es fängt leer an und lernt nur aus gehörten Sätzen, deren Sinn
Kortex selbst erkannt hat. Was gesagt wird, bestimmt es nicht: Der Gedanke kommt fertig herein.

Gedanke: {"v": tat, "wer": rolle, "wann": alter, "ding": wort, "ziel": wort oder None}
Dingwörter stehen im Satz als Platz ("{ding}"), damit es Sätze auch mit Dingen bilden kann, von denen es sie nie gehört hat."""
import os, random

import numpy as np

ANFANG, ENDE = "<", ">"
_TEXTNETZ = None
SCHRITTE = 18


class Sprachteil:
    MERKT = 3000            # so viele gehörte Sätze behält es zum Üben
    NOCHMAL = 1, 6          # so oft übt es bei jedem Satz: Mitgehörtes, Verstandenes
    ART = 2                 # so viele übliche Worte vor einem Ding zählen
    BREIT, WORT, TEMPO = 80, 16, .05
    TRAUM = 0               # so oft setzt es bei jedem Satz Verstandenes neu zusammen: derselbe Satz über ein ähnliches Ding
    GLEICH = 0              # 1: lässt fremd Klingendes schon beim Suchen weg, nicht erst am Ende
    TEXT = 0                # so stark hört er beim Sprechen auf das Textnetz (Satzbau aus vielen Texten)
    WEIT = 6                # so viele angefangene Sätze behält es beim Suchen
    FOLGE = 0               # 1: nach einem kleinen Wort ("den") muss ein Ding oder sein Aussehen kommen
    EIGEN = 0               # 1: Sätze über das, was gerade ist (Tat beginnt mit "~"), übt es in einem eigenen Fach, damit sie die Erzählungen nicht verdrängen
    HIER = 0                # so oft muss es bei dieser Tat Ähnliches gehört haben, um dem mehr zu glauben als dem Üblichen: "die banane", aber "auf der banane"
    SCHLUSS = 0             # so stark zieht es beim Suchen das Wort vor, das bei ähnlichen Dingen an dieser Stelle stand
    AEHNLICH = 0            # 1: bei seltenen Paaren schließt es von ähnlichen Dingen auf das Wort davor
    PAAR = 0                # 1: merkt sich, wie man von solchen Dingen gerade bei dieser Tat spricht

    def __init__(self, saat=0):
        self.r, self.z = random.Random(f"sprachteil{saat}"), np.random.default_rng(saat)
        self.worte, self.teile = {}, {}
        self.gehoert, self.n = ([], [], []), 0
        self.davor = {}                 # Dingwort -> {Wort, das davor stand: wie oft}: So merkt es sich, wie man von einem Ding spricht
        self.beitat = {}                # (Stelle, Tat, Ding) -> dasselbe, nur bei dieser Tat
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
            if self.PAAR and g["v"]:
                aus += [f"{k}~{self._art(g[k])}&{g['v']}"] if g.get(k) and self._art(g[k]) else []
        return aus

    def _art(self, ding):
        """Das übliche Wort vor diesem Ding, oder None, wenn es das noch zu selten hörte. Gleiches Wort: ähnliche Dinge"""
        d = self.davor.get(ding, {})
        return max(sorted(d), key=d.get) if sum(d.values()) >= 5 else None

    def _nah(self, a, b):
        """Wie ähnlich spricht man von zwei Dingen? 1: davor stehen dieselben Wörter gleich oft"""
        x, y = self.davor[a], self.davor[b]
        return sum(n * y.get(w, 0) for w, n in x.items()) / (sum(n * n for n in x.values()) * sum(n * n for n in y.values())) ** .5

    def _schluss(self, stelle, v, ding):
        """Was steht bei dieser Tat an dieser Stelle vor Dingen wie diesem? -> {Wort: wie oft, Ähnliche zählen mehr}"""
        if self._stand != self.n:
            self._stand, self._gemerkt = self.n, {}
            self._klein = self.kleine()
        if (d := self._gemerkt.get((stelle, v, ding))) is None:
            d = self._gemerkt[stelle, v, ding] = {}
            if sum(self.davor.get(ding, {}).values()) >= 5:
                for (st, tat, x), e in self.beitat.items():
                    if st == stelle and tat == v and x in self.davor and (nah := self._nah(ding, x) ** 6) > .1:
                        for w, n in e.items():
                            w = w if w in self._klein else "-"          # "du hast papa": Da steht nichts Kleines davor, auch das ist eine Art zu reden
                            d[w] = d.get(w, 0) + n * nah
        return d

    _stand = None

    def kleine(self):
        """Wörter, nach denen fast immer ein Ding kommt: der, die, das, dem. "habe" nicht, danach kann alles kommen"""
        if self._klein_stand != self.n // 50:
            self._klein_stand, oft, vor = self.n // 50, {}, {}
            plaetze = {self.worte.get(x) for x in ("{ding}", "{ziel}", "{wie}")}
            for _, w, _ in self.gehoert[1]:
                for a, b in zip(w[2:], w[3:]):
                    oft[a] = oft.get(a, 0) + 1
                    vor[a] = vor.get(a, 0) + (b in plaetze)
            namen = list(self.worte)
            self._klein_da = {namen[a] for a, n in oft.items() if n >= 5 and vor[a] > .7 * n and namen[a][0] != "{"}
        return self._klein_da

    _klein_stand = None

    def _traeume(self):
        """Ein verstandener Satz, aber über ein ähnliches Ding: Der Satz bleibt, nur der Gedanke ist neu. So übt es Verbindungen, die es nie hörte."""
        da = [f for f in self.gehoert[1:] if f]
        if not da:
            return
        _, w, g = self.r.choice(self.r.choice(da) if len(da) > 1 else da[0])
        g = dict(g)
        for k in ("ding", "ziel"):
            if g.get(k) and (a := self._art(g[k])):
                g[k] = self.r.choice(sorted(d for d in self.davor if isinstance(d, str) and self._art(d) == a))
        self._uebe(([t for m in self._merkmale(g) if (t := self._teil(m, False)) is not None], w, g))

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
        jetzt = self.EIGEN and (gedanke["v"] or "")[:1] == "~"
        for a, b in zip((ANFANG, *ohne), ohne):
            if b in ("{ding}", "{ziel}"):
                for k in () if jetzt else (gedanke[b[1:-1]], (b, gedanke[b[1:-1]])):         # überhaupt, und an dieser Stelle im Gedanken ("dem hund" bekommt etwas)
                    d = self.davor.setdefault(k, {})
                    d[a] = d.get(a, 0) + 1
                if gedanke["v"]:
                    for k in ((b, gedanke["v"], gedanke[b[1:-1]]),):
                        d = self.beitat.setdefault(k, {})
                        d[a] = d.get(a, 0) + 1
        w = [self._neu(x) for x in (ANFANG, ANFANG, *satz, ENDE)]
        fach = self.gehoert[2 if jetzt else gedanke["wer"] is not None]         # weiß es, was geschah, oder hat es nur mitgehört?
        fach.append(([self._teil(m, True) for m in self._merkmale(gedanke)], w, gedanke))
        del fach[:-self.MERKT]
        self.n += 1
        self._uebe(fach[-1])
        for f, k in zip(self.gehoert, self.NOCHMAL):            # und denkt an früher Gehörtes
            for b in self.r.choices(f, k=k) if f else ():
                self._uebe(b)
        for _ in range(self.TRAUM):
            self._traeume()

    FREMD = 15              # ab so vielen gehörten Sätzen über ein Ding fällt ihm auf, wenn etwas davor noch nie so klang

    FREMD_HIER = 6          # dasselbe für Dinge, die etwas bekommen oder bei denen etwas liegt
    SELTEN = .06            # seltener als so klingt es ihm wie ein Versprecher

    def _klingt(self, g, satz):
        """Steht vor jedem Ding ein Wort, das er dort schon gehört hat? "habe hund" klingt fremd, "dem hund" nicht."""
        ohne = [w for w in satz if w != "{wie}"]
        for a, b in zip((ANFANG, *ohne), ohne):
            if b in ("{ding}", "{ziel}"):
                if self.HIER and sum((d := self._schluss(b, g["v"], g[b[1:-1]])).values()) >= self.HIER:
                    da = d.get(a if a in self._klein else "-", 0) / sum(d.values())
                    if da < self.SELTEN_TAT:
                        return False
                    if da > .5:
                        continue
                for k, ab in ((g[b[1:-1]], self.FREMD), ((b, g[b[1:-1]]), self.FREMD_HIER)):
                    d = self.davor.get(k, {})
                    n = sum(d.values())
                    if n >= ab and max(d.values()) > .5 * n and d.get(a, 0) < self.SELTEN * n:       # vor "papa" steht alles Mögliche, vor "hund" fast immer "dem"
                        return False
                if self.AEHNLICH and (art := self._art(g[b[1:-1]])):
                    d = {}
                    for (stelle, v, ding), e in self.beitat.items():
                        if stelle == b and v == g["v"] and self._art(ding) == art:
                            for x, n in e.items():
                                d[x] = d.get(x, 0) + n
                    n = sum(d.values())
                    if n >= self.FREMD_HIER and max(d.values()) > .5 * n and d.get(a, 0) < self.SELTEN_TAT * n:
                        return False
        return True

    SELTEN_TAT = .1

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

    def _denkt(self, gedanke, teile, w):
        """Wie passend findet es jedes Wort als nächstes?"""
        return self._vor(teile, w, len(w))[2]

    def _klang(self, gedanke, satz):
        """Wie natürlich klingt der fertige Satz nach dem Textnetz, je Wort? Plätze bekommen ihr echtes Wort, eine Farbe die passendste."""
        global _TEXTNETZ
        if _TEXTNETZ is None:
            from kortex.textnetz import Textnetz
            d = os.environ.get("TEXTNETZ") or os.path.join(os.path.dirname(__file__), "..", "..", "sprachnetz")
            _TEXTNETZ = Textnetz(os.path.join(d, "netz.npz"), os.path.join(d, "daten", "worte.json"))
        ein = {"{ding}": gedanke.get("ding"), "{ziel}": gedanke.get("ziel"), "{wer}": "mama"}
        w = [ein.get(n) or ("<unk>" if n[0] in "{<>" and n != "{wie}" else n) for n in satz]
        if "{wie}" in w:
            i = w.index("{wie}"); w[i] = max(("rot", "blau", "grün", "gelb", "weiß"), key=lambda f: _TEXTNETZ.logp(w[:i], [f])[0])
        return _TEXTNETZ.satz(w) / (len(w) + 1)

    def sage(self, gedanke, stimmt=None, breite=None, nie=()):
        """-> (satz mit Plätzen, wie sicher) oder None. stimmt(satz): Passt der Satz zu dem, was er sagen will? Er hört sich erst selbst zu."""
        teile = [t for m in self._merkmale(gedanke) if (t := self._teil(m, False)) is not None]
        breite = breite or self.WEIT
        muss = {"{" + k + "}" for k in ("ding", "ziel", "wie") if gedanke.get(k)} | ({"{wer}"} if gedanke["wer"] == "wer" else set())
        if not muss <= self.worte.keys():
            return None
        namen, start = list(self.worte), self.worte[ANFANG]
        self._namen = namen
        offen, fertig = [(0.0, [start, start])], []
        for _ in range(SCHRITTE):
            neu = []
            for s, w in offen:
                z = self._denkt(gedanke, teile, w)
                p = z - z.max()
                p -= np.log(np.exp(p).sum())
                for j in np.argsort(-p)[:breite + len(nie)]:
                    n = namen[j]
                    if n in nie or j == w[-1]:
                        continue                # daran denkt er nicht, oder er stottert
                    da = [namen[k] for k in w]
                    if n[0] == "{" and (n not in muss or n in da):
                        continue
                    if self.FOLGE and da[-1] in self.kleine() and n[0] != "{":
                        continue                # "den der katze": So hat es das nie gehört
                    if self.GLEICH and n in ("{ding}", "{ziel}") and not self._klingt(gedanke, [*da[2:], n]):
                        continue                # klingt schon jetzt fremd: Dann sucht es gleich anders weiter
                    q = 0.0
                    if self.SCHLUSS and n in ("{ding}", "{ziel}"):
                        d = self._schluss(n, gedanke["v"], gedanke[n[1:-1]])
                        if sum(d.values()) >= 3:
                            a = next((x for x in reversed(da) if x != "{wie}"), ANFANG)
                            a = a if a in self._klein else "-"
                            q = self.SCHLUSS * float(np.log((d.get(a, 0) + .3) / (max(d.values()) + .3)))
                    (fertig if n == ENDE else neu).append((s + p[j] + q, [*w, int(j)]))
            offen = sorted(neu, reverse=True)[:breite]
        gut = [(s / (len(w) - 2), [namen[k] for k in w[2:-1]]) for s, w in fertig if muss <= {namen[k] for k in w}]
        if self.TEXT:                   # unter den fertigen Sätzen klingt der natürlichere vorn, gemeint ist bei allen dasselbe
            gut = [(s, satz, s + self.TEXT * self._klang(gedanke, satz)) for s, satz in gut]
            gut = [(s, satz) for s, satz, _ in sorted(gut, key=lambda x: -x[2])]
        else:
            gut = sorted(gut, reverse=True)
        for s, satz in gut:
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


class ZweiSprachteile:
    """Zwei kleine Netze: eines erzählt, was war, eines spricht über das, was gerade ist ("~will", "~sucht"). So verdrängt keines das andere.
    Das zweite hört alles mit, denn wie man von Dingen spricht, lernt es aus jedem Satz. Das erste hört nur Erzähltes und den Alltag."""
    STIMMEN = 1                     # so viele Netze erzählen gemeinsam
    ERZAEHLT = {"GLEICH": 1, "SCHLUSS": 3, "PAAR": 1, "TRAUM": 3, "FOLGE": 1}
    JETZT = {**ERZAEHLT, "HIER": 5, "EIGEN": 1, "NOCHMAL": (1, 6, 3), "BREIT": 120, "TRAUM": 4}

    def __init__(self, saat=0):
        chor = (Chor, {"STIMMEN": self.STIMMEN, "WIE_ICH": self.ERZAEHLT}) if self.STIMMEN > 1 else (Sprachteil, {})
        self.war, self.ist = type("Erzaehlt", (chor[0],), {**self.ERZAEHLT, **chor[1]})(saat), type("Jetzt", (Sprachteil,), self.JETZT)(saat)

    def hoere(self, gedanke, satz):
        if (gedanke["v"] or "")[:1] != "~":
            self.war.hoere(gedanke, satz)
        self.ist.hoere(gedanke, satz)

    def neu_deuten(self, *a):
        self.war.neu_deuten(*a)
        self.ist.neu_deuten(*a)

    def fuer(self, gedanke):
        return self.ist if (gedanke["v"] or "")[:1] == "~" else self.war

    def sage(self, gedanke, *a, **k):
        return self.fuer(gedanke).sage(gedanke, *a, **k)

    @property
    def worte(self):
        return self.war.worte

    def kleine(self):
        return self.war.kleine()


class Chor(Sprachteil):
    """Mehrere kleine Netze hören dasselbe, jedes fing anders an. Beim Sprechen zählt, was sie zusammen für das nächste Wort halten: Einzelne Irrtümer heben sich auf."""
    STIMMEN = 3
    WIE_ICH = {}                    # abweichende Einstellungen, die alle Stimmen teilen

    def __init__(self, saat=0):
        super().__init__(saat)
        stimme = type("Stimme", (Sprachteil,), self.WIE_ICH)
        self.mit = [stimme(saat * 100 + i + 1) for i in range(self.STIMMEN - 1)]

    def hoere(self, gedanke, satz):
        super().hoere(gedanke, satz)
        for m in self.mit:
            m.hoere(gedanke, satz)

    def neu_deuten(self, *a):
        super().neu_deuten(*a)
        for m in self.mit:
            m.neu_deuten(*a)

    def _denkt(self, gedanke, teile, w):
        aus = []
        for n in (self, *self.mit):
            t = teile if n is self else [n.teile[m] for m in self._merkmale(gedanke) if m in n.teile]
            z = n._vor(t, [n.worte[self._namen[k]] for k in w] if n is not self else w, len(w))[2]
            z = z - z.max()
            z = z - np.log(np.exp(z).sum())
            aus.append(z if n is self else z[[n.worte[x] for x in self._namen]])
        return np.mean(aus, axis=0)
