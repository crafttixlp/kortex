"""Satzregeln: python pruefen/regeln_messen.py <saetze.jsonl> <erfunden.jsonl> [zeige]"""
import json
import sys
from collections import Counter
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
from sprechen.regelfinder import aenderung                    # noqa: E402
from sprechen.regeln import HIER, Regeln, lies, satz, stuecke  # noqa: E402
from verstehen_messen import spanne                           # noqa: E402

lade = lambda p: [json.loads(z) for z in open(p, encoding="utf-8")]     # noqa: E731
m = lambda x: sum(x) / max(len(x), 1)                                   # noqa: E731
R, fibel, zeige = Regeln.lade(), lies(HIER / "fibel.jsonl"), len(sys.argv) > 3
bekannt = {x for p in fibel.values() for v, z in p for x in v + z}
haeufig = {a: Counter(c for v, z in fibel[a] if len(v) == len(z) for x, y in zip(v[1:2], z[1:2]) if (c := aenderung(x, y)) and x != y).most_common(1)[0][0] for a in ("du", "viele")}
gruppen = {}
for d in lade(sys.argv[1]):
    d["neu"] = d["art"] != "viele" or stuecke(d["von"])[1] not in bekannt
    gruppen.setdefault(d["art"], []).append(d)
gruppen["erfunden"] = [{**d, "neu": stuecke(d["von"])[1] not in bekannt} for d in lade(sys.argv[2])]
for name, ds in gruppen.items():
    ds = [d for d in ds if d["neu"]]
    traut, gut, stur, alle = [], [], [], []
    for d in ds:
        von, soll = stuecke(d["von"]), [stuecke(z) for z in (d["zu"] if isinstance(d["zu"], list) else [d["zu"]])]
        zu, _ = R.sage(d["art"], von)
        traut.append(float(bool(zu)))
        if name in ("viele", "erfunden"):
            a = haeufig[d["art"]]
            stur.append(float([soll[0][0], von[1][:len(von[1]) - len(a[2])] + a[3] if von[1].endswith(a[2]) else von[1] + a[3]] in soll))
            alle.append(float(zu in soll))
        if zu:
            gut.append(float(zu in soll))
            if zeige and zu not in soll:
                print("  ", d["von"], "=>", satz(zu), "| soll", d["zu"])
    print(f"{name}: {len(ds)}, getraut {m(traut):.2f}, davon richtig {m(gut):.3f}" + (f", stur {m(stur):.3f}, Unterschied über alle {spanne([a - b for a, b in zip(alle, stur)])}" if stur else ""))
weg = n = 0
for d in gruppen["erfunden"]:
    von, falsch, recht = stuecke(d["von"]), ["du", stuecke(d["von"])[1] + "ralt"], stuecke(d["zu"][0])
    probe = von + ["gern", "im", "garten"]
    R.lerne("du", von, falsch)
    if (R.sage("du", probe)[0] or ["", ""])[1] != falsch[1]:
        continue
    n += 1
    R.lerne("du", von, recht)
    weg += (R.sage("du", probe)[0] or ["", ""])[1] == recht[1]
print(f"verlernt nach einer Berichtigung {weg}/{n}")
