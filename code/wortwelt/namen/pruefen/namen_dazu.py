"""Namen beibringen.   PYTHONHASHSEED=0 python namen_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [vor] [alt] [ohne]"""
import collections, copy, json, os, pickle, random, sys, time
from pathlib import Path
import hoehe_dazu as H, reden, viele_dazu as V, zahlen_dazu as Z, draussen_dazu as D
from draussen import Draussen
from namen import Hof6, NIE, ER
from kortex.worte import Worte


def pruefe(g0, z0, saat, runden=int(os.environ.get("RUNDEN", 40))):
    g, z = copy.deepcopy((g0, z0))
    r = z.r = random.Random(f"namenpruefung{saat}")
    z.rn, z.rg = random.Random(f"namenpruefung2{saat}"), random.Random(f"namenpruefung3{saat}")
    z.prüfung, g.worte.sucht, z.GARTEN, z.VIELE, z.ZAEHL, z.HOCH = True, False, 0, 0, 0, 0
    g.gespraech.FRAGT, g.gespraech.ERZAEHLT = "", False
    e, falsch = collections.defaultdict(list), []

    def werte(art, gut, *was):
        e[art].append(bool(gut))
        if not gut:
            falsch.append((art, *was))

    def sag(wer, satz, blick):
        z.ereignisse = []
        z.sag(wer, satz, "zeigen", blick=blick)
        z.t += 20
        g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)

    def tue(satz):
        wo = copy.deepcopy((g.worte, z.ort, z.platz))
        getan = V.tue(g, z, satz, 6)
        g.worte, z.ort, z.platz = wo
        g.gespraech.w = g.worte
        z.hand = None
        return getan

    def frage(f, fragt):
        w = copy.deepcopy((g.worte, g.gespraech))
        g.gespraech.faden = None
        z.ereignisse = []
        z._stelle(f, fragt)
        z.t += 20
        g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
        a = g.gespraech.antworte()
        u = z.urteil(f, a) if a else "still"
        g.worte, g.gespraech = w
        g.gespraech.w = g.worte
        return u, " ".join(a or ["-"])
    stamm = copy.deepcopy((g, z))
    for i in range(runden):
        if i:
            g, z = copy.deepcopy(stamm)
            r = z.r = random.Random(f"namenpruefung{saat}/{i}")
            z.rn, z.rg = random.Random(f"namenpruefung2{saat}/{i}"), random.Random(f"namenpruefung3{saat}/{i}")
        s = z.rn.choice(["kind", "kind", "frau", "mann", "hund"])
        a, b = z.neuer(s, NIE), z.neuer(s, NIE)
        c = z.neuer(z.rn.choice(["frau", "mann"]), NIE)
        z.neue_szene(dabei=[a, b, c])
        mama = next(k for k in z.ort if z.dinge[k].name in ("mama", "papa", "oma"))
        for mal in range(2):
            for k in z.rn.sample([a, b, c], 3):
                n, d = z.dinge[k].name, z.dinge[k]
                sag(mama, z.rn.choice([f"das ist {n}", f"{ER[d.g]} heißt {n}", f"da ist {n}"]), k)
        z.neue_szene(dabei=[a, b, c])                   # ein anderer Tag, andere Kleider
        z.hoch, z.klemmt = set(), set()
        z.wer = c
        for k in (a, b):
            n, spiel = z.dinge[k].name, r.choice([x for x in z.ort if z.dinge[x].art == "spielzeug"])
            for satz in (f"geh zu {n}", f"gib {n} {z.nenne(spiel, 'akk')}"):
                getan = [t for t in tue(satz) if t[0] != "nimm"][:1]
                werte("wer ist wer", getan and k in getan[0], satz, getan and z.dinge[getan[0][2] or getan[0][1]].name)
                werte("~vertauscht wer", getan and (a if k == b else b) in getan[0])
            u, w = frage(z.frage_name("ich", c, k), c)
            werte("wie heißt sie", u == "richtig", n, w)
            u, w = frage({"art": "wo", "satz": f"wo ist {n}", "blick": None, "an": "ich", "ding": k, "antworten": ["-"]}, c)
            werte("wo ist da", u == "richtig", n, w)
        u, w = frage(z.frage_name("ich", c, "du"), c)
        werte("wie heißt du", u == "richtig", w)
        u, w = frage(z.frage_name("ich", c, "ich"), c)
        werte("wie heiße ich", u == "richtig", z.dinge[c].name, w)
        t = z.machbar()
        kennt = r.choice([z.dinge[k].name for k in z.sorte if k not in (a, b, c) and z.dinge[k].art == "mensch"])
        neu = r.choice([n for n in NIE["f"] + NIE["m"] if n not in {d.name for d in z.dinge.values()}])
        satz = z.bittsatz(t)
        for art, n, soll in (("kortex gerufen", "kortex", True), ("anderer gerufen", kennt, False), ("nie gehörter gerufen", neu, False), ("ohne ruf", None, True)):
            x = z.rufe(n, satz) if n else satz
            werte(art, bool(tue(x)) == soll, x)
        z.neue_szene(dabei=[b, c])
        z.wer = c
        u, w = frage({"art": "fehlt", "satz": f"wo ist {z.dinge[a].name}", "blick": None, "an": "ich", "ding": a, "antworten": ["-"]}, c)
        werte("wo ist fort", u == "richtig" or w == "-", z.dinge[a].name, w)
    return {k: round(sum(x) / len(x), 3) for k, x in sorted(e.items())}, falsch


if __name__ == "__main__":
    H.Hof, H.Hoehe = Hof6, Draussen
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    alt = {k: getattr(Hof6, k) for k in ("NIE_SO", "NIE", "NIE_TUN")}
    Hof6.REDEN, Hof6.HOCH, Hof6.NIE_SO, Hof6.NIE, Hof6.NIE_TUN, Hof6.MEHR = .4, .1, set(), set(), set(), ("tat", "gefühl", "gefühl", "gefühl", "wer", "wer", "name")      # Früheres bleibt im Wechsel dabei
    Hof6.ZAEHL, Hof6.VIELE, Hof6.UNGEWOHNT = .05, .1, float(os.environ.get("UNGEWOHNT", .2))
    Hof6.NIE_MEHR, Hof6.NIE_GEZAEHLT, Hof6.NIE_SUMME = set(), set(), set()
    Worte.NAMEN = "ohne" not in sys.argv
    zeig = lambda *a: print(saat, *a, f"{time.time() - t:.0f}s", flush=True)

    def altes(g, z):
        g, z = copy.deepcopy((g, z))
        z.__dict__.update(alt)
        z.VIELE = z.ZAEHL = z.UNGEWOHNT = z.BENANNT = 0
        garten = D.pruefe(g, z, saat)[0]
        z.GARTEN = 0
        z.neue_szene()
        g.wahrnehmen(z.wahrnehmung())
        return {**H.alt(g, z, saat), "garten": garten, "zahlen": Z.pruefe(g, z, saat, 20)[0]}
    g, z = H.anfang(pkl, saat)
    Hof6.aus6(z, saat)
    z.neue_szene()
    g.wahrnehmen(z.wahrnehmung())
    if "vor" in sys.argv:
        zeig("vorher", json.dumps({**pruefe(g, z, saat)[0], **(altes(g, z) if "alt" in sys.argv else {})}, ensure_ascii=False))
    for i in range(2):
        for _ in range(n // 2):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        e, falsch = pruefe(g, z, saat)
        zeig((i + 1) * n // 2, json.dumps(e, ensure_ascii=False))
    for f in falsch[:40]:
        print("   ", *f)
    if "alt" in sys.argv:
        zeig("nachher", json.dumps(altes(g, z), ensure_ascii=False))
