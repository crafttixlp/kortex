"""python messen.py <erste saat> <anzahl> <ausgabe.jsonl> <prüfsätze.jsonl ...>     Hürden: HUERDEN.md"""
import json
import random
import sys

import welt as W
from ohr import Ohr

MENGEN = (100, 300, 1000, 3000)
ERST_HOEREN = 300           # so lange hört er nur zu
SCHUELER = 3000


class Zaehler(Ohr):
    WERBEN = False


class Vorher(Ohr):
    NUR = 0.0               # Fassung vom 30.12.2026, erste Messung


def paare(saetze):
    aus = {}
    for s in saetze:
        aus.setdefault((s["lage"], s["ding"]), []).append(s["satz"])
    return aus


def erlebnisse(p, rng):
    """Erst eine Lage, dann ein Ding dazu, dann irgendein Satz dafür."""
    lagen = sorted({l for l, _ in p})
    while True:
        l = rng.choice(lagen)
        d = rng.choice(sorted(d for m, d in p if m == l))
        yield l, d, rng.choice(p[l, d])


def pruefe_verstehen(ohr, w, saetze):
    """je Satz: Lage erkannt? Ding erkannt? (None: im Satz nicht genannt, oder "apfel", das er nie gehört hat)"""
    return {"lage": [int(ohr.versteht(s["satz"], w.lagen)[0] == w.zeichen[s["lage"]]) for s in saetze],
            "ding": [int(ohr.versteht(s["satz"], w.dinge)[0] == w.zeichen[s["ding"]]) if s["nennt"] and s["ding"] != "apfel" else None for s in saetze]}


def pruefe_sprechen(ohr, w):
    """Sagt zu jeder Verbindung ein Wort fürs Ding und eins für die Lage. Zählt nur, was ein Mensch ohne Hinsehen verstünde."""
    r = {"ding": [], "lage": [], "beides_neu": [], "beides_alt": []}
    for l in W.PAARE:
        for d in W.PAARE[l]:
            if d == "apfel":
                continue
            a, b = W.verstanden(d, ohr.sagt(w.zeichen[d])), W.verstanden(l, ohr.sagt(w.zeichen[l]))
            r["ding"].append(a)
            r["lage"].append(b)
            r["beides_neu" if (l, d) in W.NIE else "beides_alt"].append(a and b)
    return {k: sum(v) / len(v) for k, v in r.items()}


def lerne(ohr, w, p, rng, menge, bis=None, spricht=True):
    strom = erlebnisse(p, rng)
    for i in range(1, menge + 1):
        l, d, satz = next(strom)
        ohr.hoert(satz, w.erlebt(l, d))
        if spricht and i > ERST_HOEREN:                     # nach dem Zuhören versucht er selbst ein Wort und merkt, ob es ankommt
            n = rng.choice((l, d))
            wort = ohr.sagt(w.zeichen[n], probiert=True)
            if wort:
                ohr.merkt(w.zeichen[n], wort, W.verstanden(n, wort))
        if bis and i in bis:
            yield i


def weitergeben(meister, w, saat):
    """Der Schüler hört nur, was der andere Kortex sagt (Ding und Lage, ein bis zwei Wörter), nie den Lehrer. Zeichen und Umstände wie beim Meister."""
    rng, schueler = random.Random(saat), Ohr(saat)
    for i in range(1, SCHUELER + 1):
        l = rng.choice(W.LAGEN)
        d = rng.choice([x for x in W.PAARE[l] if (l, x) not in W.NIE])
        gesagt = [x for x in (meister.sagt(w.zeichen[d], True), meister.sagt(w.zeichen[l], True)) if x]
        rng.shuffle(gesagt)
        schueler.hoert(" ".join(gesagt if rng.random() < .5 else gesagt[:1]), w.erlebt(l, d))
        if i > ERST_HOEREN:                                 # der Meister versteht oder versteht nicht
            n = rng.choice((l, d))
            wort = schueler.sagt(w.zeichen[n], True)
            if wort:
                schueler.merkt(w.zeichen[n], wort, meister.versteht(wort, w.lagen if n in W.LAGEN else w.dinge)[0] == w.zeichen[n] and wort in meister.gehoert)
    return schueler


def lauf(saat, pruef, lehrer=None):
    quellen = {"lehrer": (Ohr, lehrer or W.lehrer_saetze()), "vorher": (Vorher, lehrer or W.lehrer_saetze()), "muster": (Ohr, W.muster_saetze()), "zaehlen": (Zaehler, lehrer or W.lehrer_saetze())}
    for name, (art, saetze) in quellen.items():
        w, ohr, rng = W.Welt(saat), art(saat), random.Random(saat)
        for m in lerne(ohr, w, paare(saetze), rng, max(MENGEN), MENGEN):
            yield {"saat": saat, "wer": name, "menge": m, "woerter": len(ohr.gehoert), "verstehen": pruefe_verstehen(ohr, w, pruef), "sprechen": pruefe_sprechen(ohr, w)}
        if name == "lehrer":
            for g in (2, 3):
                ohr = weitergeben(ohr, w, saat * 10 + g)
                yield {"saat": saat, "wer": f"schueler{g}", "menge": SCHUELER, "woerter": len(ohr.gehoert), "verstehen": pruefe_verstehen(ohr, w, pruef), "sprechen": pruefe_sprechen(ohr, w)}


if __name__ == "__main__":
    pruef = [s for f in sys.argv[4:] for s in W.lade(f)]
    gelernt = {(s["lage"], s["ding"]) for s in W.lehrer_saetze()}
    with open(sys.argv[3], "a") as aus:                     # welche Sätze zu nie gehörten Verbindungen gehören
        aus.write(json.dumps({"neu": [int((s["lage"], s["ding"]) not in gelernt) for s in pruef]}) + "\n")
    with open(sys.argv[3], "a") as aus:
        for s in range(int(sys.argv[1]), int(sys.argv[1]) + int(sys.argv[2])):
            for z in lauf(s, pruef):
                aus.write(json.dumps(z) + "\n")
                aus.flush()
