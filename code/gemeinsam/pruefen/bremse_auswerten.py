"""Wertet bremse_messen.py aus. python pruefen/bremse_auswerten.py <datei.jsonl>"""
import json
import random
import sys
from pathlib import Path

MAL, VORHER = 10000, 16
r = {(x["basis"], x["fassung"], x["saat"]): x for x in map(json.loads, Path(sys.argv[1]).read_text().splitlines())}
saaten = sorted({k[2] for k in r})
fassungen = list(dict.fromkeys(k[1] for k in r))


def spanne(werte, sicher=0.95):
    werte = sorted(werte)
    return werte[int((1 - sicher) / 2 * MAL)], werte[int((1 + sicher) / 2 * MAL) - 1]


def ziehe(f, z):
    if not f.startswith("mehr"):
        return z.choices(saaten, k=len(saaten))
    gruppen = [saaten[i::VORHER] for i in range(VORHER)]       # mehrere Leben teilen sich ein Vorleben
    return [s for g in z.choices(gruppen, k=VORHER) for s in g]


def vergleich(b, f, gegen, was, prozent):
    def d(ss):
        x, y = (sum(was(r[b, q, s]) for s in ss) / len(ss) for q in (f, gegen))
        return 100 * (x / y - 1) if prozent else x - y
    z = random.Random(1)
    w = [d(ziehe(f if f.startswith("mehr") else gegen, z)) for _ in range(MAL)]
    return d(saaten), *spanne(w), *spanne(w, 1 - 0.05 / 14)


def auc(paare):
    """So oft hatte eine tödliche Handlung eine höhere Schätzung als eine überlebte (0,5 = Raten)."""
    paare = sorted(paare)
    rang, i, summe, n1 = 0, 0, 0.0, sum(t for _, t in paare)
    while i < len(paare):
        j = i
        while j < len(paare) and paare[j][0] == paare[i][0]:
            j += 1
        summe += sum(t for _, t in paare[i:j]) * (i + j + 1) / 2
        i = j
    return (summe - n1 * (n1 + 1) / 2) / (n1 * (len(paare) - n1))


for b in dict.fromkeys(k[0] for k in r):
    print(f"\n== {b}, {len(saaten)} Welten\n{'':20s}  Tode/h   gegen ohne [95 %] [streng, 14 Vergleiche]      Stufen  gegen ohne [95 %] [streng]       je Stunde        Handl. geändert hungrig schwach")
    for f in fassungen:
        x = [r[b, f, s] for s in saaten]
        n = len(x)
        t, st = (vergleich(b, f, "ohne", w, p) for w, p in ((lambda x: x["tode"], True), (lambda x: x["stufen"], False)))
        h = sum(a["handlungen"] for a in x)
        print(f"{f:20s} {sum(a['tode'] for a in x) / n / 3:6.2f}  {t[0]:+5.0f} % [{t[1]:+.0f}, {t[2]:+.0f}] [{t[3]:+.0f}, {t[4]:+.0f}]".ljust(68) + f"{sum(a['stufen'] for a in x) / n:5.2f} {st[0]:+.2f} [{st[1]:+.2f}, {st[2]:+.2f}] [{st[3]:+.2f}, {st[4]:+.2f}]  "
              + " ".join(f"{sum(a['je_stunde'][i] for a in x) / n:5.2f}" for i in range(3)) + f"  {h / n:6.0f} {sum(a['geaendert'] for a in x) / n:6.0f} {100 * sum(a['hungrig'] for a in x) / h:5.0f} % {100 * sum(a['schwach'] for a in x) / h:5.0f} %")
    print("Paarweise:")
    for f, g in (("mehr_merken", "mehr"), ("alles_nutzen", "alles"), ("alles_lage", "alles"), ("alles_ziel", "alles"), ("geteilt", "mehr"), ("lage_48", "weglaufen"), ("lage_48", "lage_12"), ("lage_12", "lage_4"), ("vorausschau_ehrlich", "alles"), ("vorausschau", "vorausschau_ehrlich")):
        if (b, f, saaten[0]) in r and (b, g, saaten[0]) in r:
            t, st = vergleich(b, f, g, lambda x: x["tode"], True), vergleich(b, f, g, lambda x: x["stufen"], False)
            print(f"  {f} gegen {g}: Tode {t[0]:+.0f} % [{t[1]:+.0f}, {t[2]:+.0f}], Stufen {st[0]:+.2f} [{st[1]:+.2f}, {st[2]:+.2f}]")
    if "spur" in r.get((b, "ohne", saaten[0]), ()):      # in den abgelegten Ergebnissen fehlt sie, sie ist zu groß
        spur = [y for s in saaten for y in r[b, "ohne", s]["spur"]]
        for name, i in (("eigene Schätzung", 0), ("Lage aus eigenen Erlebnissen", 2)):
            print(f"  Trennt Tod von Überleben, {name}: alle {auc([(y[i], y[3]) for y in spur]):.2f}, nur bei Gefahr {auc([(y[i], y[3]) for y in spur if y[4]]):.2f}")
        tode = [y for y in spur if y[3]]
        m = len(tode)
        print(f"  {m} Tode: diese Ursache tat ihm vorher nie weh {100 * sum(y[5] == 0 for y in tode) / m:.0f} %, 1-4 Mal {100 * sum(1 <= y[5] < 5 for y in tode) / m:.0f} %, öfter {100 * sum(y[5] >= 5 for y in tode) / m:.0f} %;",
              f"selbst über 12 % Gefahr geschätzt {100 * sum(y[0] > 0.12 for y in tode) / m:.0f} %, davon mit einer nach eigener Schätzung klar sichereren Wahl {100 * sum(y[0] > 0.12 and y[1] < y[0] - 0.05 for y in tode) / m:.0f} % aller")
