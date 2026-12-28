"""Zeichnet ein echtes Kortex-Leben in der Übungswelt auf, für den 3D-Kopf (index.html).

python aufzeichnen.py <ordner mit kortex/ und pruefen/> <saat> <ausgabe.json>
"""
import json
import sys

sys.path[:0] = [sys.argv[1], sys.argv[1] + "/pruefen"]
from kortex import Gehirn       # noqa: E402
from messen import FERN, MEILEN  # noqa: E402
from uebungswelt import Welt    # noqa: E402

saat = int(sys.argv[2])
welt = Welt(saat, unscharf=True)
g = Gehirn(welt.hallo(), FERN, saat)
g.wahrnehmen(welt.wahrnehmung())
schritte, meilen, tode = [], [], 0
for n in range(5000):
    leben, hunger = round(g.lage.get("leben", 1), 2), round(g.lage.get("hunger", 1), 2)
    h, verb, a = g.entscheide()
    netz = int(bool(g.netze and g.netze.gelingen(h, __import__("kortex.merkmale", fromlist=["x"]).merkmale(g.w, g.lage, h.partition(":")[2])) is not None))
    warum = g.warum
    erg, ereignisse = welt.handle(verb, next(iter(a.values()), None))
    g.erlebe(h, erg, welt.wahrnehmung(), ereignisse)
    tot = welt.tode > tode
    tode = welt.tode
    neu = [m for m in MEILEN if m in welt.erreicht and m not in meilen]
    meilen += neu
    schritte.append([h, warum, leben, hunger, int(bool(erg["ok"])), int(tot), neu, len(g.modell.wissen), len(g.orte.orte), netz])
    if "besiegt:ender_dragon" in meilen:
        break
print(saat, len(schritte), tode, meilen, file=sys.stderr)
json.dump({"saat": saat, "schritte": schritte}, open(sys.argv[3], "w"), ensure_ascii=False)
