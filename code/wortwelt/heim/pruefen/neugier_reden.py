"""Eigene Gründe zum Reden und Gehörtes: python neugier_reden.py <leben.pkl> <saat> [schritte]"""
import copy, json, pickle, random, sys
from pathlib import Path
import leben
from reden import schritt, stelle_frage
from plaudern import NEUES


def neues(g, z, art, saat, schritte, laune=None):
    """Sechs fremde Dinge liegen herum. art: neugier, zufall oder "" -> wie viele kennt er danach, wie oft hat er gefragt"""
    g, z = copy.deepcopy((g, z))
    z.rg, z.r = random.Random(f"neues{saat}"), random.Random(f"neues2{saat}")
    if not z.neue_dinge:
        z.bringe_neues()
    z.NEU, z.laune, z.erfragt = .8, laune or {}, []
    G = g.gespraech
    G.FRAGT = art
    da = {}
    for i in range(schritte):
        for k in z.ort:
            if z.dinge[k].art == "mensch":
                da[z.dinge[k].name] = da.get(z.dinge[k].name, 0) + (i > schritte // 2)
        schritt(g, z)
    halb = z.t - schritte * 10
    spaet = [e for e in z.erfragt if e[0] > halb]
    e = {"gefragt": sum(e[2] is not None and z.dinge[e[2]].art != "mensch" for e in z.erfragt), "erzählt": sum(e[2] is None or z.dinge[e[2]].art == "mensch" for e in z.erfragt),
         "nach fremdem": sum(e[2] in z.neue_dinge.values() for e in z.erfragt),
         "je person": {p: round(sum(e[3] == p for e in spaet) / max(1, n), 3) for p, n in da.items()}, "beispiele": [e[1:] for e in z.erfragt[-6:]]}
    z.prüfung = True
    kennt = []
    for (n, f), x in sorted(z.neue_dinge.items()):
        z.frage_offen = None
        z.neue_szene()
        z.ort[x] = [3, 0, 3]
        z.stelle()
        wer = sorted(k for k in z.ort if z.dinge[k].art == "mensch")[0]
        fr = {"art": "name", "blick": x, "ding": x, "an": "ich", "satz": "was ist das", "antworten": [n]}
        G.faden = None
        kennt.append(stelle_frage(g, z, fr, wer)[0] == "richtig")
    e["kennt"] = sum(kennt) / len(kennt)
    return e


def gehoert(g, z, saat):
    """Mama sagt: ich habe dich gemacht. Weiß er es danach, und sagt er es richtig herum?"""
    e = {}
    for name, satz in (("nichts erzählt", None), ("ich habe dich gemacht", "ich habe dich gemacht"), ("ich bin dein erschaffer", "ich bin dein erschaffer"), ("ich bin der erschaffer von dir", "ich bin der erschaffer von dir")):
        h, y = copy.deepcopy((g, z))
        y.rg = random.Random(f"gehoert{saat}")
        y.prüfung, y.frage_offen = True, None
        y.neue_szene()
        leute = sorted(k for k in y.ort if y.dinge[k].art == "mensch")
        wer, anderer = leute[:2]
        if satz:
            y.t += 20
            y.ereignisse = []
            y.sag(wer, satz, "erzaehlen")
            h.erlebe("schau", {"ok": True}, y.wahrnehmung(), y.ereignisse)
        for _ in range(5):
            schritt(h, y)
        aus = []
        for fragt, soll in ((wer, "du"), (anderer, y.dinge[wer].name)):
            y.t += 20
            y.ereignisse = []
            y.sag(fragt, "wer hat dich gemacht", "frage", an="ich")
            h.erlebe("schau", {"ok": True}, y.wahrnehmung(), y.ereignisse)
            a = h.gespraech.antworte()
            aus.append((" ".join(y._klar(a)) if a else "-", soll))
        t = next((t for t in reversed(h.gespraech.taten) if t["x"] == "ich" and t["v"] == "baue"), None)
        e[name] = {"antworten": aus, "gemerkt als": t and t["her"]}
    return e


if __name__ == "__main__":
    pkl, saat = sys.argv[1], int(sys.argv[2])
    n = int(sys.argv[3]) if len(sys.argv) > 3 else 600
    g, z = pickle.loads(Path(pkl).read_bytes())
    for k, v in gehoert(g, z, saat).items():
        print(k, v)
    for art in ("neugier", "zufall", ""):
        print(art or "fragt nie", neues(g, z, art, saat, n), flush=True)
    print("oma unwirsch", neues(g, z, "neugier", saat, n, {"oma": .05}))
