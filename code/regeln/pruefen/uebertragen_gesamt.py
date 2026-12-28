"""Schadet das Übertragen dem ganzen Leben? Karge Übungswelt mit den Eigenschaften der echten Minecraft-Dinge, eingestellt wie die Steuerung.
python pruefen/uebertragen_gesamt.py <erste saat> <anzahl> <tage> <karg|unscharf> <werte.jsonl>"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from scheu_messen import Feindwelt              # noqa: E402

EIGEN = json.loads((Path(__file__).parent / "minecraft_dinge.json").read_text())["uebungswelt"]
MASSE = "meilen", "tode", "sieg", "vergeblich"


def leben(a):
    art, name, saat, tage = a
    welt = Feindwelt(saat, instinkt=True, unscharf=True, **({} if art == "karg" else {"hunger": 1, "karg": False}))
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", uebertragen="" if name == "aus" else "an", regeln="an" if name == "regeln" else ""))

    def sehen():
        w = welt.wahrnehmung()
        w["eigenschaften"] = {x: EIGEN[x] for x in [b["name"] for b in w["bloecke"]] + [x["art"] for x in w["wesen"]] if x in EIGEN}
        return w
    g.wahrnehmen(sehen())
    i = vergeblich = 0
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i += 1
        h, verb, arg = g.entscheide()
        e, er = welt.handle(verb, next(iter(arg.values()), None))
        g.erlebe(h, e, sehen(), er)
        vergeblich += not e["ok"]
    return {"welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode * 24000 / welt.t,
            "sieg": "besiegt:ender_dragon" in welt.erreicht, "vergeblich": 100 * vergeblich / i}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    art, r = sys.argv[4], {}
    with Pool() as p, open(sys.argv[5], "a") as f:
        for x in p.imap(leben, [(art, v, s, tage) for s in range(ab, ab + n) for v in ("an", "regeln")], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{art}, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in ("an", "regeln"):
        print(f"{v:4s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    print("regeln minus an: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
        [r["regeln", s][m] - r["an", s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
