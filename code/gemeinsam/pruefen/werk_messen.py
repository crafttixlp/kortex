"""Weg von Holz bis Eisen. python pruefen/werk_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <fassung,...> [a:b,...]

Fassungen: jetzt oder Teile mit + verbunden: oeffner, braucht, sinn (Werkzeugsinn), werkzeug (der Körper sagt auch, welches Werkzeug ein Block verlangt), voll (40 nutzlose Rezepte mehr), eng (nur 36 Plätze), ballast (gibt Entbehrliches her). Jede wird gegen die erste verglichen, dazu a gegen b. Schalter wie auf dem Server.
"""
import json
import random
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, spanne                 # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

STUFEN = ["planks", "crafting_table", "wooden_pickaxe", "cobblestone", "stone_pickaxe", "furnace", "raw_iron", "iron_ingot", "iron_pickaxe"]
MASSE = "stufen", "stein", "steinhacke", "eisenbarren", "eisenhacke", "wieder", "tode", "sinnlos", "ms", "verloren", "weg"


def leben(auftrag):
    name, saat, tage = auftrag
    welt = Werkwelt(saat, braucht="braucht" in name, unscharf=True, werkzeug="werkzeug" in name, kram=40 * ("voll" in name), enge="eng" in name)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", oeffner="oeffner" in name, braucht="braucht" in name, werkzeugsinn="sinn" in name, ballast="ballast" in name))
    g.wahrnehmen(welt.wahrnehmung())
    i, sinnlos, rechnen, wieder, verloren = 0, 0, 0.0, 0, False
    while welt.t < 24000 * tage:
        i += 1
        a0 = time.process_time()
        h, verb, a = g.entscheide()
        rechnen += time.process_time() - a0
        hatte, tode = "stone_pickaxe" in welt.inv or "wooden_pickaxe" in welt.inv, welt.tode
        e, er = welt.handle(verb, next(iter(a.values()), None))
        a0 = time.process_time()
        g.erlebe(h, e, welt.wahrnehmung(), er)
        rechnen += time.process_time() - a0
        sinnlos += not e["ok"]
        if welt.tode > tode:
            verloren = verloren or hatte
        elif verloren and e["ok"] and h == "abbauen:stone":
            wieder, verloren = wieder + 1, False    # nach einem Tod ohne Werkzeug zurück bis zum Stein
    da = welt.erreicht
    return {"fassung": name, "saat": saat, "stufen": sum(x in da for x in STUFEN), "stein": "cobblestone" in da, "steinhacke": "stone_pickaxe" in da,
            "eisenbarren": "iron_ingot" in da, "eisenhacke": "iron_pickaxe" in da, "wieder": wieder, "tode": welt.tode / tage,
            "sinnlos": 100 * sinnlos / i, "ms": 1000 * rechnen / i, "verloren": getattr(welt, "verloren", 0) / tage, "weg": getattr(welt, "weg", 0) / tage, "wann": {x: round(da[x] / 24000, 2) for x in STUFEN if x in da}, "n": i}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen = sys.argv[5].split(",")
    r = {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap_unordered(leben, [(v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"Werkwelt, Saaten {ab}-{ab + n - 1}, {tage} Tage. stufen von 9, tode je Tag, sinnlos in %, wieder = nach Verlust zurück bis zum Stein")
    for v in fassungen:
        print(f"{v:16s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    paare = [(v, fassungen[0]) for v in fassungen[1:]] + [tuple(x.split(":")) for x in (sys.argv[6].split(",") if len(sys.argv) > 6 else ())]
    for v, b in paare:
        print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[b, s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
