"""Was Kortex über deutschen Satzbau herausgefunden hat, und wie er es beim Reden benutzt.

Die Beispiele stehen in `fibel.jsonl`, daraus übt `python -m sprechen.regeln` die Gewichte in `regeln.json`.
Hier stehen keine Endungen, Artikel oder Wortstellungen; die findet regelfinder.py selbst.
"""
import json
import random
import re
import sys
from pathlib import Path

from .regelfinder import BLEIBT, Regelfinder, Waehler, gruende

HIER = Path(__file__).resolve().parent
EINFACH = re.compile(r"^ich [^,;:()?\"]+$")
TRENNT = re.compile(r"\b(und|aber|oder|weil|dass|wenn|denn|sondern|obwohl|als|ob|damit|dich|dir|du|dein\w*|euch|ihr)\b")
NUR_JETZT = re.compile(r"\b(heute|heut|gestern|morgen|grad|grade|gerade|jetzt|gleich|bald|eben|vorhin|nachher|wieder|noch)\b")
GELEHRT = re.compile(r"^\W*(?:aus )?[„\"»]?([^,„“\"»«]+?)[“\"«]?(?:\s*,\s*(?:und )?| wird (?:zu |dann )?)[„\"»]?([^,„“\"»«]+?)[“\"«]?[.!\s]*$", re.I)


def stuecke(satz):
    return re.findall(r"[\w'-]+|\?", satz.lower())


def satz(st):
    return " ".join(st).replace(" ?", "?")


VOLL = {"ne": "eine", "nen": "einen", "n": "ein", "nem": "einem", "ner": "einer", "grad": "gerade", "nix": "nichts", "ned": "nicht", "nich": "nicht", "net": "nicht", "bissl": "bisschen", "is": "ist", "i": "ich", "un": "und"}


class Regeln:
    ARTEN = ("du", "frage", "weil", "wen", "viele")

    def __init__(self, stand):
        """stand: {art: geübte Gewichte}; was im Gespräch dazukommt, liegt getrennt darüber"""
        self.gross = Gross(stand.pop("gross"))
        self.stand, self.eigen = stand, {a: [] for a in stand}
        self.r = {a: self._finder(a) for a in stand}

    @classmethod
    def lade(cls, pfad=None):
        p = Path(pfad or HIER / "regeln.json")
        return cls(json.loads(p.read_text("utf-8"))) if p.exists() else None

    def spiegel(self, text, w):
        """'ich geh gern ins kino' -> ['du', 'gehst', 'gern', 'ins', 'kino'] oder None, wenn der Satz nicht einfach genug ist"""
        t = " ".join(text.lower().split()).strip(" .!")
        t = re.sub(r"\b(haha|lol|xd|hehe)\b ?", "", t).strip()
        st = [VOLL.get(x, x) for x in stuecke(t)]
        if not EINFACH.match(t) or TRENNT.search(t) or t.split().count("ich") > 1 or not 3 <= len(st) <= 10 or not re.fullmatch(r"[\w '-]+", t):
            return None
        zu, self.warum = self.sage("du", st)
        return zu

    def schreibe(self, st, text, w, du=None):
        """Stücke -> Satz mit großen Anfangsbuchstaben: so, wie die Person es schrieb, sonst wie gelernt.
        du: derselbe Satz in der Reihenfolge, in der er das Großschreiben gelernt hat ("du ...")"""
        gross = {x.lower() for x in re.findall(r"(?<=[\w,] )[A-ZÄÖÜ][\w-]+", text)}
        du = [x for x in du or st if x]
        gross |= {x for i, x in enumerate(du) if i and self.gross.sage(du, i, w)}
        s = " ".join(x[:1].upper() + x[1:] if not i or x in gross else x for i, x in enumerate(st))
        return s.replace(" ?", "?") if s.endswith("?") else s + "."

    def _finder(self, art):
        return Geuebt(self.stand[art])

    def sage(self, art, st):
        """-> (neue Stücke, warum) oder (None, ...), wenn er es sich nicht zutraut"""
        r = self.r.get(art)
        if not r:
            return None, []
        zu, sicher = r.sage(st)
        return (zu if zu and sicher >= r.AB else None), r.warum

    def lerne(self, art, von, zu):
        """Ein Beispiel aus dem Gespräch. Widerspricht es einem früheren eigenen, gilt das neue. -> verstanden?"""
        r = self.r.get(art)
        a = r and r.zerlege(list(von), list(zu))
        if not a:
            return False
        neu = {x: f for x, f in zip(von, a["form"])}
        alt = [p for p in self.eigen[art] if p[0] == von or any(neu.get(x, f) != f for x, f in zip(p[0], r.zerlege(p[0], p[1])["form"]))]
        self.eigen[art] = [p for p in self.eigen[art] if p not in alt] + [(von, zu)]
        if alt:                                     # Verlernen: ohne das Falsche noch einmal von vorn
            r = self.r[art] = self._finder(art)
        for p in self.eigen[art] if alt else [(von, zu)]:
            r.dazu_lernen(*p)
        return True

    @staticmethod
    def art_von(von, zu):
        """Um welche Umformung geht es bei einem Beispiel aus dem Gespräch?"""
        if zu[-1] == "?":
            return "frage" if von[0] == "du" and sorted(von) == sorted(zu[:-1]) else None
        if zu[0] in ("weil", "dass"):
            fehlt = [x for x in von if x not in zu]
            return "weil" if zu[0] not in von and (not fehlt and len(zu) == len(von) + 1 or len(fehlt) == 2 and fehlt[1] + fehlt[0] in zu) else None
        if von[0] == "ich" and zu[0] == "du":
            return "du"
        if len(von) == 2 and len(zu) == 2 and von[0] in ("ein", "eine") and zu[0] == "zwei":
            return "viele"
        return "wen" if von[0] == "das" and zu[0] == "ich" else None


class Gross:
    """Welche Wörter man groß schreibt, gelernt aus richtig geschriebenen Sätzen (gross.txt)"""

    def __init__(self, g=None):
        self.w = Waehler()
        self.w.g = {(f, True): x for f, x in (g or {}).items()}

    @staticmethod
    def _faelle(st, i, w):
        gr = gruende(st, i) + [(f"art {(w.kategorien(st[i]) or ['-'])[0]}", 1.0)]
        return [(gr, False), (gr, True)]

    def sage(self, st, i, w):
        return self.w.punkte(self._faelle(st, i, w)[1][0], True) > 0.3

    def uebe(self, saetze, w):
        z = [([x.lower() for x in s], [x[0].isupper() for x in s]) for s in saetze]
        r = random.Random(0)
        for _ in range(8):
            r.shuffle(z)
            for st, g in z:
                for i in range(1, len(st)):
                    self.w.lerne(self._faelle(st, i, w), int(g[i]))
        d = {}
        for (f, k), x in self.w.g.items():          # zwei Gewichte sagen dasselbe wie ihr Unterschied
            d[f] = d.get(f, 0) + (x if k else -x)
        self.w.g = {(f, True): x for f, x in d.items()}
        return self

    def packe(self):
        return {f: round(x, 2) for (f, _), x in self.w.g.items() if abs(x) >= 0.04}


class Geuebt(Regelfinder):
    """Ein Regelfinder mit gespeicherten Gewichten, der im Gespräch weiterlernt"""

    def __init__(self, d):
        super().__init__()
        self.paare, self.fertig = [None], True
        self.AB, self.n, self.richtung, self.manchmal = d["ab"], d["n"], d["richtung"], d["manchmal"]
        self.aend = [tuple(a) for a in d["aend"]]
        self.dazu = {tuple(tuple(x) for x in k): n for k, n in d["dazu"]}
        self.erlebt = {u: {self.aend[int(a)]: n for a, n in c.items()} for u, c in d["erlebt"].items()}
        self.form, self.ort, self.klebt = Waehler(), Waehler(), Waehler()
        self.form.g = {(f, self.aend[int(a)]): w for a, c in d["form"].items() for f, w in c.items()}
        self.ort.g = {(f, ""): w for f, w in d["ort"].items()}
        self.klebt.g = {(f, k == "ja"): w for k in ("ja", "nein") for f, w in d["klebt"][k].items()}
        self.eigene = {}                            # Wort -> Änderung, die ihm jemand beigebracht hat

    def dazu_lernen(self, von, zu):
        a = self.zerlege(list(von), list(zu))
        for f in a["form"]:
            if f not in self.aend:
                self.aend.append(f)
        for x, f in zip(von, a["form"]):
            if f != BLEIBT:
                self.eigene[x] = f
        for _ in range(12):
            if self.sage(von)[0] == list(zu):
                break
            for i in range(len(von)):
                f = super()._formen(von, i)
                self.form.lerne(f, [w for _, w in f].index(a["form"][i]), 2)
            wer = next((i for i, o in enumerate(a["ort"]) if o == self.richtung), None) if self.richtung else None
            if wer is not None:
                self.ort.lerne(self._orte(von), wer, 2)
                if self.manchmal and len(von) > 2:
                    self.klebt.lerne(self._kleben(von, wer), int("weg" in a["ort"]), 2)

    def _formen(self, v, i):
        f = super()._formen(v, i)
        e = self.eigene.get(v[i])
        return [x for x in f if x[1] == e] or f if e else f

    def _ehrlich(self, v, i, a):
        return 1.0 if v[i] in self.eigene else super()._ehrlich(v, i, a)


def packe(r, ab):
    """Geübter Regelfinder -> speicherbar"""
    nr = {a: str(i) for i, a in enumerate(r.aend)}
    form = {n: {} for n in nr.values()}
    for (f, a), w in r.form.g.items():
        if abs(w) >= 0.03:
            form[nr[a]][f] = round(w, 2)
    return {"ab": ab, "n": r.n, "richtung": r.richtung, "manchmal": r.manchmal, "aend": r.aend, "dazu": [[k, n] for k, n in r.dazu.items()],
            "erlebt": {u: {nr[a]: n for a, n in c.items()} for u, c in r.erlebt.items() if len(r.erlebt.get(u.split(" >")[0], ())) > 1},
            "form": form, "ort": {f: round(w, 2) for (f, _), w in r.ort.g.items() if abs(w) >= 0.03},
            "klebt": {k: {f: round(w, 2) for (f, j), w in r.klebt.g.items() if j == (k == "ja") and abs(w) >= 0.03} for k in ("ja", "nein")}}


def lies(pfad):
    d = {}
    for z in Path(pfad).read_text("utf-8").splitlines():
        x = json.loads(z)
        d.setdefault(x["art"], {})[x["von"]] = x["zu"]
    return {a: [(stuecke(v), stuecke(z)) for v, z in p.items()] for a, p in d.items()}


def gross_saetze():
    return [re.findall(r"[\w'-]+", z) for z in (HIER / "gross.txt").read_text("utf-8").splitlines()]


def uebe(paare):
    r = Regelfinder()
    for v, z in paare:
        r.lerne(v, z)
    r.uebe()
    return r


if __name__ == "__main__":
    ab = dict(x.split("=") for x in sys.argv[1:])
    alle = lies(HIER / "fibel.jsonl")
    d = {a: packe(uebe(alle[a]), float(ab[a])) for a in ab}
    from .woerter import Woerter
    d["gross"] = Gross().uebe(gross_saetze(), Woerter()).packe()
    (HIER / "regeln.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print({a: len(alle[a]) for a in ab})
