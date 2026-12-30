"""Server-Versuch „schmerz“ auswerten (Plan und Hürde: HUERDEN.md). python pruefen/schmerz_server.py <server-stand/schmerz> [werte.jsonl]

Abschnitte aus versuch.jsonl: alles mit nr zwischen Beginn und Ende. Rechnet Raten je Stunde aus der Dauer des Abschnitts.
"""
import json
import random
import sqlite3
import statistics as st
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from enge_server import name, tausch       # noqa: E402
from messen import spanne       # noqa: E402

MASSE = "tode", "abgebaut", "hergestellt", "orte", "schaden", "angriffe", "handlungen"


def abschnitte(o, server):
    plan = [json.loads(z) for z in (o / f"server{server}/versuch.jsonl").read_text().splitlines()]
    offen = None
    for x in plan:
        if x["art"] == "beginn":
            offen = x
        elif x["art"] == "ende":
            h = (datetime.fromisoformat(x["zeit"].replace("Z", "+00:00")) - datetime.fromisoformat(offen["zeit"].replace("Z", "+00:00"))).total_seconds() / 3600
            for platz in range(1, 6):
                yield platz, x["a"], str(platz) in offen["an"].split(","), offen["nr"][str(platz)], x["nr"][str(platz)], h


def zaehle(d, von, bis, h):
    r, orte = Counter(), set()
    for x, in d.execute("select daten from erlebnis where nr>? and nr<=? order by nr", (von, bis)):
        e = json.loads(x)
        verb, ok, ich = e["handlung"].partition(":")[0], e["ergebnis"]["ok"], e["nach"]["ich"]
        arten = Counter(y["art"] for y in e["ereignisse"])
        r["tode"] += arten["tod"] > 0
        r["schaden"] += arten["schaden"]
        r["abgebaut"] += bool(ok) and verb == "abbauen"
        r["hergestellt"] += bool(ok) and verb == "herstellen"
        r["angriffe"] += verb == "angreifen"
        r["handlungen"] += 1
        orte.add((ich.get("dimension"), *(int(v // 16) for v in ich["pos"])))
    return {**{k: r[k] / h for k in MASSE if k != "orte"}, "orte": len(orte) / h}


if __name__ == "__main__":
    o, alle = Path(sys.argv[1]), []
    for server in (3, 4):
        db = {p: sqlite3.connect(f"file:{o}/server{server}/{name(p)}.db?mode=ro&immutable=1", uri=True) for p in range(1, 6)}
        for platz, a, mit, von, bis, h in abschnitte(o, server):
            alle.append({"server": server, "platz": platz, "a": a, "mit": mit, **zaehle(db[platz], von, bis, h)})
    if len(sys.argv) > 2:
        Path(sys.argv[2]).write_text("".join(json.dumps(x) + "\n" for x in alle))
    leben = sorted({(x["server"], x["platz"]) for x in alle})
    print("Abschnitte je Leben mit/ohne:", {(sum(x["mit"] for x in alle if (x["server"], x["platz"]) == l), sum(not x["mit"] for x in alle if (x["server"], x["platz"]) == l)) for l in leben})

    def m(k, l, mit, ab=1, bis=16):
        return st.mean(x[k] for x in alle if (x["server"], x["platz"]) == l and x["mit"] == mit and ab <= x["a"] <= bis)
    for k in MASSE:
        d = [m(k, l, True) - m(k, l, False) for l in leben]
        ohne = st.mean(m(k, l, False) for l in leben)
        print(f"{k:12s} mit {ohne + st.mean(d):7.2f}  ohne {ohne:7.2f}  Unterschied %+.2f [%+.2f, %+.2f]" % spanne(d, random.Random(1)), f"Tausch p = {tausch(d):.3f}",
              " ".join(f"Server {s}: {st.mean(x for x, l in zip(d, leben) if l[0] == s):+.2f}" for s in (3, 4)))
    print("Tode je Leben (mit/ohne):", " ".join(f"{s}.{p} {m('tode', (s, p), True):.1f}/{m('tode', (s, p), False):.1f}" for s, p in leben))
    for ab, bis in ((1, 8), (9, 16)):
        print(f"Tode Abschnitt {ab}-{bis}: mit {st.mean(m('tode', l, True, ab, bis) for l in leben):.2f} ohne {st.mean(m('tode', l, False, ab, bis) for l in leben):.2f}")
