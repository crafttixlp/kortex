"""python auswerten.py <werte.jsonl>    Tabelle und Hürden (HUERDEN.md)"""
import json
import random
import sys

r = sorted((json.loads(z) for z in open(sys.argv[1])), key=lambda x: x["wer"])
GEGEN = {"griffe": ("abstimmung", "liste", "netz", "tabelle", "tabelle_nah", "nichts"), "wesen": ("abstimmung", "liste", "netz", "tabelle", "weiter", "nichts")}
MENGEN = (1000, 3000, "alle")


def reihe(auf, m, k, feld="bits"):
    return [x[k][feld] for x in r if x["aufgabe"] == auf and x["menge"] == m]


def spanne(a, b):
    d, rng = [x - y for x, y in zip(a, b)], random.Random(1)
    s = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(4000))
    return sum(d) / len(d), s[100], s[3899]


mittel = lambda v: sum(v) / len(v)
txt = lambda s: f"{s[0]:+.3f} [{s[1]:+.3f}, {s[2]:+.3f}]"
for auf, wer in GEGEN.items():
    felder = ("bits", "ehrlich", "f1", "gefunden", "stimmt", "stimmt_hochgerechnet") if auf == "griffe" else ("bits", "ehrlich", "treffer")
    print(f"\n{auf}, geprüft an {len(reihe(auf, 'alle', 'netz'))} Kortexen: " + " / ".join(felder))
    for m in MENGEN:
        print(f"  {m} (im Mittel {mittel([x['faelle'] for x in r if x['aufgabe'] == auf and x['menge'] == m]):.0f} Fälle)")
        for k in wer:
            print(f"    {k:12s}", " / ".join(f"{mittel(reihe(auf, m, k, f)):.3f}" for f in felder))
print()


def huerde(nr, was, faelle):
    print(f"{nr}. {was}: {'gehalten' if all(g for _, g in faelle) else 'VERFEHLT'}")
    for t, g in faelle:
        print(f"     {t}{'' if g else '   <- verfehlt'}")


def besser(auf, wer, gegen):
    s = spanne(reihe(auf, "alle", wer), reihe(auf, "alle", gegen))
    return f"{auf}: {wer} minus {gegen} {txt(s)}", s[2] < 0


huerde(1, "Griffe: Regeln belegt besser als beide Tabellen", [besser("griffe", "abstimmung", t) for t in ("tabelle", "tabelle_nah")])
s = spanne(reihe("griffe", "alle", "abstimmung"), reihe("griffe", "alle", "netz"))
huerde(2, "Griffe: Regeln höchstens 0,02 Bits schlechter als das Netz", [(f"abstimmung minus netz {txt(s)}", s[0] <= .02)])
huerde(3, "Wesen: Netz belegt besser als Tabelle und 'macht weiter'", [besser("wesen", "netz", t) for t in ("tabelle", "weiter")])
huerde(4, "Ehrlich: gesagte und wirkliche Sicherheit höchstens 0,05 auseinander", [(f"{a} {k}: {x:.3f}", x <= .05) for a, k in (("griffe", "abstimmung"), ("wesen", "netz")) for x in [mittel(reihe(a, "alle", k, "ehrlich"))]])
x = mittel(reihe("griffe", "alle", "abstimmung", "stimmt_hochgerechnet"))
huerde(5, "Griffe: von seinen Ansagen trifft, hochgerechnet auf alle sichtbaren Zellen, mindestens jede fünfte zu", [(f"abstimmung {x:.3f}", x >= .2)])
print("Ohne Hürde:", besser("wesen", "netz", "abstimmung")[0])
