"""Findet Regeln in Beispielpaaren und wendet sie auf Neues an. Kein Sprachmodell, keine Grammatik im Code.

Er bekommt nur "das hier wird zu dem da", als Listen von Zeichenketten. Für jedes Paar sucht er, was mit welchem Stück geschah:
Es bleibt, es ändert sich innen und am Ende, es wandert nach vorn oder hinten, es verschmilzt mit dem letzten, oder etwas kommt dazu.
Danach sammelt er Gründe. Ein Grund ist etwas, das man am Stück sieht: seine Endung, was davor und danach steht, an welcher Stelle.
Jeder Grund hat für jede Änderung ein Gewicht. Sagt Kortex ein Beispiel falsch voraus, verschieben sich die Gewichte.
Alles ist nachlesbar: `warum` nennt nach jeder Umformung die stärksten Gründe.
"""
import math
import random

BLEIBT = ("", "", "", "")


def vorsilbe(x, y):
    n = 0
    while n < min(len(x), len(y)) and x[n] == y[n]:
        n += 1
    return n


def naehe(x, y):
    return 1.0 if x == y else vorsilbe(x, y) / max(len(x), len(y))


def aenderung(x, y):
    """'schlafe' -> 'schläfst' ist (a, ä, e, st): innen a zu ä, am Ende e zu st"""
    n = vorsilbe(x, y)
    a, b = x[n:], y[n:]
    if n and a and b:
        for i, j in ((1, 1), (1, 2), (2, 1), (2, 2)):
            m = vorsilbe(a[i:], b[j:])
            if m and x[:len(x) - len(a[i + m:])].rfind(a[:i]) == n:
                return a[:i], b[:j], a[i + m:], b[j + m:]
    return "", "", a, b


def wende_an(x, a):
    """-> geändertes Stück oder None, wenn die Änderung hier nicht geht"""
    innen, neu, weg, dazu = a
    if not x.endswith(weg):
        return None
    s = x[:len(x) - len(weg)]
    if innen:
        i = s.rfind(innen)
        if i < 1:
            return None
        s = s[:i] + neu + s[i + len(innen):]
    return s + dazu


def gruende(s, i):
    """Was man an Stück i sehen kann, mit der Stärke, mit der es am Anfang zählt"""
    x = "^" + s[i]
    vor, nach = s[i - 1] if i else "^", s[i + 1] if i + 1 < len(s) else "$"
    um = ["", "<" + vor, ">" + nach, ">~" + nach[-1:], ">~" + nach[-2:], f"@{i}", "<<" + (s[i - 2] if i > 1 else "^") + " " + vor]
    enden = [x[-n:] if n else "" for n in range(min(len(x), 6))]
    return [(f"-{e} {u}", 1.0) for e in enden[:4] for u in um] + [(f"-{e} ", 1.0) for e in enden[4:]] + [("=" + s[i] + " ", 2.5), ("=" + s[i] + " <" + vor, 1.0), ("=" + s[i] + " >~" + nach[-2:], 1.0), ("=" + s[i] + " >" + nach, 1.0)]


class Waehler:
    """Lernt aus Fällen, was er wählen soll. Ein Gewicht je Grund und Wahl."""
    TEMPO, RUNDEN = 0.5, 12

    def __init__(self):
        self.g = {}

    def punkte(self, gr, was):
        return sum(k * self.g.get((f, was), 0.0) for f, k in gr) / math.sqrt(len(gr))

    def chancen(self, faelle):
        """faelle: [(gründe, wahl)] -> Wahrscheinlichkeit je Fall"""
        p = [self.punkte(g, w) for g, w in faelle]
        m = max(p)
        p = [math.exp(x - m) for x in p]
        s = sum(p)
        return [x / s for x in p]

    def lerne(self, faelle, richtig, staerke=1.0):
        p = self.chancen(faelle)
        for i, (gr, w) in enumerate(faelle):
            d = (i == richtig) - p[i]
            if abs(d) > 0.01:
                d *= self.TEMPO * staerke / math.sqrt(len(gr))
                for f, k in gr:
                    self.g[(f, w)] = self.g.get((f, w), 0.0) + d * k

    def warum(self, gr, was, gegen=None):
        return max(((k * (self.g.get((f, was), 0) - (self.g.get((f, gegen), 0) if gegen is not None else 0)), f) for f, k in gr), default=(0, ""))[1]


class Regelfinder:
    """Eine Art von Umformung, zum Beispiel aus einer Aussage wird eine Frage"""

    def __init__(self):
        self.paare, self.fertig = [], False         # [von, zu, eigen]

    # --- Lernen ----------------------------------------------------------------------

    def lerne(self, von, zu, eigen=False):
        """Ein Beispiel. eigen: im Gespräch beigebracht. Ein neueres ersetzt dann ein älteres eigenes, das ihm widerspricht. -> verstanden?"""
        von, zu = list(von), list(zu)
        a = self.zerlege(von, zu)
        if a is None:
            return False
        if eigen:
            neu = {x: w for x, w in zip(von, a["form"]) if w != BLEIBT}
            self.paare = [p for p in self.paare if not (p[2] and (p[0] == von or any(neu.get(x, w) != w for x, w in zip(p[0], self.zerlege(p[0], p[1])["form"]))))]
        self.paare.append([von, zu, eigen])
        self.fertig = False
        return True

    def uebe(self):
        """Geht alle Beispiele mehrmals durch und verschiebt die Gewichte, bis er sie richtig voraussagt"""
        self.form, self.ort, self.klebt = Waehler(), Waehler(), Waehler()
        z = [(v, self.zerlege(v, w), 3 if e else 1) for v, w, e in self.paare]
        self.aend = sorted({f for _, a, _ in z for f in a["form"]} | {BLEIBT})
        self.dazu, self.erlebt = {}, {}
        orte = {}
        for v, a, k in z:
            for i in range(len(v)):
                for u in self._umstaende(v, i):
                    c = self.erlebt.setdefault(u, {})
                    c[a["form"][i]] = c.get(a["form"][i], 0) + k
            self.dazu[a["dazu"]] = self.dazu.get(a["dazu"], 0) + k
            for o in set(a["ort"]):
                orte[o] = orte.get(o, 0) + k
        self.n = sum(k for *_, k in z)
        self.richtung = max(("vorn", "hinten"), key=lambda o: orte.get(o, 0)) if orte.get("vorn", 0) + orte.get("hinten", 0) > 0.4 * self.n else None
        self.manchmal = bool(orte.get("weg"))
        r = random.Random(0)
        for runde in range(Waehler.RUNDEN):
            r.shuffle(z)
            for v, a, k in z:
                for i in range(len(v)):
                    f = self._formen(v, i)
                    self.form.lerne(f, [w for _, w in f].index(a["form"][i]), k)
                if self.richtung:
                    wer = next((i for i, o in enumerate(a["ort"]) if o == self.richtung), None)
                    if wer is not None:
                        self.ort.lerne(self._orte(v), wer, k)
                    if self.manchmal and len(v) > 2 and wer is not None:
                        self.klebt.lerne(self._kleben(v, wer), int("weg" in a["ort"]), k)
        self.fertig = True

    def _formen(self, v, i):
        gr = gruende(v, i)
        return [(gr, a) for a in self.aend if wende_an(v[i], a) is not None]

    @staticmethod
    def _umstaende(v, i):
        nach = v[i + 1] if i + 1 < len(v) else "$"
        return [f"{v[i]} >{nach}", f"{v[i]} >~{nach[-2:]}", v[i]]

    def _ehrlich(self, v, i, a):
        """Wie oft lag er bei diesem Wort unter diesen Umständen damit wirklich richtig? Bei Wörtern, die mal so, mal so gehen, zählt das mehr als sein Gefühl."""
        if len(self.erlebt.get(v[i], ())) < 2:
            return 1.0
        for u in self._umstaende(v, i):
            c = self.erlebt.get(u)
            if c and (sum(c.values()) > 2 or u.endswith(">" + (v[i + 1] if i + 1 < len(v) else "$"))):
                return c.get(a, 0) / sum(c.values())
        return 0.5

    @staticmethod
    def _orte(v):
        return [(gruende(v, i), "") for i in range(len(v))]

    @staticmethod
    def _kleben(v, wer):
        """Verschmilzt das letzte Stück mit dem, das wandert? Das hängt an beiden Wörtern selbst, nicht an ihrer Endung."""
        gr = [("letztes " + v[-1], 2.0), ("wandert " + v[wer], 1.0), ("immer", 1.0)]
        return [(gr, False), (gr, True)]

    def zerlege(self, von, zu):
        """Welches Stück wurde was? -> {"form": je Stück eine Änderung, "ort": je Stück "", "vorn", "hinten" oder "weg", "dazu"} oder None"""
        n, klebt = len(von), None
        if n > 2 and zu and von[-1] not in zu:                      # "stehe früh auf" -> "früh aufstehe"
            for j, z in enumerate(zu):
                if z.startswith(von[-1]) and any(naehe(z[len(von[-1]):], x) > 0.4 for x in von[:-1]):
                    klebt = j
        rest = {j: z[len(von[-1]):] if j == klebt else z for j, z in enumerate(zu)}
        quellen = range(n - 1) if klebt is not None else range(n)
        frei, wohin = dict(rest), {}
        for _, _, i, j in sorted((-p, abs(i - j), i, j) for i in quellen for j, z in rest.items() if (p := naehe(von[i], z)) > 0.4):
            if i not in wohin and j in frei:
                wohin[i] = j
                del frei[j]
        offen, zuviel = [i for i in quellen if i not in wohin], sorted(frei)        # "ich" -> "du": nichts gemeinsam, aber beide übrig
        if len(offen) > len(zuviel):
            return None
        for i in offen:
            j = min(zuviel, key=lambda j: abs(i - j))
            wohin[i] = j
            zuviel.remove(j)
        dazu = tuple(("vorn" if j < len(zu) / 2 else "hinten", zu[j]) for j in zuviel)
        kern, ort = sorted(wohin, key=wohin.get), [""] * n
        if klebt is not None:
            if kern[-1] != next(i for i in kern if wohin[i] == klebt):
                return None
            ort[-1] = "weg"
        if kern != sorted(kern) or klebt is not None:
            for was, i in (("hinten", kern[-1]), ("vorn", kern[0])):
                if (o := [k for k in kern if k != i]) == sorted(o):
                    ort[i] = was
                    break
            else:
                return None
        return {"form": [aenderung(von[i], rest[wohin[i]]) if i in wohin else BLEIBT for i in range(n)], "ort": ort, "dazu": dazu}

    # --- Anwenden --------------------------------------------------------------------

    def sage(self, von):
        """-> (zu, sicher 0..1) oder (None, 0.0)"""
        von, self.warum = list(von), []
        if not von or not self.paare:
            return None, 0.0
        if not self.fertig:
            self.uebe()
        n, sicher, form = len(von), 1.0, []
        for i in range(n):
            f = self._formen(von, i)
            p = self.form.chancen(f)
            k = max(range(len(f)), key=p.__getitem__)
            a = f[k][1]
            form.append(wende_an(von[i], a))
            sicher *= min(p[k], self._ehrlich(von, i, a))
            if a != BLEIBT:
                self.warum.append(f"{von[i]} wird {form[-1]}, weil {self.form.warum(f[k][0], a, BLEIBT)}")
        folge = list(range(n))
        if self.richtung:
            f = self._orte(von)
            p = self.ort.chancen(f)
            v = max(range(n), key=p.__getitem__)
            sicher *= p[v]
            self.warum.append(f"{von[v]} wandert nach {self.richtung}, weil {self.ort.warum(f[v][0], '')}")
            if self.manchmal and n > 2 and v != n - 1:
                nein, ja = self.klebt.chancen(self._kleben(von, v))
                sicher *= max(nein, ja)
                if ja > nein:
                    folge.pop()
                    form[v] = form[n - 1] + form[v]
            folge.remove(v)
            folge = [v, *folge] if self.richtung == "vorn" else [*folge, v]
        dazu, z = max(self.dazu.items(), key=lambda x: x[1])
        sicher *= z / self.n
        return [w for wo, w in dazu if wo == "vorn"] + [form[i] for i in folge] + [w for wo, w in dazu if wo == "hinten"], sicher
