"""Nützt das durch Zusehen Gelernte einem neuen Kortex? python pruefen/wissen_messen.py <erste saat> <anzahl> <tage> <datei.jsonl>

Je Saat leben 3 Kortexe je 3 Tage in eigenen Werkwelten. Ein neuer bekommt ihr Wissen, einmal ohne ("alt"), einmal mit dem Beobachteten ("neu"), einer keins ("ohne").
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.grundwissen import Grundwissen      # noqa: E402
from messen import FERN, spanne                 # noqa: E402
from werk_messen import STUFEN                  # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

MASSE = "stufen", "steinhacke", "eisenhacke", "wann_stein", "tode", "sinnlos"


def lebe(saat, tage, wissen=None, mitschreiben=False):
    w = Werkwelt(saat, braucht=True, unscharf=True)
    g = Gehirn(w.hallo(), FERN, saat % 10000, Schalter(gedankenstrom="", muster=False, begriffe=""), grundwissen=wissen, mitschreiben=mitschreiben)
    g.wahrnehmen(w.wahrnehmung())
    i = sinnlos = 0
    while w.t < 24000 * tage:
        h, verb, a = g.entscheide()
        e, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
        i, sinnlos = i + 1, sinnlos + (not e["ok"])
    da = w.erreicht
    return g, {"stufen": sum(x in da for x in STUFEN), "steinhacke": "stone_pickaxe" in da, "eisenhacke": "iron_pickaxe" in da,
               "wann_stein": min(tage, da.get("stone_pickaxe", 1e9) / 24000), "tode": w.tode / tage, "sinnlos": 100 * sinnlos / i}


def versuch(auftrag):
    saat, tage = auftrag
    lehrer = [lebe(saat * 10 + i, 3, mitschreiben=True)[0] for i in range(3)]
    neu = Grundwissen.aus(lehrer)
    alt = Grundwissen(neu.welt, neu.leben, neu.bekannt, neu.tempo)
    return {"saat": saat, "ohne": lebe(saat * 10 + 9, tage)[1], "alt": lebe(saat * 10 + 9, tage, alt)[1], "neu": lebe(saat * 10 + 9, tage, neu)[1]}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    r = []
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(versuch, [(s, tage) for s in range(ab, ab + n)]):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r.append(x)
    print(f"Neuer Kortex mit Wissen von drei anderen, {n} Versuche ab {ab}, {tage} Tage. wann_stein = Tag der ersten Steinspitzhacke")
    for v in "ohne", "alt", "neu":
        print(f"{v}  " + "  ".join(f"{m} {sum(x[v][m] for x in r) / n:.2f}" for m in MASSE))
    for a, b in ("neu", "alt"), ("neu", "ohne"), ("alt", "ohne"):
        print(f"{a} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne([x[a][m] - x[b][m] for x in r], random.Random(1)) for m in MASSE))
