"""Hilft eine eigene Denksprache? python pruefen/begriffe_messen.py <erste saat> <anzahl> <schritte> <variante,...> <datei.jsonl> [sekunden]
Varianten: standard, oder, und, beide. Danach "~" für die unscharfe Übungswelt, "!" für Spitzhacken, die kaputtgehen. Unterbrochen? Derselbe Befehl macht weiter."""
import json
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN                 # noqa: E402
from uebungswelt import Welt                    # noqa: E402


def leben(a):
    name, saat, schritte = a
    art = name.rstrip("~!")
    welt = Welt(saat, unscharf="~" in name, verschleiss="!" in name)
    g = Gehirn(welt.hallo(), FERN, saat, Schalter(begriffe="" if art == "standard" else art))
    g.wahrnehmen(welt.wahrnehmung())
    sieg, t0, n = None, time.process_time(), 0
    for n in range(1, schritte + 1):
        h, verb, arg = g.entscheide()
        erg, ereignisse = welt.handle(verb, next(iter(arg.values()), None))
        g.erlebe(h, erg, welt.wahrnehmung(), ereignisse)
        if "besiegt:ender_dragon" in welt.erreicht:
            sieg = n
            break
    return {"variante": name, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": 1000 * welt.tode / n,
            "sieg": sieg, "schritte": n, "sekunden": round(time.process_time() - t0, 1),
            "oder": list(g.oder.teile.values()) if g.oder else [], "und": g.und.lesbar() if g.und else []}


if __name__ == "__main__":
    ab, n, schritte = map(int, sys.argv[1:4])
    datei, bis = Path(sys.argv[5]), time.time() + float(sys.argv[6] if len(sys.argv) > 6 else 1e9)
    fertig = {(x["variante"], x["saat"]) for x in map(json.loads, datei.read_text().splitlines())} if datei.exists() else set()
    offen = [(v, s, schritte) for s in range(ab, ab + n) for v in sys.argv[4].split(",") if (v, s) not in fertig]
    with Pool() as p, open(datei, "a") as f:
        for r in p.imap_unordered(leben, (a for a in offen)):
            f.write(json.dumps(r) + "\n")
            f.flush()
            if time.time() > bis:
                p.terminate()
                break
    print("offen:", len(offen) + len(fertig) - len(datei.read_text().splitlines()))
