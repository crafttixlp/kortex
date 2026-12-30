"""Setzt es für die eigene Rettung das Leben aufs Spiel? python pruefen/heil_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt> <fassung,...>

Welt: beute (Angreifer verfolgen ihn, lassen Essbares fallen; der Körper meldet keine Bedrohung, wie auf dem Server), jagd, karg, werk.
beutek, beutef: wie beute, der Körper meldet Bedrohung und kann gut kämpfen (k) oder gut fliehen (f).
Fassungen: jetzt, leben, not (Schalter heil), wehr (Schalter bedrohung), wehr+not. Ohne wehr ist bedrohung aus.
rettung: Tode je Tag bei Handlungen gegen Hunger oder Schwäche. hungrig: Handlungen mit Hunger unter 35 %.
"""
import json
import os
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from jagdwelt import Jagdwelt                   # noqa: E402
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

STUFEN = ["planks", "crafting_table", "wooden_pickaxe", "cobblestone", "stone_pickaxe", "furnace", "raw_iron", "iron_ingot", "iron_pickaxe"]
MASSE = "meilen", "stufen", "tode", "rettung", "schwach", "hungrig"


class Beutewelt(Jagdwelt):
    def _angreifen(self, art):
        war = self.da
        ok, dauer = super()._angreifen(art)
        if ok and war and not self.da and art == war["art"]:
            self._gib("rotten_flesh", 2)
        return ok, dauer


WELTEN = {"beute": lambda s: Beutewelt(s, reagieren=False), "beutek": lambda s: Beutewelt(s, koerper="kampf"), "beutef": lambda s: Beutewelt(s, koerper="flucht"), "jagd": lambda s: Jagdwelt(s, koerper="flucht"),
          "karg": lambda s: Kargwelt(s, instinkt=True, unscharf=True),
          "werk": lambda s: Werkwelt(s, braucht=True, unscharf=True, kram=40, enge=True)}


def leben(auftrag):
    art, name, saat, tage = auftrag
    welt = WELTEN[art](saat)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False, heil=next((x for x in ("leben", "not") if x in name.split("+")), ""), bedrohung="wehr" in name))
    g.wahrnehmen(welt.wahrnehmung())
    i = rettung = schwach = hungrig = 0
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i += 1
        h, verb, a = g.entscheide()
        tode, not_ = welt.tode, g.bisher in ("leben", "hunger")
        schwach += welt.leben < 0.35
        hungrig += welt.hunger < 0.35
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        rettung += not_ and welt.tode > tode
    n = welt.t / 24000
    return {"welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "stufen": sum(m in welt.erreicht for m in STUFEN),
            "tode": welt.tode / n, "rettung": rettung / n, "schwach": 100 * schwach / i, "hungrig": 100 * hungrig / i, "n": i}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen, r = sys.argv[6].split(","), {}
    with Pool(int(os.environ.get("PROZESSE", 0)) or None) as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in fassungen:
        print(f"{v:8s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
