"""Selbstbild messen. python pruefen/selbst_messen.py <erste saat> <anzahl> <karg|unscharf> <datei.jsonl> [fassung,...]"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402

FASSUNGEN = {"bisher": dict(verblassen=1), "verblassen": {}, "heikel": dict(heikel=True)}


def leben(auftrag):
    art, name, saat, schritte = auftrag
    karg = art == "karg"
    w = Kargwelt(saat, instinkt=True, hunger=3 if karg else 1, karg=karg, unscharf=True)
    # wie die Steuerung in Minecraft: ohne Gedankenstrom, Muster und Begriffe
    g = Gehirn(w.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", **FASSUNGEN[name]))
    g.wahrnehmen(w.wahrnehmung())
    for i in range(schritte):
        h, verb, a = g.entscheide()
        e, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
        if "besiegt:ender_dragon" in w.erreicht:
            break
    return {"art": art, "fassung": name, "saat": saat, "meilen": sum(m in w.erreicht for m in MEILEN), "tode": 1000 * w.tode / (i + 1)}


if __name__ == "__main__":
    ab, n, art = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    WAHL = sys.argv[5].split(",") if len(sys.argv) > 5 else list(FASSUNGEN)
    r = {}
    with Pool() as p, open(sys.argv[4], "w") as f:
        for x in p.imap(leben, [(art, v, s, 1200) for s in range(ab, ab + n) for v in WAHL], chunksize=1):
            f.write(json.dumps(x) + "\n")
            r[x["fassung"], x["saat"]] = x
    S = range(ab, ab + n)
    for v in WAHL:
        print(art, v.ljust(11), *(f"{m} {sum(r[v, s][m] for s in S) / n:.2f}" for m in ("meilen", "tode")))
    for v, b in (("verblassen", "bisher"), ("heikel", "bisher"), ("heikel", "verblassen")):
        if v not in WAHL or b not in WAHL:
            continue
        print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne([r[v, s][m] - r[b, s][m] for s in S], random.Random(1)) for m in ("meilen", "tode")))
