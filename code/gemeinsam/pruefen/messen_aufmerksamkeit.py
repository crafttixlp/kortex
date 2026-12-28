"""Aufmerksamkeit in der Übungswelt mit plötzlichen Ereignissen: weg (nur ausweichen, Standard), hin (auch nachsehen), ohne.

python pruefen/messen_aufmerksamkeit.py <erste saat> <anzahl> <schritte>
"""
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.steuerung import NOTFALL, schaden_in    # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from plotzwelt import Plotzwelt                 # noqa: E402


def schritt(g, welt):
    """Eine Handlung in der Plotzwelt, mit allem, was dabei plötzlich geschieht."""
    h, verb, arg = g.entscheide()
    a, v = g.aufmerksamkeit, {}

    def wache(signale, schmerz, leben):
        if not a:                               # wie früher: erst abbrechen, wenn das Leben knapp wird
            return "weg" if schmerz and leben < NOTFALL else None
        if not schmerz:
            v.update(buehne=a.waehle(signale), fund=False)
        r = a.reagiere(v["buehne"], schmerz, leben)
        v.update(schmerz=schmerz, reaktion=r)
        return r and ("weg" if r[0] == "weg" else r)
    inv = dict(welt.inv)
    erg, ereignisse, unterbrochen = welt.handle_wach(verb, next(iter(arg.values()), None), wache)
    if v:
        v["schaden"] = schaden_in(ereignisse)
        v["fund"] = bool(v["reaktion"]) and v["reaktion"][0] == "hin" and any(n > inv.get(k, 0) for k, n in welt.inv.items())
    if unterbrochen and not v:
        g.nr += 1
        g.wahrnehmen(welt.wahrnehmung())
    else:
        g.erlebe(h, erg, welt.wahrnehmung(), ereignisse, v or None)
    return h


def leben(auftrag):
    art, saat, schritte = auftrag
    welt = Plotzwelt(saat)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(aufmerksamkeit=art != "ohne", nachsehen=art == "hin"))
    g.wahrnehmen(welt.wahrnehmung())
    for i in range(schritte):
        schritt(g, welt)
        if "besiegt:ender_dragon" in welt.erreicht:
            break
    return sum(m in welt.erreicht for m in MEILEN), 1000 * welt.tode / (i + 1), \
        welt.zaehler["abbrueche"] / max(1, welt.zaehler["vorfaelle"])


if __name__ == "__main__":
    ab, n, schritte = map(int, sys.argv[1:4])
    arten, was = ("weg", "hin", "ohne"), ("Meilensteine", "Tode/1000", "Abbrüche je Vorfall")
    with Pool() as p:
        r = p.map(leben, [(a, s, schritte) for a in arten for s in range(ab, ab + n)], chunksize=1)
    r = {a: r[i * n:(i + 1) * n] for i, a in enumerate(arten)}
    for a in arten:
        print(f"{a:5s} " + "  ".join(f"{w} {sum(x[i] for x in r[a]) / n:.2f}" for i, w in enumerate(was)))
    for a in arten[1:]:
        for i, w in enumerate(was):
            print(f"weg minus {a}, {w}: %+.2f [%+.2f, %+.2f]" % spanne([x[i] - y[i] for x, y in zip(r["weg"], r[a])], random.Random(1)))
