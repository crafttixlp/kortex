"""Mehrzahl und Zahlen beibringen.   PYTHONHASHSEED=0 python zahlen_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [alles] [alt] [vor]"""
import collections, copy, json, pickle, random, sys, time
from pathlib import Path
import draussen_dazu as D, hoehe_dazu as H, leben, reden, viele_dazu as V
from draussen import Draussen
from zahlen import MEHRZAHL, ZAHLEN, Hof4

NIE = dict(NIE_GEZAEHLT=set(Hof4.NIE_GEZAEHLT), NIE_SUMME=set(Hof4.NIE_SUMME), NIE_MEHR=set(Hof4.NIE_MEHR))


def frage(g, z, f, fragt):
    G = g.gespraech
    z.ereignisse = []
    z.t += 520
    z.wer = fragt
    z.sage(f["satz"], "frage", an="ich")
    G.faden = None
    g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
    a = G.antworte()
    return a, z.urteil(f, a) if a else "still"


def pruefe(g0, z0, saat, je=50, tausch=False):
    g, z = copy.deepcopy((g0, z0))
    if tausch:                          # Gegenprobe: dieselben Worte, aber jedes meint, was sonst ein anderes meint
        Z, r = g.gespraech.zahlen, random.Random(f"tausch{saat}")
        reihe = Z.reihe()
        neu = dict(zip(reihe, r.sample(reihe, len(reihe))))
        Z.nach = {neu.get(w, w): {neu.get(x, x): n for x, n in d.items()} for w, d in Z.nach.items()}
        w = sorted(Z.sinn.kraft)
        Z.sinn.kraft = dict(zip(r.sample(w, len(w)), [Z.sinn.kraft[x] for x in w]))
    r = z.r = random.Random(f"zahlen{saat}")
    z.prüfung, g.worte.sucht = True, False
    z.__dict__.update(NIE)
    e, falsch = collections.defaultdict(list), []
    for i in range(je * 14):
        z.neue_szene()
        nie = i % 2 == 1
        z.zaehlszene(nie)
        fragt = next(k for k in z.ort if z.dinge[k].art == "mensch")
        for art in z.ZAHLARTEN:
            name = art + " nie" * nie
            if len(e[name]) >= je or not (f := z.zahlfrage(art, nie)):
                continue
            wo = copy.deepcopy(g.worte), copy.deepcopy(g.gespraech.__dict__.get("_zahlen"))
            a, u = frage(g, z, f, fragt)
            e[name].append(u == "richtig")
            if u != "richtig":
                falsch.append((name, f["satz"], " ".join(a or ["-"]), f["antworten"][0]))
            if art == "menge":
                e[f"menge {'6-10' if f['zahl'] > 5 else '1-5'}"].append(u == "richtig")
        if len(z.mengen) == 1 and not nie or nie:       # gib mir ... Bälle: Anzahlen bis 10
            n = r.choice(sorted(z.mengen))
            da = len(z.mengen[n])
            if da > 1 and len(e["gib" + " nie" * nie]) < je:
                m = {"v": r.choice(["reiche", "wirf", "schüttle"]), "name": n, "n": r.randint(2, da), "alle": False, "ks": list(z.mengen[n])}
                z.wer = fragt
                satz = z.mehrsatz(m)
                wo = copy.deepcopy((g.worte, z.ort, z.platz))
                getan = V.tue(g, z, satz)
                g.worte, z.ort, z.platz = wo
                g.gespraech.w = g.worte
                z.hand = None
                e["gib" + " nie" * nie].append(ok := z.mehr_richtig(m, getan))
                if not ok:
                    falsch.append(("gib", satz, len([t for t in getan if t[0] == m["v"]]), sorted({t[0] for t in getan})))
    return {k: round(sum(x) / len(x), 3) for k, x in sorted(e.items())}, falsch


if __name__ == "__main__":
    H.Hof, H.Hoehe = Hof4, Draussen
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    alt = {k: getattr(Hof4, k) for k in ("NIE_SO", "NIE", "NIE_TUN")}       # die Prüfungen von früher brauchen sie noch
    Hof4.REDEN, Hof4.HOCH, Hof4.NIE_SO, Hof4.NIE, Hof4.NIE_TUN = .3, .1, set(), set(), set()
    Hof4.MEHR = ("tat", "tat", "gefühl")
    if "reden" in sys.argv:             # zum Schluss mehr Gespräche und weniger Zahlen, damit nichts verblasst
        Hof4.REDEN, Hof4.ZAEHL, Hof4.MEHR = .65, .1, ("tat", "wer", "wer", "wer", "gefühl")
    if "alles" in sys.argv:
        Hof4.NIE_MEHR, Hof4.NIE_GEZAEHLT, Hof4.NIE_SUMME = set(), set(), set()
    zeig = lambda *a: print(saat, *a, f"{time.time() - t:.0f}s", flush=True)

    def haus(g, z):
        g, z = copy.deepcopy((g, z))
        z.__dict__.update(alt)
        z.GARTEN = z.VIELE = z.ZAEHL = 0
        z.neue_szene()
        g.wahrnehmen(z.wahrnehmung())
        return H.alt(g, z, saat)

    def garten(g, z):
        g, z = copy.deepcopy((g, z))
        z.__dict__.update(alt)
        z.VIELE = z.ZAEHL = 0
        return D.pruefe(g, z, saat)[0]

    def mehrzahl(g, z):
        g, z = copy.deepcopy((g, z))
        z.ZAEHL, z.GRENZE = 0, 4
        return V.pruefe(g, z, saat)
    g, z = H.anfang(pkl, saat)
    if "vor" in sys.argv:
        zeig("vorher", json.dumps({**haus(g, z), "garten": garten(g, z)}, ensure_ascii=False))
    for i in range(2):
        for _ in range(n // 2):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        e, falsch = pruefe(g, z, saat)
        m, fm = mehrzahl(g, z)
        zeig((i + 1) * n // 2, " ".join(g.gespraech.zahlen.reihe()), json.dumps({**e, "mehrzahl": m}, ensure_ascii=False))
    zeig("vertauscht", json.dumps(pruefe(g, z, saat, 20, True)[0], ensure_ascii=False))
    for f in falsch[:30] + fm[:8]:
        print("   ", f)
    if "alt" in sys.argv:
        zeig("nachher", json.dumps({**haus(g, z), "garten": garten(g, z)}, ensure_ascii=False))
