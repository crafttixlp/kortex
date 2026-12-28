"""Zieht einen Kortex groß, wie auf der Seite: erst Zuhause, dann mit Plätzen.  PYTHONHASHSEED=0 python grossziehen.py <saat> <ziel.pkl>"""
import pickle, sys, time
from pathlib import Path
import leben
from wege_pruefen import weiter
saat, ziel = int(sys.argv[1]), Path(sys.argv[2])
t = time.time()
g, z = leben.neu(saat, frei=True, nein=True, reden="eltern")
leben.lebe(g, z, 12000)
g, z = weiter(g, z)
leben.lebe(g, z, 10000)
ziel.write_bytes(pickle.dumps((g, z), protocol=4))
print(saat, round(sum(g.worte.gelobt[-300:]) / 300, 3), f"{time.time() - t:.0f}s")
