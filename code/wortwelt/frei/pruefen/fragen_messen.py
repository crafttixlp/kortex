"""Misst das Verstehen von Fragen.  python pruefen/fragen_messen.py <fragen.jsonl> <netz.json> [fehler]"""
import json
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent), str(Path(__file__).resolve().parent)]
from sprechen.fragen import Frager              # noqa: E402
from sprechen.netz import Netz                  # noqa: E402
from sprechen.woerter import Woerter            # noqa: E402
from verstehen_messen import spanne             # noqa: E402

s, w, n = [json.loads(z) for z in open(sys.argv[1], encoding="utf-8")], Woerter(), Netz.lade(sys.argv[2])
r = {}
for name, f in (("beides", Frager(n)), ("nur netz", Frager(n, False)), ("nur regeln", Frager(None))):
    ist = [f.absicht(x["text"], w) for x in s]
    r[name] = [a == x["absicht"] for (a, _), x in zip(ist, s)]
    print(f"{name:11s} {sum(r[name]) / len(s):.3f}")
    if name == "beides" and len(sys.argv) > 3:
        for (a, p), x in zip(ist, s):
            if a != x["absicht"]:
                print("  ", x["text"], "| soll", x["absicht"], "| ist", a, round(p, 2))
print("beides minus nur regeln", spanne([a - b for a, b in zip(r["beides"], r["nur regeln"])]))
