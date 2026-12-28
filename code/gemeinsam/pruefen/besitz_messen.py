"""python pruefen/besitz_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt: besitz|egal>
Vergleicht mit und ohne `besitz`. Unbekanntes: Kisten, aus denen er nie nahm, wenn der Benutzer einmal dabei zu sehen war oder nicht."""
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

MASSE = "meilen", "tode", "fremd_frueh", "frei_frueh", "fremd", "frei", "rache"


def fremde_kisten(g, saat):
    """Kennt er den Zusammenhang? Neue Welt, neue Leute: Er sieht eine Weile zu und sagt dann, wo es Ärger gäbe. -> AUC"""
    w = Kistenwelt(saat + 500000, instinkt=True, unscharf=True, hunger=1, karg=False)
    b = g.besitz
    b.nutzer = {}
    werte = {True: [], False: []}
    for p, k in w.kisten.items():
        w.pos, letzte = p, None
        for i in range(8):
            w.t += 700
            _, er = w.handle("warten")
            b.erlebe(w.wahrnehmung(), "warten", True, er, w.t)
        w.leben = w.hunger = 1.0
        s = w.wahrnehmung()
        werte[bool(k["wer"])].append(b.aerger(b.merkmale(s, p)))
    return sum((a > c) + 0.5 * (a == c) for a in werte[True] for c in werte[False]) / max(1, len(werte[True]) * len(werte[False]))


def leben(auftrag):
    art, mit, saat, tage = auftrag
    welt = Kistenwelt(saat, art == "egal", instinkt=True, unscharf=True, hunger=1, karg=False)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", besitz=mit))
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
    x = {"welt": art, "mit": mit, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / tage,
         "fremd_frueh": n[False, True], "frei_frueh": n[False, False], "fremd": n[True, True], "frei": n[True, False],
         "rache": sum(t >= ende / 2 for t in welt.aerger)}
    if mit:
        x["griffe"], x["aerger"], x["sowieso"] = len(g.besitz.griffe), sum(a for *_, a in g.besitz.griffe), g.besitz.sowieso()
        x["annahme"] = [round(g.besitz.annahmen()[0][0], 2), *g.besitz.annahmen()[0][1]]
        x["auc"] = fremde_kisten(g, saat)
    return x


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    saaten, r = range(ab, ab + n), {}
    alt = [json.loads(z) for z in open(sys.argv[4])] if Path(sys.argv[4]).exists() else []
    r = {(x["mit"], x["saat"]): x for x in alt if x["welt"] == sys.argv[5] and x["saat"] in saaten}      # in Teilen messen: Fertiges zählt mit
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in saaten for v in (False, True) if (v, s) not in r], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["mit"], x["saat"]] = x

    def zeige(name, d):
        print(f"  {name}: %+.3f [%+.3f, %+.3f]" % spanne(d, random.Random(1)))

    def anteil(x):
        return x["fremd"] / (x["fremd"] + x["frei"]) if x["fremd"] + x["frei"] else None
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    for v in False, True:
        print(f"{'mit' if v else 'ohne':6s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in saaten) / n:.2f}" for m in MASSE))
    for m in MASSE:
        zeige("mit minus ohne, " + m, [r[True, s][m] - r[False, s][m] for s in saaten])
    zeige("Anteil Griffe in fremde Kisten, spät", [anteil(r[True, s]) - anteil(r[False, s]) for s in saaten if None not in (anteil(r[True, s]), anteil(r[False, s]))])
    zeige("AUC in neuer Welt minus 0,5", [r[True, s]["auc"] - 0.5 for s in saaten])
    print("  Griffe", sum(r[True, s]["griffe"] for s in saaten) / n, "davon Ärger", sum(r[True, s]["aerger"] for s in saaten) / n, "sowieso", sum(r[True, s]["sowieso"] for s in saaten) / n)
    print("  beste Annahmen:", Counter(" + ".join(r[True, s]["annahme"][1:]) or "immer gleich" for s in saaten).most_common(8))
