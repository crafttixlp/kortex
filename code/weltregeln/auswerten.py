"""python auswerten.py <werte.jsonl>    rechnet Tabelle und Hürden (HUERDEN.md) nach"""
import json
import random
import sys

r = [json.loads(z) for z in open(sys.argv[1])]
FELD = {"bloecke": "f1", "trueb": "f1", "wesen": "treffer"}


def reihe(auf, m, k, feld=None):
    return [x[k][feld or FELD[auf]] for x in sorted(r, key=lambda x: x["saat"]) if x["aufgabe"] == auf and x["menge"] == m]


def spanne(a, b):
    d, rng = [x - y for x, y in zip(a, b)], random.Random(1)
    s = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(4000))
    return sum(d) / len(d), s[100], s[3899]


def mengen(auf):
    return sorted({x["menge"] for x in r if x["aufgabe"] == auf})


mittel = lambda v: sum(v) / len(v)
z = lambda s: f"{s[0]:+.3f} [{s[1]:+.3f}, {s[2]:+.3f}]"
for auf in FELD:
    print(f"\n{auf}: {len(reihe(auf, mengen(auf)[0], 'netz'))} Saaten, Mittel")
    for m in mengen(auf):
        print(f"  {m:5d}", "  ".join(f"{k} {mittel(reihe(auf, m, k)):.3f}" for k in ("regeln", "netz", "mischung", "tabelle") + (("steht",) if auf == "wesen" else ())),
              *(["  Fehler nach 20 Schritten im Kopf:", *(f"{k} {mittel(reihe(auf, m, k, 'kopf20')):.3f}" for k in ("regeln", "netz", "mischung", "tabelle"))] if auf != "wesen" else [f"  möglich {mittel([x['moeglich'] for x in r if x['aufgabe'] == auf]):.3f}"]))
print()
h = {}
for nr, auf in (("1", "bloecke"), ("2", "trueb")):
    a, b = spanne(reihe(auf, 10, "regeln"), reihe(auf, 10, "netz")), spanne(reihe(auf, 10, "netz", "kopf20"), reihe(auf, 10, "regeln", "kopf20"))
    h[nr] = a[1] > 0 and b[1] > 0
    print(f"{nr}. {auf}, 10 Erlebnisse, Regeln minus Netz: F1 {z(a)}, weniger Fehler im Kopf {z(b)}: {'gehalten' if h[nr] else 'VERFEHLT'}")
a = spanne(reihe("wesen", 1000, "netz"), reihe("wesen", 1000, "regeln"))
print(f"3. wesen, 1000 Fälle, Netz minus Regeln: {z(a)}: {'gehalten' if a[1] > 0 else 'VERFEHLT'}")
gut = True
for auf in FELD:
    for m in mengen(auf):
        n, g = reihe(auf, m, "netz"), reihe(auf, m, "regeln")
        s = spanne(reihe(auf, m, "mischung"), n if mittel(n) > mittel(g) else g)
        if s[0] < -.02:
            gut = False
            print(f"   Mischung bei {auf} {m}: {z(s)} gegen das jeweils Bessere")
print(f"4. Mischung nirgends mehr als 0,02 schlechter als das jeweils Bessere: {'gehalten' if gut else 'VERFEHLT'}")
gut = all(spanne(reihe(a, m, "mischung"), reihe(a, m, "tabelle"))[1] > 0 for a in FELD for m in mengen(a) if m >= (10 if a != "wesen" else 300))
print(f"5. Mischung ab 10 Erlebnissen (Wesen ab 300) belegt besser als die Tabelle: {'gehalten' if gut else 'VERFEHLT'}")
