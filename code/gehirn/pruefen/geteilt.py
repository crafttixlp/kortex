"""Versuch: Hilft Grundwissen aus 8 Leben einem neuen Kortex?

python pruefen/geteilt.py <erstes universum> <anzahl> <prüfwelten> <variante,,...> <ausgabe.jsonl>
Ein Universum u = eigene Rezeptmengen, 8 Lernwelten (Saat u*100+1..8, je 2500 Handlungen) und Prüfwelten (ab u*100+50).
Endet eine Variante auf "~", laufen Lernen und Prüfen in der unscharfen Übungswelt. Auswertung: auswerten.py
"""
import json
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.grundwissen import Grundwissen      # noqa: E402
from messen import FERN, MEILEN                 # noqa: E402
from uebungswelt import Welt                    # noqa: E402

LERNEN, PRUEFEN, SIEG = 2500, 5000, "besiegt:ender_dragon"
OHNE_NETZE = {"netze": "", "vorsicht": False}
VARIANTEN = {                                   # name: (Schalter, Grundwissen?, Netze im Grundwissen?)
    "vorher": ({"satt": False, "billig_zuerst": False}, False, False),
    "korrigiert": ({}, False, False),
    "wissen": ({}, True, True),
    "wissen, netze leer": ({}, True, False),
    "wissen, pendelt": ({"billig_zuerst": False}, True, True),
    "wissen, ohne netze": (OHNE_NETZE, True, False),
}


def lebe(saat, regeln, unscharf, schalter, schritte, wissen=None, bis_sieg=False):
    welt = Welt(saat, unscharf=unscharf, regeln=regeln)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(**schalter), grundwissen=wissen, mitschreiben=not bis_sieg)
    g.wahrnehmen(welt.wahrnehmung())
    n = 0
    for n in range(1, schritte + 1):
        h, verb, a = g.entscheide()
        erg, ereignisse = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, welt.wahrnehmung(), ereignisse)
        if SIEG in welt.erreicht and welt.dim == "the_end":
            if bis_sieg:
                break
            welt.dim, welt.pos = "overworld", welt.start        # wie das Portal nach dem Drachen
            g.wahrnehmen(welt.wahrnehmung())
    return g, welt, n


def aufgabe(a):
    u, name, welten = a
    unscharf, (schalter, mit, netze) = name.endswith("~"), VARIANTEN[name.removesuffix("~")]
    b, wissen, lern = u * 100, None, {}
    if mit:
        leben = [lebe(b + 1 + i, b, unscharf, schalter, LERNEN) for i in range(8)]
        wissen = Grundwissen.aus([g for g, _, _ in leben], netze=netze)
        lern = {"lern_tode": sum(w.tode for _, w, _ in leben), "lern_siege": sum(SIEG in w.erreicht for _, w, _ in leben)}
    aus = []
    for i in range(welten):
        _, w, n = lebe(b + 50 + i, b, unscharf, schalter, PRUEFEN, wissen, bis_sieg=True)
        aus.append({"universum": u, "variante": name, "welt": i, **lern, "meilen": sum(m in w.erreicht for m in MEILEN),
                    "sieg": n if SIEG in w.erreicht else None, "schritte": n, "tode_n": w.tode, "tode": 1000 * w.tode / n})
    return aus


if __name__ == "__main__":
    ab, zahl, welten = map(int, sys.argv[1:4])
    datei = Path(sys.argv[5])                   # unterbrochen? Derselbe Befehl macht dort weiter
    fertig = {(x["universum"], x["variante"]) for x in map(json.loads, datei.read_text().splitlines())} if datei.exists() else set()
    auftraege = [(u, v, welten) for u in range(ab, ab + zahl) for v in sys.argv[4].split(",,") if (u, v) not in fertig]
    with Pool() as p, open(datei, "a") as f:
        for r in p.imap_unordered(aufgabe, auftraege):
            f.write("".join(json.dumps(x) + "\n" for x in r))
            f.flush()
