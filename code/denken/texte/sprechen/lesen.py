"""Aus fertigen Texten lernen, ohne Sprachmodell und ohne Bedeutungsangaben.

Was er mitnimmt, sind Wörter, keine Tatsachen: Welche Wörter gibt es, neben welchen stehen sie (also: was sind sie vermutlich),
und heißt es der, die oder das. Was in einem Text behauptet wird, wird weder Wissen über eine Person noch ein Erlebnis.
"""
import math
import re
from collections import Counter

SATZ = re.compile(r"(?<=[.!?:;])\s+|\n\s*\n")
AUFZAEHLUNG = re.compile(r"\b([A-ZÄÖÜ][\w-]{2,})(?:, | und | oder |/)(?=([A-ZÄÖÜ][\w-]{2,}))")
# Wie gut passt das Wort davor zu männlich, weiblich, sächlich?
ARTIKEL = {"der": (5, 3, .2), "die": (1, 6, 1), "das": (.1, .1, 8), "den": (5, .4, .4), "dem": (4, .1, 4), "des": (4, .1, 4), "ein": (4, .1, 4), "eine": (.1, 8, .1),
           "einen": (8, .1, .1), "einem": (4, .1, 4), "einer": (.1, 8, .1), "eines": (4, .1, 4), "im": (4, .1, 4), "am": (4, .1, 4), "vom": (4, .1, 4), "zum": (4, .1, 4),
           "zur": (.1, 8, .1), "ins": (.1, .1, 8), "ans": (.1, .1, 8), "meine": (.5, 6, .5), "mein": (4, .1, 4), "meinen": (6, .5, .5), "meiner": (.3, 6, .3)}


class Gelesen:
    """Zählt beim Lesen mit. `stand()` ist das, was gespeichert wird."""
    MINDEST, SICHER = 3, 0.5

    def __init__(self, woerter):
        self.w = woerter
        self.zahl, self.gross = Counter(), Counter()
        self.um, self.neben = {}, {}        # Wort -> Zähler der Nachbarn; Wort -> Zähler dessen, womit es aufgezählt wird
        self.art = {}

    def lies(self, text):
        n = 0
        for satz in SATZ.split(text):
            ws = re.findall(r"[^\W\d_][\w-]*", satz)
            n += len(ws)
            klein = [w.lower() for w in ws]
            for i, (w, k) in enumerate(zip(ws, klein)):
                self.zahl[k] += 1
                if not (i and w[0].isupper() and len(w) > 2 and not w.isupper()):
                    continue
                self.gross[k] += 1
                c = self.um.setdefault(k, Counter())
                for d in (-2, -1, 1, 2):
                    if 0 <= i + d < len(ws):
                        c[f"{d}{klein[i + d]}"] += 1
                for j in range(max(0, i - 6), min(len(ws), i + 7)):
                    if j != i and len(klein[j]) > 3:
                        c["~" + klein[j][:7]] += 1
                if klein[i - 1] in ARTIKEL:
                    self.art.setdefault(k, Counter())[klein[i - 1]] += 1
            for m in AUFZAEHLUNG.finditer(satz):
                a, b = m[1].lower(), m[2].lower()
                self.neben.setdefault(a, Counter())[b] += 1
                self.neben.setdefault(b, Counter())[a] += 1
        return n

    def _bekannt(self, k):
        """Kategorie, wenn das Wort eindeutig ist"""
        x = self.w.kategorien(k) if len(k) > 3 and k not in self.w.haeufig else []
        return x[0] if len(x) == 1 and not x[0].startswith("gefühl") else None

    def werte_aus(self, ohne=()):
        """-> {"kat": {wort: [kategorie, sicherheit]}, "art": {wort: "m"|"w"|"s"}, "woerter": [...]}"""
        nomen = [k for k, n in self.gross.items() if n >= 2 and n >= 0.6 * self.zahl[k]]
        ohne = set(ohne)
        kat = {k: c for k in nomen if self.w.grund(k) not in ohne and (c := self._bekannt(k))}
        df = Counter(f for k in nomen for f in self.um.get(k, ()))
        N = len(nomen) or 1

        def vek(k):
            v = {f: (1 + math.log(n)) * math.log(N / df[f]) for f, n in self.um.get(k, {}).items() if 1 < df[f] < N / 3}
            lang = math.sqrt(sum(x * x for x in v.values())) or 1
            return {f: x / lang for f, x in v.items()}

        nach = {}
        for k in kat:
            for f, x in vek(k).items():
                nach.setdefault(f, []).append((k, x))
        je = Counter(kat.values())
        aus = {}
        for k in nomen:
            if k in kat or self.gross[k] < self.MINDEST or len(k) < 4 or k in self.w.haeufig or self.w.kategorien(k) and self.w.grund(k) not in ohne:
                continue
            naehe = Counter()
            for f, x in vek(k).items():
                for o, y in nach.get(f, ()):
                    naehe[o] += x * y
            punkte = Counter()
            for o, s in naehe.most_common(12):
                punkte[kat[o]] += s * s / math.sqrt(je[kat[o]])
            summe = sum(punkte.values()) or 1
            p = Counter({c: 0.5 * x / summe for c, x in punkte.items()})
            liste = Counter()
            for o, n in self.neben.get(k, {}).items():
                if o in kat:
                    liste[kat[o]] += min(n, 3)
            z = sum(liste.values())
            for c, n in liste.items():
                p[c] += 0.5 * n / (z + 0.7)
            c, x = p.most_common(1)[0] if p else (None, 0)
            if c and x >= self.SICHER:
                aus[k] = [c, round(min(x, 0.9), 2)]
        return {"kat": aus, "art": {k: g for k in self.art if (g := self.geschlecht(k))}, "woerter": sorted(k for k, n in self.zahl.items() if n >= 3 and len(k) > 5)}

    def geschlecht(self, k):
        c = self.art[k]
        if self.gross[k] < 0.6 * self.zahl[k]:
            return None
        p = [sum(min(n, 20) * math.log(ARTIKEL[a][g] + .05) for a, n in c.items()) for g in range(3)]
        best = max(range(3), key=p.__getitem__)
        abstand = p[best] - sorted(p)[1]
        # "die" und "den" stehen auch vor der Mehrzahl, "das Schöne" ist kein Ding: Es braucht einen eindeutigen Zeugen
        eindeutig = (c["einen"] or c["der"] and any(c[a] for a in ("dem", "ein", "im", "am", "zum", "vom", "einem")),
                     c["eine"] or c["einer"] or c["zur"],
                     c["das"] + c["ins"] and c["das"] + c["ins"] + c["ein"] + c["dem"] + c["im"] + c["zum"] > 1 and not k.endswith("e"))[best]
        return "mws"[best] if abstand > 3 and eindeutig else None
