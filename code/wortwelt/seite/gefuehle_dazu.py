"""Zieht den Kortex der Seite groß: erst im Zuhause mit Gefühlen, dann im Zimmer mit Plätzen.   PYTHONHASHSEED=0 python gefuehle_dazu.py <saat> <schritte> <ziel.pkl>"""
import json, pickle, random, sys, time
from pathlib import Path
hier = Path(__file__).resolve().parent
WW = hier.parent / "heim"
sys.path[:0] = [str(WW / "pruefen"), str(WW)]
import leben, leben3, messen3, wege_pruefen as P    # noqa: E402
import wege                                         # noqa: E402
from daheim import Daheim                           # noqa: E402
saat, n, t = int(sys.argv[1]), int(sys.argv[2]), time.time()
g, z = leben3.neu(saat)
leben.lebe(g, z, n)
print("vorher", leben.pruefe(g, z, saat, 80)["neu"], round(time.time() - t), flush=True)
P.Wege, nie, wege.Wege.NIE = Daheim, wege.Wege.NIE, set()
g, z = P.weiter(g, z)
leben.lebe(g, z, n)
Path(sys.argv[3]).write_bytes(pickle.dumps((g, z), protocol=4))
wege.Wege.NIE = nie
a = leben.pruefe(g, z, saat, 150)
print(json.dumps({"saat": saat, **P.pruefe(g, z, saat)[0], "alt": a["neu"], "folge": a["reihenfolge"], **{k: v for k, v in messen3.pruefe(g, z, saat, 30).items()}, "s": round(time.time() - t)}, ensure_ascii=False), flush=True)
