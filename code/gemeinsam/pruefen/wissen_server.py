"""Wertet den Server-Versuch mit Grundwissen aus. python pruefen/wissen_server.py <abschnitt>=<nummern mit Grundwissen> ...
<abschnitt> ist ein Ordner mit Kortex.db, Kortex2.db ... Jedes Tagebuch ist ein neues Leben. Beispiel: a01=1,3,5 a02=2,4
Gezählt werden die ersten MINUTEN Spielzeit. Eine Stufe zählt nur, wenn er sie selbst schaffte, nicht, wenn er etwas fand.
"""
import json
import random
import re
import sqlite3
import sys
from multiprocessing import Pool
from pathlib import Path

MINUTEN = 50
STUFEN = "_planks$", "^crafting_table$", "^wooden_pickaxe$", "^cobblestone$", "^stone_pickaxe$", "^furnace$", "^raw_iron$", "^iron_ingot$", "^iron_pickaxe$"
MASSE = "stufen", "tode", "geplant", "gelungen", "handlungen"


def leben(auftrag):
    abschnitt, datei, nr, an = auftrag
    c = sqlite3.connect(f"file:{datei}?mode=ro&immutable=1", uri=True)
    hat_wissen = c.execute("SELECT grundwissen IS NOT NULL FROM geburt").fetchone()
    selbst, wann, ticks, n, tode, plan, gut = set(), {}, 0, 0, 0, 0, 0
    for (d,) in c.execute("SELECT daten FROM erlebnis ORDER BY nr"):
        e = json.loads(d)
        ticks += min(2400, max(0, e["nach"]["t"] - e["vor"]["t"]))
        if ticks > MINUTEN * 1200:
            break
        n += 1
        tot = any(x["art"] == "tod" for x in e["ereignisse"])
        tode += tot
        plan += e["bisher"] == "fernziel"
        ok = bool(e["ergebnis"]["ok"]) and not tot
        gut += ok
        verb, _, arg = e["handlung"].partition(":")
        vor, nach = e["vor"].get("inventar") or {}, e["nach"].get("inventar") or {}
        neu = {arg} if ok and verb == "herstellen" else {x for x in nach if nach[x] > vor.get(x, 0) and x in ("cobblestone", "raw_iron")} if verb in ("abbauen", "graben", "hinaus") else set()
        for i, s in enumerate(STUFEN):
            if i not in selbst and any(re.search(s, x) for x in neu):
                selbst.add(i)
                wann[s.strip("^$_")] = round(ticks / 1200, 1)
    return {"abschnitt": abschnitt, "nr": nr, "an": an, "passt": bool(hat_wissen and hat_wissen[0]) == an, "voll": ticks > MINUTEN * 1200, "minuten": round(ticks / 1200),
            "stufen": len(selbst), "tode": tode, "geplant": 100 * plan / max(1, n), "gelungen": 100 * gut / max(1, n), "handlungen": n, "wann": wann}


def unterschied(alle, m):
    mit, ohne = [x[m] for x in alle if x["an"]], [x[m] for x in alle if not x["an"]]
    return sum(mit) / len(mit) - sum(ohne) / len(ohne)


def zufallstest(alle, m, mal=20000):
    """Vertauscht mit und ohne nur innerhalb eines Abschnitts. -> p, zweiseitig"""
    r, echt, extrem = random.Random(1), abs(unterschied(alle, m)), 0
    gruppen = {}
    for x in alle:
        gruppen.setdefault(x["abschnitt"], []).append(x)
    for _ in range(mal):
        neu = []
        for g in gruppen.values():
            an = [x["an"] for x in g]
            r.shuffle(an)
            neu += [{**x, "an": a} for x, a in zip(g, an)]
        extrem += abs(unterschied(neu, m)) >= echt - 1e-9
    return (extrem + 1) / (mal + 1)


if __name__ == "__main__":
    auftraege = []
    for a in sys.argv[1:]:
        ordner, _, an = a.rpartition("=")
        for p in sorted(Path(ordner).glob("Kortex*.db")):
            nr = int(p.stem[6:] or 1)
            auftraege.append((ordner, str(p), nr, str(nr) in an.split(",")))
    with Pool() as p:
        alle = p.map(leben, auftraege, chunksize=1)
    for x in alle:
        print(x)
    gilt = [x for x in alle if x["voll"] and x["passt"]]
    print(f"\n{len(gilt)} von {len(alle)} Leben zählen (mindestens {MINUTEN} Minuten Spielzeit, Grundwissen wie geplant): "
          f"{sum(x['an'] for x in gilt)} mit, {sum(not x['an'] for x in gilt)} ohne")
    if len({x["an"] for x in gilt}) == 2:
        for m in MASSE:
            mit, ohne = [x[m] for x in gilt if x["an"]], [x[m] for x in gilt if not x["an"]]
            print(f"{m}: mit {sum(mit) / len(mit):.2f}, ohne {sum(ohne) / len(ohne):.2f}, Unterschied {unterschied(gilt, m):+.2f}, p = {zufallstest(gilt, m):.3f}")
