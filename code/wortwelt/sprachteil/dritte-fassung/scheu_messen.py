"""Angeborene Scheu und genaues Körperwissen. python pruefen/scheu_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt> <fassung,...>

Welt: karg, unscharf oder wackel (wie karg, aber 40 % aller Versuche abzubauen scheitern grundlos, wie auf dem echten Server). Fassungen: ohne oder Teile mit + verbunden: scheu (angeschlagen nicht aus Neugier zu Feinden), genau (geht_genau), still (stillstand), pruefend, zufall (zufall_pruefen).
Der Körper meldet wie in Minecraft "geht", "hilft" und "feind".
"""
import json
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402

MASSE = "meilen", "tode", "sieg", "schwach", "vergeblich", "glaube"


class Feindwelt(Kargwelt):
    wackel = 0.0

    def _abbauen(self, block):
        return (False, 60) if self.wackel and self.r.random() < self.wackel else super()._abbauen(block)

    def wahrnehmung(self):
        w = super().wahrnehmung()
        for x in w["wesen"]:
            if self.gegner[x["art"]][0] >= 0.3:
                x["feind"] = True
        w["geht"]["essen"] = [x for x in self.essbar if x in self.inv and self.hunger <= 0.98]
        w["geht"]["ausruesten"] = [x for x in self.inv if self.inv[x]]
        return w


def leben(auftrag):
    art, name, saat, tage = auftrag
    welt = Feindwelt(saat, instinkt=True, unscharf=True, **({} if art != "unscharf" else {"hunger": 1, "karg": False}))
    welt.wackel = 0.4 if art == "wackel" else 0.0
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", scheu="scheu" in name, geht_genau="genau" in name, stillstand="still" in name, pruefend="pruefend" in name, zufall_pruefen="zufall" in name))
    g.wahrnehmen(welt.wahrnehmung())
    i = schwach = vergeblich = 0
    tod, glaube = Counter(), 0
    while welt.t < 24000 * tage and "besiegt:ender_dragon" not in welt.erreicht:
        i += 1
        h, verb, a = g.entscheide()
        schwach += welt.leben < 0.35
        lage, tote = f"{verb} {'schwach ' if welt.leben < 0.35 else ''}{g.bisher}", welt.tode
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        vergeblich += not e["ok"]
        tod[lage] += welt.tode - tote
    for h, w in g.modell.wissen.items():        # Aberglaube: ein Wesen, das zum Abbauen da sein müsste
        glaube += h.startswith("abbauen:") and any(k.startswith("nahe:") and k[5:] in welt.gegner for k in w.voraus)
    return {"glaube": glaube, "welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode * 24000 / welt.t,
            "sieg": "besiegt:ender_dragon" in welt.erreicht, "schwach": 100 * schwach / i, "vergeblich": 100 * vergeblich / i,
            "bei": {k: n for k, n in tod.items() if n}}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen = sys.argv[6].split(",")
    r, bei = {}, {v: Counter() for v in fassungen}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
            bei[x["fassung"]].update(x["bei"])
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage. tode je Tag, sieg = Anteil, schwach (Leben unter 35 %) und vergeblich in % der Handlungen, glaube = Blöcke, für die er am Ende ein Wesen in der Nähe für nötig hält")
    for v in fassungen:
        print(f"{v:12s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE), "| Tode bei", bei[v].most_common(6))
    for v in fassungen[1:]:
        print(f"{v} minus {fassungen[0]}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[fassungen[0], s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
