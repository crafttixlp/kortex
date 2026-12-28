"""python pruefen/regelland_messen.py <erste saat> <anzahl> <art> <fassung,...> <werte.jsonl> [geht] [umbruch]
Arten siehe gesetze.py. Fassungen: aus, an (Übertragen), leichtgläubig, regeln, ohne reiz."""
import json
import random
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import spanne                       # noqa: E402
from regelland import Regelland                 # noqa: E402

LEHRE, NEU = 400, 150
MASSE = {"erst": "erster Versuch gut %", "gelungen": "Neues gelungen", "frueh": "davon im Mittel schon", "hart": "davon nur mit neuem Werkzeug", "hfrueh": "davon im Mittel schon", "vergeblich": "vergeblich %", "tode": "Tode"}


def leben(a):
    art, name, saat, geht, umbruch = a
    welt = Regelland(saat, art, geht, umbruch)
    g = Gehirn(welt.hallo(), [], saat, Schalter(gedankenstrom="", begriffe="", muster=False, uebertragen="" if name == "aus" else "an",
                                                regeln={"regeln": "an"}.get(name, name) if name not in ("aus", "an") else ""))
    g.wahrnehmen(welt.wahrnehmung())
    erst, gut = {}, set()
    vergeblich = tode = frueh = hfrueh = 0
    uhr = time.process_time()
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
        vergeblich += not e["ok"]
        if verb in ("abbauen", "angreifen") and welt.land.get(ding) == "neuland":
            ok = e["ok"] and sum(x["daten"].get("menge", 0) for x in er if x["art"] == "schaden") < 0.2
            erst.setdefault(ding, ok)
            gut |= {ding} if ok else set()
        frueh += len(gut) / NEU
        hfrueh += sum(d in welt.beute and not welt._kann(d, []) for d in gut) / NEU
    o = {"art": art, "fassung": name, "saat": saat, "geht": geht, "umbruch": umbruch, "erst": 100 * sum(erst.values()) / max(1, len(erst)),
         "gelungen": len(gut), "frueh": frueh, "hfrueh": hfrueh, "hart": sum(d in welt.beute and not welt._kann(d, []) for d in gut), "vergeblich": 100 * vergeblich / NEU,
         "tode": welt.tode - tode, "zeit": time.process_time() - uhr}
    if name not in ("aus", "an"):               # stimmen die benutzten Regeln?
        r, u, recht = random.Random(saat), g.uebertragen, welt.recht["neuland"]
        dinge = [recht.ding() for _ in range(200)]
        u.sieh(recht.eigen)
        zeug = [x for x in welt.rezept if x in recht.eigen]
        o["regeln"], o["worte"] = len(u.geprueft(("abbauen", "gelingen"))), u.erzaehle()
        t = []
        for d in dinge:
            hat = frozenset(z for z in zeug if r.random() < 0.3)
            if x := u.sagt(f"abbauen:{d}", "gelingen", hat):
                t.append(x.sagt == recht.klappt(d, hat, ausnahme=art == "keins"))
        o["gesagt"], o["falsch"] = len(t) / 2, 100 * (1 - sum(t) / len(t)) if t else 0.0       # beides in %
    return o


if __name__ == "__main__":
    ab, n = map(int, sys.argv[1:3])
    arten, fassungen = sys.argv[3].split(","), sys.argv[4].split(",")
    geht, umbruch = "geht" in sys.argv, "umbruch" in sys.argv
    r = {}
    with Pool() as p, open(sys.argv[5], "a") as f:
        for x in p.imap(leben, [(art, v, s, geht, umbruch) for art in arten for s in range(ab, ab + n) for v in fassungen], chunksize=1):
            f.write(json.dumps(x, ensure_ascii=False) + "\n")
            f.flush()
            r[x["art"], x["fassung"], x["saat"]] = x
    for art in arten:
        print(f"{art}{' geht' * geht}{' umbruch' * umbruch}, Saaten {ab}-{ab + n - 1}")
        for v in fassungen:
            xs = [r[art, v, s] for s in range(ab, ab + n)]
            print(f"  {v:14s}" + "  ".join(f"{m} {sum(x[m] for x in xs) / n:.2f}" for m in [*MASSE, "zeit"]) + (
                f"  Regeln {sum(x['regeln'] for x in xs) / n:.1f}, sagt etwas zu {sum(x['gesagt'] for x in xs) / n:.0f} %, davon falsch {sum(x['falsch'] * x['gesagt'] for x in xs) / max(1, sum(x['gesagt'] for x in xs)):.0f} %, Welten mit Aberglaube {sum(x['falsch'] > 20 for x in xs)}" if "regeln" in xs[0] else ""))
        if (wer := "bewährt" if "bewährt" in fassungen else "regeln") in fassungen:
            for u in fassungen:
                if u != wer:
                    print(f"  {wer} minus {u}: " + " | ".join(f"{m} %+.2f [%+.2f, %+.2f]" % spanne(
                        [r[art, wer, s][m] - r[art, u, s][m] for s in range(ab, ab + n)], random.Random(1)) for m in MASSE))
