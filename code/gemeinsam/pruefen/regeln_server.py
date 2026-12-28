"""Wertet den Server-Versuch mit REGELN aus. python pruefen/regeln_server.py <abschnitt>=<nummern mit Regeln> ...
<abschnitt> ist ein Ordner mit den Tagebüchern Kortex.db, Kortex2.db ... eines Abschnitts (jeder begann mit leerem Tagebuch).
Beispiel: python pruefen/regeln_server.py a1=1,3,5 a2=2,4 a3=2,4 a4=1,3,5
"""
import json
import re
import sqlite3
import sys
from itertools import product
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent)]
from kortex.bewaehrt import Bewaehrt            # noqa: E402

STUFEN = "_planks$", "^crafting_table$", "^wooden_pickaxe$", "^cobblestone$", "^stone_pickaxe$", "^furnace$", "^raw_iron$", "^iron_ingot$", "^iron_pickaxe$"
MASSE = "stufen", "tode", "abgebaut", "hergestellt", "handlungen"


def leben(auftrag):
    datei, nr, an = auftrag
    c = sqlite3.connect(f"file:{datei}?mode=ro&immutable=1", uri=True)
    u, gesehen, gehabt = Bewaehrt(), set(), set()
    o = {"nr": nr, "an": an, "gesagt": 0, "richtig": 0, "arten": 0, **{m: 0 for m in MASSE}}
    for (d,) in c.execute("SELECT daten FROM erlebnis ORDER BY nr"):
        e = json.loads(d)
        w, verb = e["nach"], e["handlung"].partition(":")[0]
        o["handlungen"] += 1
        o["tode"] += any(x["art"] == "tod" for x in e["ereignisse"])
        if e["ergebnis"]["ok"] and verb in ("abbauen", "herstellen"):
            o["abgebaut" if verb == "abbauen" else "hergestellt"] += 1
        gehabt |= w["inventar"].keys()
        geht = (w.get("geht") or {}).get("abbauen")
        if not an or geht is None:
            continue
        # Dieselben Meldungen noch einmal: Was sagt er über Blöcke, die er zum ersten Mal sieht?
        u.sieh(w.get("eigenschaften") or {})
        u.takt += 1
        u.lage = {**{f"hat:{x}": n for x, n in w["inventar"].items()}, **{"nahe:" + b["name"]: 1 for b in w["bloecke"]}}
        namen = sorted({b["name"] for b in w["bloecke"]})
        for x in namen:
            if x not in gesehen:
                o["arten"] += 1
                if u.kennt(f"abbauen:{x}") and (r := u.sagt(f"abbauen:{x}", "gelingen")):
                    o["gesagt"] += 1
                    o["richtig"] += r.sagt == (x in geht)
        gesehen.update(namen)
        for x in namen:
            u.beobachte(f"abbauen:{x}", u.lage, x in geht)
    o["stufen"] = sum(any(re.search(s, x) for x in gehabt) for s in STUFEN)
    if an:
        o["regeln"] = [str(x) for x in u.erzaehle()][:2]
    return o


if __name__ == "__main__":
    auftraege = []
    for a in sys.argv[1:]:
        ordner, _, an = a.rpartition("=")
        for p in sorted(Path(ordner).glob("Kortex*.db")):
            nr = int(p.stem[6:] or 1)
            auftraege.append((str(p), nr, str(nr) in an.split(",")))
    with Pool() as p:
        alle = p.map(leben, auftraege, chunksize=1)
    for (datei, *_), x in zip(auftraege, alle):
        print(datei, x)
    mit = [x for x in alle if x["an"]]
    print(f"\nAussagen über nie Gesehenes: {sum(x['richtig'] for x in mit)} von {sum(x['gesagt'] for x in mit)} richtig, {sum(x['arten'] for x in mit)} Blockarten")
    for m in MASSE:
        paare, werte = [], {True: [], False: []}
        for nr in sorted({x["nr"] for x in alle}):
            je = {an: [x[m] for x in alle if x["nr"] == nr and x["an"] == an] for an in (True, False)}
            if je[True] and je[False]:
                for an in je:
                    werte[an].append(sum(je[an]) / len(je[an]))
                paare.append(werte[True][-1] - werte[False][-1])
        if paare:
            s = sum(paare)
            p = sum(abs(sum(a * b for a, b in zip(v, paare))) >= abs(s) - 1e-9 for v in product((1, -1), repeat=len(paare))) / 2 ** len(paare)
            print(f"{m}: mit {sum(werte[True]) / len(paare):.2f}, ohne {sum(werte[False]) / len(paare):.2f}, Unterschied {s / len(paare):+.2f}, Vorzeichentausch p = {p:.3f}, je Kortex {[round(x, 1) for x in paare]}")
