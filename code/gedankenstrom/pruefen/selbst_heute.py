"""Wie gut schätzt Kortex sich ohne Selbstbild ein? python pruefen/selbst_heute.py <ab> <anzahl> <schritte> [~]"""
import sys
from multiprocessing import Pool
from pathlib import Path
sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter
from kortex.lernen import erfuellt
from uebungswelt import Welt
FERN = [("besiegt:ender_dragon", 1)]

def leben(a):
    saat, schritte, un = a
    welt = Welt(saat, unscharf=un); g = Gehirn(welt.hallo(), FERN, saat, Schalter(selbstbild=False, wagemut=False)); g.wahrnehmen(welt.wahrnehmung()); r = []
    for i in range(schritte):
        h, verb, arg = g.entscheide(); arg = next(iter(arg.values()), None)
        voraus, _, p, _ = g.modell.erwarte(h)
        da = erfuellt(voraus, g.lage); q, ris = g._einschaetzen(h, voraus, p)
        w = g.modell.wissen.get(h); lv = g.lage.get("leben", 1)
        erg, er = welt.handle(verb, arg); g.erlebe(h, erg, welt.wahrnehmung(), er)
        r.append((h, 0 if w is None else 1 if not w.gut else 2, da, q, ris, bool(erg["ok"]), any(x["art"] == "tod" for x in er), g.bisher, lv))
        if "besiegt:ender_dragon" in welt.erreicht: break
    return r

if __name__ == "__main__":
    ab, n, s = map(int, sys.argv[1:4]); un = sys.argv[-1] == "~"
    with Pool() as p: R = p.map(leben, [(x, s, un) for x in range(ab, ab + n)], chunksize=1)

    A = [x for r in R for x in r]
    def zeige(name, xs):
        if xs: print(f"{name:34s} n={len(xs):6d} sagt {sum(x[3]*x[2] for x in xs)/len(xs):.2f} klappt {sum(x[5] for x in xs)/len(xs):.2f} Brier {sum((x[3]*x[2]-x[5])**2 for x in xs)/len(xs):.3f} | Risiko sagt {sum(x[4] for x in xs)/len(xs):.4f} tot {sum(x[6] for x in xs)/len(xs):.4f}")
    zeige("alles", A)
    for k, t in enumerate(("nie versucht", "nie geklappt", "schon geklappt")): zeige(t, [x for x in A if x[1] == k])
    for da in (0, 1): zeige(f"Voraussetzung {'da' if da else 'fehlt'}", [x for x in A if x[2] == da])
    for i in range(10): zeige(f"sagt {i/10:.1f}-{i/10+.1:.1f}", [x for x in A if i <= min(9.99, 10*x[3]*x[2]) < i+1])
    for v in sorted({x[0].split(':')[0] for x in A}): zeige(v, [x for x in A if x[0].split(':')[0] == v])
    for v in sorted({str(x[7]) for x in A}): zeige("Tode bei " + v, [x for x in A if str(x[7]) == v])
    for v in sorted({x[0] for x in A if x[6]}): zeige("tot durch " + v, [x for x in A if x[0] == v])
    for i in range(5): zeige(f"Risiko {i/10}", [x for x in A if i <= 10*x[4] < i+1 and x[4] > 0])
