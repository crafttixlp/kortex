"""Misst den Gedankenstrom. In den Messdateien 75*.jsonl heißt "an" noch "fest" und "lernt" noch "an". python pruefen/messen_strom.py <erste saat> <anzahl> <schritte> [varianten] [datei]
Varianten: an, lernt, zufall, stur, still, aus; mit "~" in der unscharfen Welt. Vergleich gepaart gegen "aus" derselben Welt."""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter, strom             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from uebungswelt import Welt                    # noqa: E402


def leben(auftrag):
    voll, saat, schritte = auftrag
    name = voll.removesuffix("~")
    strom.LERNT_ART = strom.LERNT_EINSICHT = name == "lernt"    # lernt, welche Gedanken sich lohnen
    name = "an" if name == "lernt" else name
    welt = Welt(saat, unscharf=voll.endswith("~"))
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="" if name == "aus" else name))
    g.wahrnehmen(welt.wahrnehmung())
    n, wann = 0, {}
    for i in range(schritte):
        h, verb, a = g.entscheide()
        erg, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, welt.wahrnehmung(), er)
        n = i + 1
        for m in MEILEN:
            if m in welt.erreicht and m not in wann:
                wann[m] = n
        if "besiegt:ender_dragon" in wann:
            break
    s = g.strom
    return {"variante": voll, "saat": saat, "meilen": len(wann), "tode": 1000 * welt.tode / n, "sieg": wann.get("besiegt:ender_dragon"),
            "schritte": n, "wann": wann, "frueh": sum(1 - wann[m] / schritte for m in wann) / len(MEILEN),
            "strom": [s.n, s.bestaetigt, s.widerlegt] if s else None}


if __name__ == "__main__":
    ab, n, schritte = map(int, sys.argv[1:4])
    varianten = sys.argv[4].split(",") if len(sys.argv) > 4 else ["aus~", "an~", "aus", "an"]
    with Pool() as p:
        r = p.map(leben, [(v, s, schritte) for s in range(ab, ab + n) for v in varianten], chunksize=1)
    nach = {v: [x for x in r if x["variante"] == v] for v in varianten}
    if len(sys.argv) > 5:
        Path(sys.argv[5]).write_text("\n".join(json.dumps(x) for x in r) + "\n")
    print(f"Saaten {ab}-{ab + n - 1}, höchstens {schritte} Handlungen. Klammer: Unterschied zu 'aus' derselben Welt [95 %]")
    for v, x in nach.items():
        z = f"{v:8s} Drache {sum(y['sieg'] is not None for y in x)}/{n}"
        basis = nach.get("aus" + "~" * v.endswith("~"))
        for k in ("meilen", "frueh", "tode"):
            z += f" | {k} {sum(y[k] for y in x) / n:.2f}"
            if basis and basis is not x:
                z += " ({:+.2f} [{:+.2f}, {:+.2f}])".format(*spanne([a[k] - b[k] for a, b in zip(x, basis)], random.Random(1)))
        if basis and basis is not x:
            z += " | Drache {:+.2f} [{:+.2f}, {:+.2f}]".format(*spanne([(a["sieg"] is not None) - (b["sieg"] is not None) for a, b in zip(x, basis)], random.Random(1)))
        if x[0]["strom"]:
            z += " | je Leben: Gedanken {:.0f}, bestätigt {:.1f}, widerlegt {:.1f}".format(*(sum(y["strom"][i] for y in x) / n for i in range(3)))
        print(z)
