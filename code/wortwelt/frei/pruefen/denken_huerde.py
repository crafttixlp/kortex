"""python pruefen/denken_huerde.py <werte.jsonl> neu:alt ...   Beide Welten zusammen, gepaart je Saat und Welt (Bootstrap, 95 % und 97,5 %)."""
import json
import random
import sys

r = {}
for z in open(sys.argv[1]):
    x = json.loads(z)
    r.setdefault(x["variante"].rstrip("~"), {})[x["saat"], "~" in x["variante"]] = x
MASSE = {"Meilensteine": lambda x: x["meilen"], "Tode/1000": lambda x: x["tode"], "Drache": lambda x: x["sieg"] is not None}
for paar in sys.argv[2:]:
    neu, alt = paar.split(":")
    wo = sorted(r[neu].keys() & r[alt].keys())
    print(f"{neu} gegen {alt} ({len(wo)} Paare)")
    for k, f in MASSE.items():
        d, rng = [f(r[neu][w]) - f(r[alt][w]) for w in wo], random.Random(1)
        b = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(8000))
        print(f"   {k:13s} {sum(f(r[alt][w]) for w in wo) / len(wo):.2f} -> {sum(f(r[neu][w]) for w in wo) / len(wo):.2f}  "
              f"{sum(d) / len(d):+.2f}  95 % [{b[200]:+.2f}, {b[7799]:+.2f}]  97,5 % [{b[100]:+.2f}, {b[7899]:+.2f}]")
