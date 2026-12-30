"""Echte Aufzeichnungen aus Minecraft (code/minecraft/src/mitschreiben.js) in Fälle verwandeln. Zwei Aufgaben:

griffe: Was wird aus einer Zelle nahe bei ihm, wenn er dies tut? Ausgang: "bleibt" oder der neue Block.
wesen:  Was tut ein Wesen in der nächsten halben Sekunde, von ihm aus gesehen? steht, heran, weg oder quer.

Gegen falsche Zeichen: Eine Änderung zeigt die Lage im Augenblick der Änderung, eine ruhige Zelle die zu Beginn. Deshalb zählt
je Handlung nur die erste Änderung, und nur, wenn er sich bis dahin nicht vom Fleck bewegt hat. Dann sind beide gleich alt.
Auch was er sieht, verrät den Ausgang: Aufgeschrieben wird erst, wenn der Block schon weg (oder da) ist. Durch ein frisches Loch sieht er
dahinter, hinter einem frischen Block steht "?". Nachbarn, die die Zelle selbst verdecken könnte, zählen deshalb nie, bei keiner Zelle.
"""
import itertools
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

OFF = [(x, y, z) for x in range(-2, 3) for y in range(-2, 3) for z in range(-2, 3) if abs(x) + abs(y) + abs(z) <= 2]     # y zeigt nach oben
MITTE, UNTEN, OBEN = (OFF.index(o) for o in ((0, 0, 0), (0, -1, 0), (0, 1, 0)))
NAH = 3                 # so weit reicht der Griff ungefähr (größter Abstand je Achse)
TAKT = 10               # Ticks zwischen zwei Blicken auf die Wesen
KEIN_WESEN = {"player", "item", "arrow", "trident", "experience_orb", "falling_block"}
SCHRITTE = ["steht", "heran", "weg", "quer"]
RUHE = 0.25             # weniger Weg in einer halben Sekunde gilt als stehen


def zeilen(ordner, wer):
    with open(Path(ordner) / f"mitschreiben-{wer}.jsonl") as f:
        for z in f:
            yield json.loads(z)


def _still(z, bis):
    """Stand er vom Beginn bis zu diesem Tick am Fleck?"""
    n = (bis - z["t"]) // TAKT + 1
    if (bis - z["t"]) // TAKT >= len(z["ich"]):
        return False                                    # so lange wurde nicht hingesehen
    return all(math.dist(p, (0, 0, 0)) < 0.5 for p in z["ich"][:n])


AUGEN = [(x, y + 1.62, z) for x, z in itertools.product((.02, .3, .5, .7, .98), repeat=2) for y in (0, .5, .94)]      # wo in seiner Zelle er steht, wurde nicht notiert


def _durch(von, nach, c):
    """Geht die Strecke durch den Würfel c?"""
    lo, hi = 0.0, 1.0
    for a, b, k in zip(von, nach, c):
        if abs(b - a) < 1e-9:
            if not k < a < k + 1:
                return False
            continue
        t = sorted(((k - a) / (b - a), (k + 1 - a) / (b - a)))
        lo, hi = max(lo, t[0]), min(hi, t[1])
    return hi - lo > 1e-6


@lru_cache(None)
def dahinter(lage):
    """je Nachbar: Könnte die Zelle selbst ihn verdecken?"""
    return [o != (0, 0, 0) and any(_durch(e, [p + q + .5 for p, q in zip(lage, o)], lage) for e in AUGEN) for o in OFF]


def _offen(lage, vor):
    return [None if h else b for h, b in zip(dahinter(tuple(lage)), vor)]


def griffe(ordner, wer):
    """-> [(handlung, lage, 25 zellen, ausgang, gewicht)]; gewicht: für wie viele sichtbare Zellen eine ruhige steht"""
    aus = []
    for z in zeilen(ordner, wer):
        handlung = z["handlung"]
        b = z["bloecke"][0] if z["bloecke"] else None
        if b and max(map(abs, b["lage"])) <= NAH and _still(z, b["t"]):
            aus.append((handlung, b["lage"], _offen(b["lage"], b["vor"]), b["nach"], 1.0))
        g = z["aus"] / max(1, len(z["ruhig"]))
        aus += [(handlung, r["lage"], _offen(r["lage"], r["vor"]), "bleibt", g) for r in z["ruhig"] if max(map(abs, r["lage"])) <= NAH]
    return aus


def wesen(ordner, wer):
    """-> [(art, abstand, höher um, voriger schritt, tempo zuvor, schritt)]"""
    aus = []
    for z in zeilen(ordner, wer):
        for w in z["wesen"]:
            if w["art"] in KEIN_WESEN:
                continue
            o, ich = w["orte"], z["ich"]
            schritt = [None] * len(o)
            weite = [0.0] * len(o)
            for i in range(min(len(o), len(ich)) - 1):
                if o[i] is None or o[i + 1] is None:
                    continue
                d = ich[i][0] - o[i][0], ich[i][2] - o[i][2]
                s = o[i + 1][0] - o[i][0], o[i + 1][2] - o[i][2]
                weite[i], ab = math.hypot(*s), math.hypot(*d)
                if weite[i] < RUHE:
                    schritt[i] = "steht"
                else:
                    c = (d[0] * s[0] + d[1] * s[1]) / (max(ab, 1e-6) * weite[i])
                    schritt[i] = "heran" if c > 0.7071 else "weg" if c < -0.7071 else "quer"
                aus.append((w["art"], ab, o[i][1] - ich[i][1], schritt[i - 1] if i else None, weite[i - 1] if i else 0.0, schritt[i]))
    return aus


# --- Merkmale: lauter Ja/Nein-Fragen, dieselben für alle -----------------------------------------------------------

def fragen_an(auf, F):
    """Welche Fragen kann man an diese (Übungs-)Fälle stellen? Nur nach Dingen, die mindestens dreimal vorkamen."""
    z = {}
    for f in F:
        for q in wahre(auf, f):
            z[q] = z.get(q, 0) + 1
    return sorted((q for q, n in z.items() if 3 <= n <= len(F) - 3), key=str)


def wahre(auf, f):
    if auf == "griffe":
        h, (x, y, z), vor = f[:3]
        ab = max(abs(x), abs(z))
        yield "Handlung", h
        yield from (("Abstand <=", g) for g in range(NAH) if ab <= g)
        yield "Hoehe", y
        yield from (("Hoehe <=", g) for g in range(-NAH, NAH) if y <= g)
        yield from ((o, b) for o, b in zip(OFF, vor) if b is not None)
        for b in {vor[OFF.index(o)] for o in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1))} - {None}:
            yield "daneben", b
    else:
        art, ab, dy, vorher, tempo = f[:5]
        yield "Art", art
        yield "zuvor", vorher
        yield from (("Abstand <=", g) for g in (1, 2, 3, 4, 6, 8, 10, 12, 14) if ab <= g)
        yield from (("hoeher <=", g) for g in (-4, -2, -1, 0, 1, 2, 4) if dy <= g)
        yield from (("Tempo zuvor <=", g) for g in (.5, 1, 1.5, 2, 3) if tempo <= g)


def merkmale(auf, fragen, F):
    nr = {q: i for i, q in enumerate(fragen)}
    M = np.zeros((len(F), len(fragen)), bool)
    for i, f in enumerate(F):
        for q in wahre(auf, f):
            if (j := nr.get(q)) is not None:
                M[i, j] = True
    return np.concatenate([M, ~M], 1)


def namen(fragen):
    t = [f"{a} {b}" if str(a).endswith("=") else f"{a} ist {b}" for a, b in fragen]
    return t + ["nicht: " + x for x in t]
