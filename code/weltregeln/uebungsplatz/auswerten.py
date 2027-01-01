"""python auswerten.py <werte.jsonl>    Tabelle und Hürden (HUERDEN.md)"""
import json
import random
import sys

import folgen as F

r = [json.loads(z) for z in open(sys.argv[1])]
WER = ("regeln", "netz", "liste", "tabelle", "tabelle_startprompt", "nichts")


def spanne(X, a, b):
    """mittlerer Unterschied je Fall, Bootstrap über ganze Räume"""
    raeume = {}
    for x in X:
        s = raeume.setdefault((x["wer"], x["raum"]), [0.0, 0])
        s[0] += x[a][0] - x[b][0]
        s[1] += 1
    R, rng, zuege = list(raeume.values()), random.Random(1), []
    for _ in range(4000):
        w = rng.choices(R, k=len(R))
        zuege.append(sum(s for s, _ in w) / sum(n for _, n in w))
    zuege.sort()
    return sum(s for s, _ in R) / sum(n for _, n in R), zuege[100], zuege[3899]


txt = lambda s: f"{s[0]:+.3f} [{s[1]:+.3f}, {s[2]:+.3f}]"
warnt = lambda x, n: x[n][1] in F.WELT
STOFF = {s: [x for x in r if s in x["stoff"]] for s in F.STOFFE}
print(f"{len(r)} Fälle, {len({(x['wer'], x['raum']) for x in r})} Räume, {sum(x['dann'] != 'bleibt' for x in r)} Folgen")
for s, X in STOFF.items():
    e = [x for x in X if x["dann"] != "bleibt"]
    print(f"\n{s}: {len(X)} Fälle, {len(e)} Folgen, davon {sum(x['verdeckt'] for x in e)} aus dem Verdeckten.  Bits / richtig erkannte Folgen, sichtbare / verdeckte")
    for n in WER:
        q = [sum(x[n][1] == x["dann"] for x in e if x["verdeckt"] == v) / max(1, sum(x["verdeckt"] == v for x in e)) for v in (False, True)]
        print(f"    {n:20s} {sum(x[n][0] for x in X) / max(1, len(X)):.3f} / {q[0]:.2f} / {q[1]:.2f}")
print("\nWarnungen (sagt Sand, Kies, Wasser oder Lava an):")
stimmt = {}
for n in WER:
    w = [x for x in r if warnt(x, n)]
    stimmt[n] = sum(x[n][1] == x["dann"] for x in w) / max(1, len(w))
    h = [x for x in r if x["harmlos"]]
    print(f"    {n:20s} {len(w):4d}, davon richtig {stimmt[n]:.2f}; in harmlosen Räumen {sum(warnt(x, n) for x in h)} von {len(h)} Fällen")
print()


def huerde(nr, was, faelle):
    print(f"{nr}. {was}: {'gehalten' if all(g for _, g in faelle) else 'VERFEHLT'}")
    for t, g in faelle:
        print(f"     {t}{'' if g else '   <- verfehlt'}")


f = []
for s, X in STOFF.items():
    for t in ("tabelle", "tabelle_startprompt"):
        d = spanne(X, "regeln", t) if X else (0, 0, 0)
        f.append((f"{s}: regeln minus {t} {txt(d)}", d[2] < 0))
huerde(1, "Sand, Wasser und Lava einzeln: Regeln belegt besser als Zählen", f)
huerde(2, "Mindestens jede zweite Warnung stimmt", [(f"regeln {stimmt['regeln']:.2f}", stimmt["regeln"] >= .5)])
h = [x for x in r if x["harmlos"]]
a = sum(warnt(x, "regeln") for x in h) / max(1, len(h))
huerde(3, "In harmlosen Räumen Warnung bei höchstens 1 % der Fälle", [(f"regeln {a:.3f} von {len(h)}", a <= .01 and len(h) > 0)])
print("Ohne Hürde, Netz minus Regeln:", "; ".join(f"{s} {txt(spanne(X, 'netz', 'regeln'))}" for s, X in STOFF.items() if X))
