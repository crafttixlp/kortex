"""Hingehen und Fährten. python pruefen/weide_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt> <fassung,...>

Welt: weide (meldet wie der Server), karg oder werk (volle Rezepte, wenig Platz im Gepäck). Fassungen: jetzt oder hin<Schwelle> (etwa hin0.35), immer, faehrte, mit + verbunden.
"""
import json
import random
import re
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from weidewelt import Weidewelt                 # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

MASSE = "meilen", "tode", "hungerzeit", "schwach", "gegessen"


def leben(auftrag):
    art, name, saat, tage = auftrag
    welt = Weidewelt(saat) if art == "weide" else Werkwelt(saat, braucht=True, unscharf=True, kram=40, enge=True) if art == "werk" else Kargwelt(saat, instinkt=True, unscharf=True)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False,
                                                  hingehen="immer" if "immer" in name else float((re.search(r"hin([\d.]+)", name) or [0, 0])[1]), faehrte="faehrte" in name))
    g.wahrnehmen(welt.wahrnehmung())
    i = hunger = schwach = gegessen = 0
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i, t = i + 1, welt.t
        h, verb, a = g.entscheide()
        schwach += welt.leben < 0.35
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        gegessen += verb == "essen" and e["ok"]
        hunger += (welt.hunger < 0.35) * (welt.t - t)
    n = welt.t / 24000
    return {"welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / n,
            "hungerzeit": 100 * hunger / welt.t, "schwach": 100 * schwach / i, "gegessen": gegessen / n}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen, r = sys.argv[6].split(","), {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage. tode und gegessen je Tag, hungerzeit = Zeit mit Hunger unter 35 % in %, schwach = Handlungen mit Leben unter 35 % in %")
    for v in fassungen:
        print(f"{v:18s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
