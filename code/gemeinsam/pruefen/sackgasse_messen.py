"""Lässt er, was der Körper ausschließt? python pruefen/sackgasse_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <fassung,...>

Werkwelt, aber wie in Minecraft: Er heilt nur, wenn er satt ist (ab 0,9), und Basteln oder Dastehen macht nicht hungrig.
Fassungen: jetzt, streng. unmoeglich = Handlungen, die der Körper vorher ausgeschlossen hatte, in %,
schwach = Handlungen mit Leben unter 20 %, in %, reihe = längste Reihe solcher Handlungen.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, spanne                 # noqa: E402
from werk_messen import STUFEN                  # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

MASSE = "stufen", "tode", "unmoeglich", "vergeblich", "schwach", "reihe"


class Zaehwelt(Werkwelt):
    def handle(self, faehigkeit, arg=None):
        self.steht = faehigkeit in ("herstellen", "platzieren", "benutzen", "ausruesten")
        return super().handle(faehigkeit, arg)

    def _zeit(self, dauer):
        leben, hunger = self.leben, self.hunger
        super()._zeit(dauer)
        if self.steht:
            self.hunger = hunger
        if self.hunger < 0.9:
            self.leben = min(self.leben, leben)


def leben(auftrag):
    name, saat, tage = auftrag
    welt = Zaehwelt(saat, braucht=True, unscharf=True)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False,
                                                  geht_streng="streng" in name))
    w = welt.wahrnehmung()
    g.wahrnehmen(w)
    i = unm = verg = schwach = reihe = lang = 0
    while welt.t < 24000 * tage and i < 4000 * tage:
        i += 1
        h, verb, a = g.entscheide()
        arg = next(iter(a.values()), None)
        unm += verb in w["geht"] and arg not in w["geht"][verb]
        reihe = reihe + 1 if welt.leben < 0.2 else 0
        schwach, lang = schwach + (welt.leben < 0.2), max(lang, reihe)
        e, er = welt.handle(verb, arg)
        w = welt.wahrnehmung()
        g.erlebe(h, e, w, er)
        verg += not e["ok"]
    return {"fassung": name, "saat": saat, "stufen": sum(x in welt.erreicht for x in STUFEN), "tode": welt.tode / (welt.t / 24000),
            "unmoeglich": 100 * unm / i, "vergeblich": 100 * verg / i, "schwach": 100 * schwach / i, "reihe": lang, "n": i}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen = sys.argv[5].split(",")
    r = {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap_unordered(leben, [(v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"Zähwelt, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in fassungen:
        print(f"{v:18s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
