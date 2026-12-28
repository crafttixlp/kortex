"""Zieht einen Kortex im Zuhause groß und speichert ihn.   PYTHONHASHSEED=0 python trainiere.py <saat> <ziel> [schritte]"""
import pickle, sys, time
from pathlib import Path
WW = Path(__file__).resolve().parents[1] / 'wege'
sys.path[:0] = [str(WW / "pruefen"), str(WW)]
import leben                                   # noqa: E402
saat, ziel, n = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 12000
t = time.time()
g, z = leben.neu(saat, frei=True, nein=True, reden="eltern")
leben.lebe(g, z, n)
q = g.worte.gelobt[-300:]
Path(ziel).write_bytes(pickle.dumps((g, z), protocol=4))
e = leben.pruefe(g, z, saat, 40)
print(saat, "gelobt", round(sum(q) / len(q), 3), {k: v for k, v in e.items() if k[0] != "_"}, "bytes", Path(ziel).stat().st_size, f"{time.time() - t:.0f}s")
