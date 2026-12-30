"""python pruefen/denken_auswerten.py <werte.jsonl> neu:alt ...   Mittel je Variante, gepaarte Unterschiede (95 %, Bootstrap)."""
import json
import random
import sys

r = {}
for z in open(sys.argv[1]):
    x = json.loads(z)
    r.setdefault(x["variante"], {})[x["saat"]] = x
MASSE = {"Meilensteine": lambda x: x["meilen"], "Tode/1000": lambda x: x["tode"], "Drache": lambda x: x["sieg"] is not None,
         "Schritte": lambda x: x["sieg"] or x["max"]}
for v, d in sorted(r.items()):
    print(f"{v:28s} {len(d):3d} Leben | " + " | ".join(f"{k} {sum(map(f, d.values())) / len(d):7.2f}" for k, f in MASSE.items())
          + f" | {sum(x['sekunden'] for x in d.values()) / len(d):.0f} s")
for paar in sys.argv[2:]:
    neu, alt = paar.split(":")
    saaten, t = sorted(r[neu].keys() & r[alt].keys()), []
    for k, f in MASSE.items():
        d, rng = [f(r[neu][s]) - f(r[alt][s]) for s in saaten], random.Random(1)
        b = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(4000))
        t.append(f"{k} {sum(d) / len(d):+.2f} [{b[100]:+.2f}, {b[3899]:+.2f}]")
    print(f"{neu} gegen {alt} ({len(saaten)}): " + " | ".join(t))
