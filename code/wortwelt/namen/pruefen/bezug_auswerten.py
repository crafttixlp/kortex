"""python bezug_auswerten.py <ordner>: Mittel über die Leben aus <saat>-mit.txt und <saat>-ohne.txt"""
import json, re, statistics as st, sys
from pathlib import Path

m = lambda x: sum(x) / len(x)


def gruppen(d):
    return {"Bitten": d["bitten"], "Folge": d["folge"], "Orte": m([d["ort"], d["neben usw."], d["nur ding"]]), "Wege": m([d["weg"], d["weg nie gehört"]]),
            "Fragen": m(list(d["fragen"].values())), "Garten": m(list(d["garten"].values())), "Zahlen": m(list(d["zahlen"].values()))}


e, einzeln = {}, {}
for f in sorted(Path(sys.argv[1]).glob("*-*.txt")):
    arm = f.stem.split("-")[1]
    for z in f.read_text().splitlines():
        if not (x := re.match(r"(\d+) (.*?) (\{.*\}) \d+s", z)):
            continue
        d, wann = json.loads(x[3]), "vorher" if "vorher" in x[2] else arm
        if "ungewohnt" in d:
            f2 = d["fürwort"]
            w = {"Satzbau (a)": d["ungewohnt"]["alle"], "Fürwort (b)": f2["alle"], "  ein Ding": f2["zwei Sätze, ein Ding"], "  zwei Dinge": m([f2["ein Satz, zwei Dinge"], f2["zwei Sätze, zwei Dinge"]])}
            je = {**{"a " + k: v for k, v in d["ungewohnt"].items()}, **{"b " + k: v for k, v in f2.items()}}
        else:
            w, je = gruppen(d), {"frage " + k: v for k, v in d["fragen"].items()} | {k: v for k, v in d.items() if isinstance(v, float)}
        for ziel, was in ((e, w), (einzeln, je)):
            for k, v in was.items():
                ziel.setdefault(k, {}).setdefault(wann, {})[x[1]] = v
for tafel in (e, einzeln) if "alles" in sys.argv else (e,):
    print(f"{'':28}  vorher    ohne     mit   mit-ohne (Standardfehler)  mit-vorher")
    for k, d in tafel.items():
        s = sorted(set(d.get("mit", {})) & set(d.get("ohne", {})) & set(d.get("vorher", {})))
        if not s:
            continue
        diff = [100 * (d["mit"][x] - d["ohne"][x]) for x in s]
        v, o, mi = (100 * m([d[a][x] for x in s]) for a in ("vorher", "ohne", "mit"))
        print(f"{k:28} {v:7.1f} {o:7.1f} {mi:7.1f} {mi - o:8.1f} ({st.stdev(diff) / len(diff) ** .5 if len(diff) > 1 else 0:.1f}) {mi - v:18.1f}   n={len(s)}")
