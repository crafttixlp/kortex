"""python pruefen/eltern_messen.py <erste saat> <anzahl> [prozesse]: Versteht er mit Elternteil mehr Wörter? Hürden in HUERDEN.md."""
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from benennen_messen import BITTE, DANEBEN, FALSCH, FREMD, GEREDE, KOMMENTAR, SATZ, SCHRITTE, SILBEN, ZU_SPAET  # noqa: E402
from kistenwelt import Kistenwelt               # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.benennen import Benennen            # noqa: E402

FORMEN = {  # Verb -> (Befehlsform, Grundform)
    "abbauen": ("bau {d} ab", "{d} abbauen"), "angreifen": ("greif {d} an", "{d} angreifen"), "essen": ("iss {d}", "{d} essen"),
    "herstellen": ("stell {d} her", "{d} herstellen"), "platzieren": ("stell {d} hin", "{d} hinstellen"), "ausruesten": ("nimm {d}", "{d} in die Hand nehmen"),
    "benutzen": ("benutz {d}", "{d} benutzen"), "schmelzen": ("schmilz {d}", "{d} schmelzen"), "gehe_zu": ("lauf los", "loslaufen"),
    "erkunden": ("erkunde die Gegend", "die Gegend erkunden"), "schlafen": ("schlaf", "schlafen"), "angeln": ("angel", "angeln"),
    "fliehen": ("lauf weg", "weglaufen"), "graben": ("grab nach unten", "nach unten graben"), "warten": ("warte", "warten")}


def elternteil(saat):
    from spielchat import Spielchat
    c = Spielchat.__new__(Spielchat)
    c.satz = None
    c._satz()
    from spielchat.elternteil import Elternteil
    return Elternteil(c.satz.__self__.w, saat)


def leben(saat):
    r = random.Random(f"eltern{saat}")
    w = Kistenwelt(saat, instinkt=True, unscharf=True, hunger=1, karg=False)
    g = Gehirn(w.hallo(), (), saat, Schalter(gedankenstrom="", muster=False, begriffe=""))
    g.wahrnehmen(w.wahrnehmung())
    ohne, mit, e_teil = Benennen(), Benennen(), elternteil(saat)
    namen, gehoert, eltern, ding_de, alle_h, post, davor = {}, Counter(), Counter(), {}, set(), [], ""

    def wort(x):
        while x not in namen:
            k = "".join(r.sample(SILBEN, r.choice((2, 2, 3)))) + r.choice("lmrks")
            if k not in namen.values():
                namen[x] = k
        return namen[x]

    def beide(*a):
        ohne.lerne(*a)
        mit.lerne(*a)
    for _ in range(SCHRITTE):
        h, verb, a = g.entscheide()
        alle_h.add(h)
        for satz in post:
            beide(satz, h, davor)
        post = []
        if verb != "geben" and r.random() < KOMMENTAR:
            v, _, d = h.partition(":")
            gesagt = wort(r.choice([*(x for x in namen if not x.startswith("d:")), v])) if r.random() < FALSCH else wort(v)
            satz = r.choice(SATZ).format(v=gesagt, d=("den " + wort("d:" + d)) if d else "").strip()
            if r.random() < ZU_SPAET:
                post.append(satz)
            else:
                beide(satz, h, davor)
            gehoert[v] += 1
        if verb != "geben" and r.random() < DANEBEN:
            beide(r.choice(GEREDE), h, davor)
        e, er = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
        for x in e_teil.sage(h, bool(e["ok"]) and not any(y["art"] == "tod" for y in er)):
            mit.lerne(x["daten"]["text"], h, davor)
            v, _, d = h.partition(":")
            eltern[v] += 1
            if d and v != "gehe_zu":          # den Ort nennt das Elternteil nicht
                eltern["d:" + d] += 1
                ding_de[d] = e_teil.wb.wort(d).sag(2, 1)
        davor = h
    tun = {v: bool(a) for v, a in g.faehig.items() if v != "geben"}
    q = lambda l: sum(l) / len(l) if l else None        # noqa: E731
    o = {"saat": saat, "verben": sum(1 for v in tun if eltern[v] >= 3), "saetze": sum(n for k, n in eltern.items() if not k.startswith("d:"))}
    paare = [tuple(h.split(":", 1)) if ":" in h else (h, "") for h in sorted(alle_h)]
    paare = sorted({(v, "" if v == "gehe_zu" else d) for v, d in paare})
    paare = [(v, d) for v, d in paare if v in FORMEN and eltern[v] >= 3 and (not d or eltern["d:" + d] >= 3)]
    dinge = list(ding_de)
    for name, b in (("ohne", ohne), ("mit", mit)):
        def tut(t):
            x = b.verstehe(t, tun, lambda _: dinge + [k[2:] for k in namen if k.startswith("d:")])
            return x[0] if x else None
        for i, form in enumerate(("befehl", "grund")):
            x = [(tut(FORMEN[v][i].format(d=ding_de.get(d, ""))), v, d) for v, d in paare]
            o[f"{form}_{name}"] = q([(t or "").partition(":")[0] == v for t, v, _ in x])
            o[f"{form}_ding_{name}"] = q([t == f"{v}:{d}" for t, v, d in x if d])
        o[f"gerede_{name}"] = q([tut(t) is not None for t in FREMD + GEREDE])
        alt = [v for v in tun if gehoert[v] >= 3]
        o[f"person_{name}"] = q([(tut(r.choice(BITTE).format(v=wort(v), d="").strip()) or "").partition(":")[0] == v for v in alt for _ in range(10)])
    return o


if __name__ == "__main__":
    with Pool(int(sys.argv[3]) if len(sys.argv) > 3 else 4) as p:
        o = p.map(leben, range(int(sys.argv[1]), int(sys.argv[1]) + int(sys.argv[2])), 1)
    for k in o[0]:
        if k != "saat":
            l = [x[k] for x in o if x[k] is not None]
            print(f"{k:18} {sum(l) / max(1, len(l)):.3f}  ({len(l)} Leben)")
