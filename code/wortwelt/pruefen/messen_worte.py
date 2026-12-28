"""python pruefen/messen_worte.py AB BIS SCHRITTE ZIEL.jsonl [prozesse]   danach: ... auswerten ZIEL.jsonl"""
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed

import leben

ARTEN = {"kortex": {}, "erfunden": {"erfunden": True}, "sack": {}, "stur": {}, "ohne vormachen": {"vormachen": 0.0}}


def lauf(a):
    saat, art, schritte = a
    g, z = leben.neu(saat, art, **ARTEN[art])
    kurve = []
    for _ in range(9):
        leben.lebe(g, z, schritte // 9)
        q = g.worte.gelobt[-50:]
        kurve.append(round(sum(q) / max(1, len(q)), 3))
    e = leben.pruefe(g, z, saat, 40, ("", "zufall", "vertauscht") if art == "kortex" else ("",))
    return {"saat": saat, "art": art, "kurve": kurve, "gebeten": z.gebeten, "gehoert": g.worte.gehoert, **e}


def spanne(x, r=random.Random(0)):
    n = len(x)
    m = sorted(sum(r.choices(x, k=n)) / n for _ in range(4000))
    return f"{sum(x) / n:+.3f} [{m[100]:+.3f}, {m[3899]:+.3f}]"


def auswerten(pfad):
    d = {}
    for z in map(json.loads, open(pfad)):
        d.setdefault(z["art"], {})[z["saat"]] = z
    k = d["kortex"]
    print(len(k), "Leben; je Leben gebeten", sum(z["gebeten"] for z in k.values()) / len(k), "Sätze gehört", sum(z["gehoert"] for z in k.values()) / len(k))
    for art, zs in d.items():
        print(art, len(zs), "| gelobt im Lauf des Lebens", [round(sum(z["kurve"][i] for z in zs.values()) / len(zs), 2) for i in range(9)])
        for p in sorted(p for p in next(iter(zs.values())) if p.startswith(("neu", "reihe", "fasst"))):
            print("   ", p, spanne([z[p] for z in zs.values()]))
    for name, x in (("neu: gegen zufall", [z["neu"] - z["neu/zufall"] for z in k.values()]),
                    ("neues wort: gegen zufall", [z["neues wort"] - z["neues wort/zufall"] for z in k.values()]),
                    ("heißes gegen anderes angefasst", [z["fasst heißes an"] - z["fasst anderes an"] for z in k.values()]),
                    *((f"{p}: gegen {a}", [k[s][p] - d[a][s][p] for s in k if s in d[a]]) for p in ("neu", "reihenfolge") for a in d if a != "kortex")):
        print("Unterschied", name, spanne(x))


if __name__ == "__main__":
    if sys.argv[1] == "auswerten":
        auswerten(sys.argv[2])
    else:
        ab, bis, schritte, ziel = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        with ProcessPoolExecutor(int(sys.argv[5]) if len(sys.argv) > 5 else 4) as p, open(ziel, "a") as f:
            for x in as_completed([p.submit(lauf, (s, a, schritte)) for s in range(ab, bis) for a in (sys.argv[6].split(",") if len(sys.argv) > 6 else ARTEN)]):
                f.write(json.dumps(x.result(), ensure_ascii=False) + "\n")
                f.flush()
