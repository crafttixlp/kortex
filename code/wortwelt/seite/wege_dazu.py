"""Macht aus dem Kortex von trainiere.py einen, der Orte und Wege kennt, und hält ihm keinen Weg vor.   PYTHONHASHSEED=0 python wege_dazu.py <stand.pkl> <saat> <schritte> <ziel.pkl>"""
import json, pickle, sys
from pathlib import Path
hier = Path(__file__).resolve().parent
WW = hier.parent / ("wege" if (hier.parent / "wege").exists() else "weg")
sys.path[:0] = [str(WW / "pruefen"), str(WW)]
import leben, wege_pruefen as P                 # noqa: E402
from wege import Wege                           # noqa: E402
nie, Wege.NIE = Wege.NIE, set()
g, z = P.weiter(*pickle.loads(Path(sys.argv[1]).read_bytes()))
leben.lebe(g, z, int(sys.argv[3]))
Path(sys.argv[4]).write_bytes(pickle.dumps((g, z), protocol=4))
Wege.NIE = nie
print(json.dumps({**P.pruefe(g, z, int(sys.argv[2]))[0], "alt": leben.pruefe(g, z, int(sys.argv[2]), 80)["neu"]}, ensure_ascii=False))
