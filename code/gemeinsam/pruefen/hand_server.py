"""Findet er in der Serverwelt heraus, was welches Ding in der Hand bewirkt, und was kostet das? (Paket 6, Hürde in HUERDEN.md)

python pruefen/hand_server.py <erste saat> <anzahl> <datei.jsonl> [fassung,...]
Je Saat dieselbe Welt ohne und mit Schalter `hand`, 3 Spielstunden, sonst die Schalter des Servers.
Fassungen: aus | an, dahinter +leer (kein Griff bewirkt etwas)
"""
import json
import os
import random
import re
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from handwelt import Handserver                 # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from server_profil import STUFEN, STUNDE        # noqa: E402
from serverwelt_messen import FERN, R11, UNTERBROCHEN, ZWISCHEN     # noqa: E402

SERVER = {**R11, "gedankenstrom": "still"}      # wie auf dem Server mit Spielchat oder Post
STUNDEN = 3


def leben(auftrag):
    saat, name = auftrag
    art, _, dazu = name.partition("+")
    welt = Handserver(saat, griffe=dazu != "leer")
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(**SERVER, hand=art == "an"), zwischenziele=ZWISCHEN)
    g.wahrnehmen(welt.wahrnehmung())
    ende, n, griffe, dinge, gehabt = welt.t + STUNDE * STUNDEN, 0, 0, 0, Counter()
    while welt.t < ende:
        h, verb, a = g.entscheide()
        n += 1
        griffe += verb in ("benutzen", "nutzen_auf")
        dinge += len(welt.inv)
        gehabt.update(welt.inv.keys())
        e, er = welt.handle(verb, a if len(a) > 1 else next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er, UNTERBROCHEN if welt.unterbrochen and not e["ok"] else None)
    da = welt.gehabt | set(welt.inv)
    return {"saat": saat, "fassung": name, "handlungen": n, "tode": welt.tode, "tode_je_1000": 1000 * welt.tode / n,
            "stufen": sum(any(re.search(s, x) for x in da) for s in STUFEN), "funde": sum(f"fund{i}" in welt.gewirkt for i in range(5)), "zweitstufig": int("fund5" in welt.gewirkt),
            "treffer": sum(welt.gewirkt.values()), "griffe": 100 * griffe / n, "dinge": dinge / n, "gehabt": dict(gehabt.most_common(25))}


def spanne(werte, z, mal=4000):
    b = sorted(sum(z.choices(werte, k=len(werte))) / len(werte) for _ in range(mal))
    return sum(werte) / len(werte), b[int(0.025 * mal)], b[int(0.975 * mal) - 1]


MASSE = "funde", "zweitstufig", "treffer", "griffe", "tode_je_1000", "stufen", "handlungen", "dinge"

if __name__ == "__main__":
    ab, n, datei = int(sys.argv[1]), int(sys.argv[2]), Path(sys.argv[3])
    fassungen, saaten = (sys.argv[4] if len(sys.argv) > 4 else "aus,an").split(","), list(range(ab, ab + n))
    with Pool() as p, open(datei, "a") as f:
        for x in p.imap_unordered(leben, [(s, v) for s in saaten for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
    r = {(x["fassung"], x["saat"]): x for x in map(json.loads, datei.read_text().splitlines())}
    print(f"Handserver, Saaten {ab}-{ab + n - 1}, {STUNDEN} Spielstunden")
    for v in fassungen:
        print(f"{v:8s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in saaten) / n:.2f}" for m in MASSE))
    for v in [v for v in fassungen if v.startswith("an")]:
        b = v.replace("an", "aus", 1)
        if b in fassungen:
            print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne([r[v, s][m] - r[b, s][m] for s in saaten], random.Random(1)) for m in MASSE))
