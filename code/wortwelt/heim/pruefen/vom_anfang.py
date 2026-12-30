"""Ein ganzes Leben von null an, wie der Kortex der Seite: Zuhause mit Gefühlen, Plätze, Gespräche, Höhe, Garten.
PYTHONHASHSEED=0 python vom_anfang.py <saat> <ziel.pkl> [gespräche=5000] [garten=8400]      Nach jedem Abschnitt wird gesichert."""
import pickle, random, sys, time
from pathlib import Path
import hoehe_dazu as H, leben, leben3, reden, wege, wege_pruefen as P
from daheim import Daheim
from draussen import Draussen, Hof2
from hoehe import Hof
from plauderheim import Plauderheim

saat, ziel, t = int(sys.argv[1]), Path(sys.argv[2]), time.time()
nr, ng = [int(x) for x in (*sys.argv[3:], *("5000", "8400")[len(sys.argv) - 3:])]


def sichere(was, g, z):
    ziel.write_bytes(pickle.dumps((g, z), 4))
    print(saat, was, f"{time.time() - t:.0f}s", flush=True)


def lebe(g, z, n):
    for _ in range(n):
        reden.schritt(g, z)


g, z = leben3.neu(saat)
leben.lebe(g, z, 12000)
P.Wege, wege.Wege.NIE = Daheim, set()               # nichts wird vorenthalten
g, z = P.weiter(g, z)
leben.lebe(g, z, 12000)
sichere("zuhause", g, z)
reden.Plaudern = Plauderheim
g, z = reden.anfang(ziel, saat)
lebe(g, z, nr)
sichere("gespräche", g, z)
Hof.REDEN, Hof.NIE_SO, Hof.NIE = .35, set(), set()
g, z = H.anfang(ziel, saat)
lebe(g, z, 3200)
sichere("höhe", g, z)
H.Hof, H.Hoehe = Hof2, Draussen
Hof2.REDEN, Hof2.HOCH, Hof2.NIE_SO, Hof2.NIE, Hof2.NIE_TUN = .25, .2, set(), set(), set()
g, z = H.anfang(ziel, saat)
lebe(g, z, ng)
sichere("garten", g, z)
