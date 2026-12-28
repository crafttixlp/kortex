"""python3 versuch.py abstimmen | pruefen"""
import json, sys, itertools
from multiprocessing import Pool
from statistics import mean, stdev
from neugier import Neugier, VERFAHREN, STANDARD
from welt import Welt, Gedaechtnis, wege, pfad

MARKEN = (500, 1500, 4000)


def wissen(welt, n):
    """Anteil richtig vorhergesagter Regeln ueber ALLE lernbaren Blockarten, auch nie besuchte."""
    a = [mean(n.vorhersage(art, i) == g for i, g in enumerate(r))
         for art, r in welt.regel.items() if welt.sorte[art] == "lernbar"]
    return mean(a)


def lauf(verfahren, seed, mischung="gemischt", werte={}, marken=MARKEN):
    w = Welt(seed, mischung)
    n = Neugier(verfahren, seed=seed, **werte)
    ged = Gedaechtnis(w.groesse)
    t, naechste, erg = 0, 0, []
    zeit = dict(lernbar=0, trivial=0, rauschen=0, flimmern=0)

    def tick():
        nonlocal t, naechste
        t += 1
        if naechste < len(marken) and t == marken[naechste]:
            erg.append(wissen(w, n))
            naechste += 1

    ged.schaue(w)
    while naechste < len(marken):
        ziele, rand, davor = wege(w, ged)
        liste = list(ziele)
        wahl = n.waehle([(ged.bloecke[p], ziele[p][0]) for p in liste], rand[0] if rand else None)
        if wahl is None:
            tick()
            continue
        if wahl == "neugebiet":
            for q in pfad(davor, rand[1]):
                w.pos = q
                ged.schaue(w)
                tick()
            continue
        p = liste[wahl]
        for q in pfad(davor, ziele[p][1]):
            w.pos = q
            ged.schaue(w)
            tick()
        art, zustand, g = w.benutze(p)
        n.beobachte(art, zustand, g)
        zeit[w.sorte[art]] += 1
        tick()
    return erg, zeit


def _job(a):
    return lauf(*a)


def abstimmen(pool):
    seeds = range(10000, 10016)
    beste = {}
    for v in VERFAHREN:
        gitter = dict(weg=(4.0, 12.0, 40.0), gebiet=(0.1, 0.6))
        if v not in ("zufall",):
            gitter["rate"] = (0.03, 0.1, 0.3)
        if v == "neu_lernbar_probe":
            gitter["vertrauen"] = (1.0, 4.0)
        if v == "zufall":
            gitter = dict(gebiet=(0.05, 0.3, 0.8))
        ergebnisse = []
        for kombi in itertools.product(*gitter.values()):
            werte = dict(zip(gitter, kombi))
            r = pool.map(_job, [(v, s, "gemischt", werte) for s in seeds])
            ergebnisse.append((mean(mean(e) for e, _ in r), werte))
        ergebnisse.sort(key=lambda x: -x[0])
        beste[v] = ergebnisse[0][1]
        print(v, round(ergebnisse[0][0], 3), beste[v], flush=True)
    json.dump(beste, open("abgestimmt.json", "w"), indent=1)


def pruefen(pool, anzahl=100):
    beste = json.load(open("abgestimmt.json"))
    for mischung in ("gemischt", "ohne_flimmern", "karg"):
        print(f"\n== Welt '{mischung}', {anzahl} neue Welten. Wissen nach {MARKEN} Schritten (+- 95 %) | Benutzungen: lernbar/trivial/rauschen/flimmern")
        alle = {}
        for v in VERFAHREN:
            r = pool.map(_job, [(v, s, mischung, beste[v]) for s in range(anzahl)])
            alle[v] = [e for e, _ in r]
            zelle = []
            for i in range(len(MARKEN)):
                x = [e[i] for e in alle[v]]
                zelle.append(f"{mean(x):.2f}+-{1.96 * stdev(x) / anzahl ** .5:.2f}")
            summe = sum(sum(z.values()) for _, z in r)
            anteile = "/".join(f"{100 * sum(z[k] for _, z in r) / summe:.0f}%" for k in ("lernbar", "trivial", "rauschen", "flimmern"))
            print(f"{v:20s} {'  '.join(zelle)} | {anteile}", flush=True)
        for v in VERFAHREN[1:]:
            zelle = []
            for i in range(len(MARKEN)):
                d = [a[i] - b[i] for a, b in zip(alle[v], alle["zufall"])]
                zelle.append(f"{mean(d):+.3f}+-{1.96 * stdev(d) / anzahl ** .5:.3f}")
            print(f"  {v} minus zufall (gleiche Welten): {'  '.join(zelle)}")


if __name__ == "__main__":
    with Pool() as pool:
        {"abstimmen": abstimmen, "pruefen": pruefen}[sys.argv[1]](pool)
