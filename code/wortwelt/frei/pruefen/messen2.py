"""Messung der zweiten Stufe. python messen2.py ziel.jsonl  (setzt nach Abbruch fort); python messen2.py ziel.jsonl zeig"""
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import leben2

SCHRITTE, ERSTE = 12000, 150400
FASSUNGEN = {"voll": ({"geheim": True, "je_einfach": 160}, 24), "stufe1": ({"frei": False, "nein": False, "reden": "", "je_einfach": 160}, 24)}


def eins(a):
    name, saat = a
    return {"fassung": name, **leben2.lauf((saat, SCHRITTE, FASSUNGEN[name][0]))}


def spanne(xs):
    r = random.Random(1)
    ms = sorted(sum(r.choices(xs, k=len(xs))) / len(xs) for _ in range(4000))
    return f"{sum(xs) / len(xs):.3f} [{ms[100]:.3f}, {ms[3899]:.3f}]"


def zeig(ziel):
    d = {}
    for z in ziel.read_text().splitlines():
        r = json.loads(z)
        r.update({"alt: " + k: v for k, v in r["alt"].items()})
        if r["reden"]:
            r["redet am ende"] = r["reden"][-1]
        d.setdefault(r["fassung"], {})[r["saat"]] = r
    for f, rs in d.items():
        print(f"\n{f} ({len(rs)} Leben)")
        for k in next(iter(rs.values())):
            if all(isinstance(r.get(k), float) for r in rs.values()):
                print(f"  {k}: {spanne([r[k] for r in rs.values()])}")

    def paar(text, a, b, f):
        gem = sorted(set(d.get(a, {})) & set(d.get(b, {})))
        if gem:
            print(f"{text}: {spanne([f(d[a][s], d[b][s]) for s in gem])}")
    print()
    paar("S1 Worte minus geraten", "voll", "voll", lambda a, b: a["bekommt, was es will"] - b["mit geratenen worten"])
    paar("S2 halb so oft (hörend/2 minus taub)", "voll", "taub", lambda a, b: a["redet am ende"] / 2 - b["redet am ende"])
    paar("N1 befolgt minus 'nicht' getauscht", "voll", "voll", lambda a, b: a["verbot befolgt"] - b["verbot, nicht getauscht"])
    paar("F voll minus alte formen", "voll", "alte formen", lambda a, b: a["geheime sätze"] - b["geheime sätze"])
    paar("A voll minus stufe1", "voll", "stufe1", lambda a, b: a["alt"]["neu"] - b["alt"]["neu"])


if __name__ == "__main__":
    ziel = Path(sys.argv[1])
    if len(sys.argv) < 3:
        da = {(r["fassung"], r["saat"]) for r in map(json.loads, ziel.read_text().splitlines())} if ziel.exists() else set()
        offen = [(f, ERSTE + i) for i in range(24) for f, (_, n) in FASSUNGEN.items() if i < n and (f, ERSTE + i) not in da]
        with ProcessPoolExecutor(4) as p, ziel.open("a") as aus:
            for x in as_completed([p.submit(eins, a) for a in offen]):
                aus.write(json.dumps(x.result(), ensure_ascii=False) + "\n")
                aus.flush()
    zeig(ziel)
