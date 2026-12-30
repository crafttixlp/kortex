"""Mehrzahl beibringen.   PYTHONHASHSEED=0 python viele_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [alles] [alt] [vor]"""
import copy, json, pickle, random, sys, time
from pathlib import Path
import draussen_dazu as D, hoehe_dazu as H, leben, reden
from draussen import Draussen
from viele import MEHRZAHL, Hof3


def tue(g, z, satz, schritte=24):
    """Bitte ohne Rückmeldung. -> was er tat"""
    z.ereignisse, z.getan, z.hand = [], [], None
    z.sage(satz, "bitte")
    e = z.ereignisse[0]
    z.t += 520
    z.leben = z.hunger = 1.0
    g.erlebe("schau", {"ok": True}, z.wahrnehmung(), [e])
    for _ in range(schritte):
        if not g.worte.bitte or leben.schritt(g, z)[0] == "schau":
            break
    g.worte.bitte = None
    return list(z.getan)


def pruefe(g0, z0, saat, je=50):
    g, z = copy.deepcopy((g0, z0))
    r = z.r = random.Random(f"viele{saat}")
    z.prüfung, g.worte.sucht, z.VIELE = True, False, 1.0
    nie = Hof3.NIE_MEHR if z.NIE_MEHR else {"schuh", "banane", "klotz"}
    z.NIE_MEHR = nie
    e, falsch = {}, []

    def frag(name, satz, gut):
        wo = copy.deepcopy((g.worte, z.ort, z.platz))
        getan = tue(g, z, satz)
        g.worte, z.ort, z.platz = wo
        z.hand, ok = None, gut(getan)
        e.setdefault(name, []).append(ok)
        if not ok:
            falsch.append((name, satz, [(v, z.dinge[x].name if x in z.dinge else x) for v, x, _ in getan]))
    for _ in range(je * 12):
        z.neue_szene()
        z.hoch, z.klemmt = set(), set()
        for n in (False, True):
            m = z.mehrtat(n)
            if not m:
                continue
            art = "nie gehört" if n else "alle" if m["alle"] else "zahl"
            if len(e.get(art, ())) < je:
                frag(art, z.mehrsatz(m), lambda t: z.mehr_richtig(m, t))
            if len(e.get("nur eins", ())) < je:     # mehrere liegen da, gemeint ist eins
                x = r.choice(m["ks"])
                frag("nur eins", z.alter_bittsatz((m["v"], x, z.wer if m["v"] == "reiche" else None)), lambda t: len(t := [y for y in t if y[0] != "nimm"]) == 1 and t[0][0] == m["v"] and t[0][1] in m["ks"])
    return {k: round(sum(x) / len(x), 3) for k, x in e.items()}, falsch


if __name__ == "__main__":
    H.Hof, H.Hoehe = Hof3, Draussen
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    Hof3.REDEN, Hof3.HOCH, Hof3.NIE_SO, Hof3.NIE, Hof3.NIE_TUN = .3, .1, set(), set(), set()
    if "alles" in sys.argv:
        Hof3.NIE_MEHR = set()
    zeig = lambda *a: print(saat, *a, f"{time.time() - t:.0f}s", flush=True)

    def haus(g, z):
        g, z = copy.deepcopy((g, z))
        z.GARTEN = z.VIELE = 0
        z.neue_szene()
        g.wahrnehmen(z.wahrnehmung())
        return H.alt(g, z, saat)
    g, z = H.anfang(pkl, saat)
    if "vor" in sys.argv:
        zeig("vorher", json.dumps({**haus(g, z), "garten": D.pruefe(g, z, saat)[0]}, ensure_ascii=False))
    for i in range(4):
        for _ in range(n // 4):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        e, falsch = pruefe(g, z, saat)
        zeig((i + 1) * n // 4, json.dumps(e, ensure_ascii=False))
    for f in falsch[:24]:
        print("   ", f)
    if "alt" in sys.argv:
        zeig("nachher", json.dumps({**haus(g, z), "garten": D.pruefe(g, z, saat)[0]}, ensure_ascii=False))
