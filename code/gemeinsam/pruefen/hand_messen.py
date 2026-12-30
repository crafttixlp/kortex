"""Findet er heraus, was welches Ding in der Hand bewirkt, und plant er damit? Siehe handwelt.py

python pruefen/hand_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <fassung,...>
Fassungen: aus | an, dahinter +leer (kein Griff bewirkt etwas) oder +ohne (es gibt die Griffe nicht, nur mit aus), +ziel
Mit +ziel erlebt er zu Beginn zwei Wirkungen, jede zweimal, dazu je zwei Griffe mit falschem Ding. Danach will er haben,
was nur beide nacheinander ergeben. Gemessen wird, wie oft er es bekommt (nachschub). So zählt nur das Planen, nicht das Finden.
"""
import json
import random
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from handwelt import Handwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, spanne                 # noqa: E402
from werk_messen import STUFEN                  # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

MASSE = "funde", "zweitstufig", "nachschub", "geschafft", "griffe", "treffer", "stufen", "steinhacke", "eisenbarren", "tode", "ms"


def vormachen(g, welt):
    """Zwei Wirkungen, die aufeinander aufbauen: beide Fassungen erleben genau dasselbe. -> was sie zusammen ergeben"""
    vorrat, hier = dict(welt.inv), dict(welt._hier())
    paare = {fund: (griff, ding) for (griff, ding), (fund, _) in welt.wirkung.items()}
    for (verb, ziel), ding in (paare["fund0"], paare["fund5"]):
        welt._hier()[ziel] = 9
        welt.gruppen.clear()                    # sonst sieht er das Tier nicht, an dem es wirkt
        for womit in ("bone", ding, "leather", ding):
            welt.inv = {"bone": 1, "leather": 1, ding: 2}
            for v, x in (("ausruesten", womit), (verb, ziel)):
                welt.hand = None if v == "ausruesten" else womit
                g.wahrnehmen(welt.wahrnehmung())
                e, er = welt.handle(v, x)
                g.erlebe(f"{v}:{x}", e, welt.wahrnehmung(), er)
    welt.inv, welt.hand, welt.gewirkt = vorrat, None, {}
    welt._hier().clear()
    welt._hier().update(hier)
    welt.gruppen.clear()
    g.wahrnehmen(welt.wahrnehmung())
    return "fund5"


def leben(auftrag):
    name, saat, tage = auftrag
    art, *dazu = name.split("+")
    k = dict(braucht=True, unscharf=True, kram=5)
    welt = Werkwelt(saat, **k) if "ohne" in dazu else Handwelt(saat, griffe="leer" not in dazu, **k)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", hand=art == "an"))
    g.wahrnehmen(welt.wahrnehmung())
    griffe, rechnen, n, ziel = 0, 0.0, 0, None
    if "ziel" in dazu:
        ziel = vormachen(g, welt)
        g.fernziele = [("hat:" + ziel, 999)]
    while welt.t < 24000 * tage:
        n += 1
        a0 = time.process_time()
        h, verb, a = g.entscheide()
        rechnen += time.process_time() - a0
        griffe += verb in ("benutzen", "nutzen_auf")
        e, er = welt.handle(verb, next(iter(a.values()), None))
        a0 = time.process_time()
        g.erlebe(h, e, welt.wahrnehmung(), er)
        rechnen += time.process_time() - a0
    wirkt, da = getattr(welt, "gewirkt", {}), welt.erreicht
    einzeln = [f"fund{i}" for i in range(5)]
    return {"fassung": name, "saat": saat, "funde": sum(f in wirkt for f in einzeln), "zweitstufig": "fund5" in wirkt,
            "nachschub": wirkt.get(ziel, 0), "geschafft": ziel in wirkt,
            "griffe": 100 * griffe / n, "treffer": sum(wirkt.values()), "stufen": sum(x in da for x in STUFEN),
            "steinhacke": "stone_pickaxe" in da, "eisenbarren": "iron_ingot" in da, "tode": welt.tode / tage, "ms": 1000 * rechnen / n, "n": n,
            "wirkt": wirkt}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen, r = sys.argv[5].split(","), {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap_unordered(leben, [(v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"Handwelt, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in fassungen:
        print(f"{v:10s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen:
        art, _, rest = v.partition("+")
        for b in (("aus+" + rest).strip("+"), "aus+ohne"):
            if art == "an" and b in fassungen:
                print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
                    [r[v, s][m] - r[b, s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
