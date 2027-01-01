"""Leben in der Gefahrenwelt. Hier werden neue Schalter gegen das Profil vom Server gemessen.

python pruefen/gefahrenwelt_messen.py einstellen <erste saat> <anzahl> <profil.json> [werte.json]     R11, 1 Stunde, neben dem Serverprofil
python pruefen/gefahrenwelt_messen.py messen <erste saat> <anzahl> <stunden> <datei.jsonl> <fassung> [...]        ein Leben je Saat und Fassung, setzt eine angefangene Datei fort
python pruefen/gefahrenwelt_messen.py zeigen <datei.jsonl> <fassung> [vergleich]                      Zahlen mit 95-%-Spanne, mit Vergleich die Unterschiede je Welt

Fassung: server, versuch oder r11, dahinter Abweichungen: server,hand=True   r11,wissen (mit Grundwissen aus zwölf Leben)
"""
import ast
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gefahrenwelt import Gefahrenwelt               # noqa: E402
from serverwelt_messen import lebe, zeige           # noqa: E402  (setzt auch den Pfad zum Kern)
from server_profil import zusammen                  # noqa: E402
from kortex.grundwissen import Grundwissen          # noqa: E402
from kortex.schalter import profil                  # noqa: E402

LEHRER = range(1100, 1112)
WISSEN = {}


def eins(auftrag):
    """auftrag wie bei `lebe`; statt des Grundwissens steht dort, ob er welches bekommt"""
    *a, wissen = auftrag
    return lebe((*a, WISSEN["w"] if wissen else None), Welt=Gefahrenwelt)


def lehrer(auftrag):
    return lebe(auftrag, mitschreiben=True, Welt=Gefahrenwelt)


def viele(saaten, mehr=None, stunden=1, werte=None, wissen=False):
    if wissen and "w" not in WISSEN:            # vor dem Aufteilen, damit jeder Prozess es erbt
        with Pool() as p:
            WISSEN["w"] = Grundwissen.aus(p.map(lehrer, [(s, {}, werte, 2) for s in LEHRER], chunksize=1))
    with Pool() as p:
        return p.map(eins, [(s, {} if mehr is None else mehr, werte, stunden, wissen) for s in saaten], chunksize=1)


def mit_wissen(saaten):
    return viele(saaten, wissen=True)


def fassung(text):
    """"server,hand=True" -> (Schalter, mit Grundwissen?)"""
    name, *rest = text.split(",")
    mehr = {k: ast.literal_eval(v) for k, v in (x.split("=") for x in rest if x != "wissen")}
    return {**mehr} if name == "r11" else profil(name, **mehr), "wissen" in rest


def _lauf(auftrag):
    saat, text, stunden = auftrag
    mehr, wissen = fassung(text)
    x = eins((saat, mehr, None, stunden, wissen))
    return {"saat": saat, "fassung": text, "stunden": stunden, "stufen": x["stufen"], **{k: x.get(k, {}) for k in ("summe", "tod_ursache", "getan", "gelang")}}


def messen(saaten, stunden, datei, fassungen):
    da = {(x["fassung"], x["saat"]) for x in lies(datei)} if datei.exists() else set()
    offen = [(s, f, stunden) for f in fassungen for s in saaten if (f, s) not in da]
    if any(fassung(f)[1] for _, f, _ in offen):
        with Pool() as p:
            WISSEN["w"] = Grundwissen.aus(p.map(lehrer, [(s, {}, None, 2) for s in LEHRER], chunksize=1))
    with Pool() as p, open(datei, "a") as aus:
        for x in p.imap_unordered(_lauf, offen, chunksize=1):
            aus.write(json.dumps(x) + "\n")
            aus.flush()


def lies(datei):
    return [json.loads(z) for z in datei.read_text().splitlines()]


def masse(leben):
    n, h = sum(x["summe"]["handlungen"] for x in leben), sum(x["stunden"] for x in leben)
    tode = sum(x["summe"]["tode"] for x in leben)
    return {"Tode je Stunde": tode / h, "Tode je 1.000 Handlungen": 1000 * tode / n, "Stufen": sum(x["stufen"] for x in leben) / len(leben), "Handlungen je Stunde": n / h,
            **{f"Tod je 1.000: {u}": 1000 * sum(x["tod_ursache"].get(u, 0) for x in leben) / n
               for u in ("zombie", "ertrunkener", "skelett", "spieler", "spinne", "creeper", "enderman", "sturz", "ertrinken", "feuer")}}


def zeigen(datei, neu, alt=None, mal=2000):
    """-> {maß: (Wert, unten, oben)}; mit alt: Unterschied neu minus alt, gezogen werden Welten"""
    r = {(x["fassung"], x["saat"]): x for x in lies(datei)}
    saaten = [s for f, s in r if f == neu and (alt is None or (alt, s) in r)]
    z = random.Random(1)

    def wert(ss):
        m = masse([r[neu, s] for s in ss])
        return m if alt is None else {k: m[k] - v for k, v in masse([r[alt, s] for s in ss]).items()}
    proben, w = [wert(z.choices(saaten, k=len(saaten))) for _ in range(mal)], wert(saaten)
    return len(saaten), {k: (w[k], *(sorted(p[k] for p in proben)[i] for i in (int(0.025 * mal), int(0.975 * mal) - 1))) for k in w}


if __name__ == "__main__":
    if sys.argv[1] == "messen":
        ab, n, stunden = map(int, sys.argv[2:5])
        messen(range(ab, ab + n), stunden, Path(sys.argv[5]), sys.argv[6:])
        sys.exit()
    if sys.argv[1] == "zeigen":
        n, zeilen = zeigen(Path(sys.argv[2]), *sys.argv[3:5])
        print(n, "Welten,", " minus ".join(sys.argv[3:5]))
        for k, (w, u, o) in zeilen.items():
            print(f"{k:28s} {w:8.2f}  [{u:.2f}, {o:.2f}]")
        sys.exit()
    ab, n = map(int, sys.argv[2:4])
    welt = zusammen(viele(range(ab, ab + n), werte=json.loads(Path(sys.argv[5]).read_text()) if len(sys.argv) > 5 else None))
    zeige(welt, json.loads(Path(sys.argv[4]).read_text("utf-8")))
    print("Stufen je Leben", welt["stufen_je_leben"])
