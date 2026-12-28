"""Findet Kortex das verborgene Gesetz? Reines Vorhersagen, ohne Leben in einer Welt.
python pruefen/regeln_vorhersage.py <erste saat> <anzahl> <versuche> [umbruch]
Er sieht Versuche an 25 Dingen mit 4 schwachen Werkzeugen, geschätzt werden 60 nie gesehene Dinge mit 4 nie gesehenen, auch stärkeren Werkzeugen.
umbruch: Nach der Lehrzeit gilt ein anderes Gesetz derselben Art, dann noch einmal so viele Versuche.
falsch: Anteil falscher Aussagen an 400 anderen Fällen (ohne Ausnahmen). Aberglaube: mehr als 20 % der Aussagen sind falsch."""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from gesetze import ARTEN, Gesetz               # noqa: E402
from kortex.lernen import lerne                 # noqa: E402
from kortex.neugier import Neugier              # noqa: E402
from kortex.regeln import Regeln                # noqa: E402
from kortex.bewaehrt import Bewaehrt             # noqa: E402
from kortex.frueh import Frueh                   # noqa: E402
from gewichte import Gewichte                   # noqa: E402
from kortex.uebertragen import Uebertragen      # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from messen import spanne                       # noqa: E402

FASSUNGEN = {"aus": lambda: None, "übertragen": Uebertragen, "leichtgläubig": lambda: Regeln(pruefen=False), "regeln": Regeln, "gewichte": Gewichte, "bewährt": Bewaehrt, "früh": Frueh}


def probe(a):
    saat, art, versuche, umbruch = a
    g = Gesetz(saat, art)
    r = random.Random(f"probe{art}{saat}")
    kisten = [([g.ding() for _ in range(25)], [g.werkzeug(round(r.uniform(1, 4.5), 2)) for _ in range(4)], g)]
    if umbruch:
        g2 = Gesetz(f"{saat}neu", art)
        g2.vergeben = g.vergeben
        kisten.append(([g2.ding() for _ in range(25)], [g2.werkzeug(round(r.uniform(1, 4.5), 2)) for _ in range(4)], g2))
    m, n = Weltmodell(), Neugier()
    us = {k: b() for k, b in FASSUNGEN.items()}
    for dinge, zeug, ge in kisten:
        for u in us.values():
            u and u.sieh(ge.eigen)
        for _ in range(versuche):
            d, hat = r.choice(dinge), [w for w in zeug if r.random() < 0.3]
            ok = ge.klappt(d, hat) != (r.random() < 0.03)
            vor = {f"nahe:{d}": 1, **{f"hat:{w}": 1 for w in hat}}
            lerne((f"tu:{d}", vor, {f"hat:{d}": 1} if ok else {}, ok, 20, 0, None, False, {}), m, n)
            for u in us.values():
                if isinstance(u, Regeln):
                    u.erlebt(f"tu:{d}", vor, ok, 0)
    ge = kisten[-1][2]
    neu, zeug = [ge.ding() for _ in range(60)], [ge.werkzeug(round(r.uniform(1, 8), 2)) for _ in range(4)]
    faelle = [(d, [w for w in zeug if r.random() < 0.3]) for d in neu]
    andere = [ge.ding() for _ in range(400)]
    probefaelle = [(d, [w for w in zeug if r.random() < 0.3]) for d in andere]
    versucht, gelungen = n.verben["tu"]
    sonst = (len(gelungen) + 1) / (len(versucht) + 1)
    o = {"art": art, "saat": saat}
    for k, u in us.items():
        fehler = 0
        if u:
            u.sieh(ge.eigen)
        for d, hat in faelle:
            p = sonst
            if u:
                u.lage = {f"hat:{w}": 1 for w in hat}
                u.takt += 1
                p = min(1, u.aussicht(f"tu:{d}", versucht, gelungen, sonst, m.wissen))
            fehler += (p - ge.klappt(d, hat, ausnahme=art == "keins")) ** 2
        o[k] = fehler / len(faelle)
        if isinstance(u, Regeln):
            t = [x.sagt == ge.klappt(d, h, ausnahme=art == "keins") for d, h in probefaelle if (x := u.sagt(f"tu:{d}", "gelingen", h))]
            o[k + " gesagt"], o[k + " falsch"] = len(t) / 4, 100 * (1 - sum(t) / len(t)) if t else 0.0
            o[k + " zahl"], o[k + " worte"] = len(u.geprueft(("tu", "gelingen"))), u.erzaehle()
    return o


if __name__ == "__main__":
    ab, zahl, versuche = map(int, sys.argv[1:4])
    um = "umbruch" in sys.argv
    if um:                                      # dauert sonst sehr lange
        for k in "aus", "leichtgläubig", "gewichte":
            FASSUNGEN.pop(k)
    with Pool() as p:
        alle = p.map(probe, [(s, art, versuche, um) for art in ARTEN for s in range(ab, ab + zahl)], chunksize=4)
    if len(sys.argv) > 4 and sys.argv[-1].endswith(".jsonl"):
        with open(sys.argv[-1], "a") as f:
            f.writelines(json.dumps({**x, "versuche": versuche, "umbruch": um}) + "\n" for x in alle)
    print(f"{versuche} Versuche{', Umbruch' if um else ''}, Saaten {ab}-{ab + zahl - 1}")
    for art in ARTEN:
        x = [o for o in alle if o["art"] == art]
        print(f"{art:10s}" + "  ".join(f"{k} {sum(o[k] for o in x) / zahl:.3f}" for k in FASSUNGEN) + "   Sagt etwas zu %, davon falsch %, Welten mit Aberglaube: " + "  ".join(
            f"{k} {sum(o[k + ' gesagt'] for o in x) / zahl:.0f}, {sum(o[k + ' falsch'] * o[k + ' gesagt'] for o in x) / max(1, sum(o[k + ' gesagt'] for o in x)):.0f}, {sum(o[k + ' falsch'] > 20 for o in x)}" for k in ("regeln", "bewährt", "früh")))
        for v in [v for v in ("übertragen", "regeln", "gewichte") if v in FASSUNGEN]:
            print(f"           bewährt minus {v}: %+.3f [%+.3f, %+.3f]" % spanne([o["bewährt"] - o[v] for o in x], random.Random(1)))
        print("           früh minus bewährt: %+.3f [%+.3f, %+.3f]" % spanne([o["früh"] - o["bewährt"] for o in x], random.Random(1)))
