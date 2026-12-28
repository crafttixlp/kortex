"""Bringt einem fertigen Kortex der Seite das Reden bei.   PYTHONHASHSEED=0 python reden_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl>
Vorher und nachher dieselben Prüfungen für Bitten, Plätze und Gefühle."""
import copy, json, pickle, sys, time
from pathlib import Path
import leben, messen3, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim
import reden

pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4]), time.time()
reden.Plaudern = Plauderheim


def alt(g, z, name):
    g, z = copy.deepcopy((g, z))
    if g.gespraech:
        g.gespraech.FRAGT, g.gespraech.ERZAEHLT, g.gespraech.offen = "", False, None
    a = leben.pruefe(g, z, saat, 80)
    print(name, json.dumps({"bitten": a["neu"], "folge": a["reihenfolge"], **P.pruefe(g, z, saat)[0], **messen3.pruefe(g, z, saat, 30)}, ensure_ascii=False, default=str), f"{time.time() - t:.0f}s", flush=True)


g0, z0 = pickle.loads(Path(pkl).read_bytes())
alt(g0, z0, "vorher")
g, z = reden.anfang(pkl, saat)
for _ in range(n):
    reden.schritt(g, z)
ziel.write_bytes(pickle.dumps((g, z), 4))
z0.t = max(z0.t, z.t)
alt(g, z0, "nachher")
print("reden", json.dumps(reden.pruefe(g, z, saat, 20), ensure_ascii=False), f"{time.time() - t:.0f}s")
