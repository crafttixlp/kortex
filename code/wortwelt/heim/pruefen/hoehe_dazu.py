"""Bringt einem Kortex der Seite Höhe bei.   PYTHONHASHSEED=0 python hoehe_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [nichts vorenthalten: 1]
Vorher und nachher dieselben Prüfungen."""
import copy, json, pickle, random, sys, time
from pathlib import Path
import leben, messen3, reden, wege_pruefen as P
from hoehe import Hof, Hoehe, HWEGE, RICHT
from plaudern import Plaudern


def anfang(pkl, saat):
    g, z = pickle.loads(Path(pkl).read_bytes())
    Hoehe.aus.__func__(Hof, z)
    z.rg, z.r = random.Random(f"hoehe{saat}"), random.Random(f"hoehe2{saat}")
    lerne_koerper(g, z)
    g.gespraech.offen = g.worte.bitte = None
    z.prüfung = False
    z.neue_szene()
    g.wahrnehmen(z.wahrnehmung())
    return g, z


def lerne_koerper(g, z):
    h = z.hallo()
    for f in h["faehigkeiten"]:
        g.faehig[f["name"]] = (f.get("argumente") or [None])[0]
        g.instinkt.setdefault(f["name"], set(f.get("hilft") or ()))
    g.arten = {n: a.get("arten") for n, a in g.faehig.items() if a}
    g.worte.faehig = {n: a for n, a in g.faehig.items() if a and n != "schau"}


def pruefe(g0, z0, saat, je=60):
    """Richtungen mit Tätigkeiten, ohne Rückmeldung"""
    g, z = copy.deepcopy((g0, z0))
    z.r = random.Random(f"richtung{saat}")
    z.prüfung, g.worte.sucht = True, False
    e, falsch = {}, []
    for i in range(je):
        for name, nie in (("richtung", False), ("richtung nie gehört", True)):
            if nie and not z.NIE_SO:
                continue
            z.neue_szene()
            z.ich_y = z.r.choice((0, 0, .6, -.6))
            t = z.wegbitte(nie)
            y, satz, wo = z.ich_y, z.wegsatz(t[1], t[0]), copy.deepcopy(g.worte)
            z.t += 500
            gut = leben.frage(g, z, satz, t, "")
            m = leben.TEILE.pop()[5]
            g.worte = wo
            for k in (name, f"{t[0]} {HWEGE[t[1]][0]}{' nie' * nie}"):
                e.setdefault(k, []).append(gut)
            if not gut:
                falsch.append((satz, t[:2], m[:2], y))
    return {k: round(sum(x) / len(x), 3) for k, x in e.items()}, falsch


def alt(g, z, saat):
    g, z = copy.deepcopy((g, z))
    z.NEUES_TUN = 0                 # dieselben Bitten wie früher
    g.gespraech.FRAGT, g.gespraech.ERZAEHLT, g.gespraech.offen = "", False, None
    a = leben.pruefe(g, z, saat, 80)
    m = messen3.pruefe(g, z, saat, 20)
    q = reden.pruefe(g, z, saat, 20)
    return {"bitten": a["neu"], "folge": a["reihenfolge"], **P.pruefe(g, z, saat)[0], "wohl": m["wohl/kortex"], "wohl/ohne": m["wohl/ohne"], "nochmal": m["nochmal/nein"],
            "fragen": {k: v["richtig"] for k, v in q.items()}}


if __name__ == "__main__":
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    Hof.REDEN = .35
    if "alles" in sys.argv:
        Hof.NIE_SO, Hof.NIE = set(), set()
    zeig = lambda *a: print(saat, *a, f"{time.time() - t:.0f}s", flush=True)
    g, z = anfang(pkl, saat)
    if "alt" in sys.argv[-1]:
        zeig("vorher", json.dumps(alt(g, z, saat), ensure_ascii=False))
    for i in range(4):
        for _ in range(n // 4):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        e, falsch = pruefe(g, z, saat)
        zeig((i + 1) * n // 4, json.dumps(e, ensure_ascii=False))
    for f in falsch[:12]:
        print("   ", f)
    if "alt" in sys.argv[-1]:
        zeig("nachher", json.dumps(alt(g, z, saat), ensure_ascii=False))
