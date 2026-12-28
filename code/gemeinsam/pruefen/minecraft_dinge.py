"""Echte Minecraft-Blöcke (1.21.1, aus minecraft-data): Sagt Kortex richtig voraus, was sich an nie gesehenen Blöcken abbauen lässt?
python pruefen/minecraft_dinge.py <erste saat> <anzahl>
Er probiert 30 zufällige Blöcke mit bloßer Hand und mit einer Holzspitzhacke, dann werden 60 andere geschätzt. Maß: mittlerer quadrierter Fehler."""
import json
import random
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex.lernen import lerne                 # noqa: E402
from kortex.muster import Muster                # noqa: E402
from kortex.neugier import Neugier              # noqa: E402
from kortex.uebertragen import Uebertragen      # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from messen import spanne                       # noqa: E402

DINGE = json.loads((Path(__file__).parent / "minecraft_dinge.json").read_text())["bloecke"]
FASSUNGEN = {"aus": None, "namen": Muster, "gleich": lambda: Uebertragen(True), "an": Uebertragen}
HACKE = {"hat:wooden_pickaxe": 1}


def probe(saat, bekannte=30):
    r = random.Random(f"dinge{saat}")
    namen = r.sample(sorted(DINGE), bekannte + 60)
    m, n = Weltmodell(), Neugier()
    for d in namen[:bekannte]:
        for mit in (False, True):
            ok = DINGE[d]["holz" if mit else "hand"]
            lerne((f"abbauen:{d}", {f"nahe:{d}": 1, **(HACKE if mit else {})}, {f"hat:{d}": 1} if ok else {}, ok, 20, 0, None, False, {}), m, n)
    versucht, gelungen = n.verben["abbauen"]
    sonst = (len(gelungen) + 1) / (len(versucht) + 1)
    o = {}
    for name, bau in FASSUNGEN.items():
        u, s = bau and bau(), 0.0
        if isinstance(u, Uebertragen):
            u.sieh({d: DINGE[d]["eigen"] for d in namen})
        for d in namen[bekannte:]:
            for mit in (False, True):
                if isinstance(u, Uebertragen):
                    u.lage = HACKE if mit else {}
                    u.takt += 1
                p = u.aussicht(f"abbauen:{d}", versucht, gelungen, sonst, m.wissen) if u else sonst
                s += (min(1, p) - DINGE[d]["holz" if mit else "hand"]) ** 2
        o[name] = s / 120
    return o


if __name__ == "__main__":
    ab, zahl = map(int, sys.argv[1:3])
    for k in (10, 30):
        x = [probe(s, k) for s in range(ab, ab + zahl)]
        print(f"{k} bekannte Blöcke: " + "  ".join(f"{v} {sum(o[v] for o in x) / zahl:.3f}" for v in FASSUNGEN))
        for v in ("aus", "namen", "gleich"):
            print(f"  an minus {v}: %+.3f [%+.3f, %+.3f]" % spanne([o["an"] - o[v] for o in x], random.Random(1)))
