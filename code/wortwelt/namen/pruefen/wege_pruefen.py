"""Orte und Wege: Prüfungen ohne Rückmeldung. python wege_pruefen.py <stand.pkl> <saat> <schritte> <ziel.pkl|-> [WO]"""
import copy, json, pickle, random, sys, time
from pathlib import Path
import leben
from wege import WEGE, Wege, RICHTUNG
from zuhause import SPIELZEUG, FARBEN


def weiter(g, z):
    """Ein Leben ohne Plätze bekommt den neuen Körper"""
    Wege.aus(z)
    h = z.hallo()
    for f in h["faehigkeiten"]:
        g.faehig[f["name"]] = (f.get("argumente") or [None])[0]
        g.instinkt.setdefault(f["name"], set(f.get("hilft") or ()))
    g.arten = {n: a.get("arten") for n, a in g.faehig.items() if a}
    W = g.worte
    W.faehig = {n: a for n, a in g.faehig.items() if a and n != "schau"}
    W.lage_alles, W.lage_bild, W.lage_irgend, W.lage_wort, W.lage_folge, W.lage_da, W.hier = [0.0, {}, {}, {}], {}, [0.0, {}, {}, {}], [1.0, 1.0], [1.0, 1.0], {}, []
    g.wahrnehmen(z.wahrnehmung())
    return g, z


def pruefe(g0, z0, saat, je=40, blind=False):
    g, z = copy.deepcopy((g0, z0))
    z.r = r = random.Random(f"wege{saat}")
    z.prüfung, g.worte.sucht, z.zeige_wo = True, False, not blind
    e, falsch = {}, []

    def frag(name, satz, tat):
        wo = copy.deepcopy(g.worte); platz, ich, ort = copy.deepcopy(z.platz), list(z.ich_da), dict(z.ort)
        gut = leben.frage(g, z, satz, tat, "")
        m = leben.TEILE.pop()[5]
        if not gut:
            falsch.append((name, satz, tat, m, z.dinge[m[1]].name + "/" + str(z.dinge[m[1]].farbe) if m and m[1] in z.dinge else None))
        e.setdefault(name, []).append(gut)
        g.worte, z.platz, z.ich_da, z.ort, z.hand = wo, platz, ich, ort, None
    for i in range(je):
        z.neue_szene()
        w = r.choice([w for w, a in WEGE.items() if a not in z.NIE])
        frag("weg", z.wegsatz(w), ("geh", w, None))
        w = r.choice([w for w, a in WEGE.items() if a in z.NIE])
        frag("weg nie gehört", z.wegsatz(w), ("geh", w, None))
    zahl = {"ort": 0, "neben usw.": 0, "nur ding": 0}
    while min(zahl.values()) < je:
        n = r.choice(list(SPIELZEUG)); fs = r.sample(list(FARBEN), 2); gr = r.random() < .5
        x, y = z.regal[n, fs[0], gr], z.regal[n, fs[1], gr]
        z.neue_szene([x, y] + [z.regal[m, r.choice(list(FARBEN)), r.random() < .5] for m in r.sample([m for m in SPIELZEUG if m != n], 5)])
        z.hoch, z.klemmt = set(), set(); z.platz = {}; z.stelle()
        v = r.choice(["nimm", "schüttle", "geh_hin", "reiche"])
        t = (v, x, z.wer if v == "reiche" else None)
        for name, i, rel in (("ort", 1, False), ("neben usw.", 1, True), ("nur ding", 2, True)):
            l = [a for a in z.lagen(x) if a[i] and a[3] == rel]
            if name != "nur ding":          # nur zählen, wenn der Ort wirklich entscheidet
                l = [a for a in l]
            if l and zahl[name] < je:
                zahl[name] += 1
                frag(name, z.wo_bitte(t, r.choice(l)[0], name == "nur ding"), t)
    return {k: round(sum(x) / len(x), 3) for k, x in e.items()}, falsch


if __name__ == "__main__":
    pkl, saat, n, ziel = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    Wege.WO = float(sys.argv[5]) if len(sys.argv) > 5 else Wege.WO
    g, z = weiter(*pickle.loads(Path(pkl).read_bytes()))
    t = time.time()
    leben.lebe(g, z, n)
    if ziel != "-":
        Path(ziel).write_bytes(pickle.dumps((g, z), protocol=4))
    t1 = time.time() - t
    e, falsch = pruefe(g, z, saat)
    a = leben.pruefe(g, z, saat, 80)
    print(json.dumps({"saat": saat, "schritte": n, **e, "alte bitten": a["neu"], "reihenfolge": a["reihenfolge"], "s": [round(t1), round(time.time() - t)]}, ensure_ascii=False))
    for f in falsch:
        print("   ", f, file=sys.stderr)
