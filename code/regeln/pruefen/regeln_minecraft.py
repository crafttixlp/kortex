"""Echte Minecraft-Blöcke (1.21.1): Nach 30 Blöcken, probiert mit Hand und Holzspitzhacke, 60 andere schätzen,
auch mit einer Eisenspitzhacke, die er noch nie hatte. python pruefen/regeln_minecraft.py <erste saat> <anzahl>
Die Eigenschaften der Hacken (Art, Haltbarkeit, Tempo) sind die echten Spielwerte. Maß: mittlerer quadrierter Fehler."""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex.lernen import lerne                 # noqa: E402
from kortex.neugier import Neugier              # noqa: E402
from kortex.regeln import Regeln                # noqa: E402
from kortex.bewaehrt import Bewaehrt             # noqa: E402
from kortex.frueh import Frueh                   # noqa: E402
from gewichte import Gewichte                   # noqa: E402
from kortex.uebertragen import Uebertragen      # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from messen import spanne                       # noqa: E402
from minecraft_dinge import DINGE               # noqa: E402

ZEUG = {"hand": {}, "holz": {"wooden_pickaxe": {"werkzeug": "mineable/pickaxe", "haltbar": 59, "tempo": 2}},
        "eisen": {"iron_pickaxe": {"werkzeug": "mineable/pickaxe", "haltbar": 250, "tempo": 6}}}
FASSUNGEN = {"aus": lambda: None, "übertragen": Uebertragen, "leichtgläubig": lambda: Regeln(pruefen=False), "regeln": Regeln, "gewichte": Gewichte, "bewährt": Bewaehrt, "früh": Frueh}


def probe(saat):
    r = random.Random(f"regelblock{saat}")
    namen = r.sample(sorted(DINGE), 90)
    m, n, us = Weltmodell(), Neugier(), {k: b() for k, b in FASSUNGEN.items()}
    eigen = {**{d: DINGE[d]["eigen"] for d in namen}, **{x: e for z in ZEUG.values() for x, e in z.items()}}
    for u in us.values():
        u and u.sieh(eigen)
    for d in namen[:30]:
        for mit in ("hand", "holz"):
            ok = DINGE[d][mit]
            vor = {f"nahe:{d}": 1, **{f"hat:{x}": 1 for x in ZEUG[mit]}}
            lerne((f"abbauen:{d}", vor, {f"hat:{d}": 1} if ok else {}, ok, 20, 0, None, False, {}), m, n)
            for u in us.values():
                if isinstance(u, Regeln):
                    u.erlebt(f"abbauen:{d}", vor, ok, 0)
    versucht, gelungen = n.verben["abbauen"]
    sonst, o = (len(gelungen) + 1) / (len(versucht) + 1), {}
    for k, u in us.items():
        for mit in ZEUG:
            s = 0
            for d in namen[30:]:
                p = sonst
                if u:
                    u.lage = {f"hat:{x}": 1 for x in ZEUG[mit]}
                    u.takt += 1
                    p = min(1, u.aussicht(f"abbauen:{d}", versucht, gelungen, sonst, m.wissen))
                s += (p - DINGE[d][mit]) ** 2 / 60
            o[k, mit] = s
        o[k, "alle"] = sum(o[k, x] for x in ZEUG) / 3
    o["worte"] = us["regeln"].erzaehle()
    return o


if __name__ == "__main__":
    ab, zahl = map(int, sys.argv[1:3])
    with Pool() as p:
        x = p.map(probe, range(ab, ab + zahl), chunksize=2)
    for k in FASSUNGEN:
        print(f"{k:14s}" + "  ".join(f"{mit} {sum(o[k, mit] for o in x) / zahl:.3f}" for mit in [*ZEUG, "alle"]))
    for v in ("übertragen", "regeln", "gewichte"):
        print(f"bewährt minus {v}: " + " | ".join(f"{mit} %+.3f [%+.3f, %+.3f]" % spanne([o["bewährt", mit] - o[v, mit] for o in x], random.Random(1)) for mit in [*ZEUG, "alle"]))
    for o in x[:3]:
        print("Beispiel:", *o["worte"][:5], sep="\n  ")
    print("früh minus bewährt: " + " | ".join(f"{mit} %+.3f [%+.3f, %+.3f]" % spanne([o["früh", mit] - o["bewährt", mit] for o in x], random.Random(1)) for mit in [*ZEUG, "alle"]))
