"""Zusammenhänge im Satz beibringen.   PYTHONHASHSEED=0 python bezug_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [ohne] [alt] [vor] [geheim=<ordner>]
ohne: derselbe Unterricht ohne den neuen Lernweg. geheim: Muster eines anderen Verfassers (saetze_bezug_geheim_a.json, _b.json) statt der zurückgehaltenen Übungsformen."""
import collections, copy, json, os, pickle, random, sys, time
from pathlib import Path
import draussen_dazu as D, frei_dazu as F, hoehe_dazu as H, leben, reden, zahlen_dazu as Z
import bezug
from bezug import BITTEN, EINS, ZWEI, Hof7
from draussen import Draussen
from frei import FREI2
from kortex.worte import Worte

NIE = {"EINS": EINS[::4], "ZWEI": ZWEI[::4]}            # diese Anfänge und je eine Bitte hört er beim Einstellen nie


def zurueckhalten():
    bezug.EINS, bezug.ZWEI = [x for x in EINS if x not in NIE["EINS"]], [x for x in ZWEI if x not in NIE["ZWEI"]]
    nie = {v: fs[2] for v, fs in BITTEN.items()}
    for v in BITTEN:
        BITTEN[v] = [f for f in BITTEN[v] if f != nie[v]]
    return {v: [f"{a} {t} {nie[v]}" for a in NIE["EINS"] + NIE["ZWEI"] for t in ("|", "") if t or "{a_" in a] for v in BITTEN}


def tue(g, z, vor, satz, schritte=6):
    z.ereignisse, z.getan, z.hand = [], [], None
    if vor:
        z.sage(vor, "frage")
    z.sage(satz, "bitte")
    z.t += 520
    z.leben = z.hunger = 1.0
    g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
    for _ in range(schritte):
        if not g.worte.bitte or leben.schritt(g, z)[0] == "schau":
            break
    g.worte.bitte = None
    return list(z.getan)


def pruefe(g0, z0, saat, formen, je=12):
    """Bitten mit Fürwort, ohne Rückmeldung"""
    g, z = copy.deepcopy((g0, z0))
    r = z.r = random.Random(f"bezug{saat}")
    z.prüfung, g.worte.sucht, z.VIELE, z.ZAEHL = True, False, .3, 0
    e, falsch = collections.defaultdict(list), []
    offen = {(v, f): 0 for v, fs in formen.items() for f in fs}
    ziel = {v: je for v in formen}
    for _ in range(je * 120):
        if not any(ziel.values()):
            break
        z.neue_szene()
        z.t += 500
        for _ in range(12):
            t = z.ausgedacht()
            v, x, y = t
            if not ziel.get(v) or x in z.hoch or x in z.klemmt:
                continue
            f = min((f for f in formen[v]), key=lambda f: (offen[v, f], r.random()))
            s = z.bezugsatz(t, f)
            if not s:
                continue
            offen[v, f] += 1
            ziel[v] -= 1
            erlaubt = z.gemeint(x, z.sagt_x)
            wo = copy.deepcopy((g.worte, z.ort, z.platz))
            getan = tue(g, z, *s)
            g.worte, z.ort, z.platz = wo
            g.gespraech.w = g.worte
            z.hand = None
            tat = [t for t in getan if v == "nimm" or t[0] != "nimm"][:1]
            gut = bool(tat) and tat[0][0] == v and tat[0][1] in erlaubt and (y is None or tat[0][2] == y)
            art = ("zwei Sätze" if s[0] else "ein Satz") + (", zwei Dinge" if "{a_" in f else ", ein Ding")
            for n in ("alle", v, art):
                e[n].append(gut)
            if not gut:
                falsch.append((v, " | ".join(filter(None, s)), [(a, *(z.dinge[k].name if k in z.dinge else k for k in b)) for a, *b in getan[:3]]))
            break
    return {k: round(sum(x) / len(x), 3) for k, x in sorted(e.items())}, falsch


if __name__ == "__main__":
    H.Hof, H.Hoehe = Hof7, Draussen
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    geheim = next((Path(a[7:]) for a in sys.argv if a.startswith("geheim=")), None)
    alt = {k: getattr(Hof7, k) for k in ("NIE_SO", "NIE", "NIE_TUN")}
    Hof7.REDEN, Hof7.HOCH, Hof7.NIE_SO, Hof7.NIE, Hof7.NIE_TUN, Hof7.MEHR = float(os.environ.get("REDEN", .25)), .1, set(), set(), set(), ("tat", "gefühl", "gefühl", "wer", "name")
    Hof7.ZAEHL, Hof7.VIELE, Hof7.UNGEWOHNT = .1, .3, float(os.environ.get("UNGEWOHNT", .5))
    Hof7.BITTEN = float(os.environ.get("BITTEN", .5))
    Hof7.WO = float(os.environ.get("WO", .8))
    Hof7.NIE_MEHR, Hof7.NIE_GEZAEHLT, Hof7.NIE_SUMME = set(), set(), set()
    Hof7.PROBE = not geheim
    if geheim:
        a, b = (json.loads((geheim / f"saetze_bezug_geheim_{x}.json").read_text(encoding="utf-8")) for x in "ab")
    else:
        a, b = {v: fs[::5] for v, fs in FREI2.items()}, zurueckhalten()
    Worte.BEZUG = "ohne" not in sys.argv
    from kortex.bezug import Bezug
    for x in ("TEMPO", "HALB", "HOECHST"):
        setattr(Bezug, x, float(os.environ.get(x, getattr(Bezug, x))))
    zeig = lambda *x: print(saat, *x, f"{time.time() - t:.0f}s", flush=True)

    def altes(g, z):
        g, z = copy.deepcopy((g, z))
        z.__dict__.update(alt)
        z.VIELE = z.ZAEHL = z.UNGEWOHNT = z.FUERWORT = 0
        garten = D.pruefe(g, z, saat)[0]
        z.GARTEN = 0
        z.neue_szene()
        g.wahrnehmen(z.wahrnehmung())
        return {**H.alt(g, z, saat), "garten": garten, "zahlen": Z.pruefe(g, z, saat, 20)[0]}

    def messe(was):
        e, f1 = F.pruefe(g, z, saat, a, int(os.environ.get("JE", 14)))
        f, f2 = pruefe(g, z, saat, b, int(os.environ.get("JEB", 12)))
        zeig(was, json.dumps({"ungewohnt": e, "fürwort": f}, ensure_ascii=False))
        return f1 + f2
    g, z = H.anfang(pkl, saat)
    if "vor" in sys.argv:
        messe("vorher")
        if "alt" in sys.argv:
            zeig("altes vorher", json.dumps(altes(g, z), ensure_ascii=False))
    k = int(os.environ.get("TEILE", 2))
    for i in range(k):
        for _ in range(n // k):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        falsch = messe((i + 1) * n // k)
    if not geheim:
        for f in falsch:
            print("   ", f)
    if "alt" in sys.argv:
        zeig("altes nachher", json.dumps(altes(g, z), ensure_ascii=False))
