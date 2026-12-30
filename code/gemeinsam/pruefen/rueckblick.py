"""Rückblick (Plan 5.4): Server-Versuche in der Serverwelt nachstellen. python pruefen/rueckblick.py <erste saat> <anzahl> <datei.jsonl> [fassung,...]
Je Saat dieselbe Welt ohne und mit Schalter, 3 Spielstunden; grundwissen wie auf dem Server nur neue Leben, 1 Stunde, mit Wissen aus zwölf anderen Leben (Saaten 1100 bis 1111).
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from serverwelt_messen import lebe      # noqa: E402  (setzt auch den Pfad zum Kern)
from kortex.grundwissen import Grundwissen      # noqa: E402

FASSUNGEN = {"ohne": {}, "hingehen": dict(hingehen=0.35, faehrte=True), "enge": dict(enge=True), "schmerz": dict(schmerz=200.0), "bedrohung": dict(bedrohung=True)}
WISSEN = {}


def lehrer(saat):
    return lebe((saat, {}, None, 2), mitschreiben=True)


def eins(auftrag):
    saat, f = auftrag
    if f in ("ohne1", "grundwissen"):
        x = lebe((saat, {}, None, 1, WISSEN["w"] if f == "grundwissen" else None))
    else:
        x = lebe((saat, FASSUNGEN[f], None, 3))
    m = x["summe"]
    h = x["ticks"] / 72000
    return {"saat": saat, "fassung": f, "tode_je_stunde": m["tode"] / h, "tode": m["tode"], "handlungen": m["handlungen"], "stufen": x["stufen"], "hungrig": 100 * m["hungrig"] / m["handlungen"]}


def vergleich(r, mit, ohne, saaten, z, mal=4000):
    """-> Tode mit gegen ohne in Prozent samt Spanne: je Stunde und je 1.000 Handlungen"""
    aus = []
    for nenner in ("h", "n"):
        def rate(f, ss):
            return sum(r[f, s]["tode"] for s in ss) / (len(ss) if nenner == "h" else sum(r[f, s]["handlungen"] for s in ss))

        def d(ss):
            return 100 * (rate(mit, ss) / rate(ohne, ss) - 1)
        b = sorted(d(z.choices(saaten, k=len(saaten))) for _ in range(mal))
        aus.append((d(saaten), b[int(0.025 * mal)], b[int(0.975 * mal) - 1]))
    return aus


if __name__ == "__main__":
    ab, n, datei = int(sys.argv[1]), int(sys.argv[2]), Path(sys.argv[3])
    fassungen = sys.argv[4].split(",") if len(sys.argv) > 4 else [*FASSUNGEN, "ohne1", "grundwissen"]
    if "grundwissen" in fassungen:              # vor dem Aufteilen, damit jeder Prozess es erbt
        with Pool() as p:
            WISSEN["w"] = Grundwissen.aus(p.map(lehrer, range(1100, 1112), chunksize=1))
    saaten = list(range(ab, ab + n))
    with Pool() as p, open(datei, "a") as f:
        for x in p.imap_unordered(eins, [(s, v) for v in fassungen for s in saaten], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
    r = {(x["fassung"], x["saat"]): x for x in map(json.loads, datei.read_text().splitlines())}
    for v in [v for v in fassungen if not v.startswith("ohne")]:
        ohne = "ohne1" if v == "grundwissen" else "ohne"
        h, je = vergleich(r, v, ohne, saaten, random.Random(1))
        st = [sum(r[q, s]["stufen"] for s in saaten) / n for q in (v, ohne)]
        print(f"{v:12s} Tode je Stunde %+.0f %% [%+.0f, %+.0f]  je 1.000 Handlungen %+.0f %% [%+.0f, %+.0f]" % (*h, *je), f" Stufen {st[0]:.2f} statt {st[1]:.2f}")
