"""Lässt Kortex in der Übungswelt leben und übersetzt mit. python pruefen/leben.py <kern> <saat> <schritte> [gelernt.json] [still]"""
import sys
from collections import Counter
from pathlib import Path

hier = Path(__file__).resolve().parent.parent
kern = Path(sys.argv[1]).resolve()
sys.path[:0] = [str(hier), str(kern), str(kern / "pruefen")]
from kortex import Gehirn                                       # noqa: E402
from uebersetzer import Mitleser, Uebersetzer, Woerterbuch      # noqa: E402
from uebungswelt import Welt                                    # noqa: E402

saat, schritte = int(sys.argv[2]), int(sys.argv[3])
wb = Woerterbuch([hier / "woerter/minecraft.json"], sys.argv[4] if len(sys.argv) > 4 else None)
u, welt = Uebersetzer(wb), Welt(saat)
g = Gehirn(welt.hallo(), [("besiegt:ender_dragon", 1)], saat)
g.wahrnehmen(welt.wahrnehmung())
m, zahl = Mitleser(g), Counter()


def zeige(x):
    s = u.sage(x)
    zahl[x["art"]] += 1
    zahl["mit Lücke"] += "„" in s
    if len(sys.argv) <= 5:
        print(f"{g.nr:4d} {x['art']:10s} {s}")


for _ in range(schritte):
    h, verb, a = g.entscheide()
    vorher = g.lage
    zeige(m.vorhaben(h))
    erg, er = welt.handle(verb, next(iter(a.values()), None))
    g.erlebe(h, erg, welt.wahrnehmung(), er)
    for x in m.erlebnis(vorher, h, erg["ok"], er):
        zeige(x)
    for x in m.strom():
        zeige(x)
wb.sichere()
print(dict(zahl))
print("Fragen:", *wb.fragen(8), sep="\n  ")
