"""Gesprächsleben und Prüfungen. python reden.py <stand.pkl> <saat> <schritte> [einstellungen als json]"""
import copy, json, pickle, random, sys, time
from pathlib import Path
import leben
from plaudern import Plaudern
from kortex.gespraech import Gespraech


def schritt(g, z):
    h, v, a = g.entscheide()
    ok, grund, er = z.handle(v, a if v == "rede" else a.get("ziel") or a.get("worte"))
    g.erlebe(h, {"ok": ok, "grund": grund}, z.wahrnehmung(), er)
    return h, ok


def anfang(pkl, saat):
    g, z = pickle.loads(Path(pkl).read_bytes())
    z = Plaudern.aus(z, saat)
    h = z.hallo()
    for f in h["faehigkeiten"]:
        g.faehig[f["name"]] = (f.get("argumente") or [None])[0]
        g.instinkt.setdefault(f["name"], set(f.get("hilft") or ()))
    g.arten = {n: a.get("arten") for n, a in g.faehig.items() if a}
    g.worte.faehig = {n: a for n, a in g.faehig.items() if a and n != "schau"}
    g.verbinde_gespraech(h)
    z.neue_szene()
    g.wahrnehmen(z.wahrnehmung())
    return g, z


ARTEN = ("name", "farbe", "größe", "wo", "stimmt", "tat", "zeit", "wer", "grund", "gefühl", "wunsch", "fehlt")


def stelle_frage(g, z, f, fragt):
    """Ohne jede Rückmeldung -> (urteil, seine Worte)"""
    z.t += 20
    z.ereignisse = []
    z._stelle(f, fragt)
    g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
    a = g.gespraech.antworte()
    return (z.urteil(f, a) if a else "still"), z._klar(a) if a else None


def pruefe(g, z, saat, je=40, faden=True, zeig=0):
    """Je Art je Fragen, dazu Nachfragen. Er lebt dazwischen weiter, damit es etwas zu erzählen gibt, aber niemand spricht ihn an."""
    g, z = copy.deepcopy((g, z))
    z.rg, z.r = random.Random(f"redepruefung{saat}"), random.Random(f"redepruefung2{saat}")
    z.prüfung, z.NEU = True, 0.0
    G = g.gespraech
    G.FRAGT, G.ERZAEHLT, G.FADEN = "", False, faden
    e, bsp = {}, []

    def werte(name, f, u, a):
        e.setdefault(name, []).append(u)
        bsp.append((name, f["satz"], " ".join(a or ["-"]), u, f["antworten"][0]))
    for runde in range(je * 6):
        if runde % 2 == 0:
            z.neue_szene()
        if runde % 12 == 5:
            z.ereignisse = []
            z.schlafe()
            g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
        for _ in range(3):
            schritt(g, z)
        if z.rg.random() < .3:
            k = [k for k in z.ort if z.dinge[k].name == "klotz" and k not in z.hoch and k != z.hand]
            wer = z.rg.choice(sorted(k for k in z.ort if z.dinge[k].art == "mensch"))
            if k and (w := z._bau(k[0], wer)):
                z.ereignisse = []
                z.sag(wer, "schau mal", "erzaehlen", gesehen=["baue", w, None], tut=wer)
                z.t += 20
                g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
        for art in ARTEN:
            if len(e.get(art, ())) >= je:
                continue
            fragt = z.rg.choice(sorted(k for k in z.ort if z.dinge[k].art == "mensch"))
            f = z.denk_frage(art, "ich", None, fragt)
            if not f or f["art"] != art:
                continue
            wo = G.faden, G.eben, G.letzte
            G.faden = None
            u, a = stelle_frage(g, z, f, fragt)
            werte(art, f, u, a)
            if art in ("farbe", "größe", "wo") and len(e.get("nachfrage", ())) < je * 2 and (nf := z.nachfrage(f, "ich", fragt)):
                G.eben = None
                u, a = stelle_frage(g, z, nf, fragt)
                werte("nachfrage", nf, u, a)
            G.faden, G.eben, G.letzte = wo
        if all(len(e.get(a, ())) >= je for a in ARTEN):
            break
    for x in bsp[:zeig]:
        print("  ", x)
    return {k: {u: round(v.count(u) / len(v), 3) for u in ("richtig", "falsch", "weiß nicht", "still")} | {"n": len(v)} for k, v in e.items()}


if __name__ == "__main__":
    pkl, saat, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    t = time.time()
    g, z = anfang(pkl, saat)
    for _ in range(n):
        schritt(g, z)
    t1 = time.time() - t
    Path(f"/tmp/g{saat}.pkl").write_bytes(pickle.dumps((g, z), 4))
    e = pruefe(g, z, saat, 30, zeig=int(sys.argv[4]) if len(sys.argv) > 4 else 0)
    print(f"{saat}: {t1:.0f}s Leben, {time.time() - t - t1:.0f}s Prüfung, Nächte {z.nacht}")
    for k, v in e.items():
        print(f"  {k:10} " + "  ".join(f"{a} {b}" for a, b in v.items()))
