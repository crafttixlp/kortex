"""Misst das Verstehen.  python pruefen/verstehen_messen.py <saetze.jsonl> <netz.json,finder.json> [variante,...] [fehler]

Punkte je Nachricht = Mittel aus: art richtig, thema richtig, Fakten (F1; beide leer = 1).
Ein Fakt zählt, wenn die Beziehung passt (mag und macht gelten als gleich) und das Wort: gleiche Grundform oder eines steckt im anderen.
"""
import json
import random
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
from chat import deuten                             # noqa: E402
from sprechen.finder import Finder                  # noqa: E402
from sprechen.netz import Netz                      # noqa: E402
from sprechen.verstehen import FALLS_FRAGE, Versteher           # noqa: E402
from sprechen.woerter import Woerter                # noqa: E402

GLEICH = {"macht": "mag"}
ALT = {"lieb": "dank", "spott": "beleidigung", "klage": "klage", "jubel": "freude", "frage": "frage", "": "aussage"}


def bisher(text, frage):
    """Der heutige Chat: Stichwörter, und jede Antwort gilt als Wissen zum gefragten Thema."""
    a = deuten.antwort_auf(text) if frage else None
    return ALT[deuten.lage(text)], [(FALLS_FRAGE[frage], a.lower())] if a else [], frage if a else None


def wort(a, b, w):
    a, b = a.lower(), b.lower()
    kurz, lang = sorted((a, b), key=len)
    return w.grund(a) == w.grund(b) or len(kurz) > 3 and kurz in lang


def f1(ist, soll, w):
    if not ist or not soll:
        return float(not ist and not soll)
    offen, treffer = [list(x) for x in soll], 0
    for f in ist:
        for s in offen:
            if GLEICH.get(f[0], f[0]) == GLEICH.get(s[0], s[0]) and len(f) == len(s) and all(wort(a, b, w) for a, b in zip(f[1:], s[1:])):
                offen.remove(s)
                treffer += 1
                break
    return 2 * treffer / (len(ist) + len(soll))


def spanne(d):
    r, n = random.Random(1), len(d)
    b = sorted(sum(r.choices(d, k=n)) / n for _ in range(4000))
    return f"{sum(d) / n:+.3f} [{b[100]:+.3f}, {b[3899]:+.3f}]"


if __name__ == "__main__":
    saetze = [json.loads(z) for z in open(sys.argv[1], encoding="utf-8")]
    n, _, fi = sys.argv[2].partition(",")
    netz, finder, maß = Netz.lade(n), Finder.lade(fi or None), Woerter()
    alle = {"alles": {}, "ohne muster": {"muster": False}, "ohne netz": {"netz": None}, "mit prüfen": {"pruefen": True}, "ohne finder": {"finder": None}, "nur regeln": {"muster": False, "netz": None, "finder": None}}
    werte = {}
    for name in ["bisher", *(sys.argv[3].split(",") if len(sys.argv) > 3 and sys.argv[3] else alle)]:
        v = None if name == "bisher" else Versteher(**{"netz": netz, "finder": finder, **alle[name]})
        p = []
        for s in saetze:
            if v:
                e = v.verstehe(s["text"], s["frage_davor"])
                art, fakten, thema = e.art, e.fakten, e.thema
            else:
                art, fakten, thema = bisher(s["text"], s["frage_davor"])
            p.append((art == s["art"], thema == s["thema"], f1(fakten, s["fakten"], maß)))
            if len(sys.argv) > 4 and v and p[-1] != (True, True, 1.0):
                print(s["frage_davor"], "|", s["text"], "| soll", s["art"], s["fakten"], s["thema"], "| ist", art, fakten, thema)
        werte[name] = [sum(x) / 3 for x in p]
        falsch = sum(1 for x in p if x[2] == 0)
        print(f"{name:12s} art {sum(x[0] for x in p) / len(p):.3f}  thema {sum(x[1] for x in p) / len(p):.3f}  fakten {sum(x[2] for x in p) / len(p):.3f}"
              f"  zusammen {sum(werte[name]) / len(p):.3f}  Fakten ganz falsch {falsch}")
    for n in werte:
        if n != "alles" and "alles" in werte:
            print(f"alles minus {n:12s} {spanne([a - b for a, b in zip(werte['alles'], werte[n])])}")
