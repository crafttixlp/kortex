"""Versuch: Bringt Träumen etwas? Gleich viele echte Handlungen mit und ohne.

python pruefen/traum_messen.py <erste saat> <anzahl> <variante,...> <ausgabe.jsonl>
Varianten: ohne, ganz, varianten, wiederholen, ruhe (siehe kortex/traum.py). "~" am Ende: unscharfe Übungswelt.
Unterbrochen? Derselbe Befehl macht weiter. Verglichen wird immer mit "ohne" in derselben Welt.
"""
import json
import random
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from uebungswelt import Welt                    # noqa: E402

SCHRITTE, SIEG = 5000, "besiegt:ender_dragon"
MASSE = {"Meilensteine": "meilen", "Tode je Leben": "tode_n", "Tode je 1000": "tode", "Drache": "drache"}


def lebe(a):
    saat, name = a
    anfang = time.process_time()
    welt = Welt(saat, unscharf=name.endswith("~"))
    art = name.removesuffix("~")
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(traum="" if art == "ohne" else art))
    zeit = [0.0]
    if g.traum:
        echt = g.traum.traeume

        def gemessen(k):
            t = time.process_time()
            echt(k)
            zeit[0] += time.process_time() - t
        g.traum.traeume = gemessen
    g.wahrnehmen(welt.wahrnehmung())
    n = 0
    for n in range(1, SCHRITTE + 1):
        h, verb, arg = g.entscheide()
        erg, ereignisse = welt.handle(verb, next(iter(arg.values()), None))
        g.erlebe(h, erg, welt.wahrnehmung(), ereignisse)
        if SIEG in welt.erreicht:
            break
    t = g.traum
    return {"saat": saat, "variante": name, "meilen": sum(m in welt.erreicht for m in MEILEN), "drache": int(SIEG in welt.erreicht),
            "schritte": n, "tode_n": welt.tode, "tode": 1000 * welt.tode / n, "sek": time.process_time() - anfang, "traum_sek": zeit[0],
            "naechte": t.naechte if t else 0, "ablaeufe": t.ablaeufe if t else 0, "verworfen": t.verworfen if t else 0,
            "vorsaetze": {h: [v.voraus, round(v.schaden_ohne, 2), round(v.schaden_mit, 2)] for h, v in t.vorsaetze.items()} if t else {}}


def bericht(zeilen):
    for welt in ("~", ""):
        r = {}
        for x in zeilen:
            if x["variante"].endswith("~") == bool(welt):
                r.setdefault(x["variante"], {})[x["saat"]] = x
        if not r:
            continue
        print("Unscharfe Welt" if welt else "Scharfe Welt")
        for v, xs in r.items():
            m = {k: sum(x[f] for x in xs.values()) / len(xs) for k, f in MASSE.items()}
            print(f"  {v:14s} n={len(xs)} " + "  ".join(f"{k} {w:.2f}" for k, w in m.items())
                  + "  Sekunden {:.0f}, davon Traum {:.1f}, Nächte {:.1f}, Abläufe {:.0f}, verworfen {:.1f}".format(
                      *(sum(x[k] for x in xs.values()) / len(xs) for k in ("sek", "traum_sek", "naechte", "ablaeufe", "verworfen"))))
            if v != "ohne" + welt:
                paare = [(x, r["ohne" + welt][s]) for s, x in xs.items() if s in r["ohne" + welt]]
                print("    gegen ohne: " + " | ".join("{} {:+.2f} [{:+.2f}, {:+.2f}]".format(
                    k, *spanne([a[f] - b[f] for a, b in paare], random.Random(1))) for k, f in MASSE.items()))


if __name__ == "__main__":
    ab, n, varianten, datei = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","), Path(sys.argv[4])
    alt = [json.loads(z) for z in datei.read_text().splitlines()] if datei.exists() else []
    fertig = {(x["saat"], x["variante"]) for x in alt}
    offen = [(s, v) for s in range(ab, ab + n) for v in varianten if (s, v) not in fertig]
    with Pool() as p, open(datei, "a") as f:
        for x in p.imap_unordered(lebe, offen):
            alt.append(x)
            f.write(json.dumps(x) + "\n")
            f.flush()
    bericht(sorted(alt, key=lambda x: (x["variante"], x["saat"])))
