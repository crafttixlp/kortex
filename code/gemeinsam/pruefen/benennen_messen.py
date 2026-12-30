"""python pruefen/benennen_messen.py <erste saat> <anzahl> <datei.jsonl> [prozesse]
Lernt er Worte für seine Handlungen, auch für eine, die er erst später kann? Volles Gehirn in der Kistenwelt. Jemand kommentiert
ab und zu, was er gerade tut, mit erfundenen Worten in wechselnden Sätzen; ein anderer redet dabei Belangloses."""
import json
import os
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kistenwelt import Kistenwelt               # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.benennen import Benennen            # noqa: E402

SILBEN = "ba bo da de fi fu ga gu ka ki la lo ma mi na no pa pu ra ri sa so ta tu wa wi za zo".split()
SATZ = ["{v} {d}", "du {v}st {d}", "jetzt {v}st du {d}", "{v} doch mal {d}", "ah {d} {v}en", "{v} bitte {d}", "schau du {v}st gerade {d}"]
BITTE = ["{v} {d}", "{v} bitte {d}", "kannst du {d} {v}en", "{v} jetzt {d}", "kortex {v} mal {d}"]
GEREDE = "wie geht es dir heute|schau mal da|was machst du gerade|das ist ja toll|ich komme gleich|wo bist du denn|bitte warte kurz|jetzt wird es dunkel".split("|")
SCHRITTE, NEU_AB, KOMMENTAR, DANEBEN = 420, 210, .3, .15
ZU_SPAET, FALSCH = .3, .05        # Wer tippt, kommt oft erst bei der nächsten Handlung an, und manchmal irrt er sich
FREMD = ["plimo zarg", "heute regnet es", "wusta", "was sagst du dazu", "kortex schnalo bitte", "ich gehe jetzt essen"]


def leben(saat):
    r = random.Random(f"benennen{saat}")
    w = Kistenwelt(saat, instinkt=True, unscharf=True, hunger=1, karg=False)
    g = Gehirn(w.hallo(), (), saat, Schalter(gedankenstrom="", muster=False, begriffe=""))
    g.wahrnehmen(w.wahrnehmung())
    b, namen, gehoert, paare, neu = Benennen(), {}, Counter(), set(), "schaukeln"

    def wort(x):
        while x not in namen:
            k = "".join(r.sample(SILBEN, r.choice((2, 2, 3)))) + r.choice("lmrks")
            if k not in namen.values():
                namen[x] = k
        return namen[x]
    w._schaukeln = lambda _: (True, 60)
    davor, post = '', []
    for i in range(SCHRITTE):
        if i == NEU_AB:
            g.faehig[neu] = None
        h, verb, a = g.entscheide()
        if i >= NEU_AB and r.random() < .06:    # aus Neugier tut er das Neue ab und zu
            h, verb, a = neu, neu, {}
        for satz in post:                       # der Satz von eben, inzwischen tut er schon etwas anderes
            b.lerne(satz, h, davor)
        post = []
        if verb != "geben" and r.random() < KOMMENTAR:
            v, _, d = h.partition(":")
            gesagt = wort(r.choice([*(x for x in namen if not x.startswith("d:")), v])) if r.random() < FALSCH else wort(v)
            satz = r.choice(SATZ).format(v=gesagt, d=("den " + wort("d:" + d)) if d else "").strip()
            if r.random() < ZU_SPAET:
                post.append(satz)
            else:
                b.lerne(satz, h, davor)
            gehoert[v] += 1
            gehoert["d:" + d] += 1
            paare.add((v, d))
        if verb != "geben" and r.random() < DANEBEN:
            b.lerne(r.choice(GEREDE), h, davor)
        e, er = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
        davor = h
    tun = {v: bool(a) for v, a in g.faehig.items() if v != "geben"}
    dinge = [x[2:] for x in namen if x.startswith("d:")]

    def frage(v, d=""):
        x = b.verstehe(r.choice(BITTE).format(v=wort(v), d=("den " + wort("d:" + d)) if d else "").strip(), tun, lambda _: dinge)
        return x[0] if x else None
    bekannt = [v for v in tun if gehoert[v] >= 3 and v != neu]
    alt = [frage(v) == v for v in bekannt for _ in range(10)]
    mit = [v for v in bekannt if tun[v]]
    da = [d for d in dinge if gehoert["d:" + d] >= 3]
    nie = [(v, d) for v in mit for d in da if (v, d) not in paare]
    r.shuffle(nie)
    q = lambda l: sum(l) / len(l) if l else None        # noqa: E731
    return {"saat": saat, "verben": len(bekannt), "alt": q(alt), "neu_gehoert": gehoert[neu], "neu": q([frage(neu) == neu for _ in range(10)]) if gehoert[neu] >= 3 else None,
            "nie_zusammen": q([frage(v, d) == f"{v}:{d}" for v, d in nie[:20]]), "fremd": q([b.verstehe(t, tun, lambda _: dinge) is not None for t in FREMD + GEREDE])}


if __name__ == "__main__":
    for z in os.environ.get("P", "").split():
        setattr(Benennen, z.split("=")[0], float(z.split("=")[1]))
    with Pool(int(sys.argv[4]) if len(sys.argv) > 4 else 4) as p:
        o = p.map(leben, range(int(sys.argv[1]), int(sys.argv[1]) + int(sys.argv[2])), 1)
    Path(sys.argv[3]).write_text("\n".join(json.dumps(x) for x in o) + "\n")
    for k in ("verben", "alt", "neu_gehoert", "neu", "nie_zusammen", "fremd"):
        l = [x[k] for x in o if x[k] is not None]
        print(f"{k:13} {sum(l) / max(1, len(l)):.2f}  ({len(l)} Leben)")
