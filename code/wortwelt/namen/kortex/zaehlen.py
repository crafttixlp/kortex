"""Zahlen: zählen, vergleichen, dazutun und wegnehmen.

Angelegt ist: Es kann Dinge eins nach dem anderen anschauen, jedes nur einmal, und dabei eine gelernte Wortreihe aufsagen. Es kann sich Dinge
vorstellen, welche dazutun oder wegnehmen und nachzählen, und es kann zwei Mengen vergleichen. Keine Zahl ist eingebaut, auch keine Aufgabe mit Ergebnis.
Gelernt ist: welche Worte zur Reihe gehören und in welcher Folge, dass "wie viele" nach dem letzten Wort beim Zählen fragt,
und welche Worte ("plus", "weg", "mehr") welches davon meinen. Weiter als seine Reihe reicht, kann es nicht zählen.
"""
from .worte import Wegsinn

ANFANG = "<"
MENGE, DAZU, WEG, VIEL, WENIG, KEINS = "menge", "dazu", "weg", "das größere", "das kleinere", "keins"
REIHE, BIS, JEDES = "die ganze reihe", "die reihe bis dahin", "bei jedem ding ein wort"      # laut zählen
LAUT = (REIHE, BIS, JEDES)
WAHL = {k: (k,) for k in (MENGE, DAZU, WEG, VIEL, WENIG, KEINS, REIHE, BIS, JEDES)}


class Zaehlen:
    SICHER = 0.5

    def __init__(self, gespraech):
        self.g, self.w = gespraech, gespraech.w
        self.nach = {}                  # wort -> {das nächste beim Zählen: anzahl}
        self.eben = None                # das letzte Zählwort, solange jemand zählt
        self.sinn = Wegsinn()           # Wort einer Frage -> was damit gemeint ist

    # --- Die Reihe --------------------------------------------------------------------

    def hoere_zaehlen(self, wort, erstes):
        vor = ANFANG if erstes or not self.eben else self.eben
        d = self.nach.setdefault(vor, {})
        d[wort] = d.get(wort, 0) + 1
        self.eben = wort

    def reihe(self):
        """So sagt es die Zahlworte auf"""
        aus, w = [], ANFANG
        while (d := self.nach.get(w)) and len(aus) < 60:
            w = max(sorted(d), key=d.get)
            if d[w] < 2 or w in aus:
                break
            aus.append(w)
        return aus

    def zaehle(self, dinge):
        """Jedes einmal anschauen und dabei weiter aufsagen -> das letzte Wort oder None"""
        reihe, wort = iter(self.reihe()), None
        for _ in dinge:
            wort = next(reihe, None)
            if wort is None:
                return None
        return wort

    def vorgestellt(self, wort):
        """So viele Dinge, wie das Wort sagt"""
        aus = []
        for w in self.reihe():
            aus.append(w)
            if w == wort:
                return aus
        return None

    # --- Fragen -----------------------------------------------------------------------

    def gruppen(self, worte):
        """[(wort, dinge)]: wovon in der Frage die Rede ist, Dinge oder Zahlen"""
        aus, g, reihe = [], self.g, set(self.reihe())
        for w in dict.fromkeys(worte):
            if w in reihe:
                aus.append((w, self.vorgestellt(w)))
                continue
            f = self.w.grundform(w)
            b = max((x for x in (w, f and f[0]) if x), key=lambda x: self.w._mal(x) + g._ganz(x) / 100)
            if not g._ist_name(b) or not g.da or sum(self.w.hiess.get(b, {}).values()) < 2:      # niemand zeigte je auf ein "gibt"
                continue
            x = max(sorted(g.da), key=lambda d: g._name_passt(b, d))
            if g._name_passt(b, x) > g._ganz(b) - 5:
                aus.append((w, [d for d in g.da if d == x or g._gleichartig(d, x)]))
        return aus

    def moeglich(self, worte):
        """{was gemeint sein könnte: antwort}"""
        gr, reihe = self.gruppen(worte), set(self.reihe())
        zahlen, aus = [d for w, d in gr if w in reihe], {}
        if len(gr) == 1 and gr[0][0] not in reihe:
            aus[MENGE] = self.zaehle(gr[0][1])
        if len(zahlen) == 1 and worte.count(next(w for w, _ in gr if w in reihe)) == 2:      # "zwei plus zwei"
            zahlen *= 2
        if len(zahlen) == 2:
            a, b = zahlen
            aus[DAZU] = self.zaehle([*a, *b])
            aus[WEG] = self.zaehle(a[len(b):]) if len(b) < len(a) else None
        if len(gr) == 2 and len(gr[0][1]) != len(gr[1][1]) and (gr[0][0] in reihe) == (gr[1][0] in reihe):
            wenig, viel = sorted(gr, key=lambda x: len(x[1]))
            aus[VIEL], aus[WENIG] = viel[0], wenig[0]
        alles = self.reihe()                    # oder laut aufsagen
        aus[REIHE] = tuple(alles)
        if zahlen:
            aus[BIS] = tuple(zahlen[-1])
        if len(gr) == 1 and gr[0][0] not in reihe and len(gr[0][1]) <= len(alles):
            aus[JEDES] = tuple(alles[:len(gr[0][1])])
        return {k: a for k, a in aus.items() if a}

    def _wahl(self, worte, m):
        """-> (worte und ob von Zahlen oder Dingen die Rede ist, was überhaupt gemeint sein kann)"""
        reihe = self.reihe()
        marken = (["#zahl"] if any(w in reihe for w in worte) else []) + (["#dinge"] if JEDES in m or MENGE in m else [])
        return [*worte, *marken], {k: v for k, v in WAHL.items() if k not in LAUT or k in m}

    def lerne(self, frage, antwort, g=1.0):
        """Eine Frage und was darauf geantwortet wurde: Was erklärt die Antwort?"""
        reihe = self.reihe()
        if not reihe:
            return
        m = self.moeglich(frage) if {*frage, *antwort} & {*reihe} or len(antwort) < 4 else {}
        worte, wahl = self._wahl(frage, m)
        gut = [k for k, a in m.items() if (a == tuple(antwort) if isinstance(a, tuple) else a in antwort and len([w for w in antwort if w in reihe]) < 3)]
        if not gut:
            if not {*frage, *antwort} & {*reihe}:
                self.sinn.lerne(worte, wahl, KEINS, .5 * g)
            return
        p = self.sinn.chancen(worte, wahl)
        n = sum(p[k] for k in gut)
        for k in gut:                   # erklären es mehrere, zählt, was es ohnehin eher vermutet
            self.sinn.lerne(worte, wahl, k, g * p[k] / n)

    def hoere_bitte(self, worte):
        """Wer um eine Tat bittet, will keine Zahl hören, auch wenn eine vorkommt"""
        if self.nach:
            self.sinn.lerne(*self._wahl(worte, self.moeglich(worte)), KEINS, .3)

    def antworte(self, frage):
        """-> antwortwort, None (weiß es nicht) oder False (danach ist nicht gefragt)"""
        if not self.sinn.kraft or not self.nach:
            return False
        m = self.moeglich(frage)
        p = self.sinn.chancen(*self._wahl(frage, m))
        k = max(LAUT, key=lambda k: p.get(k, 0.0)) if self._laut(p) else max(p, key=p.get)
        if k not in LAUT and (k == KEINS or p[k] < self.SICHER):
            return False
        return m.get(k)

    def _laut(self, p):
        return sum(p.get(k, 0.0) for k in LAUT) >= self.SICHER

    def laut(self, worte):
        """Will jemand, dass es laut zählt?"""
        return bool(self.sinn.kraft and self.nach) and self._laut(self.sinn.chancen(*self._wahl(worte, self.moeglich(worte))))
