"""Helfen Tipps? python pruefen/tipps_messen.py <welt> <erste saat> <anzahl> <tage> <datei.jsonl> <fassung,...> [a:b,...]

Welt: raetsel (raetselwelt.py) oder server (Trugwelt ohne Rätsel). Gefragt wird höchstens alle 40 Handlungen: nach dem, was am öftesten
und mindestens fünfmal scheiterte und nie gelang. Ein erfundener Ratgeber antwortet 20 Handlungen später.
Fassungen: aus (fragt, bekommt keine Antwort), gut (richtige Tipps), ruhen (auf jede Frage stur "lass das"), falsch (das Gegenteil),
unsinn (gewürfelt). "blind" dahinter, z. B. falsch+blind: glaubt alles, prüft nichts. "+satz": Der Rat kommt als deutscher Satz.
"""
import json
import random
import sys
import time
from multiprocessing import Pool
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HIER / "pruefen"), str(HIER)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from raetselwelt import RAETSEL, Raetselwelt    # noqa: E402
from trug_messen import Trugwelt                # noqa: E402
from werk_messen import STUFEN                  # noqa: E402

MASSE = "raetsel", "weit", "stufen", "tode", "vergeblich", "gefragt", "geloest", "geholfen", "widerlegt", "verfallen", "ms"
ZIELE = list(dict.fromkeys(STUFEN + MEILEN + ["stick", "torch", "bucket", "bow", "bread", "cooked_beef", "coal", "iron_sword", "stone_sword", "iron_armor", "chest", "flint"]))
SPAETER = 20


def wahr(welt, h):
    """Was ein Kenner der Welt raten würde -> (rat, braucht)"""
    verb, _, x = h.partition(":")
    if verb == "abbauen" and x in getattr(welt, "loesung", ()):
        return "braucht", {"hat:" + welt.loesung[x][0]: welt.loesung[x][1]}
    if verb == "abbauen" and x in welt.abbau:
        return ("braucht", {"hat:" + welt.abbau[x][0][0]: 1}) if welt.abbau[x][0] else ("probier", {})
    if verb == "herstellen" and x in welt.rezept and not x.startswith("kram"):
        zutaten, wo, _, _ = welt.rezept[x]
        b = {"hat:" + k: n for k, n in zutaten.items()}
        if wo:
            b[("nahe:" if wo in ("crafting_table", "furnace") else "hat:") + wo] = 1
        return "braucht", b
    if verb == "platzieren" and x in welt.setzbar:
        return "braucht", {"hat:" + x: 1}
    if verb == "angreifen" and x in welt.gegner:
        s = welt.gegner[x][0]
        return ("probier", {}) if s < 0.3 else ("braucht", {"hat:" + ("stone_sword" if s < 0.5 else "iron_sword"): 1})
    if verb == "essen" and x in welt.essbar:
        return "spaeter", {}
    if verb == "gehe_zu":
        return "spaeter", {}
    return "lass", {}


def rate(art, welt, h, z):
    dinge = sorted(set(welt.rezept) - {k for k in welt.rezept if k.startswith("kram")})
    if art == "ruhen":
        return "lass", {}
    if art == "unsinn":
        rat = z.choice(("lass", "spaeter", "braucht", "probier"))
        return rat, {"hat:" + z.choice(dinge): 1} if rat == "braucht" else {}
    rat, b = wahr(welt, h)
    if art == "falsch":
        return ("braucht", {"hat:" + z.choice(dinge): 1}) if rat == "lass" else ("lass", {})
    return rat, b


def leben(auftrag):
    art, name, saat, tage = auftrag
    teile = name.split("+")
    welt = (Raetselwelt if art == "raetsel" else Trugwelt)(saat, braucht=True, unscharf=True, werkzeug=False)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="", muster=False, begriffe="", personen=False, worte=False,
                                                  tipps="" if teile[0] == "aus" else "blind" if "blind" in teile else "an"))
    g.wahrnehmen(welt.wahrnehmung())
    z = random.Random(f"tipp{saat}")
    lesen = None
    if "satz" in teile:
        from tipps_saetze import Ratgeber
        lesen = Ratgeber(z)
    i = verg = 0
    gefragt, warten, rechnen, geloest, gruende = {}, [], 0.0, set(), {}
    while welt.t < 24000 * tage and i < 4000 * tage:
        i += 1
        a0 = time.process_time()
        h, verb, a = g.entscheide()
        rechnen += time.process_time() - a0
        gruende[g.warum.partition(":")[0]] = gruende.get(g.warum.partition(":")[0], 0) + 1
        e, er = welt.handle(verb, next(iter(a.values()), None))
        ok = e["ok"] and not any(x["art"] == "tod" for x in er)
        g.erlebe(h, e, welt.wahrnehmung(), er)
        verg += not e["ok"]
        if ok and h in gefragt:
            geloest.add(h)
        if i % 40 == 0:
            offen = [(w.fehler, f) for f, w in g.modell.wissen.items() if w.fehler >= 5 and not w.gut and i - gefragt.get(f, -300) >= 300]
            if offen:
                f = max(offen)[1]
                gefragt[f] = i
                warten.append((i + SPAETER, f))
        while warten and warten[0][0] <= i:
            _, f = warten.pop(0)
            if teile[0] != "aus":
                rat, braucht = rate(teile[0], welt, f, z)
                tipp = {"handlung": f, "rat": rat, "braucht": braucht, "nr": i}
                if lesen:
                    tipp = lesen(g, tipp)
                if tipp:
                    g.rate(tipp)
    stand = [x["stand"] for x in g.tipps.alle.values()] if g.tipps else []
    return {"fassung": name, "saat": saat, "raetsel": sum(x in welt.erreicht for x in RAETSEL.values()), "weit": sum(x in welt.erreicht for x in ZIELE), "stufen": sum(x in welt.erreicht for x in STUFEN),
            "tode": welt.tode / (welt.t / 24000), "vergeblich": 100 * verg / i, "gefragt": len(gefragt), "geloest": len(geloest),
            **{s: stand.count(s) for s in ("geholfen", "widerlegt", "verfallen")}, "ms": 1000 * rechnen / i, "n": i,
            "fragen": sorted(gefragt), "geloeste": sorted(geloest), "gruende": gruende, "wann": {x: round(welt.erreicht[x] / 24000, 2) for x in ZIELE if x in welt.erreicht}}


if __name__ == "__main__":
    art, ab, n, tage = sys.argv[1], *map(int, sys.argv[2:5])
    fassungen = sys.argv[6].split(",")
    r = {}
    with Pool() as p, open(sys.argv[5], "a") as f:
        for x in p.imap_unordered(leben, [(art, v, s, tage) for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"Welt {art}, Saaten {ab}-{ab + n - 1}, {tage} Tage. weit von {len(ZIELE)}, stufen von {len(STUFEN)}, tode je Tag, vergeblich in %")
    for v in fassungen:
        print(f"{v:14s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in range(ab, ab + n)) / n:.2f}" for m in MASSE))
    paare = [(v, fassungen[0]) for v in fassungen[1:]] + [tuple(x.split(":")) for x in (sys.argv[7].split(",") if len(sys.argv) > 7 else ())]
    for v, b in paare:
        print(f"{v} minus {b}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
            [r[v, s][m] - r[b, s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE[:5] + ("geloest",)))
