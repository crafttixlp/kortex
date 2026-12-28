"""Zufälliges nicht glauben, Gescheitertes ruhen lassen. python pruefen/trug_messen.py <welt> <erste saat> <anzahl> <tage> <datei.jsonl> <fassung,...>

Welten: rein (Werkwelt aus sackgasse_messen.py) oder trug: Dazu hebt er bei jeder 25. gelungenen Handlung nebenbei etwas auf,
und zu jedem dritten Ort führt kein Weg, wie auf dem echten Server. Fassungen: jetzt oder Teile mit +: folge, geduld.
stur = Handlungen, die mindestens der fünfte Fehlschlag derselben Handlung in Folge sind, in %; irrglaube = geglaubte Zugewinne durch Hinstellen am Ende.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, spanne                 # noqa: E402
from sackgasse_messen import Zaehwelt           # noqa: E402
from werk_messen import STUFEN                  # noqa: E402

MASSE = "stufen", "steinhacke", "tode", "stur", "vergeblich", "irrglaube"
FUNDE = "log", "planks", "stick", "dirt", "crafting_table"


class Trugwelt(Zaehwelt):
    def __init__(self, saat, **k):
        super().__init__(saat, **k)
        self.z = random.Random(f"trug{saat}")
        self.unerreichbar = {(d, p) for d, orte in self.orte.items() for p in sorted(orte) if p != self.start and self.z.random() < 1 / 3}

    def _gehe_zu(self, ort):
        alt, (ok, dauer) = self.pos, super()._gehe_zu(ort)
        if ok and (self.dim, self.pos) in self.unerreichbar:
            self.pos = alt
            return False, 200
        return ok, dauer

    def handle(self, faehigkeit, arg=None):
        self.fund = self.z.choice(FUNDE) if self.z.random() < 0.04 else None
        return super().handle(faehigkeit, arg)

    def _zeit(self, dauer):
        super()._zeit(dauer)
        if self.fund and self.leben > 0:
            self._gib(self.fund, 1)


def leben(auftrag):
    art, name, saat, tage = auftrag
    welt = (Trugwelt if art == "trug" else Zaehwelt)(saat, braucht=True, unscharf=True)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False,
                                                  folge_pruefen="folge" in name, geduld="geduld" in name))
    g.wahrnehmen(welt.wahrnehmung())
    i = stur = verg = 0
    lauf = {}
    while welt.t < 24000 * tage and i < 4000 * tage:
        i += 1
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        lauf[h] = 0 if e["ok"] else lauf.get(h, 0) + 1
        stur, verg = stur + (lauf[h] > 4), verg + (not e["ok"])
    irr = sum(k.startswith("hat:") for h, w in g.modell.wissen.items() if h.startswith("platzieren:") for k in w.folgen)
    return {"fassung": name, "saat": saat, "stufen": sum(x in welt.erreicht for x in STUFEN), "steinhacke": "stone_pickaxe" in welt.erreicht,
            "tode": welt.tode / (welt.t / 24000), "stur": 100 * stur / i, "vergeblich": 100 * verg / i, "irrglaube": irr, "n": i}


if __name__ == "__main__":
    art, ab, n, tage = sys.argv[1], *map(int, sys.argv[2:5])
    fassungen = sys.argv[6].split(",")
    r = {}
    with Pool() as p, open(sys.argv[5], "a") as f:
        for x in p.imap_unordered(leben, [(art, v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"Welt {art}, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in fassungen:
        print(f"{v:14s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
