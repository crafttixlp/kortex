"""Glaubt er in einer Welt ohne Gesetz schon nach wenigen Versuchen an etwas? python pruefen/frueh_aberglaube.py <erste saat> <anzahl>"""
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from gesetze import Gesetz                      # noqa: E402
from kortex.bewaehrt import Bewaehrt            # noqa: E402
from kortex.frueh import Frueh                  # noqa: E402

FASSUNGEN = {"bewährt": Bewaehrt, "früh": Frueh}


def probe(auftrag):
    saat, versuche = auftrag
    g, r = Gesetz(saat, "keins"), random.Random(f"pkeins{saat}")
    dinge, zeug = [g.ding() for _ in range(25)], [g.werkzeug(round(r.uniform(1, 4.5), 2)) for _ in range(4)]
    us = {k: c() for k, c in FASSUNGEN.items()}
    for u in us.values():
        u.sieh(g.eigen)
    for _ in range(versuche):
        d, hat = r.choice(dinge), [w for w in zeug if r.random() < 0.3]
        ok = g.klappt(d, hat) != (r.random() < 0.03)
        for u in us.values():
            u.erlebt(f"tu:{d}", {f"nahe:{d}": 1, **{f"hat:{w}": 1 for w in hat}}, ok, 0)
    neu, o = [(g.ding(), [w for w in zeug if r.random() < 0.3]) for _ in range(200)], {}
    for k, u in us.items():
        u.sieh(g.eigen)
        t = [m.sagt == g.klappt(d, h, ausnahme=True) for d, h in neu if (m := u.sagt(f"tu:{d}", "gelingen", h))]
        o[k] = len(t), len(t) - sum(t)
    return versuche, o


if __name__ == "__main__":
    ab, n = map(int, sys.argv[1:3])
    with Pool() as p:
        alle = p.map(probe, [(s, v) for v in (10, 20, 40, 80) for s in range(ab, ab + n)], chunksize=5)
    for v in (10, 20, 40, 80):
        for k in FASSUNGEN:
            q = [o[k] for a, o in alle if a == v]
            print(f"{v} Versuche {k}: sagt etwas zu {sum(a for a, _ in q) / n / 2:.1f} %, Welten mit Aberglaube {sum(f > 0.2 * a for a, f in q)} von {n}")
