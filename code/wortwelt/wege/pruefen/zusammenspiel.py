"""Vier Fassungen in der Plotzwelt: nichts, nur Aufmerksamkeit, nur Selbstbild mit Wagemut, beides.

python pruefen/zusammenspiel.py <erste saat> <anzahl> <schritte> <datei.jsonl>
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from messen_aufmerksamkeit import schritt       # noqa: E402
from plotzwelt import Plotzwelt                 # noqa: E402

FASSUNGEN = {"nichts": (False, False), "aufmerksamkeit": (True, False), "selbst": (False, True), "beides": (True, True)}
MASSE = "meilen", "tode", "sieg"


def leben(auftrag):
    name, saat, schritte = auftrag
    a, s = FASSUNGEN[name]
    welt = Plotzwelt(saat)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(aufmerksamkeit=a, selbstbild=s, wagemut=s))
    g.wahrnehmen(welt.wahrnehmung())
    for i in range(schritte):
        schritt(g, welt)
        if "besiegt:ender_dragon" in welt.erreicht:
            break
    return {"fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN),
            "tode": 1000 * welt.tode / (i + 1), "sieg": "besiegt:ender_dragon" in welt.erreicht}


if __name__ == "__main__":
    ab, n, schritte = map(int, sys.argv[1:4])
    r = {}
    with Pool() as p, open(sys.argv[4], "w") as f:
        for x in p.imap(leben, [(v, s, schritte) for s in range(ab, ab + n) for v in FASSUNGEN], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    for v in FASSUNGEN:
        print(f"{v:15s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for a, b in (("beides", "aufmerksamkeit"), ("beides", "selbst"), ("beides", "nichts"),
                 ("aufmerksamkeit", "nichts"), ("selbst", "nichts")):
        print(f"{a} minus {b}: " + " | ".join(
            f"{m} %+.2f [%+.2f, %+.2f]" % spanne([r[a, s][m] - r[b, s][m] for s in range(ab, ab + n)], random.Random(1))
            for m in MASSE))
