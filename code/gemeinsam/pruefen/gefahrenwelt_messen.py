"""Leben in der Gefahrenwelt.

python pruefen/gefahrenwelt_messen.py einstellen <erste saat> <anzahl> <profil.json> [werte.json]     R11, 1 Stunde, neben dem Serverprofil
"""
import json
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gefahrenwelt import Gefahrenwelt               # noqa: E402
from serverwelt_messen import lebe, zeige           # noqa: E402  (setzt auch den Pfad zum Kern)
from server_profil import zusammen                  # noqa: E402
from kortex.grundwissen import Grundwissen          # noqa: E402

LEHRER = range(1100, 1112)
WISSEN = {}


def eins(auftrag):
    """auftrag wie bei `lebe`; statt des Grundwissens steht dort, ob er welches bekommt"""
    *a, wissen = auftrag
    return lebe((*a, WISSEN["w"] if wissen else None), Welt=Gefahrenwelt)


def lehrer(auftrag):
    return lebe(auftrag, mitschreiben=True, Welt=Gefahrenwelt)


def viele(saaten, mehr=None, stunden=1, werte=None, wissen=False):
    if wissen and "w" not in WISSEN:            # vor dem Aufteilen, damit jeder Prozess es erbt
        with Pool() as p:
            WISSEN["w"] = Grundwissen.aus(p.map(lehrer, [(s, {}, werte, 2) for s in LEHRER], chunksize=1))
    with Pool() as p:
        return p.map(eins, [(s, {} if mehr is None else mehr, werte, stunden, wissen) for s in saaten], chunksize=1)


def mit_wissen(saaten):
    return viele(saaten, wissen=True)


if __name__ == "__main__":
    ab, n = map(int, sys.argv[2:4])
    welt = zusammen(viele(range(ab, ab + n), werte=json.loads(Path(sys.argv[5]).read_text()) if len(sys.argv) > 5 else None))
    zeige(welt, json.loads(Path(sys.argv[4]).read_text("utf-8")))
    print("Stufen je Leben", welt["stufen_je_leben"])
