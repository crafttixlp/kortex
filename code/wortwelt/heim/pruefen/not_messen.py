"""Verhalten in Not. python pruefen/not_messen.py <erste saat> <anzahl> <tage> <datei.jsonl> <welt> <fassung,...> [bezug]

Welt: karg, gift (wie karg, aber die ersten 250 Handlungen scheitert jedes Abbauen), unscharf oder scharf. Fassungen: jetzt oder Teile mit + verbunden: ruhen, not, koerper (er meldet "hilft" und "geht"), oeffner, sinn.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kargwelt import SACKGASSEN, Kargwelt       # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402

MASSE = "meilen", "tode", "sieg", "satt", "hungerzeit", "sinnlos", "abbau"


def leben(auftrag):
    art, name, saat, tage = auftrag
    if art == "gift":
        welt = Kargwelt(saat, instinkt="koerper" in name, unscharf=True, kaputt=250)
    elif art == "karg":
        welt = Kargwelt(saat, instinkt="koerper" in name, unscharf=True)
    else:
        welt = Kargwelt(saat, instinkt="koerper" in name, hunger=1, karg=False, unscharf=art == "unscharf")
    hallo = welt.hallo()
    if art not in ("karg", "gift"):
        hallo["faehigkeiten"] = [f for f in hallo["faehigkeiten"] if f["name"] not in (*SACKGASSEN, "ausruesten")]
        for f in hallo["faehigkeiten"]:
            if f["name"] == "herstellen":
                f["argumente"][0]["werte"] = [x for x in f["argumente"][0]["werte"] if not x.startswith("kram")]
    g = Gehirn(hallo, FERN, saat, Schalter(gedankenstrom="", ruhen="ruhen" in name, notsuche="not" in name, oeffner="oeffner" in name, werkzeugsinn="sinn" in name))
    g.wahrnehmen(welt.wahrnehmung())
    satt, hunger, sinnlos, i, abbau = tage, 0, 0, 0, None
    while welt.t < 24000 * tage:            # gleich viel Weltzeit für alle, nicht gleich viele Handlungen
        i, t = i + 1, welt.t
        h, verb, a = g.entscheide()
        w = g.modell.wissen.get(h)
        vorher = welt.hunger
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        if verb == "essen" and e["ok"] and vorher < 0.63:
            satt = min(satt, welt.t / 24000)
        if abbau is None and verb == "abbauen" and e["ok"]:
            abbau = i
        hunger += (welt.hunger <= 0) * (welt.t - t)
        sinnlos += bool(w) and not w.gut and not e["ok"]
        if "besiegt:ender_dragon" in welt.erreicht:
            break
    n = welt.t / 24000
    return {"welt": art, "fassung": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": welt.tode / n,
            "sieg": "besiegt:ender_dragon" in welt.erreicht, "satt": satt, "hungerzeit": 100 * hunger / welt.t, "sinnlos": 100 * sinnlos / i, "abbau": abbau or i}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    fassungen = sys.argv[6].split(",")
    r = {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(sys.argv[5], v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{sys.argv[5]}, Saaten {ab}-{ab + n - 1}, {tage} Tage. tode je Tag, satt = Tag der ersten Mahlzeit in Not, hungerzeit (Zeit) und sinnlos (Handlungen) in %, abbau = Handlung mit dem ersten gelungenen Abbauen")
    for v in fassungen:
        print(f"{v:22s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    for v in fassungen[1:]:
        for b in dict.fromkeys((fassungen[0], sys.argv[7] if len(sys.argv) > 7 else fassungen[0])):
            if v != b:
                print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
                    [r[v, s][m] - r[b, s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
