"""python pruefen/hilfe_messen.py <saetze.json> [fehler]: Hilfsangebote und "ja oder nein?" (Hürden: sprechen/ZURUF-HUERDEN.md)"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from chat import stile                              # noqa: E402
from kortex import Umgang                           # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402

v, z = None, {}
for x in json.load(open(sys.argv[1], encoding="utf-8")):
    p = Plauderer(Umgang(stile.hallo()), versteher=v, ansagen=True, zurufe=True, hilfe=True)
    v = p.v
    if x["art"] == "janein":
        p.ja_frage["Le"] = ("brauchst du hilfe?", "Es geht so.")
    a = p.nachricht("Le", x["text"])
    ist = next((g.split(" · ")[1] for g in p.gedanken if g in ("Zuruf · hilfe", "Zuruf · janein")), "anderes")
    n = z.setdefault(x["art"], [0, 0])
    n[0] += ist == x["art"]
    n[1] += 1
    if ist != x["art"] and len(sys.argv) > 2:
        print(x["art"], "|", x["text"], "|", ist, "|", a)
for art, (gut, n) in z.items():
    print(f"{art:8s} {gut}/{n} = {gut / n:.2f}")
