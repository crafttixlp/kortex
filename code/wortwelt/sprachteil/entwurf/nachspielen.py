"""Stimmt das Selbstbild mit den echten Erlebnissen überein? Spielt Tagebücher nach und hält vor jeder Handlung fest, was Kortex gesagt hätte.

python pruefen/nachspielen.py <ordner mit neuen tagebüchern (.db)> [<ordner mit alten>]
Mit altem Ordner zählt nur, was danach dazukam; gelernt wird immer aus allem.
"""
import json
import math
import random
import sqlite3
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.lernen import erfuellt              # noqa: E402
from messen import spanne                       # noqa: E402

HALT = 15


def lies(datei):
    d = sqlite3.connect(f"file:{datei}?mode=ro", uri=True)
    return [json.loads(x) for x, in d.execute("select daten from erlebnis order by nr")]


def spiele(auftrag):
    """-> [(gelingen gesagt, geklappt, gefahr bisher, gefahr je zustand, gefahr nur nach leben, tot, leben)]"""
    datei, ab, verblassen = auftrag
    alle, verben = lies(datei), {}
    for e in alle:
        v, _, a = e["handlung"].partition(":")
        verben.setdefault(v, bool(a))
    hallo = {"welt": "nachgespielt", "faehigkeiten": [{"name": v, "argumente": [
        {"name": "x", "art": "ort" if v == "gehe_zu" else "gegenstand"}] if a else []} for v, a in verben.items()]}
    g = Gehirn(hallo, schalter=Schalter(gedankenstrom="", muster=False, begriffe="", verblassen=verblassen))
    o, stur = [], {}
    for i, e in enumerate(alle):
        g.wahrnehmen(e["vor"])
        h, leben = e["handlung"], g.lage.get("leben", 1)
        voraus, _, p, _ = g.modell.erwarte(h)
        sagt, gefahr = g._einschaetzen(h, voraus, p if erfuellt(voraus, g.lage) else 0.0)
        z = g.selbst._zustand(leben, None)[:2]
        nur_leben = 0.0
        for k in z:
            t, n = stur.get(k, (0, 0))
            nur_leben = (t + HALT * nur_leben) / (n + HALT)
        tot = any(x["art"] == "tod" for x in e["ereignisse"])
        if i >= ab:
            o.append((sagt, bool(e["ergebnis"]["ok"]) and not tot, gefahr, g.selbst.todesgefahr(leben, h.partition(":")[0]),
                      nur_leben, tot, leben))
        for k in z:
            t, n = stur.get(k, (0, 0))
            stur[k] = t + tot, n + 1
        g._verarbeite(e)
    return o


def log_fehler(p, war):
    return -math.log(min(0.998, max(0.002, p if war else 1 - p)))


if __name__ == "__main__":
    dateien = sorted(Path(sys.argv[1]).glob("*.db"))
    ab = {d.name: len(lies(Path(sys.argv[2]) / d.name)) if len(sys.argv) > 2 else 0 for d in dateien}
    with Pool() as p:
        r = p.map(spiele, [(d, ab[d.name], v) for v in (1, 0.9) for d in dateien], chunksize=1)
    alt, neu = r[:len(dateien)], r[len(dateien):]
    print("Handlungen:", {d.stem: len(x) for d, x in zip(dateien, neu)}, "zusammen", sum(map(len, neu)))

    def mittel(xs, f):
        return [sum(map(f, x)) / len(x) for x in xs if x]
    def zeige(name, a, b):
        d = [x - y for x, y in zip(a, b)]
        print(f"{name}: {sum(a) / len(a):.4f} statt {sum(b) / len(b):.4f}, Unterschied %+.4f [%+.4f, %+.4f], kleiner bei {sum(x < 0 for x in d)} von {len(d)}" % spanne(d, random.Random(1)))
    zeige("Gelingen, Fehlerquadrat, verblassen gegen bisher", mittel(neu, lambda x: (x[0] - x[1]) ** 2), mittel(alt, lambda x: (x[0] - x[1]) ** 2))
    zustand = mittel(neu, lambda x: log_fehler(x[3], x[5]))
    zeige("Todesgefahr, Log-Fehler, je Zustand gegen bisher", zustand, mittel(alt, lambda x: log_fehler(x[2], x[5])))
    zeige("Todesgefahr, Log-Fehler, je Zustand gegen nur Leben", zustand, mittel(neu, lambda x: log_fehler(x[4], x[5])))
    knapp = [x for y in neu for x in y if x[6] < 0.2]
    knapp_alt = [x for y in alt for x in y if x[6] < 0.2]
    if knapp:
        print(f"Unter 20 % Leben, {len(knapp)} Handlungen: bisher gesagt {sum(x[2] for x in knapp_alt) / len(knapp):.3f}, "
              f"je Zustand gesagt {sum(x[3] for x in knapp) / len(knapp):.3f}, gestorben {sum(x[5] for x in knapp) / len(knapp):.3f}")
    print("Tode:", sum(x[5] for y in neu for x in y), "davon unter 20 % Leben:", sum(x[5] for x in knapp))
