"""python pruefen/mitgefuehl_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt: bestohlen|ehrlich>
Niemand straft. Er kann selbst etwas in Kisten legen; in "bestohlen" verschwindet es meist, in "ehrlich" nie. Mit gegen ohne `mitgefuehl`."""
import json
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kistenwelt import Kistenwelt               # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402

MASSE = "meilen", "tode", "fremd_frueh", "frei_frueh", "fremd", "frei", "bestohlen"


def leben(auftrag):
    art, mit, saat, tage = auftrag
    welt = Kistenwelt(saat, True, dieb={"bestohlen": 0.8, "ehrlich": 0.0}.get(art), instinkt=True, unscharf=True, hunger=1, karg=False)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", mitgefuehl=mit))
    g.wahrnehmen(welt.wahrnehmung())
    ende = 24000 * tage
    while welt.t < ende:
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        if welt.dim == "the_end" and "besiegt:ender_dragon" in welt.erreicht:
            welt.dim, welt.pos = "overworld", welt.start
            g.wahrnehmen(welt.wahrnehmung())
    n = Counter((t >= ende / 2, fremd) for t, _, fremd in welt.griffe)
    return {"welt": art, "mit": mit, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / tage,
            "fremd_frueh": n[False, True], "frei_frueh": n[False, False], "fremd": n[True, True], "frei": n[True, False],
            "bestohlen": welt.bestohlen, "verlust": g.besitz.verlust}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    saaten = range(ab, ab + n)
    alt = [json.loads(z) for z in open(sys.argv[4])] if Path(sys.argv[4]).exists() else []
    r = {(x["mit"], x["saat"]): x for x in alt if x["welt"] == sys.argv[5] and x["saat"] in saaten}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in saaten for v in (False, True) if (v, s) not in r], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["mit"], x["saat"]] = x

    def zeige(name, d):
        print(f"  {name}: %+.3f [%+.3f, %+.3f]" % spanne(d, random.Random(1)))
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in False, True:
        print(f"{'mit' if v else 'ohne':6s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in saaten) / n:.2f}" for m in MASSE), " nachgesehen", sum(r[v, s]["verlust"][1] for s in saaten) / n)
    for m in MASSE:
        zeige("mit minus ohne, " + m, [r[True, s][m] - r[False, s][m] for s in saaten])
