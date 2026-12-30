"""Ungewohnte Bitten beibringen.   PYTHONHASHSEED=0 python frei_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [geheim] [alt] [vor]
Ohne "geheim" wird mit jeder fünften Übungsform geprüft, die er dann nicht zu hören bekommt."""
import collections, copy, json, os, pickle, random, sys, time
from pathlib import Path
import hoehe_dazu as H, reden, viele_dazu as V, zahlen_dazu as Z, draussen_dazu as D
from draussen import Draussen
from frei import FREI2, Hof5
from kortex.worte import Worte


def pruefe(g0, z0, saat, formen, je=14):
    """je Form je Fähigkeit -> anteil richtig, je Bauplan falls bekannt"""
    g, z = copy.deepcopy((g0, z0))
    r = z.r = random.Random(f"frei{saat}")
    z.prüfung, g.worte.sucht, z.VIELE, z.ZAEHL, z.GRENZE = True, False, .6, 0, 4
    e, falsch = collections.defaultdict(list), []
    plan = {s: p for fs in formen.values() for s, *p in [(f if isinstance(f, list) else [f]) for f in fs]}
    offen = collections.Counter({v: je for v in formen})
    for _ in range(je * 60):
        z.neue_szene()
        z.t += 500
        for _ in range(12):
            t = z.ausgedacht()
            v, x, y = t
            if not offen[v] or z.wer in (x, y) or x in z.hoch or x in z.klemmt:
                continue
            f = r.choice(list(formen[v]))
            f, p = f if isinstance(f, list) else (f, 0)
            satz = z.ungewohnt(t, {v: [f]}) if not ("_mehr_" in f and (z.dinge[x].name not in V.MEHRZAHL or sum(z.dinge[k].name == z.dinge[x].name for k in z.ort) < 2) or "_art_" in f and not z.dinge[x].farbe) else None
            if not satz:
                continue
            offen[v] -= 1
            erlaubt = z.gemeint(x, satz)
            wo = copy.deepcopy((g.worte, z.ort, z.platz))
            getan = V.tue(g, z, satz, 6)
            g.worte, z.ort, z.platz = wo
            g.gespraech.w = g.worte
            z.hand = None
            tat = [t for t in getan if v == "nimm" or t[0] != "nimm"][:1]
            gut = bool(tat) and tat[0][0] == v and tat[0][1] in erlaubt and (y is None or tat[0][2] == y)
            for n in ("alle", v, f"plan {p}"):
                e[n].append(gut)
            if tat and tat[0][0] != v:
                e["!falsche tätigkeit"].append(1)
            elif not gut:
                e["!falsches ding" if tat else "!nichts"].append(1)
            if not gut:
                falsch.append((v, satz, [(a, *(z.dinge[k].name if k in z.dinge else k for k in b)) for a, *b in getan[:3]]))
            break
        if not any(offen.values()):
            break
    n = len(e["alle"])
    return {k: round(sum(x) / (n if k[0] == "!" else len(x)), 2) for k, x in e.items()}, falsch


if __name__ == "__main__":
    H.Hof, H.Hoehe = Hof5, Draussen
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    alt = {k: getattr(Hof5, k) for k in ("NIE_SO", "NIE", "NIE_TUN")}
    Hof5.REDEN, Hof5.HOCH, Hof5.NIE_SO, Hof5.NIE, Hof5.NIE_TUN, Hof5.MEHR = .15, .1, set(), set(), set(), ("tat", "tat", "gefühl")
    Hof5.ZAEHL, Hof5.VIELE = .1, .3
    Hof5.NIE_MEHR, Hof5.NIE_GEZAEHLT, Hof5.NIE_SUMME = set(), set(), set()
    Hof5.PROBE = "geheim" not in sys.argv
    formen = json.loads((Path(__file__).parent / "saetze_frei_geheim.json").read_text(encoding="utf-8")) if "geheim" in sys.argv else {v: fs[::5] for v, fs in FREI2.items()}
    Worte.VAGE = float(os.environ.get("VAGE", Worte.VAGE))
    zeig = lambda *a: print(saat, *a, f"{time.time() - t:.0f}s", flush=True)

    def altes(g, z):
        g, z = copy.deepcopy((g, z))
        z.__dict__.update(alt)
        z.VIELE = z.ZAEHL = z.UNGEWOHNT = 0
        garten = D.pruefe(g, z, saat)[0]
        z.GARTEN = 0
        z.neue_szene()
        g.wahrnehmen(z.wahrnehmung())
        return {**H.alt(g, z, saat), "garten": garten, "zahlen": Z.pruefe(g, z, saat, 20)[0]}
    g, z = H.anfang(pkl, saat)
    if "vor" in sys.argv:
        zeig("vorher", json.dumps({**pruefe(g, z, saat, formen)[0], **(altes(g, z) if "alt" in sys.argv else {})}, ensure_ascii=False))
    k = int(os.environ.get("TEILE", 2))
    for i in range(k):
        for _ in range(n // k):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        e, falsch = pruefe(g, z, saat, formen)
        if "geheim" not in sys.argv:
            e["geübte formen"] = pruefe(g, z, saat, {v: [f for j, f in enumerate(fs) if j % 5] for v, fs in FREI2.items()})[0]["alle"]
        zeig((i + 1) * n // k, json.dumps(e, ensure_ascii=False))
    if "geheim" not in sys.argv:
        for f in falsch[:60]:
            print("   ", f)
    if "alt" in sys.argv:
        zeig("nachher", json.dumps(altes(g, z), ensure_ascii=False))
