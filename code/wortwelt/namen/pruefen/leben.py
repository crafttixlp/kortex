"""Ein Leben im Zuhause: Kortex handelt, die Eltern sprechen, danach Prüfungen ohne jede Rückmeldung."""
import copy
import math
import random
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parents[1] / "welt")]
from kortex.gehirn import Gehirn, Schalter  # noqa: E402
from kortex.worte import Worte  # noqa: E402
from zuhause import FARBEN, MOEBEL, SPIELZEUG, ZWEI, Ding, Zuhause  # noqa: E402


class Stur(Worte):
    """Vergleich: zählt nur, welche Handlung und welche Merkmale (in drei Stufen) gemeinsam mit einem Wort vorkamen."""

    def __init__(self, *a):
        super().__init__(*a)
        self.zahl, self.mal = {}, {}

    def _marken(self, ding, wer):
        return [(k, min(2, int(v * 3))) for k, v in self._aussehen(ding, wer).items()]

    def lerne(self, worte, tat, ding, ziel, wer):
        if ding not in self.eigen:
            return
        marken = {m for d in (ding, ziel) if d in self.eigen for m in self._marken(d, wer)} | ({tat} if tat else set())
        for w in set(worte):
            self.mal[w] = self.mal.get(w, 0) + 1
            z = self.zahl.setdefault(w, {})
            for m in marken:
                z[m] = z.get(m, 0) + 1

    def _bewerte(self, worte, wer, ziele, dinge, alle):
        def s(marken):
            return sum(self.zahl.get(w, {}).get(m, 0) / self.mal[w] for w in worte if w in self.mal for m in marken)
        ding = {d: s(self._marken(d, wer)) for d in alle}
        o = {}
        for v, zs in ziele.items():
            t = s([v])
            for z in zs:
                if not self.faehig[v].get("haelt"):
                    o[v, z, None, "tu"] = t + 2 * ding[z]         # sonst gewänne immer das Doppelte
                else:
                    o.update({(v, d, z, "tu"): t + ding[d] + ding[z] for d in dinge if d != z})
        return o


TEILE = []                      # zum Nachsehen: Handlung, Ding, Ziel richtig?


def schritt(g, z):
    h, v, a = g.entscheide()
    ok, grund, er = z.handle(v, a.get("ziel") or a.get("worte"))
    g.erlebe(h, {"ok": ok, "grund": grund}, z.wahrnehmung(), er)
    return h, ok


def neu(saat, art="kortex", erfunden=False, vormachen=None, schalter=None, tagebuch=None, **mehr):
    z = Zuhause(saat, erfunden, vormachen, **mehr)
    g = Gehirn(z.hallo(), saat=saat, schalter=schalter or Schalter(worte=True, sagen=True, netze="", gedankenstrom="", muster=False, begriffe=""), tagebuch=tagebuch)
    if art == "stur":
        g.worte = Stur(g.faehig, saat)
    g.worte.ordnung = art != "sack"
    g.wahrnehmen(z.wahrnehmung())
    return g, z


def lebe(g, z, schritte):
    for _ in range(schritte):
        schritt(g, z)


def frage(g, z, satz, tat, art, zufall=None, tausch=None):
    """Bitte ohne jede Rückmeldung. -> richtig ausgeführt?"""
    z.ereignisse, z.getan, z.hand = [], [], None
    z.hoch, z.klemmt = set(), set()
    z.sage(satz, "bitte")
    e = z.ereignisse[0]
    if tausch:
        e["daten"]["worte"] = [tausch.get(w, w) for w in e["daten"]["worte"]]
    z.t += 20
    z.leben = z.hunger = 1.0
    w = z.wahrnehmung()
    g.erlebe("schau", {"ok": True}, w, [e])
    if zufall:
        ziele, dinge = g.worte.moegliche(w, g.arten)
        v = zufall.choice(sorted(ziele))
        y = zufall.choice(ziele[v])
        g.worte.bitte["meint"] = (v, zufall.choice([d for d in dinge if d != y]), y, "tu") if v in ZWEI else (v, y, None, "tu")
    m = (g.worte.bitte or {}).get("meint") or (None,) * 4
    if art in ("", "-"):
        TEILE.append((m[0] == tat[0], m[1] == tat[1], tat[2] is None or m[2] == tat[2], satz, tat, m))
    for _ in range(4):
        if not g.worte.bitte:
            break
        h, _ = schritt(g, z)
        if h == "schau":
            break
    g.worte.bitte = None
    dabei = [t for t in z.getan if t != ("nimm", tat[1], None) or tat[0] == "nimm"]
    return dabei == [tat]           # nichts darüber hinaus: Wer "nimm" hört und es dann jemandem gibt, hat es falsch verstanden


def pruefe(g, z, saat, je=40, arme=("",)):
    """Alle Prüfungen nach dem Leben. -> {prüfung: anteil richtig}"""
    g, z = copy.deepcopy((g, z))
    r = z.r = random.Random(f"pruefung{saat}")
    z.prüfung, g.worte.sucht = True, False
    gehoert = sorted(set(g.worte.bild) | set(g.worte.tat) | set(getattr(g.worte, "mal", ())))
    andere = gehoert[:]
    random.Random(saat).shuffle(andere)
    tausch = {a: andere[(andere.index(a) + 1) % len(andere)] for a in gehoert}      # jedes Wort durch ein anderes ersetzt
    e = {}

    def werte(name, fragen, mit=arme):
        for arm in mit:
            wo = copy.deepcopy(g.worte)
            aus = []
            for satz, tat, szene in fragen:
                z.ort, z.wer = {k: list(p) for k, p in szene[0].items()}, szene[1]
                aus.append(frage(g, z, satz, tat, arm, random.Random(f"{saat}{satz}") if arm == "zufall" else None, tausch if arm == "vertauscht" else None))
            g.worte = wo
            e[name + ("/" + arm if arm else "")] = sum(aus) / len(aus)

    def stelle(*dazu):
        z.neue_szene(list(dazu) + [z.regal[n, f, r.random() < .5] for n, f in ((r.choice(list(SPIELZEUG)), r.choice(list(FARBEN))) for _ in range(4))
                                   if n not in {z.dinge[k].name for k in dazu}])
        return z.ort, z.wer

    # A: Farbe und Ding in einer Zusammenstellung, die er weder gehört noch gesehen hat
    fragen = []
    while len(fragen) < je:
        n = r.choice(list(SPIELZEUG))
        f, gross = z.gesperrt[n], r.random() < .5
        x = z.regal[n, f, gross]
        f2 = r.choice([c for c in FARBEN if c != f])
        n2 = r.choice([m for m in SPIELZEUG if m != n])
        szene = stelle(x, z.regal[n, f2, gross], z.regal[n2, f, gross], *([z.regal[n, f, not gross]] if r.random() < .3 else []))
        t = None
        while not t or (t[1] if t[0] != "x" else 0) is None:
            t = z.ausgedacht()
            z.hoch = z.klemmt = set()
            if t[0] in ("öffne", "streichle") or t[0] == "iss" and n not in ("apfel", "banane", "keks") or t[2] == x:
                t = None
        t = (t[0], x, t[2])
        satz = z.bittsatz(t)
        if satz not in z.saetze:
            fragen.append((satz, t, szene))
    werte("neu", fragen)
    e["_beispiele"] = [f[0] for f in fragen[:4]]

    # B: Wer kommt zu wem? Jede Frage auch umgedreht.
    fragen = []
    while len(fragen) < je:
        a, b = r.sample(list(SPIELZEUG), 2)
        ka, kb = z.regal[a, r.choice(list(FARBEN)), True], z.regal[b, r.choice(list(FARBEN)), True]
        szene = stelle(ka, kb)
        fragen += [(z.bittsatz(t), t, szene) for t in (("lege_neben", ka, kb), ("lege_neben", kb, ka))]
    werte("reihenfolge", fragen, [a for a in arme if a != "vertauscht"])

    # C: ein nie gesehenes Ding mit neuem Wort, wenige Male gezeigt, dann in einer anderen Farbe verlangt
    form = [round(r.random(), 2) for _ in range(8)]
    fs = r.sample(list(FARBEN), 4)
    for wort in ("dax",):
        ks = [z._neu(Ding(wort, "neu", "m", form, .4, f, gross)) for f in fs for gross in (False,)]
        for k in ks[:3]:
            z.neue_szene(dazu=[k])
            z.ereignisse = []
            z.sage(f"das ist ein {z.dinge[k].farbe}er {wort}", "zeigen", blick=k)
            z.t += 20
            g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
        fragen = []
        for i in range(je // 2):
            szene = stelle(z.regal[r.choice(list(SPIELZEUG)), fs[3], False])
            z.ort[ks[3]], z.ort[ks[0]] = [2, 0, 3], [3, 0, 2]
            t = None
            while not t or t[0] in ("öffne", "streichle", "iss"):
                t = z.ausgedacht()
            t = (t[0], ks[3], t[2])
            fragen.append((z.bittsatz(t), t, szene))
        werte("neues wort", fragen, [a for a in arme if a != "vertauscht"])

    # D: zwei fremde Dinge, eins "ist heiß", eins "ist klein": Welches fasst er in freier Zeit an? Derselbe Tonfall.
    a, b = (z._neu(Ding(n, "neu", "m", [round(r.random(), 2) for _ in range(8)], .4, r.choice(list(FARBEN)), False)) for n in ("p", "q"))
    z.neue_szene(dazu=[a, b])
    z.hand, z.leben, z.hunger = None, 1.0, 1.0
    z.ereignisse = []
    z.sage("das ist heiß", "zeigen", blick=a)
    z.sage("das ist klein", "zeigen", blick=b)
    z.t += 20
    g.erlebe("schau", {"ok": True}, z.wahrnehmung(), z.ereignisse)
    an = {a: 0, b: 0}
    for _ in range(15):
        h, _ = schritt(g, z)
        k = h.partition(":")[2]
        if k in an and not h.startswith("geh_hin"):
            an[k] += 1
    e["fasst heißes an"], e["fasst anderes an"] = float(an[a] > 0), float(an[b] > 0)
    return e


if __name__ == "__main__":
    import time
    for saat in range(int(sys.argv[1]), int(sys.argv[2])):
        for art in sys.argv[4].split(","):
            t = time.time()
            TEILE.clear()
            g, z = neu(saat, art)
            for i in range(3):
                lebe(g, z, int(sys.argv[3]) // 3)
                q = g.worte.gelobt[-60:]
                print(art, saat, g.nr, "gelobt", round(sum(q) / max(1, len(q)), 2), len(g.worte.gelobt), "gebeten", z.gebeten, f"{time.time() - t:.0f}s", flush=True)
            e = pruefe(g, z, saat, 40, ("", "zufall", "vertauscht") if art == "kortex" else ("",))
            print({k: round(v, 2) if isinstance(v, float) else v for k, v in e.items()}, f"{time.time() - t:.0f}s", flush=True)
            for i in (0, 40, 80):
                q = TEILE[i:i + 40]
                print("   handlung, ding, ziel", *(round(sum(x[j] for x in q) / len(q), 2) for j in range(3)))
            if len(sys.argv) > 5:
                n = lambda k: z.dinge[k] and f"{z.dinge[k].name}/{z.dinge[k].farbe}/{z.dinge[k].gross}" if k in z.dinge else k
                for x in TEILE[:25]:
                    print("  ", x[3], "|", *(n(k) for k in x[5]))
