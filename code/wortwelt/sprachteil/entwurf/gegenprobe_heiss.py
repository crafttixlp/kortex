"""Gegenprobe zu "heiß": dieselben zwei fremden Dinge, aber die Sätze vertauscht oder zweimal "klein". (Saaten zum Einstellen)"""
import copy
import sys
from concurrent.futures import ProcessPoolExecutor

import leben


def lauf(saat):
    g, z = leben.neu(saat)
    leben.lebe(g, z, 2000)
    aus = []
    for a, b in (("heiß", "klein"), ("klein", "heiß"), ("klein", "klein")):
        g2, z2 = copy.deepcopy((g, z))
        z2.prüfung = True
        ks = [z2._neu(leben.Ding(n, "neu", "m", [round(z2.r.random(), 2) for _ in range(8)], .4, "rot", False)) for n in "pq"]
        z2.neue_szene(dazu=ks)
        z2.leben = z2.hunger = 1.0
        z2.ereignisse = []
        g2.worte.bitte = None
        for k, w in zip(ks, (a, b)):
            z2.sage(f"das ist {w}", "zeigen", blick=k)
        z2.t += 20
        g2.erlebe("schau", {"ok": True}, z2.wahrnehmung(), z2.ereignisse)
        an = set()
        for _ in range(15):
            h, _ = leben.schritt(g2, z2)
            if not h.startswith("geh_hin"):
                an.add(h.partition(":")[2])
        aus += [ks[0] in an, ks[1] in an]
    s = {w: round(x[1] / x[0], 3) for w, x in g.worte.schmerz.items() if x[0] >= 5}
    return aus, sorted(s, key=s.get)[-5:], {w: s.get(w) for w in ("heiß", "klein", "das", "ist")}


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as p:
        r = list(p.map(lauf, range(1000, 1012)))
    for i, n in enumerate(("heiß|klein: erstes", "zweites", "klein|heiß: erstes", "zweites", "klein|klein: erstes", "zweites")):
        print(n, "angefasst in", sum(x[0][i] for x in r), "von", len(r))
    print(r[0][1:], r[1][1:])
