"""Wer tut oder ist was? Ein Satz -> Fakten mit Person: "mein bruder wohnt nicht in graz" -> (bruder, wohnt_nicht, graz).

Keine Satzmuster. Ein kleines Netz (drei Stimmen, zusammen unter 1 Million Gewichte) liest den Satz vorwärts und rückwärts und hat aus
beschrifteten Sätzen gelernt (sprechen/wer_ueben.py): Was sagt dieses Wort aus? Zu wem gehört es? Ist es verneint?
Wortgefühl: Welche Wörter ähnlich gebraucht werden, hat es aus 790.000 deutschen Sätzen gezählt (Tatoeba, CC BY 2.0 FR,
tatoeba.org). Daher versteht es auch Wörter, die in den Übungssätzen nie vorkamen. Es erzeugt keinen Text.
Braucht numpy; ohne numpy oder ohne wer.npz gibt lade() None.
"""
import re
from pathlib import Path

from .netz import MUNDART

TRENNT = {"und", "aber", "weil", "dass", "obwohl", "sondern", "während", "doch", "denn", "wenn"}
SPRECHER = "ich"
NAMEN = ("", "person", "alter", "hat", "heisst", "ist", "macht", "mag", "will", "wohnt")
VON_MIR = {"ich", "mir", "mich", "wir", "uns"}
NICHT = {"nicht", "kein", "keine", "keinen", "nie", "weder", "noch", "nichts"}


def stuecke(text):
    """-> [(wort klein, Teilsatz, groß geschrieben mitten im Satz)], Satzzeichen bleiben als eigene Stücke"""
    o, teil, anfang = [], 0, True
    for x in re.findall(r"[\w'&-]+|[.!?;,:()]", text):
        if re.match(r"[.!?;,:()]", x):
            teil += 1
            o.append((x, teil, False))
            anfang = anfang or x in ".!?"
            continue
        w = x.lower()
        teil += w in TRENNT
        o.append((w, teil, x[0].isupper() and not anfang))
        anfang = False
    return o


def streu(gramm, faecher):
    """Buchstabenfolge -> Fach (FNV-1a mit Vorzeichen, wie fastText)"""
    h = 2166136261
    for b in gramm.encode():
        h = ((h ^ (b if b < 128 else b | 0xFFFFFF00)) * 16777619) & 0xFFFFFFFF
    return h % faecher


class Wer:
    AB = 0.7            # so sicher muss er sich über Aussage und Person zusammen sein
    PERSON = 0.3        # ab da kommt ein Wort als Person in Frage
    FRAGT = 0.5         # ab da fragt er nach, wenn es zum Merken nicht reicht
    LAENGSTENS = 60     # Wörter; mehr liest er nicht
    SCHUB = 10          # nach so vielen Antworten übt er

    def __init__(self, d, woerter):
        self.w, self.d, self.merk = woerter, d, {}
        self.platz = {x: i for i, x in enumerate(str(d["worte"]).split("\n"))}
        self.kat = sorted(woerter.start)[:int(d["kategorien"])]
        self.antworten, self.alt = [], None     # aus Rückfragen: je Netz Merkmale und was richtig war; alte Beispiele zum Mitüben
        self.netze = [{k[2:]: d[k].astype("float32") for k in d if k.startswith(f"{n}/")} for n in range(int(d["netze"]))]

    @classmethod
    def lade(cls, woerter, pfad=None):
        p = Path(pfad or Path(__file__).with_name("wer.npz"))
        try:
            import numpy as np
        except ImportError:
            return None
        if not p.exists():
            return None
        with np.load(p) as z:
            return cls({k: z[k] for k in z.files}, woerter)

    def _gefuehl(self, w):
        """Zahlen für ein Wort; ein unbekanntes setzt sich aus seinen Buchstabenfolgen zusammen"""
        import numpy as np
        if not re.search(r"\w", w) and w not in self.platz:
            w = "."
        w = "7" if w.isdigit() else w
        if w in self.platz:
            v = self.d["vektoren"][self.platz[w]].astype("float32") * self.d["mass_v"][self.platz[w]]
        else:
            s, f = f"<{w}>", self.d["faecher"]
            g = [streu(s[i:i + n], len(f)) for i in range(len(s)) for n in range(3, 6) if i + n <= len(s)]
            v = (f[g] * self.d["mass_f"][g]).mean(0) if g else np.zeros(f.shape[1], "float32")
        return v / (np.linalg.norm(v) + 1e-6) * 3

    def _eingang(self, st):
        import numpy as np
        dim = self.d["vektoren"].shape[1]
        v = np.zeros((len(st) + 1, dim + len(self.kat) + 6), "float32")
        v[0, -1] = 1                            # Stelle 0 steht für den Sprecher
        for i, (roh, _, gross) in enumerate(st, 1):
            a = MUNDART.get(roh, roh)
            if a not in self.merk:
                if len(self.merk) > 5000:
                    self.merk.clear()
                self.merk[a] = self._gefuehl(a), self.w.vermute(a)[:2] if len(a) > 3 else (None, 0)
            v[i, :dim], (k, p) = self.merk[a]
            if k in self.kat:
                v[i, dim + self.kat.index(k)] = p
            v[i, -6:-1] = gross, a.isdigit(), a in self.w.haeufig, a in VON_MIR, a in NICHT
        return v

    @staticmethod
    def _lies(n, x, name):
        """Eine Richtung einer Leseschicht (GRU)"""
        import numpy as np
        a, b = x @ n["g.weight_ih_" + name].T + n["g.bias_ih_" + name], n["g.weight_hh_" + name].T
        c = n["g.bias_hh_" + name]
        h, m, o = np.zeros(b.shape[0], "float32"), b.shape[0], []
        for e in a:
            u = h @ b + c
            r, z = 1 / (1 + np.exp(-(e[:m] + u[:m]))), 1 / (1 + np.exp(-(e[m:2 * m] + u[m:2 * m])))
            h = (1 - z) * np.tanh(e[2 * m:] + r * u[2 * m:]) + z * h
            o.append(h)
        return np.array(o)

    def _merkmale(self, n, v):
        """Was das Netz über jedes Wort und über jedes Paar aus Wort und Person denkt, bevor es sich entscheidet"""
        import numpy as np
        x = np.tanh(v @ n["ein.weight"].T + n["ein.bias"])
        for s in ("l0", "l1"):
            x = np.concatenate([self._lies(n, x, s), self._lies(n, x[::-1], s + "_reverse")[::-1]], 1)
        i = np.arange(len(x))
        weit = np.clip(i[:, None] - i[None], -11, 11) + 12
        weit[:, 0] = 0
        return x, np.tanh((x @ n["a.weight"].T + n["a.bias"])[:, None] + (x @ n["b.weight"].T + n["b.bias"])[None] + n["abst.weight"][weit])

    def _netz(self, n, v):
        """-> (Rolle je Wort, je Wort und Person: nichts, ja oder verneint)"""
        x, p = self._merkmale(n, v)
        return weich(x @ n["r.weight"].T + n["r.bias"]), weich(p @ n["o.weight"].T + n["o.bias"])

    def fakten(self, text, ab=None, davor=""):
        """-> [(wer, beziehung, was, sicherheit)]; wer ist "ich" oder das Wort, das im Satz für die Person steht.
        davor: der Satz vorher, damit "er" jemanden findet; Fakten kommen nur aus text"""
        neu = stuecke(text)[:self.LAENGSTENS]
        st = stuecke(davor)[:self.LAENGSTENS - len(neu)] + neu
        if not neu:
            return []
        v = self._eingang(st)
        teile = [self._netz(n, v) for n in self.netze]
        r, p = (sum(t[k] for t in teile) / len(teile) for k in (0, 1))
        personen, o = [i for i in range(1, len(st) + 1) if r[i, 1] > self.PERSON], []
        for i, (wort, _, _) in enumerate(st, 1):
            b = max((k for k in range(len(NAMEN)) if k != 1), key=lambda k: r[i, k])
            if i <= len(st) - len(neu) or not b or not re.search(r"\w", wort):
                continue
            wem = [0] + [j for j in personen if j != i]
            best = min(wem, key=lambda j: p[i, j, 0])
            for j in wem:
                sicher = float(r[i, b] * max(p[i, j, 1:]))
                if (j == best or p[i, j, 0] < 0.5) and sicher >= (self.AB if ab is None else ab):
                    o.append((st[j - 1][0] if j else SPRECHER, NAMEN[b] + ("_nicht" if p[i, j, 2] > p[i, j, 1] else ""), wort, round(sicher, 3)))
        return o

    # --- Aus Antworten lernen ------------------------------------------------------------

    def lerne(self, text, davor, vermutet, richtig):
        """vermutet: der Fakt, nach dem er gefragt hat; richtig: was stimmt, oder None. Nach je SCHUB Antworten übt er."""
        st = (stuecke(davor) + stuecke(text))[-self.LAENGSTENS:]
        wo = {x[0]: i for i, x in enumerate(st, 1)}                 # bei zweien das spätere Wort
        wo[SPRECHER] = 0
        i, j = wo.get(vermutet[2]), wo.get(vermutet[0])
        if not i or j is None:
            return
        v, rollen, paare = self._eingang(st), [], []
        if richtig and richtig[2] == vermutet[2] and richtig[0] in wo:
            rollen.append((i, NAMEN.index(richtig[1].split("_")[0])))
            paare.append((i, wo[richtig[0]], 2 if richtig[1].endswith("_nicht") else 1))
            if richtig[0] != vermutet[0]:
                paare.append((i, j, 0))
        else:
            paare.append((i, j, 0))
            if not richtig:
                rollen.append((i, 0))
        m = [self._merkmale(n, v) for n in self.netze]
        self.antworten.append(([[(x[a], c) for a, c in rollen] for x, _ in m], [[(p[a, b], c) for a, b, c in paare] for _, p in m]))
        if len(self.antworten) % self.SCHUB == 0:
            self.uebe()

    def uebe(self, schritte=150, tempo=0.05, gewicht=0.3):
        """Stellt nur die letzte Schicht nach, immer vom ersten Stand aus und zusammen mit alten Beispielen, damit er nichts verlernt"""
        import numpy as np
        if "alt/ry" not in self.d or not self.antworten:
            return
        if self.alt is None:
            self.alt = [{k: n[k].copy() for k in ("r.weight", "r.bias", "o.weight", "o.bias")} for n in self.netze]
        for k, (n, erst) in enumerate(zip(self.netze, self.alt)):
            for kopf, teil in (("r", 0), ("o", 1)):
                neu = [e for a in self.antworten for e in a[teil][k]]
                if not neu:
                    continue
                x, y = self.d[f"alt/{kopf}x{k}"].astype("float32"), self.d[f"alt/{kopf}y"]
                g = np.r_[np.ones(len(y)), np.full(len(neu), gewicht)].astype("float32")[:, None] / len(y)
                x, y = np.concatenate([x, [e[0] for e in neu]]).astype("float32"), np.r_[y, [e[1] for e in neu]].astype(int)
                w, b, mw, mb = erst[kopf + ".weight"].copy(), erst[kopf + ".bias"].copy(), 0, 0
                for _ in range(schritte):
                    d = weich(x @ w.T + b)
                    d[np.arange(len(y)), y] -= 1
                    d *= g
                    mw, mb = 0.9 * mw + d.T @ x, 0.9 * mb + d.sum(0)
                    w, b = w - tempo * mw, b - tempo * mb
                n[kopf + ".weight"], n[kopf + ".bias"] = w.astype("float32"), b.astype("float32")


def weich(x):
    import numpy as np
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)
