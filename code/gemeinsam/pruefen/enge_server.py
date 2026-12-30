"""Server-Versuch „Ich stecke fest“ auswerten (Plan und Hürde: HUERDEN.md). python pruefen/enge_server.py <server-stand-ordner> [werte.jsonl]

fest: Anteil der Handlungen, nach denen er seit 100 Handlungen im Umkreis von 12 Blöcken blieb. Gezählt ab Beginn des Abschnitts, nach einem Tod von vorn.
"""
import json
import math
import random
import re
import sqlite3
import sys
from collections import Counter, deque
from itertools import product
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from messen import spanne       # noqa: E402

FOLGE = {2: "ABBA", 3: "BAAB", 4: "ABBA"}      # A: Platz 1, 3, 5 mit enge, B: Platz 2 und 4
MASSE = "fest", "tode", "abgebaut", "hergestellt", "handlungen", "orte"
STUNDEN = 40 / 60


def name(platz):
    return "Kortex" if platz == 1 else f"Kortex{platz}"


def lies(pfad, ab=None):
    d = sqlite3.connect(f"file:{pfad}?mode=ro&immutable=1", uri=True)
    if ab is None:
        return d.execute("select max(nr) from erlebnis").fetchone()[0]
    return [json.loads(x) for x, in d.execute("select daten from erlebnis where nr>? order by nr", (ab,))]


def ausgang(o, server, platz):
    if server == 2:
        return o / "hingehen/h3/Kortex99.db" if platz == 1 else o / f"besitz2/tagebuecher/{name(platz)}.db"
    return o / f"hingehen/ende/{name(platz + 5 * (server == 4))}.db"


def abschnitt(o, a, server, platz, ab):
    letzte, r, orte = deque(maxlen=100), Counter(), set()
    hinaus = Counter()
    for e in lies(o / f"enge/a{a}-server{server}/{name(platz)}.db", ab):
        verb, ok, ich = e["handlung"].partition(":")[0], e["ergebnis"]["ok"], e["nach"]["ich"]
        if any(x["art"] == "tod" for x in e["ereignisse"]):
            r["tode"] += 1
            letzte.clear()
        letzte.append(ich["pos"])
        r["fest"] += len(letzte) == 100 and all(math.dist(p, ich["pos"]) <= 12 for p in letzte)
        r["abgebaut"] += ok and verb == "abbauen"
        r["hergestellt"] += ok and verb == "herstellen"
        r["handlungen"] += 1
        orte.add((ich.get("dimension"), *(int(v // 16) for v in ich["pos"])))
        if verb == "hinaus":
            hinaus[bool(ok)] += 1
    n = r["handlungen"]
    x = {"fest": 100 * r["fest"] / n, "handlungen": n, "orte": len(orte), **{k: r[k] / STUNDEN for k in ("tode", "abgebaut", "hergestellt")}}
    log = (o / f"enge/a{a}-server{server}/konsole.log").read_text(errors="replace")
    gewaehlt = re.findall(rf"^\[{name(platz)}\]\s+\d+ .*?\| ([a-z_]+)\S* \| enge:", log, re.M)
    mit = (FOLGE[server][a - 1] == "A") == (platz % 2 == 1)
    return {"server": server, "platz": platz, "a": a, "mit": mit, **x, "enge": Counter(gewaehlt), "hinaus_ok": hinaus[True], "hinaus_nein": hinaus[False]}


def tausch(d):
    """Vorzeichentausch-Test, zweiseitig, alle Möglichkeiten"""
    s = abs(sum(d)) - 1e-9
    return sum(abs(sum(v * x for v, x in zip(z, d))) >= s for z in product((1, -1), repeat=len(d))) / 2 ** len(d)


if __name__ == "__main__":
    o, alle = Path(sys.argv[1]), []
    for server, platz in product((2, 3, 4), range(1, 6)):
        ab = lies(ausgang(o, server, platz))
        alle += [abschnitt(o, a, server, platz, ab) for a in range(1, 5)]
    if len(sys.argv) > 2:
        Path(sys.argv[2]).write_text("".join(json.dumps(x) + "\n" for x in alle))
    leben = sorted({(x["server"], x["platz"]) for x in alle})

    def m(k, l, mit):
        w = [x[k] for x in alle if (x["server"], x["platz"]) == l and x["mit"] == mit]
        assert len(w) == 2
        return sum(w) / 2
    for k in MASSE:
        d = [m(k, l, True) - m(k, l, False) for l in leben]
        ohne = sum(m(k, l, False) for l in leben) / len(leben)
        print(f"{k:12s} mit {ohne + sum(d) / len(d):7.2f}  ohne {ohne:7.2f}  Unterschied %+.2f [%+.2f, %+.2f]" % spanne(d, random.Random(1)), f"Tausch p = {tausch(d):.3f}",
              " ".join(f"Server {s}: {sum(x for x, l in zip(d, leben) if l[0] == s) / 5:+.2f}" for s in (2, 3, 4)))
    print("fest je Leben (mit/ohne):", " ".join(f"{s}.{p} {m('fest', (s, p), True):.0f}/{m('fest', (s, p), False):.0f}" for s, p in leben))
    for mit in (True, False):
        z = [x for x in alle if x["mit"] == mit]
        print("mit " if mit else "ohne", "Handlungen aus enge:", sum(sum(x["enge"].values()) for x in z), sum((x["enge"] for x in z), Counter()).most_common(8),
              "| hinaus gelungen", sum(x["hinaus_ok"] for x in z), "von", sum(x["hinaus_ok"] + x["hinaus_nein"] for x in z))
