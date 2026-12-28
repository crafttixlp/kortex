"""Gefährliche Höhen lernen. python pruefen/hoehen_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <gefahr> <fassung,...>

Fassungen: ohne (wie bisher), hoehen (lernt gefährliche Höhen), auftauchen (will dort auch wieder heraus),
heim (dazu: von wo kommt es lebend heim?).
Ein z hinter der Gefahr: hinaus geht nur in kleinen Stufen. Ein f: fast nie, eine Falle.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from tiefwelt import Tiefwelt                   # noqa: E402

MASSE = "meilen", "tode", "tieftode", "unten", "eisen"


def leben(auftrag):
    gefahr, art, name, saat, tage = auftrag
    welt = Tiefwelt(saat, abs(gefahr), zaeh=art == "z", falle=art == "f")
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False, hoehen=name != "ohne", auftauchen=name == "auftauchen", heimkehr=name == "heim"))
    g.wahrnehmen(welt.wahrnehmung())
    i = 0
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i += 1
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
    n = welt.t / 24000
    return {"gefahr": gefahr, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / n,
            "tieftode": welt.tieftode / n, "unten": 100 * welt.zuege_unten / i, "eisen": 100 * ("raw_iron" in welt.erreicht)}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen, r = sys.argv[6].split(","), {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(float(sys.argv[5].rstrip("zf")), sys.argv[5].lstrip("0123456789."), v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"Tiefwelt, Gefahr {sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage. tode je Tag, unten = Handlungen unter der Erde in %, eisen = Leben mit Eisenerz in %")
    for v in fassungen:
        print(f"{v:8s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
