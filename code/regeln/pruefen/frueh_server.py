"""Wie früh sagt er etwas? python pruefen/frueh_server.py <bis handlung> <tagebuch.db> ...
Spielt Server-Tagebücher nach. Fehlen dort Eigenschaften, kommen sie aus server_eigenschaften.json (src/eigenschaften.js über alle Namen)."""
import json
import os
import sqlite3
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent)]
from kortex.bewaehrt import Bewaehrt            # noqa: E402
from kortex.frueh import Frueh                  # noqa: E402

BIS = int(sys.argv[1])
E = json.load(open(Path(__file__).parent / "server_eigenschaften.json")) if os.path.exists(Path(__file__).parent / "server_eigenschaften.json") else {}
FASSUNGEN = {"bewährt": Bewaehrt, "früh": Frueh}


def leben(datei):
    us, seen, o = {k: b() for k, b in FASSUNGEN.items()}, {}, {k: [] for k in FASSUNGEN}
    for i, (d,) in enumerate(sqlite3.connect(f"file:{datei}?mode=ro&immutable=1", uri=True).execute("SELECT daten FROM erlebnis ORDER BY nr")):
        if i >= BIS:
            break
        w = json.loads(d)["nach"]
        geht = (w.get("geht") or {}).get("abbauen")
        if geht is None:
            continue
        namen = sorted({b["name"] for b in w["bloecke"]})
        lage = {**{f"hat:{x}": n for x, n in w["inventar"].items()}, **{"nahe:" + x: 1 for x in namen}}
        eigen = w.get("eigenschaften") or {x: E[x] for x in (*namen, *w["inventar"]) if x in E}
        mehr = sum(seen.values()) * 2 >= len(seen)
        for k, u in us.items():
            u.sieh(eigen)
            u.lage = lage
            u.takt += 1
            for x in namen:
                if x not in seen and u.kennt(f"abbauen:{x}") and (r := u.sagt(f"abbauen:{x}", "gelingen")):
                    o[k].append((i, x, r.sagt == (x in geht), mehr == (x in geht)))
            for x in namen:
                u.beobachte(f"abbauen:{x}", lage, x in geht)
        for x in namen:
            seen.setdefault(x, x in geht)
    return datei, len(seen), o


if __name__ == "__main__":
    with Pool() as p:
        alle = p.map(leben, sys.argv[2:], chunksize=1)
    for datei, n, o in alle:
        print(datei[-16:], n, "Arten", {k: [(i, x, "ok" if r else "FALSCH") for i, x, r, _ in v] for k, v in o.items()})
    for k in FASSUNGEN:
        v = [z for _, _, o in alle for z in o[k]]
        print(f"{k}: {len(v)} Aussagen in {sum(bool(o[k]) for *_, o in alle)} von {len(alle)} Leben, richtig {sum(z[2] for z in v)}, Mehrheitstipp an denselben {sum(z[3] for z in v)}")
