"""Vergleicht Varianten aus einer Messdatei paarweise: python pruefen/vergleich.py datei.jsonl neu:alt [neu:alt ...]"""
import json
import random
import sys

r = {}
for z in open(sys.argv[1]):
    x = json.loads(z)
    r.setdefault(x["variante"], {})[x["saat"]] = (x["meilen"], x["tode"], x["sieg"] is not None)
for paar in sys.argv[2:]:
    neu, alt = paar.split(":")
    teile = []
    for i, name in enumerate(("Meilensteine", "Tode", "Drache")):
        d = [r[neu][s][i] - r[alt][s][i] for s in r[alt]]
        rng = random.Random(1)
        b = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(4000))
        teile.append(f"{name} {sum(d) / len(d):+.2f} [{b[100]:+.2f}, {b[3899]:+.2f}]")
    print(f"{neu} gegen {alt}: " + " | ".join(teile))
