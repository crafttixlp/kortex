"""Eine Messung: python messen_wege.py <saat>  (Hürden in WEGE-HUERDEN.md)"""
import json, pickle, sys, time
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import leben, wege_pruefen as P
import zuhause
from kortex.gehirn import Gehirn, Schalter
from wege import Wege
s, t = int(sys.argv[1]), time.time()
z = zuhause.Zuhause(s, frei=True, nein=True, reden="eltern")
g = Gehirn(z.hallo(), saat=s, schalter=Schalter(worte=True, sagen=True, netze="", gedankenstrom="", muster=False, begriffe=""))
g.wahrnehmen(z.wahrnehmung())
leben.lebe(g, z, 12000)
alt = leben.pruefe(g, z, s, 80)
P.weiter(g, z)
leben.lebe(g, z, 10000)
e, _ = P.pruefe(g, z, s)
ohne, _ = P.pruefe(g, z, s, blind=True)
def mama():
    import copy, random
    g1, z1 = copy.deepcopy((g, z))
    z1.prüfung, g1.worte.sucht, z1.r, gut = True, False, random.Random(s), []
    while len(gut) < 40:
        z1.neue_szene()
        m = z1.regal["mama", None, None]
        if m in z1.ort:
            wo = copy.deepcopy(g1.worte)
            gut.append(leben.frage(g1, z1, ("geh zur mama", "geh zu mama")[len(gut) % 2], ("geh_hin", m, None), ""))
            leben.TEILE.pop(); g1.worte = wo
    return sum(gut) / 40
neu = leben.pruefe(g, z, s, 80)
if len(sys.argv) > 2:
    Path(sys.argv[2]).write_bytes(pickle.dumps((g, z), protocol=4))
print(json.dumps({"saat": s, **e, "mama": mama(), "blind": ohne, "alt vorher": alt["neu"], "alt nachher": neu["neu"], "folge vorher": alt["reihenfolge"], "folge nachher": neu["reihenfolge"], "s": round(time.time() - t)}, ensure_ascii=False), flush=True)
