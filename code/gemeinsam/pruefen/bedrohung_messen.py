"""Fliehen, wehren oder weitermachen. python pruefen/bedrohung_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <koerper> <fassung,...>

Körper: kampf (Fliehen bleibt oft stecken) oder flucht (Wehren trifft selten). Mit "+schuetzen" am Körper kommen Angreifer dazu, die aus der Ferne treffen. Fassungen: nah (lernt, aber nur Feinde unter 6 Blöcken zählen), ohne (wie bisher), flieht (immer weg), wehrt (immer angreifen), lernt.
"""
import json
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from jagdwelt import Jagdwelt, Schuetzenwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402

MASSE = "meilen", "tode", "jagdtode", "schwach"


def leben(auftrag):
    koerper, name, saat, tage = auftrag
    welt = (Schuetzenwelt if "schuetzen" in koerper else Jagdwelt)(saat, koerper=koerper.partition("+")[0])
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False, bedrohung=name != "ohne", fernschuss=name != "nah"))
    if name in ("flieht", "wehrt"):
        wahl = "fliehen" if name == "flieht" else "angreifen"
        g.bedrohung.waehle = lambda moeglich, *_: wahl if wahl in moeglich else "weiter"
    g.wahrnehmen(welt.wahrnehmung())
    i = schwach = 0
    wie = Counter()
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i += 1
        h, verb, a = g.entscheide()
        if welt.da:
            wie[f"{welt.jaeger[welt.da['art']]} {verb if verb in ('fliehen', 'angreifen') else 'weiter'}"] += 1
        schwach += welt.leben < 0.35
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
    n = welt.t / 24000
    return {"koerper": koerper, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / n,
            "jagdtode": welt.jagdtode / n, "schwach": 100 * schwach / i, "wie": wie}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen = sys.argv[6].split(",")
    r, wie = {}, {v: Counter() for v in fassungen}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
            wie[x["fassung"]].update(x["wie"])
    print(f"Jagdwelt {sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage. tode und jagdtode (durch Verfolger) je Tag, schwach = Handlungen mit Leben unter 35 % in %")
    for v in fassungen:
        print(f"{v:8s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE), "|", dict(sorted(wie[v].items())))
    for b in dict.fromkeys((fassungen[0], fassungen[-1])):
        for v in fassungen:
            if v != b and not (b == fassungen[-1] and v == fassungen[0]):
                print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
                    [r[v, s][m] - r[b, s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
