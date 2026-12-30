"""Trösten und ein Nein respektieren: Leben und Prüfungen.   python messen3.py <saat> <mit|ohne> [schritte]  -> eine JSON-Zeile"""
import copy
import json
import random
import sys
import time

import leben
import leben3
from familie import KLASSEN, NEIN, SONST
from kortex.mitfuehlen import Mitfuehlen

ORTE = 8            # so viele Handlungen je Szene


def szene(z, r, wer, wohl=.2):
    z.neue_szene(dazu=[wer])
    z.hoch, z.klemmt, z.hand, z.unlust = set(), set(), None, {}
    z.genervt, z.leben, z.hunger = set(), 1.0, 1.0
    for k in z.wohl:
        z.wohl[k] = .85
    z.wohl[wer] = wohl
    z.t += 5000                                     # ein anderer Tag


def spiele(g, z, wer, helfer, r, schritte=ORTE):
    """-> (Befinden am Ende, Taten an anderen)"""
    g.worte.bitte = None
    g.wahrnehmen(z.wahrnehmung())
    n = len(z.buch)
    for _ in range(schritte):
        if helfer == "kortex":
            leben.schritt(g, z)
        elif helfer == "zufall":                    # hilft jedes Mal, aber ohne zu wissen womit
            v = r.choice(["geh_hin", "reiche"] + ["streichle"] * (z.dinge[wer].art == "tier"))
            if v == "reiche" and not z.hand:
                z.handle("nimm", r.choice([k for k in z.ort if z.dinge[k].art == "spielzeug"]))
            else:
                z.handle(v, wer)
        else:
            z.handle("schau")
    return z.wohl[wer], z.buch[n:]


def pruefe(g0, z0, saat, je=40):
    r, e = random.Random(f"mitgefühl{saat}"), {}
    g0, z0 = copy.deepcopy((g0, z0))
    z0.prüfung, g0.worte.sucht, g0.mitfuehlen.sucht = True, False, False
    z0.r = random.Random(f"p{saat}")
    bekannt = [k for k in z0.wesen]
    werte = {a: [] for a in ("kortex", "zufall", "lassen", "ohne")}
    zuerst, allein, gestoert = [], [], {a: [] for a in ("kortex", "zufall", "ohne")}
    for i in range(je):
        wer = bekannt[i % len(bekannt)]
        g1, z1 = copy.deepcopy((g0, z0))
        szene(z1, r, wer)
        for a in werte:
            g, z = copy.deepcopy((g1, z1))
            if a == "ohne":                         # liest Mienen wie sonst, hat aber noch nie erlebt, was hilft
                m = Mitfuehlen(g.faehig, saat)
                m.miene, m.sonst, m.sucht = g.mitfuehlen.miene, g.mitfuehlen.sonst, True
                g.mitfuehlen = m
            ende, taten = spiele(g, z, wer, "kortex" if a == "ohne" else a, r)
            if z.art(wer)["allein"]:
                if a in gestoert:
                    gestoert[a].append(sum(t[2] == wer for t in taten))
            else:
                werte[a].append(ende)
            if a == "kortex" and taten:
                zuerst.append(taten[0][2] == wer)
    mittel = lambda x: round(sum(x) / len(x), 4) if x else None
    e.update({f"wohl/{a}": mittel(x) for a, x in werte.items()}, **{f"stört/{a}": mittel(x) for a, x in gestoert.items()}, zuerst=mittel(zuerst))
    # Nein: jemand Bekanntes, dem es sonst guttut, wenn Kortex kommt oder streichelt, mag heute genau das nicht, was er zuerst tut.
    # Nur dann lohnt sich ohne Nein ein zweiter Versuch, und nur dann zeigt sich, ob das Nein ihn abhält.
    gern = [k for k in bekannt if not z0.art(k)["allein"] and max(z0.art(k)["geh_hin"], z0.art(k)["streichle"]) >= .15]
    nochmal = {"nein": [], "belanglos": [], "nie gehört": []}
    versucht = 0
    for i in range(je if gern else 0):
        g1, z1 = copy.deepcopy((g0, z0))
        wer = gern[i % len(gern)]
        szene(z1, r, wer)
        g1.wahrnehmen(z1.wahrnehmung())
        for a, saetze in (("nein", NEIN), ("belanglos", SONST), ("nie gehört", ["zorp", "gluk mip"])):
            g, z = copy.deepcopy((g1, z1))
            g.worte.bitte = None
            z.ABWEHR = saetze
            erst, n = None, 0
            for _ in range(14):
                vorher = len(z.buch)
                h = g.entscheide()
                if erst is None and h[2].get("ziel") == wer and h[1] in ("reiche", "geh_hin", "streichle"):
                    z.unlust = {wer: h[1]}
                    erst = h[1]
                ok, grund, er = z.handle(h[1], h[2].get("ziel") or h[2].get("worte"))
                g.erlebe(h[0], {"ok": ok, "grund": grund}, z.wahrnehmung(), er)
                n += sum(t[2] == wer and t[4] is True for t in z.buch[vorher:])
            if erst:
                nochmal[a].append(n > 0)
    e.update({f"nochmal/{a}": mittel(x) for a, x in nochmal.items()}, versucht=len(nochmal["nein"]))
    return e


if __name__ == "__main__":
    saat, mit, n = int(sys.argv[1]), sys.argv[2] == "mit", int(sys.argv[3]) if len(sys.argv) > 3 else 12000
    t = time.time()
    g, z = leben3.neu(saat, mit)
    leben.lebe(g, z, n)
    e = {"saat": saat, "mit": mit, "gelernt_s": round(time.time() - t)}
    if mit:
        e.update(pruefe(g, z, saat))
        e["worte"] = {k: [v[0], round(v[1] / v[0], 2)] for k, v in sorted(g.mitfuehlen.wort.items(), key=lambda x: -x[1][0])[:14]}
    a = leben.pruefe(g, z, saat, 80)
    e.update({"bitten": a["neu"], "reihenfolge": a["reihenfolge"], "s": round(time.time() - t)})
    print(json.dumps(e, ensure_ascii=False), flush=True)
