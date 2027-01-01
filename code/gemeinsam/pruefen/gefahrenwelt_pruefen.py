"""Prüft die Gefahrenwelt einmal gegen Serverleben, die beim Einstellen nicht dabei waren (Hürde in HUERDEN.md).

python pruefen/gefahrenwelt_pruefen.py kraft  <server-stand> [leben.json ...]                     wie oft bestünde eine vollkommene Welt?
python pruefen/gefahrenwelt_pruefen.py pruefe <server-stand> <erste saat> <anzahl> <ausgabe.json>

Geprüft wird an den 30 Leben aus `wissen` (R11), die Grundwissen aus zwölf Leben hatten. In der Welt stammt es aus zwölf Leben dort.
"""
import json
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from server_profil import MIT, dateien, lies, tagebuch, todesmeldungen, zaehle, zusammen     # noqa: E402

UMWELT = "sturz", "ertrinken", "feuer"


def mit_grundwissen(ordner):
    return [p for a, an in MIT["wissen"].items() for p in sorted(Path(ordner, "wissen", a).glob("Kortex*.db")) if (p.stem[6:] or "1") in an]


def _eins(p):
    return zaehle(tagebuch(p, grundwissen=True), todesmeldungen(p.parent / "konsole.log")[p.stem])


def haeufig(leben, k):
    return [x for x, _ in sum((Counter(x.get(k, {})) for x in leben), Counter()).most_common()]


def werte(leben, faehig, ursachen):
    n = sum(x["summe"]["handlungen"] for x in leben)

    def summe(k, name):
        return sum(x.get(k, {}).get(name, 0) for x in leben)

    def tod(*u):
        return round(1000 * sum(summe("tod_ursache", x) for x in u) / n, 2)
    return {"tode_je_1000": round(1000 * summe("summe", "tode") / n, 2), "stufen": round(sum(x["stufen"] for x in leben) / len(leben), 2), "umwelt_je_1000": tod(*UMWELT),
            "anteil graben": round(100 * summe("getan", "graben") / n, 1), **{f"gelingt {f}": round(100 * summe("gelang", f) / max(1, summe("getan", f)), 1) for f in faehig},
            **{f"tod {k}": tod(k) for k in ursachen}}


NIVEAU = 0.99       # Spanne je Maß; bei 13 Maßen bestünde mit 95 % selbst eine vollkommene Welt nur in 63 % der Fälle


def urteile(welt, leben, mal=2000, niveau=None):
    """-> ([(maß, Welt, Server, unten, oben)], {punkt: (streng, mit Zufall)}). Die Spanne gilt für den Server; der Zufall der Welt ist mit eingerechnet."""
    rand = (1 - (niveau or NIVEAU)) / 2
    faehig, ursachen = haeufig(leben, "getan")[:5], [u for u in haeufig(leben, "tod_ursache") if u not in ("unbekannt", "sonst")][:4]
    w, b, r = werte(welt, faehig, ursachen), werte(leben, faehig, ursachen), random.Random(1)
    proben = [(werte(r.choices(leben, k=len(leben)), faehig, ursachen), werte(r.choices(welt, k=len(welt)), faehig, ursachen)) for _ in range(mal)]
    spanne = {k: (x := sorted(p[k] - q[k] + w[k] for p, q in proben)) and (round(x[int(rand * mal)], 2), round(x[int((1 - rand) * mal) - 1], 2)) for k in b}

    def drin(k):
        return spanne[k][0] <= w[k] <= spanne[k][1]

    def nah(k, d):
        return abs(w[k] - b[k]) <= d
    folge = haeufig(welt, "tod_ursache")[:3] == haeufig(leben, "tod_ursache")[:3]
    streng = {"1 Tode": nah("tode_je_1000", 0.25 * b["tode_je_1000"]), "2 Ursachen": folge, "3 Erfolgsquoten": all(nah(f"gelingt {f}", 10) for f in faehig),
              "4 Stufen": nah("stufen", 0.5), "5 Umwelt": nah("umwelt_je_1000", 0.5), "6 Graben": nah("anteil graben", 5)}
    zufall = {"1 Tode": drin("tode_je_1000"), "2 Ursachen": all(drin(f"tod {u}") for u in ursachen), "3 Erfolgsquoten": all(nah(f"gelingt {f}", 10) or drin(f"gelingt {f}") for f in faehig),
              "4 Stufen": drin("stufen"), "5 Umwelt": drin("umwelt_je_1000"), "6 Graben": drin("anteil graben")}
    return [(k, w[k], b[k], *spanne[k]) for k in b], {k: (streng[k], streng[k] or zufall[k]) for k in streng}


def _probe(auftrag):
    leben, welt, saat, niveau = auftrag
    z = random.Random(saat)
    return urteile(z.choices(welt, k=64), z.choices(leben, k=30), 400, niveau)[1]


def kraft(alle, welten):
    """Wie oft bestünde eine vollkommene Welt (dieselben Leben), wie oft eine andere?"""
    with Pool() as p:
        for niveau in (0.95, 0.98, 0.99):
            for name, welt in {"vollkommen": alle, **welten}.items():
                o = p.map(_probe, [(alle, welt, i, niveau) for i in range(200)])
                print(niveau, name, {k: tuple(round(sum(x[k][j] for x in o) / 2) for j in (0, 1)) for k in o[0]},
                      "alle: streng %.0f %%, mit Zufall %.0f %%" % tuple(sum(all(v[j] for v in x.values()) for x in o) / 2 for j in (0, 1)))


if __name__ == "__main__":
    if sys.argv[1] == "kraft":
        kraft(lies(dateien(sys.argv[2])), {Path(f).stem: json.loads(Path(f).read_text()) for f in sys.argv[3:]})
        sys.exit()
    from gefahrenwelt_messen import mit_wissen
    ab, n = int(sys.argv[3]), int(sys.argv[4])
    with Pool() as p:
        server = p.map(_eins, mit_grundwissen(sys.argv[2]), chunksize=1)
    welt = mit_wissen(range(ab, ab + n))
    zeilen, punkte = urteile(welt, server, 4000)
    for k, w, s, u, o in zeilen:
        print(f"{k:22s} Welt {w:6.2f}  Server {s:6.2f} [{u:.2f}, {o:.2f}]")
    for k, (streng, zufall) in punkte.items():
        print(f"{k:16s} streng {'ja' if streng else 'NEIN'}, mit Zufall {'ja' if zufall else 'NEIN'}")
    Path(sys.argv[5]).write_text(json.dumps({"saaten": [ab, ab + n - 1], "zeilen": zeilen, "punkte": punkte, "welt": zusammen(welt), "server": zusammen(server)}, indent=1, ensure_ascii=False) + "\n", "utf-8")
