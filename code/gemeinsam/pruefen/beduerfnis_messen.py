"""Neue Bedürfnisse messen. python pruefen/beduerfnis_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt> <fassung,...>

Welt: tief (Falle in der Tiefe, wenig Gefahr), tiefg (dasselbe, gefährlich), karg, werk, jagd (Angreifer verfolgen ihn), hortkarg, hortjagd, hortwerk (mit Unterschlupf). Fassungen: jetzt, enge, muede, sicher<Ticks>, langeweile, schmerz<Sekunden>, mit + verbunden.
fest: Anteil der Handlungen, nach denen es seit 100 Handlungen im Umkreis von 12 Blöcken blieb (unabhängig vom Gefühl gemessen).
naechte: Anteil der Nächte, die es verschlief. schwach: Handlungen mit Leben unter 35 %. drin: Zeit im Unterschlupf.
regel: Vergleich mit einer festen Regel statt Lernen: bei Nacht oder Verfolger hinein, dort schlafen oder warten.
"""
import json
import math
import os
import random
import re
import sys
from collections import deque
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from hortwelt import hort                      # noqa: E402
from jagdwelt import Jagdwelt                  # noqa: E402
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from muedewelt import muede                     # noqa: E402
from tiefwelt import Tiefwelt                   # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

STUFEN = ["planks", "crafting_table", "wooden_pickaxe", "cobblestone", "stone_pickaxe", "furnace", "raw_iron", "iron_ingot", "iron_pickaxe"]
MASSE = "meilen", "stufen", "tode", "fest", "naechte", "unten", "gefuehl", "schwach", "drin"
WELTEN = {"tief": lambda s: muede(Tiefwelt)(s, 0.002, falle=True), "tiefg": lambda s: muede(Tiefwelt)(s, 0.03, falle=True),
          "karg": lambda s: muede(Kargwelt)(s, instinkt=True, unscharf=True),
          "jagd": lambda s: muede(Jagdwelt)(s, koerper="flucht"),
          "hortkarg": lambda s: hort(muede(Kargwelt))(s, instinkt=True, unscharf=True),
          "hortjagd": lambda s: hort(muede(Jagdwelt))(s, koerper="flucht"),
          "hortwerk": lambda s: hort(muede(Werkwelt))(s, braucht=True, unscharf=True, kram=40, enge=True),
          "werk": lambda s: muede(Werkwelt)(s, braucht=True, unscharf=True, kram=40, enge=True)}


def leben(auftrag):
    art, name, saat, tage = auftrag
    welt = WELTEN[art](saat)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False,
                                                  enge="enge" in name, muede="muede" in name, sicher=float((re.search(r"sicher(\d+)", name) or [0, 0])[1]),
                                                  langeweile="langeweile" in name, schmerz=float((re.search(r"schmerz(\d+)", name) or [0, 0])[1])))
    g.wahrnehmen(welt.wahrnehmung())
    i = fest = gefuehl = schwach = 0
    letzte = deque(maxlen=100)
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i += 1
        h, verb, a = g.entscheide()
        if "regel" in name and (welt.nacht() or getattr(welt, "da", None) or welt.drin and welt.leben < 0.8 and welt.hunger > 0.7):
            neu = "schlafen" if welt.drin and welt.nacht() else "warten" if welt.drin else "verschanzen" if welt._geht_hinein() else None
            h, verb, a = (neu, neu, {}) if neu else (h, verb, a)
        gefuehl += g.bisher in ("enge", "wach", "sicher")
        tode = welt.tode
        schwach += welt.leben < 0.35
        e, er = welt.handle(verb, next(iter(a.values()), None))
        w = welt.wahrnehmung()
        g.erlebe(h, e, w, er)
        if welt.tode > tode:
            letzte.clear()
        letzte.append(w["ich"]["pos"])
        fest += len(letzte) == 100 and all(math.dist(p, w["ich"]["pos"]) <= 12 for p in letzte)
    n = welt.t / 24000
    return {"welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "stufen": sum(m in welt.erreicht for m in STUFEN),
            "tode": welt.tode / n, "fest": 100 * fest / i, "naechte": 100 * welt.naechte / n, "unten": 100 * getattr(welt, "zuege_unten", 0) / i, "gefuehl": 100 * gefuehl / i, "schwach": 100 * schwach / i, "drin": 100 * getattr(welt, "drinzeit", 0) / welt.t, "n": i}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen, r = sys.argv[6].split(","), {}
    with Pool(int(os.environ.get("PROZESSE", 0)) or None) as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage. tode je Tag, alles Übrige außer meilen und stufen in %")
    for v in fassungen:
        print(f"{v:12s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
