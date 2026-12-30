"""python pruefen/sehen_messen.py <erste saat> <anzahl> [prozesse]: Lernt er Namen für Dinge, die er nur sieht? Hürden in HUERDEN.md."""
import random
import sys
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from benennen_messen import FREMD, GEREDE, SCHRITTE   # noqa: E402
from eltern_messen import elternteil             # noqa: E402
from kistenwelt import Kistenwelt                # noqa: E402
from kortex import Gehirn, Schalter              # noqa: E402
from kortex.sehen import Sehen                   # noqa: E402


def leben(saat):
    w = Kistenwelt(saat, instinkt=True, unscharf=True, hunger=1, karg=False)
    g = Gehirn(w.hallo(), (), saat, Schalter(gedankenstrom="", muster=False, begriffe=""))
    g.wahrnehmen(w.wahrnehmung())
    s, e_teil, genannt = Sehen(), elternteil(saat), Counter()
    for _ in range(SCHRITTE):
        h, verb, a = g.entscheide()
        e, er = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        jetzt = w.wahrnehmung()
        g.erlebe(h, e, jetzt, er)
        for x in e_teil.zeige(jetzt):
            d = x["daten"]
            s.lerne(d["text"], d["da"])
            genannt[d["meint"]] += 1             # nur zum Prüfen, gelernt wird daraus nichts
    frage = [d for d, n in genannt.items() if n >= 3]
    r, f = [], []
    for d in frage:
        x = s.welches(f"siehst du {e_teil.wb.wort(d).sag(2, 1)}")
        r.append(bool(x) and x[0] == d)
        f.append(bool(x) and x[0] != d)
    q = lambda l: sum(l) / len(l) if l else None        # noqa: E731
    return {"dinge": len(frage), "saetze": sum(genannt.values()), "richtig": q(r), "falsch": q(f),
            "gerede": q([s.welches(t) is not None for t in FREMD + GEREDE + ["siehst du", "da ist", "das da ist"]]),
            "raten": 1 / len(frage) if frage else None}


if __name__ == "__main__":
    with Pool(int(sys.argv[3]) if len(sys.argv) > 3 else 4) as p:
        o = p.map(leben, range(int(sys.argv[1]), int(sys.argv[1]) + int(sys.argv[2])), 1)
    for k in o[0]:
        l = [x[k] for x in o if x[k] is not None]
        print(f"{k:8} {sum(l) / max(1, len(l)):.3f}  ({len(l)} Leben)")
