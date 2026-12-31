"""Aufzeichnung folgen-*.jsonl in Fälle verwandeln: Was wird aus einer Zelle, nachdem er sie oder ihren Nachbarn angefasst hat?

Ausgang: "bleibt" oder der erste neue Block (Fließstufe weggelassen). Alle vier Himmelsrichtungen zählen gleich:
Bei einem Nachbarn auf gleicher Höhe wird so gedreht, dass sein Griff immer auf derselben Seite liegt.
"""
import json
from pathlib import Path

import numpy as np

OFF = [(x, y, z) for x in range(-2, 3) for y in range(-2, 3) for z in range(-2, 3) if abs(x) + abs(y) + abs(z) <= 2]     # y zeigt nach oben
NR = {o: i for i, o in enumerate(OFF)}
SEITEN = [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)]
WELT = ["sand", "gravel", "water", "lava"]
STOFFE = {"sand": {"sand", "gravel"}, "wasser": {"water"}, "lava": {"lava"}}
NACHLAUF = 80
_art = lambda b: b.split(":")[0]


def _dreh(o):
    """Drehung um die Hochachse, die den Griff (von der Zelle aus bei -o) nach (1, 0, 0) bringt"""
    x, z = -o[0], -o[2]
    return lambda p: (p[0] * x + p[2] * z, p[1], -p[0] * z + p[2] * x)


def lade(datei, von=0, bis=float("inf")):
    """-> [Fall]; ein Fall: {griff, zelle, von, nach, vor: {ort: block}, dann, t}. von, bis: Ticks (20 je Sekunde seit 1970)"""
    aus = []
    for zeile in open(datei):
        z = json.loads(zeile)
        if not von <= z["t"] < bis:
            continue
        for c in z["zellen"]:
            o, selbst = tuple(c["o"]), c.get("selbst", NACHLAUF + 1)
            dann = [d for d in c["dann"] if d[0] < selbst]
            if not dann and (selbst <= NACHLAUF or z.get("bis", NACHLAUF) < NACHLAUF):
                continue                                        # er griff selbst wieder hin oder starb: Ende unbekannt
            if dann and dann[0][1] == "?":
                continue
            vorher = _art(c["vor"][NR[0, 0, 0]])
            neu = next((_art(b) for _, b in dann if b != "?" and _art(b) != vorher), "bleibt")
            d = _dreh(o) if o[1] == 0 and o != (0, 0, 0) else (lambda p: p)
            zelle = "selbst" if o == (0, 0, 0) else {1: "oben", -1: "unten", 0: "neben"}[o[1]]
            aus.append({"griff": z["art"], "zelle": zelle, "von": _art(z["von"]), "nach": _art(z["nach"]),
                        "vor": {d(p): b for p, b in zip(OFF, c["vor"])}, "dann": neu, "t": z["t"]})
    return aus


def stoff(f):
    """Zu welchem Stoff gehört der Fall? Sichtbar in der Zelle oder direkt daneben, oder er kam heraus."""
    nah = {_art(f["vor"][o]) for o in [(0, 0, 0), (0, 1, 0), (0, -1, 0), *SEITEN]}
    return {s for s, b in STOFFE.items() if b & nah or f["dann"] in b}


def verdeckt(f):
    """Kam etwas, das vorher nirgends in den 25 Zellen zu sehen war?"""
    return f["dann"] in WELT and f["dann"] not in {_art(b) for b in f["vor"].values()}


# --- Merkmale: Ja/Nein-Fragen, für Regeln und Netz dieselben --------------------------------------------------------

def wahre(f):
    yield "Griff", f["griff"]
    yield "Zelle", f["zelle"]
    yield "war", f["von"]
    seiten = set()
    for o, b in f["vor"].items():
        yield o, _art(b)
        if ":" in b:
            yield o, b                                          # mit Fließstufe
        if o in SEITEN:
            seiten.add(_art(b))
    for b in seiten:
        yield "daneben", b


def fragen_an(F):
    z = {}
    for f in F:
        for q in set(wahre(f)):
            z[q] = z.get(q, 0) + 1
    return sorted((q for q, n in z.items() if 3 <= n <= len(F) - 3), key=str)


def merkmale(fragen, F):
    nr = {q: i for i, q in enumerate(fragen)}
    M = np.zeros((len(F), len(fragen)), bool)
    for i, f in enumerate(F):
        for q in wahre(f):
            if (j := nr.get(q)) is not None:
                M[i, j] = True
    return np.concatenate([M, ~M], 1)


def namen(fragen):
    t = [f"{a} ist {b}" for a, b in fragen]
    return t + ["nicht: " + x for x in t]


TABELLEN = {"nichts": lambda f: 0,                               # kennt nur, wie oft was geschieht
            "tabelle": lambda f: (f["griff"], f["zelle"], _art(f["vor"][0, 0, 0]), _art(f["vor"][0, 1, 0])),
            "tabelle_startprompt": lambda f: (f["griff"], _art(f["vor"][0, 0, 0]), _art(f["vor"][0, -1, 0]), _art(f["vor"][0, 1, 0]))}


def ordner(pfad, von=0, bis=float("inf")):
    return {p.stem.removeprefix("folgen-"): lade(p, von, bis) for p in sorted(Path(pfad).glob("folgen-*.jsonl"))}
