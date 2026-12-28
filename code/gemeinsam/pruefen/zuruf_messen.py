"""python pruefen/zuruf_messen.py <saetze.json> [fehler]: "und du?", Bemerkungen und Aufforderungen gegen zuruf.py (Hürden: sprechen/ZURUF-HUERDEN.md)

Geprüft wird im ganzen Gespräch: Was antwortet der Plauderer, nachdem er die Frage davor gestellt hat? Verbote und Besitz erkennt vorher ansage.py."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from chat import stile                              # noqa: E402
from kortex import Umgang                           # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402

v, z = None, {}
for x in json.load(open(sys.argv[1], encoding="utf-8")):
    p = Plauderer(Umgang(stile.hallo()), versteher=v, ansagen=True, zurufe=True)
    v, frage = p.v, "?" in (x["vorher"] or "")
    p.sagte["Le"] = x["vorher"] or ""
    if frage:
        p.thema["Le"] = [x["thema"] or "hobby", 0]
        if x["thema"] != "geht":
            p.pending = ("thema", x["thema"] or "hobby")
    a = p.nachricht("Le", x["text"])
    zuruf = next((g.split(" · ") for g in p.gedanken if g.startswith("Zuruf")), None)
    ist = zuruf[1] if zuruf else "anderes"
    n = z.setdefault(x["art"], [0, 0])
    n[0] += ist == x["art"] and (ist != "zurueck" or zuruf[2] == x["thema"])
    n[1] += 1
    if len(sys.argv) > 2 and (ist != x["art"] or ist == "auffordern"):
        print("  " if ist == x["art"] else "FALSCH", x["art"], "|", x["vorher"] or "", "|", x["text"], "|", ist, "|", a)
for art, (gut, n) in z.items():
    print(f"{art:11s} {gut}/{n} = {gut / n:.2f}")
