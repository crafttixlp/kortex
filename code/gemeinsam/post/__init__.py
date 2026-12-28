"""Post: Kortex schreibt von sich aus. Läuft neben dem Kern her. Nur mit dem Schalter tipps gibt es Rat aus den Antworten an ihn weiter."""
import json
import sys
from pathlib import Path

from .drang import Drang
from .fach import Fach
from .tipps_lesen import Leser

__all__ = ["Drang", "Fach", "oeffne"]
HIER = Path(__file__).resolve().parent.parent


def oeffne(pfad, gehirn, sag=print):
    # Im Paket liegt der Übersetzer neben dem Kern, im Projekt im Nachbarordner.
    ort = next(o for o in (HIER, HIER.parent / "uebersetzer") if (o / "woerter").is_dir())
    if str(ort) not in sys.path:
        sys.path.append(str(ort))
    from uebersetzer import Uebersetzer, Woerterbuch
    u, namen = Uebersetzer(Woerterbuch([ort / "woerter/minecraft.json"])), ort / "woerter/gegenstaende.json"
    leser = Leser(u, json.loads(namen.read_text("utf-8")) if namen.exists() else ()) if gehirn.tipps else None
    return Fach(pfad, gehirn, u.sage, sag=sag, leser=leser)
