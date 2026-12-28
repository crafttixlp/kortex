"""Neue Satzformen: python pruefen/formen_messen.py <ordner mit familien.jsonl, sagen.jsonl> <vorlage.jsonl> [zeige]"""
import json
import re
import sys
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from chat import stile                                  # noqa: E402
from kortex import Umgang                               # noqa: E402
from kortex import umgang as _umgang                    # noqa: E402
from sprechen.finder import Finder                      # noqa: E402
from sprechen.fragen import Frager                      # noqa: E402
from sprechen.netz import Netz                          # noqa: E402
from sprechen.plaudern import Plauderer                 # noqa: E402
from sprechen.verstehen import Versteher                # noqa: E402
from sprechen.woerter import Woerter                    # noqa: E402
from verstehen_messen import f1, spanne                 # noqa: E402

NETZ, FINDER, FRAGER, MASS = Netz.lade(), Finder.lade(), Frager.lade(), Woerter()


class Merkt(list):
    """Tagebuch im Arbeitsspeicher"""
    def __init__(self, _):
        super().__init__()

    def __bool__(self):
        return True

    def beginne(self, w, g):
        return w, g

    def schreibe(self, nr, e):
        self.append(e)

    def alle(self):
        return iter(list(self))


_umgang.Tagebuch = Merkt


def neu(w=None):
    v = Versteher(woerter=w or Woerter(), netz=NETZ, finder=FINDER)
    p = Plauderer(Umgang(stile.hallo(), tagebuch="x"), versteher=v, frager=FRAGER)
    return p


def fakten(p, text):
    """Was versteht er in dem Satz, ohne dass sich etwas ändert?"""
    a = p.formen.verstehe(text, "Le") if p.formen else None
    v = p.v.verstehe(text)
    return [a[0]] if a else [tuple(f) for f in v.fakten if f[0] not in ("ist_ein", "fühlt")]


def falsch(ist, soll):
    return float(any(f1([f], soll, MASS) == 0 for f in ist) if soll else bool(ist))


if __name__ == "__main__":
    ordner, vorlage, zeige = Path(sys.argv[1]), Path(sys.argv[2]), len(sys.argv) > 3
    fam = [json.loads(z) for z in open(ordner / "familien.jsonl", encoding="utf-8")]
    sag = [json.loads(z) for z in open(ordner / "sagen.jsonl", encoding="utf-8")]
    vor = {d["nr"]: d for d in map(json.loads, open(vorlage, encoding="utf-8"))}
    w = Woerter()
    alt = neu(w)
    vt, nt, va, na, gelernt = [], [], [], [], 0
    for d in fam:
        p = neu(w)
        p.nachricht("Le", d["satz"])
        p.nachricht("Le", d["erklaerung"])
        gelernt += bool(p.formen.v)
        a, b = ([f1(fakten(q, t), [f], MASS) for t, f in d["test"]] for q in (alt, p))
        c, e = ([falsch(fakten(q, t), [f] if f else []) for t, f in d["aehnlich"]] for q in (alt, p))
        vt.append(sum(a) / 3); nt.append(sum(b) / 3); va.append(sum(c) / 2); na.append(sum(e) / 2)
        if zeige and (min(b) < 1 or e != c):
            print(d["fakt"], d["satz"], "| form", [x["form"] for x in p.formen.v.values()], "|", [(t, fakten(p, t)) for (t, f), x in zip(d["test"], b) if x < 1], "| NEU FALSCH" if e != c else "", [(t, fakten(p, t)) for (t, f), x, y in zip(d["aehnlich"], c, e) if y > x])
    m = lambda x: sum(x) / len(x)
    print(f"gelernt {gelernt}/{len(fam)}  Test F1 {m(vt):.3f} -> {m(nt):.3f}  {spanne([b - a for a, b in zip(vt, nt)])}")
    print(f"aehnlich falsch {m(va):.3f} -> {m(na):.3f}  {spanne([b - a for a, b in zip(va, na)])}")
    # verlernen
    weg, zahl, fest = 0, 0, 0
    tausch = {"mag": "mag_nicht", "mag_nicht": "mag", "macht": "hat", "hat": "will", "ist": "mag", "will": "hat", "wohnt": "will"}
    for d in fam:
        p = neu(w)
        b, x = tausch[d["fakt"][0]], d["fakt"][1]
        p.nachricht("Le", d["satz"])
        s = p.formen.form_aus(d["satz"], (b, x))
        if not s:
            continue
        p._form("Le", "form:verstehen", s)
        t = d["test"][0][0]
        if not p.formen.verstehe(t, "Le"):
            continue
        zahl += 1
        for _ in range(2):
            p.nachricht("Le", t)
            p.nachricht("Le", "nein, das stimmt nicht")
        weg += not p.formen.verstehe(t, "Le")
        fest += any(f[0] == b and f[2] == t for f in p.fakten("Le"))
    print(f"verlernt {weg}/{zahl}, falscher Fakt noch da {fest}")
    # sagen
    n = 0
    for d in sag:
        p, o = neu(w), vor[d["nr"]]
        f = tuple(o["fakt"])
        p._merke("Le", f, "x", None)
        p.davor["Le"] = {"text": "x", "fakten": [f], "form": None, "unklar": False, "frage": False, "gesagt": [(o["ort"], f, None)]}
        a = p.nachricht("Le", d["korrektur"])
        n += bool(p.formen.s)
        if zeige:
            print(o["kortex"], "=>", d["korrektur"], "=>", a)
    print(f"sagen gelernt {n}/{len(sag)}")
