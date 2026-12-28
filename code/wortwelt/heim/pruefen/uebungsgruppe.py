"""Übungsgruppe: Runden mit drei Leuten und verborgenem Geschmack, wann Mitreden erwünscht ist.

    python pruefen/uebungsgruppe.py <erste saat> <anzahl> <nachrichten> <varianten,...> <datei.jsonl>
Nutzen je Nachricht: Mitreden bringt z (-1..1), Stillsein 0, außer Kortex war gemeint (-0,6).
"""
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from uebungschat import ANLASS, HAEUFIG, Nutzer     # noqa: E402
from chat import deuten, stile                      # noqa: E402
from kortex.umgang import Schalter, Umgang          # noqa: E402

LEUTE = ("Ben", "Cem", "Dora")
SCHNITT = {"ich": .5, "andere": -.4, "offen": -.05}
DAZU = {"frage": .3, "klage": .1, "jubel": .1, "spott": -.15, "lieb": -.1, "": 0}
VARIANTEN = {"kortex": {}, "mit_neugier": {"melden_neugier": True}, "ohne_lernen": {"lernen": False}}


class Gruppe:
    def __init__(self, saat):
        r = random.Random(f"{saat}/gruppe")
        self.offenheit = r.gauss(0, .25)
        self.eigen = {(g, l): r.gauss(0, .2) for g in SCHNITT for l in ANLASS}

    def z(self, an, lage, geredet):
        """geredet: wie oft Kortex in den letzten 4 Nachrichten schon dran war; zu viel nervt"""
        z = SCHNITT[an] + (DAZU[lage] if an != "andere" else 0) + self.offenheit + self.eigen[an, lage] - .12 * geredet
        return max(-1, min(1, z))


def lebe(auftrag):
    saat, n, variante = auftrag
    g, r, zr = Gruppe(saat), random.Random(f"{saat}/welt"), random.Random(f"{saat}/{variante}")
    k = Umgang(stile.hallo(), saat, Schalter(**VARIANTEN[variante])) if variante in VARIANTEN else None
    letzte, nutzen, reden, verpasst, stoert = [], [], 0, 0, 0
    for i in range(n):
        lage = r.choices(list(HAEUFIG), HAEUFIG.values())[0]
        an, wer = r.choices(("ich", "andere", "offen"), (12, 33, 55))[0], r.choice(LEUTE)
        text = r.choice(ANLASS[lage])
        name = {"ich": "Mia", "andere": r.choice([x for x in LEUTE if x != wer]), "offen": ""}[an]
        if name and r.random() < .85:           # manchmal ist nur aus dem Zusammenhang klar, wer gemeint ist
            text = f"{name}, {text}"
        gemeint, z = deuten.gemeint(text, "Mia", LEUTE), g.z(an, lage, sum(letzte))
        if k:
            sicht = deuten.lage(text)
            a = k.empfange({"typ": "anlass", "id": str(i), "wer": wer, "kreis": LEUTE, "lage": sicht, "erlaubt": stile.erlaubt(sicht),
                            "fragen": False, "runde": "g", "gemeint": gemeint})
            rede = a["wahl"] is not None
        else:
            rede = {"immer": True, "nur_gemeint": gemeint == "ich", "wuerfeln": gemeint == "ich" or zr.random() < .5,
                    "orakel": z > (-.6 if an == "ich" else 0)}[variante]
        letzte = (letzte + [rede])[-4:]
        nutzen.append(z if rede else -.6 if an == "ich" else 0)
        reden, verpasst, stoert = reden + rede, verpasst + (an == "ich" and not rede), stoert + (rede and z < -.2)
        if not k:
            continue
        rr = random.Random(f"{saat}/{i}")
        if rede:
            y = z + rr.gauss(0, .35)
            text = None if rr.random() < (.5 if y < 0 else .25) else Nutzer(0).reaktion(y, rr)
            wert, sicher = deuten.rueckmeldung(*(text or (None, 0)))
            k.empfange({"typ": "rueckmeldung", "id": str(i), "wert": wert, "sicher": sicher})
        elif rr.random() < (.5 if an == "ich" else .2 if z > .3 else 0):    # "Mia, sag doch mal was"
            k.empfange({"typ": "rueckmeldung", "id": str(i), "wert": -.5, "sicher": .7})
    h = n // 4
    return {"saat": saat, "variante": variante, "nutzen": sum(nutzen) / n, "anfang": sum(nutzen[:h]) / h, "ende": sum(nutzen[-h:]) / h,
            "geredet": reden / n, "verpasst": verpasst, "gestoert": stoert}


if __name__ == "__main__":
    ab, zahl, n, varianten, datei = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4].split(","), sys.argv[5]
    with ProcessPoolExecutor() as p:
        werte = list(p.map(lebe, [(s, n, v) for s in range(ab, ab + zahl) for v in varianten], chunksize=4))
    Path(datei).write_text("".join(json.dumps(w) + "\n" for w in werte))
    masse = ("nutzen", "anfang", "ende", "geredet", "verpasst", "gestoert")
    print(f"{'':14s}" + "".join(f"{m:>10s}" for m in masse))
    d = {v: [w for w in werte if w["variante"] == v] for v in varianten}
    for v, ws in d.items():
        print(f"{v:14s}" + "".join(f"{sum(w[m] for w in ws) / zahl:10.3f}" for m in masse))
    for v in varianten[1:]:
        for m in ("nutzen", "gestoert"):
            x, rng = [a[m] - b[m] for a, b in zip(d[varianten[0]], d[v])], random.Random(1)
            b = sorted(sum(rng.choices(x, k=zahl)) / zahl for _ in range(4000))
            print(f"{varianten[0]} minus {v:13s}{m:9s}{sum(x) / zahl:+8.3f} [{b[100]:+.3f}, {b[3899]:+.3f}]")
