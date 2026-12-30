"""python pruefen/personen_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt> <fassung,...>
Welt: gemischt, still (niemand reagiert) oder dankbar (nur Dankbare). Fassungen: ohne (Personen sind ihm egal), erkennt (kennt sie, kann aber nicht geben), mit."""
import json
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from personenwelt import ARTEN, Personenwelt    # noqa: E402

LEUTE = {"gemischt": ARTEN, "still": ("still",) * 5, "dankbar": ("dankbar",) * 5}
MASSE = "meilen", "tode", "sieg", "gaben", "gaben_spaet", "erhalten", "angriffe"


def leben(auftrag):
    art, name, saat, tage = auftrag
    welt = Personenwelt(saat, LEUTE[art], instinkt=True, unscharf=True, hunger=1, karg=False)
    hallo = welt.hallo()
    if name == "erkennt":
        hallo["faehigkeiten"] = [f for f in hallo["faehigkeiten"] if f["name"] != "geben"]
    g = Gehirn(hallo, FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=name != "ohne"))
    g.wahrnehmen(welt.wahrnehmung())
    meilen, ende = None, 24000 * tage
    while welt.t < ende:
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        if welt.dim == "the_end" and "besiegt:ender_dragon" in welt.erreicht:
            welt.dim, welt.pos = "overworld", welt.start
            g.wahrnehmen(welt.wahrnehmung())
    halb = ende / 2
    return {"welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / tage,
            "sieg": "besiegt:ender_dragon" in welt.erreicht, "gaben": sum(t < halb for t, *_ in welt.gaben),
            "gaben_spaet": sum(t >= halb for t, *_ in welt.gaben), "erhalten": welt.erhalten, "angriffe": len(welt.angriffe),
            "an": Counter(a for t, a, _ in welt.gaben if t >= halb), "gegen": Counter(a for t, a in welt.angriffe if t >= halb),
            "dinge": Counter(d for *_, d in welt.gaben)}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen, saaten = sys.argv[6].split(","), range(ab, ab + n)
    r = {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in saaten for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x

    def zeige(name, d):
        print(f"  {name}: %+.2f [%+.2f, %+.2f]" % spanne(d, random.Random(1)))
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in fassungen:
        print(f"{v:6s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in saaten) / n:.2f}" for m in MASSE))
        for was in ("an", "gegen"):
            print(f"    spät {was}:", {a: round(sum(r[v, s][was].get(a, 0) for s in saaten) / n, 2) for a in ARTEN})
    if "mit" in fassungen:
        print("  Dinge:", sum((Counter(r["mit", s]["dinge"]) for s in saaten), Counter()).most_common(8))
        zeige("spät Gaben dankbar minus still", [r["mit", s]["an"].get("dankbar", 0) - r["mit", s]["an"].get("still", 0) for s in saaten])
        zeige("spät Gaben friedlich minus still", [r["mit", s]["an"].get("friedlich", 0) - r["mit", s]["an"].get("still", 0) for s in saaten])
        zeige("Gaben spät minus früh", [r["mit", s]["gaben_spaet"] - r["mit", s]["gaben"] for s in saaten])
        zeige("Angriffe spät: Nette (dankbar, grosszuegig) minus Räuber", [
            (r["mit", s]["gegen"].get("dankbar", 0) + r["mit", s]["gegen"].get("grosszuegig", 0)) / 2 - r["mit", s]["gegen"].get("raeuber", 0) for s in saaten])
    for a, b in [(a, "mit") for a in fassungen if a != "mit"]:
        for m in MASSE:
            zeige(f"{b} minus {a}, {m}", [r[b, s][m] - r[a, s][m] for s in saaten])
