"""python pruefen/ansage_messen.py <saetze.json> [fehler]: Besitz, Lassen, Wessen und Ähnliches gegen ansage.py (Hürden: sprechen/ANSAGE-HUERDEN.md)"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from sprechen.ansage import Ansagen             # noqa: E402
from sprechen.woerter import Woerter            # noqa: E402

w = Woerter()
a, z = Ansagen(w), {}
for x in json.load(open(sys.argv[1], encoding="utf-8")):
    d, n = a.deute(x["text"]), z.setdefault(x["art"], [0, 0, 0])
    ist = d.art if d else "anderes"
    gut = ist == x["art"]
    if gut and ist == "besitz":
        gut = d.wem == x["wem"] and w.grund(d.ding or "") == w.grund(x["ding"])
    n[0] += gut
    n[1] += not gut and ist != "anderes"
    n[2] += 1
    if not gut and len(sys.argv) > 2:
        print("  ", x, "| ist", d)
for art, (gut, falsch, n) in z.items():
    print(f"{art:8s} richtig {gut}/{n} = {gut / n:.2f}, falsch {falsch}/{n} = {falsch / n:.2f}")
