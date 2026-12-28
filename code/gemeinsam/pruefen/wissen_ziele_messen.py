"""Hilft Grundwissen, helfen Zwischenziele? python pruefen/wissen_ziele_messen.py <erste saat> <anzahl> <stunden> <datei.jsonl>

Je Saat leben 3 Kortexe je 3 Tage in eigenen Werkwelten; ein neuer lebt danach viermal dasselbe: mit und ohne ihr Wissen, mit und ohne Zwischenziele.
Schalter und Meldungen des Körpers wie auf dem Server (viel Nutzloses herstellbar, 36 Plätze). <stunden> in Spielstunden zu 72000 Ticks.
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

ZIELE = [("hat:" + x, 1) for x in ("wooden_pickaxe", "stone_pickaxe", "furnace", "iron_ingot", "iron_pickaxe")]
MASSE = "stufen", "steinhacke", "ofen", "eisenbarren", "eisenhacke", "tode", "sinnlos", "ziel"
FASSUNGEN = "nichts", "wissen", "ziele", "beides"


def lebe(saat, ticks, wissen=None, ziele=(), mitschreiben=False):
    w = Werkwelt(saat, braucht=True, unscharf=True, kram=40, enge=True)
    g = Gehirn(w.hallo(), FERN, saat % 10000, Schalter(gedankenstrom="", muster=False, begriffe=""), grundwissen=wissen, mitschreiben=mitschreiben, zwischenziele=ziele)
    g.wahrnehmen(w.wahrnehmung())
    i = sinnlos = ziel = 0
    while w.t < ticks:
        h, verb, a = g.entscheide()
        ziel += g.bisher == "fernziel"
        e, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
        i, sinnlos = i + 1, sinnlos + (not e["ok"])
    da = w.erreicht
    return g, {"stufen": sum(x in da for x in STUFEN), "steinhacke": "stone_pickaxe" in da, "ofen": "furnace" in da, "eisenbarren": "iron_ingot" in da,
               "eisenhacke": "iron_pickaxe" in da, "tode": w.tode * 72000 / ticks, "sinnlos": 100 * sinnlos / i, "ziel": 100 * ziel / i}


def versuch(auftrag):
    saat, ticks = auftrag
    wissen = Grundwissen.aus([lebe(saat * 10 + i, 72000, mitschreiben=True)[0] for i in range(3)])
    return {"saat": saat, **{f: lebe(saat * 10 + 9, ticks, wissen if f in ("wissen", "beides") else None, ZIELE if f in ("ziele", "beides") else ())[1] for f in FASSUNGEN}}


if __name__ == "__main__":
    ab, n, stunden = int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3])
    r = []
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(versuch, [(s, int(stunden * 72000)) for s in range(ab, ab + n)], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r.append(x)
    print(f"{n} Versuche ab {ab}, {stunden} Spielstunden, stufen von 9, tode je Stunde, sinnlos und ziel in % der Handlungen")
    for v in FASSUNGEN:
        print(f"{v:8s}" + "  ".join(f"{m} {sum(x[v][m] for x in r) / n:.2f}" for m in MASSE))
    for a, b in ("wissen", "nichts"), ("ziele", "nichts"), ("beides", "ziele"), ("beides", "wissen"):
        print(f"{a} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne([x[a][m] - x[b][m] for x in r], random.Random(1)) for m in MASSE))
