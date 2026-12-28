"""Findet Regeln in Beispielpaaren und wendet sie auf Neues an. Kein Sprachmodell, keine Grammatik im Code.

Er bekommt nur "das hier wird zu dem da", als Listen von Zeichenketten. Für jedes Paar sucht er, was mit welchem Stück passiert ist:
Es bleibt, sein Ende ändert sich, es wandert nach vorn oder hinten, es verschmilzt mit dem letzten, oder etwas kommt dazu.
Zu jeder Beobachtung merkt er sich alle einfachen Bedingungen, unter denen sie auftrat (Endung des Stücks, was davor, was danach,
an welcher Stelle), und zählt, wie oft unter derselben Bedingung etwas anderes geschah. Für ein neues Stück gilt die Bedingung,
die sich am zuverlässigsten bewährt hat. Alles ist nachlesbar: `warum` nennt die benutzten Regeln.
"""
import math
from collections import Counter

BLEIBT = ("", "")


def aenderung(x, y):
    """'gehe' -> 'gehst' ist ("e", "st"): was am Ende wegfällt und was dazukommt"""
    n = 0
    while n < min(len(x), len(y)) and x[n] == y[n]:
        n += 1
    return x[n:], y[n:]


def naehe(x, y):
    n = 0
    while n < min(len(x), len(y)) and x[n] == y[n]:
        n += 1
    return 1.0 if x == y else n / max(len(x), len(y))


def bedingungen(s, i, orte=True):
    """Alle einfachen Beschreibungen von Stück i: (Ende des Stücks, was drumherum)"""
    x = "^" + s[i]
    davor, danach = s[i - 1] if i else "^", s[i + 1] if i + 1 < len(s) else "$"
    um = ["", "<" + davor, ">" + danach, ">~" + danach[-1:], ">~" + danach[-2:], f"@{i}", f"@{i}<" + s[0], "<" + davor + ">$" if danach == "$" else "<" + davor + ">."]
    enden = [x[-n:] if n else "" for n in range(min(len(x), 6))] + [x]
    return [(e, u) for e in enden for u in um]


class Tafel:
    """Zählt: Unter dieser Bedingung geschah das"""

    def __init__(self):
        self.z = {}

    def dazu(self, s, i, was, gewicht=1.0):
        for b in bedingungen(s, i):
            self.z.setdefault(b, {}).setdefault(was, Counter())[s[i]] += gewicht

    @staticmethod
    def _zahl(c, ganz):
        """Verschiedene Stücke zählen mehr als dasselbe oft"""
        return sum(c.values()) if ganz else sum(min(1 + math.log(n) / 3 if n > 1 else n, 3) for n in c.values())

    def rate(self, s, i):
        """-> [(was, zuverlässigkeit, bedingung)], Bestes zuerst"""
        best = {}
        alle = [b for b in bedingungen(s, i) if b in self.z]
        kennt = [b for b in alle if b[0] == "^" + s[i]]             # Hat er genau dieses Stück schon erlebt, zählt nur das
        for b in kennt or alle:
            ganz = b[0].startswith("^")
            zahl = {w: self._zahl(c, ganz) for w, c in self.z[b].items()}
            n = sum(zahl.values())
            for w, k in zahl.items():
                p = k / n
                # Untere Grenze: Was dreimal von dreimal stimmte, zählt weniger als neunzig von neunzig
                u = (p + 0.5 / n - 0.85 * math.sqrt((p * (1 - p) + 0.25 / n) / n)) / (1 + 0.7 / n)
                if w not in best or u > best[w][0]:
                    best[w] = (u, b)
        return sorted(((w, u, b) for w, (u, b) in best.items()), key=lambda x: (-x[1], str(x[0])))


class Regelfinder:
    """Eine Art von Umformung, zum Beispiel aus einer Aussage wird eine Frage"""

    def __init__(self, sicher=0.5):
        self.SICHER = sicher
        self.paare = []                 # [von, zu, gewicht, eigen]
        self._neu()

    def _neu(self):
        self.form, self.ort, self.dazu, self.n = Tafel(), Tafel(), Counter(), 0

    # --- Lernen ----------------------------------------------------------------------

    def lerne(self, von, zu, gewicht=1.0, eigen=False):
        """Ein Beispiel. eigen: im Gespräch beigebracht; das Neuere ersetzt dann ein älteres, das ihm widerspricht. -> verstanden?"""
        a = self.zerlege(von, zu)
        if a is None:
            return False
        if eigen:
            neu = {von[i]: w for i, w in enumerate(a["form"])}
            alt = [p for p in self.paare if p[3] and (q := self.zerlege(p[0], p[1])) and any(x in neu and neu[x] != w for x, w in zip(p[0], q["form"]))
                   or p[3] and p[0] == von and p[1] != zu]
            if alt:
                self.paare = [p for p in self.paare if p not in alt]
                self._neu()
                for p in self.paare:
                    self._zaehle(p[0], self.zerlege(p[0], p[1]), p[2])
        self.paare.append([von, zu, gewicht, eigen])
        self._zaehle(von, a, gewicht)
        return True

    def _zaehle(self, von, a, g):
        self.n += g
        for i in range(len(von)):
            self.form.dazu(von, i, a["form"][i], g)
            self.ort.dazu(von, i, a["ort"][i], g)
        self.dazu[a["dazu"]] += g

    def zerlege(self, von, zu):
        """Welches Stück wurde was? -> {"form": je Stück (weg, dazu), "ort": je Stück "", "vorn", "hinten", "verschmilzt", "dazu"} oder None"""
        von, zu = list(von), list(zu)
        n = len(von)
        klebt = None
        if n > 1 and zu and von[-1] not in zu:                      # "stehe früh auf" -> "früh aufstehe"
            for j, z in enumerate(zu):
                if z.startswith(von[-1]) and any(naehe(z[len(von[-1]):], x) > 0.4 for x in von[:-1]):
                    klebt = j
        rest = {j: z[len(von[-1]):] if j == klebt else z for j, z in enumerate(zu)}
        frei, wohin = dict(rest), {}
        quellen = range(n - 1) if klebt is not None else range(n)
        for _, _, i, j in sorted((-p, abs(i - j), i, j) for i in quellen for j, z in rest.items() if (p := naehe(von[i], z)) > 0.4):
            if i not in wohin and j in frei:
                wohin[i] = j
                del frei[j]
        offen = [i for i in quellen if i not in wohin]              # "ich" -> "du": nichts gemeinsam, aber beide übrig
        zuviel = sorted(frei)
        if len(offen) > len(zuviel):
            return None
        for i in offen:
            j = min(zuviel, key=lambda j: abs(i - j))
            wohin[i] = j
            zuviel.remove(j)
        dazu = tuple(sorted(("vorn" if j < len(zu) / 2 else "hinten", zu[j]) for j in zuviel))
        kern = [i for i in sorted(wohin, key=wohin.get)]
        ort = [""] * n
        if klebt is not None:
            v = next(i for i in kern if wohin[i] == klebt)
            ort[v], ort[-1] = "verschmilzt", "weg"
            if kern[-1] != v:
                return None
            kern.remove(v)
        elif kern != sorted(kern):
            for was, i in (("hinten", kern[-1]), ("vorn", kern[0])):
                if (o := [k for k in kern if k != i]) == sorted(o):
                    ort[i] = was
                    kern = o
                    break
            else:
                return None
        if kern != sorted(kern):
            return None
        form = [aenderung(von[i], rest[wohin[i]]) if i in wohin else BLEIBT for i in range(n)]
        return {"form": form, "ort": ort, "dazu": dazu}

    # --- Anwenden --------------------------------------------------------------------

    def sage(self, von):
        """-> (zu, sicher 0..1) oder (None, 0.0). `warum` sagt danach, welche Regeln es waren."""
        von, self.warum = list(von), []
        if not von or not self.n:
            return None, 0.0
        n, sicher, form = len(von), 1.0, []
        for i in range(n):
            r = [x for x in self.form.rate(von, i) if von[i].endswith(x[0][0])]
            if not r:
                return None, 0.0
            (weg, neu), u, b = r[0]
            form.append(von[i][:len(von[i]) - len(weg)] + neu)
            sicher = min(sicher, u)
            if weg or neu:
                self.warum.append(f"…{b[0]} {b[1]}: {weg or '-'} wird {neu or '-'} ({u:.2f})")
        wer = {}
        for i in range(n):
            for w, u, b in self.ort.rate(von, i):
                wer.setdefault(w, []).append((u, -i, b))
        art = max((w for w in ("vorn", "hinten", "verschmilzt") if w in wer), key=lambda w: max(wer[w])[0], default=None)
        folge = list(range(n))
        bleiben = [min((x[0] for x in wer.get("", []) if x[1] == -i), default=0) for i in range(n)]
        if art and self._wandert(art, wer, bleiben, von):
            if art == "verschmilzt" or "verschmilzt" in wer and "weg" in wer:
                weg = max((u for u, i, _ in wer.get("weg", []) if i == -(n - 1)), default=0)
                fest = next((u for w, u, _ in self.ort.rate(von, n - 1) if w == ""), 0)
                klebt = weg > fest and n > 2
                sicher = min(sicher, max(weg, fest))
            else:
                klebt = False
            kandidaten = {}
            for w in ("vorn",) if art == "vorn" else ("hinten", "verschmilzt"):
                for u, i, b in wer.get(w, []):
                    if not (klebt and -i == n - 1) and u > kandidaten.get(-i, (0,))[0]:
                        kandidaten[-i] = (u, b)
            v = max(kandidaten, key=lambda i: (kandidaten[i][0], -i))
            zweiter = max((u for i, (u, _) in kandidaten.items() if i != v), default=0)
            sicher = min(sicher, 0.5 + kandidaten[v][0] - zweiter if kandidaten[v][0] < 0.6 else kandidaten[v][0])
            self.warum.append(f"{von[v]} wandert nach {'vorn' if art == 'vorn' else 'hinten'}, weil …{kandidaten[v][1][0]} {kandidaten[v][1][1]} ({kandidaten[v][0]:.2f})")
            folge.remove(v)
            if klebt:
                folge.remove(n - 1)
                form[v] = form[n - 1] + form[v]
            folge = [v, *folge] if art == "vorn" else [*folge, v]
        dazu, z = self.dazu.most_common(1)[0]
        sicher = min(sicher, z / self.n)
        o = [form[i] for i in folge]
        return [w for wo, w in dazu if wo == "vorn"] + o + [w for wo, w in dazu if wo == "hinten"], sicher

    def _wandert(self, art, wer, bleiben, von):
        """Wandert in dieser Art von Umformung überhaupt meistens etwas?"""
        c = self.ort.z.get(("", ""), {})
        return sum(sum(x.values()) for w, x in c.items() if w not in ("", "weg")) > 0.5 * self.n
