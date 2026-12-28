"""Kortex übt in der Fallwelt. Ohne Angaben alles, sonst gezielt; Altes frischt er dabei auf (3 von 10 Stürzen).

    python ueben.py reflexe.json eimer|boot [--stuerze 200000] [--hoehe 4 12] [--ping 200 260] [--saat 1]
Gibt es die Datei schon, übt er damit weiter; besser wird sie nur, wenn es beim Üben besser klappte.
"""
import argparse
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np
from fallwelt import ziehe
from lernen import geuebt, lade, speichere, spiele, uebe

ALLES = ([(4, 12), (12, 24), (24, 50), (50, 120)], [(0, 20), (20, 70), (70, 160)], ["fest", "fest", "halb", "laub", "wasser", "heiss", "schnee"])
ERSCHWERT = 0.3


def alles(rng, n):
    return {**ziehe(rng, n, *ALLES), "zittern": ERSCHWERT}


def gezielt(hoehe, ping):
    def f(rng, n):
        a = ziehe(rng, n * 3 // 10, *ALLES)
        b = ziehe(rng, n - n * 3 // 10, hoehe or ALLES[0], ping or ALLES[1], ALLES[2])
        return {**{k: np.concatenate([a[k], b[k]]) for k in a}, "zittern": ERSCHWERT}
    return f


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("datei")
    p.add_argument("fertigkeit", choices=["eimer", "boot"])
    p.add_argument("--stuerze", type=int, default=200_000)
    p.add_argument("--hoehe", type=float, nargs=2)
    p.add_argument("--ping", type=float, nargs=2)
    p.add_argument("--saat", type=int, default=0)
    o = p.parse_args()
    rng = np.random.default_rng(o.saat)
    reflexe = lade(o.datei) if os.path.exists(o.datei) else {}
    alt = reflexe.get(o.fertigkeit)
    faelle = gezielt(o.hoehe and [tuple(o.hoehe)], o.ping and [tuple(o.ping)]) if o.hoehe or o.ping else alles
    neu = uebe(o.fertigkeit, faelle, o.stuerze, rng, reflex=alt, tempo=1e-3 if alt else 3e-3)

    def probe(r):
        g = np.random.default_rng(o.saat + 1)
        w = spiele(faelle(g, 5000), o.fertigkeit, g, geuebt(r))
        return w.lohn().mean(), 100 * (w.schaden == 0).mean()
    jetzt, vorher = probe(neu), probe(alt) if alt else (-9, 0)
    print(f"unverletzt {jetzt[1]:.1f} % (vorher {vorher[1]:.1f} %), Lohn {jetzt[0]:.2f} (vorher {vorher[0]:.2f})")
    if jetzt[0] > vorher[0]:
        reflexe[o.fertigkeit] = neu
        speichere(o.datei + ".neu", reflexe)
        os.replace(o.datei + ".neu", o.datei)
        print("übernommen")
