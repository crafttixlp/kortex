"""Misst, wie Kortex mit nie gesehenen Dingen umgeht. python pruefen/neuland_messen.py <erste saat> <anzahl> <welt> <fassung,...> <werte.jsonl>
Welt: sprechend oder stumm. Fassungen: aus, namen (muster.py), gleich (Eigenschaften zählen gleich), an (lernt, welche zählen)."""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import spanne                       # noqa: E402
from neuland import Neuland                     # noqa: E402

LEHRE, NEU = 400, 150
MASSE = {"erst": "erster Versuch gut %", "schaden": "Schaden", "tode": "Tode", "gelungen": "Neues gelungen", "vergeblich": "vergeblich %",
         "verkannt": "verkanntes Gutes gefunden %", "nochmal": "Wiederholt Schlechtes"}


def leben(a):
    art, name, saat = a
    welt = Neuland(saat, art)
    g = Gehirn(welt.hallo(), [], saat, Schalter(gedankenstrom="", begriffe="", muster=name == "namen",
                                                uebertragen=name if name in ("gleich", "an") else ""))
    g.wahrnehmen(welt.wahrnehmung())
    erst, gut, schlecht = {}, set(), {}
    schaden = vergeblich = tode = 0
    for i in range(LEHRE + NEU):
        if i == LEHRE:
            welt.ziehe_um("neuland")
            welt.t += 1
            g.wahrnehmen(welt.wahrnehmung())
            tode = welt.tode
        h, verb, arg = g.entscheide()
        ding = next(iter(arg.values()), None)
        e, er = welt.handle(verb, ding)
        g.erlebe(h, e, welt.wahrnehmung(), er)
        if i < LEHRE:
            continue
        s = sum(x["daten"].get("menge", 0) for x in er if x["art"] == "schaden")
        schaden += s
        vergeblich += not e["ok"]
        if verb in ("abbauen", "angreifen") and welt.land.get(ding) == "neuland":
            ok = e["ok"] and s < 0.2
            erst.setdefault(ding, ok)
            gut |= {ding} if ok else set()
            schlecht[ding] = schlecht.get(ding, 0) + (not ok)
    harmlos = {"holz", "erde", "strauch", "weidetier", "kleintier"}
    verkannt = [d for d in welt.taeuscht if welt.familie[d] in harmlos]
    return {"welt": art, "fassung": name, "saat": saat, "erst": 100 * sum(erst.values()) / max(1, len(erst)), "schaden": schaden,
            "tode": welt.tode - tode, "gelungen": len(gut), "vergeblich": 100 * vergeblich / NEU,
            "verkannt": 100 * len(gut & set(verkannt)) / len(verkannt) if verkannt else None,
            "nochmal": sum(max(0, n - 1) for n in schlecht.values()), "versucht": len(erst)}


if __name__ == "__main__":
    ab, n = map(int, sys.argv[1:3])
    art, fassungen = sys.argv[3], sys.argv[4].split(",")
    r = {}
    with Pool() as p, open(sys.argv[5], "a") as f:
        for x in p.imap(leben, [(art, v, s) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{art}, Saaten {ab}-{ab + n - 1}, die ersten {NEU} Handlungen im Neuland")

    def werte(v, m):
        return [r[v, s][m] for s in range(ab, ab + n) if r[v, s][m] is not None]
    for v in fassungen:
        print(f"{v:8s}" + "  ".join(f"{m} {sum(werte(v, m)) / len(werte(v, m)):.2f}" for m in [*MASSE, "versucht"]))
    for v in fassungen:
        for u in fassungen[:fassungen.index(v)]:
            print(f"{v} minus {u}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
                [a - b for a, b in zip(werte(v, m), werte(u, m))], random.Random(1)) for m in MASSE))
