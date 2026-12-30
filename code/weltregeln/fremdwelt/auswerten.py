"""python auswerten.py <werte.jsonl>    Tabelle und Hürden (HUERDEN.md)"""
import json
import random
import sys

r = sorted((json.loads(z) for z in open(sys.argv[1])), key=lambda x: x["saat"])
WER = ("abstimmung", "ohne_konto", "liste", "netz", "tabelle")
AUF = ("griffe", "wesen")
MENGEN = sorted({x["menge"] for x in r})


def reihe(auf, m, k, feld="bits"):
    return [x[k][feld] for x in r if x["aufgabe"] == auf and x["menge"] == m]


def spanne(a, b):
    d, rng = [x - y for x, y in zip(a, b)], random.Random(1)
    s = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(4000))
    return sum(d) / len(d), s[100], s[3899]


mittel = lambda v: sum(v) / len(v)
txt = lambda s: f"{s[0]:+.3f} [{s[1]:+.3f}, {s[2]:+.3f}]"
for auf in AUF:
    print(f"\n{auf}, {len(reihe(auf, MENGEN[0], 'netz'))} Saaten: Überraschung in Bits (kleiner ist besser) / Treffer / Unehrlichkeit")
    for m in MENGEN:
        print(f"  {m:6d}", "  ".join(f"{k} " + "/".join(f"{mittel(reihe(auf, m, k, f)):.3f}" for f in ("bits", "treffer", "ehrlich")) for k in WER))
    if auf == "griffe":
        print("  Treffer nur dort, wo wirklich etwas geschah:")
        for m in MENGEN:
            print(f"  {m:6d}", "  ".join(f"{k} {mittel(reihe(auf, m, k, 'selten')):.3f}" for k in WER))
print()


def huerde(nr, was, faelle):
    print(f"{nr}. {was}: {'gehalten' if all(f[1] for f in faelle) else 'VERFEHLT'}")
    for t, gut in faelle:
        print(f"     {t}{'' if gut else '   <- verfehlt'}")


def besser(auf, m, gegen):
    s = spanne(reihe(auf, m, "abstimmung"), reihe(auf, m, gegen))
    return f"{auf} {m}: Abstimmung minus {gegen} {txt(s)}", s[2] < 0


huerde(1, "Griffe, 1000 Fälle: belegt besser als das Netz", [besser("griffe", 1000, "netz")])
huerde(2, "3000 Fälle: belegt besser als der bisherige Regelfinder", [besser(a, 3000, "liste") for a in AUF])
f = []
for a in AUF:
    for m in MENGEN:
        if m >= 300:
            s = spanne(reihe(a, m, "abstimmung"), reihe(a, m, "netz"))
            f.append((f"{a} {m}: Abstimmung minus netz {txt(s)}", s[0] <= .05))
huerde(3, "Ab 300 Fällen nirgends mehr als 0,05 Bits schlechter als das Netz", f)
huerde(4, "Ab 1000 Fällen ehrlich: gesagte und wirkliche Sicherheit höchstens 0,05 auseinander", [(f"{a} {m}: {mittel(reihe(a, m, 'abstimmung', 'ehrlich')):.3f}", mittel(reihe(a, m, "abstimmung", "ehrlich")) <= .05) for a in AUF for m in MENGEN if m >= 1000])
huerde(5, "Ab 1000 Fällen belegt besser als die Tabelle", [besser(a, m, "tabelle") for a in AUF for m in MENGEN if m >= 1000])
print("Ohne Hürde: Was bringt das Vertrauenskonto?")
for a in AUF:
    for m in MENGEN:
        print(f"     {a} {m}: mit minus ohne {txt(spanne(reihe(a, m, 'abstimmung'), reihe(a, m, 'ohne_konto')))}")
