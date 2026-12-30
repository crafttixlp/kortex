"""Nach allen Familien: Kontrollsätze, und Sätze für den blinden Prüfer.
python pruefen/formen_kontrolle.py <kontrollsaetze.jsonl> <woerter.json> <ausgabeordner> <ordner:vorlage> ..."""
import json
import random
import sys
from pathlib import Path

from formen_messen import MASS, Woerter, f1, fakten, neu, spanne
from sprechen import antworten as an

lies = lambda p: [json.loads(z) for z in open(p, encoding="utf-8")]     # noqa: E731
kontrolle, woerter, aus = lies(sys.argv[1]), json.load(open(sys.argv[2], encoding="utf-8")), Path(sys.argv[3])
paare = [a.rsplit(":", 1) for a in sys.argv[4:]]
w = Woerter()
p, alt = neu(w), neu(w)
for ordner, _ in paare:
    for d in lies(Path(ordner) / "familien.jsonl"):
        p.nachricht("Le", d["satz"])
        p.nachricht("Le", d["erklaerung"])
soll = [[f for f in d["fakten"] if f[0] not in ("ist_ein", "fühlt")] for d in kontrolle]
a, b = ([f1(fakten(q, d["text"]), s, MASS) for d, s in zip(kontrolle, soll)] for q in (alt, p))
m = lambda x: sum(x) / len(x)       # noqa: E731
print(f"{len(p.formen.v)} Formen, Kontrolle Fakten-F1 {m(a):.3f} -> {m(b):.3f}  {spanne([y - x for x, y in zip(a, b)])}")
r, saetze = random.Random(80500), {}
for ordner, vorlage in paare:
    vor = {d["nr"]: d for d in lies(vorlage)}
    for d in lies(Path(ordner) / "sagen.jsonl"):
        q, o = neu(w), vor[d["nr"]]
        f = tuple(o["fakt"])
        q.davor["Le"] = {"text": "x", "fakten": [f], "form": None, "unklar": False, "frage": False, "gesagt": [(o["ort"], f, None)]}
        q.nachricht("Le", d["korrektur"])
        andere = [x for x in woerter[f"{f[0]}|{o['art']}"] if x != f[1]]
        for x in r.sample(andere, min(2, len(andere))):
            g = (f[0], x)
            s = q.formen.sage(o["ort"], g, "Le")
            vorher = an.ueber(g, "", w) if o["ort"] == "ueber" else an.aufnehmen(g, "kurz", "", w, 0)
            if s and s[0] != vorher:
                saetze[(g, vorher, s[0])] = 1
blind, schluessel = [], []
for n, (g, x, y) in enumerate(saetze):
    t = r.random() < 0.5
    blind.append({"nr": n, "fakt": list(g), "A": y if t else x, "B": x if t else y})
    schluessel.append({"nr": n, "neu": "A" if t else "B"})
aus.mkdir(parents=True, exist_ok=True)
for name, z in (("blind", blind), ("schluessel", schluessel)):
    (aus / f"{name}.jsonl").write_text("".join(json.dumps(d, ensure_ascii=False) + "\n" for d in z), encoding="utf-8")
print(len(blind), "Satzpaare")
