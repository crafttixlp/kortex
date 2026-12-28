"""Zweite Stufe: selbst sprechen, "nicht" und "aber nicht", freie Bitten. Prüfungen nach dem Leben, ohne jede Rückmeldung."""
import copy
import json
import random
import sys
from pathlib import Path

import leben
from leben import FARBEN, SPIELZEUG, ZWEI, frage, schritt
from zuhause import FREI

GEHEIM = Path("/root/geheim/saetze_geheim2.json")
if not GEHEIM.exists():
    GEHEIM = Path(__file__).resolve().parents[1] / "welt" / "saetze_geheim2.json"
VOLL = {"frei": True, "nein": True, "reden": "eltern"}
ESSBAR = ("apfel", "banane", "keks")


NORMAL = None
ALLE = {v: list(fs) for v, fs in FREI.items()}


def szene(z, r, *dazu, sperre=()):
    namen = {z.dinge[k].name for k in dazu} | set(sperre)
    z.neue_szene([*dazu, *(z.regal[n, f, r.random() < .5] for n, f in ((r.choice(list(SPIELZEUG)), r.choice(list(FARBEN))) for _ in range(4)) if n not in namen)])
    z.hoch, z.klemmt = set(), set()
    return z.ort, z.wer


def neuland(z, r, verben):
    """Ein nie erlebtes Paar aus Farbe und Ding, daneben gleiches Ding in anderer und anderes Ding in gleicher Farbe -> (tat, szene, das andere)"""
    while True:
        n = r.choice(list(SPIELZEUG))
        f, gross = z.gesperrt[n], r.random() < .5
        x, anders = z.regal[n, f, gross], z.regal[n, r.choice([c for c in FARBEN if c != f]), gross]
        s = szene(z, r, x, anders, z.regal[r.choice([m for m in SPIELZEUG if m != n]), f, gross])
        t = z.ausgedacht()
        if t[0] in verben and t[2] != x and not (t[0] == "iss" and n not in ESSBAR or t[0] == "öffne" and n != "buch" or t[0] == "streichle"):
            return (t[0], x, t[2]), s, anders


def pruefe(g, z, saat, je=40, vergleich=True, geheim=None):
    g, z = copy.deepcopy((g, z))
    r = z.r = random.Random(f"pruefung2/{saat}")
    z.prüfung, g.worte.sucht = True, False
    alle = [v for v in FREI if v != "streichle"]
    eine = [v for v in alle if v not in ZWEI]
    e, wo = {}, g.worte

    def stell(s):
        g.worte = copy.deepcopy(wo)
        z.ort, z.wer, z.hand, z.hoch, z.klemmt = {k: list(p) for k, p in s[0].items()}, s[1], None, set(), set()

    def frag(satz, tat, s, **k):
        stell(s)
        return frage(g, z, satz, tat, "-", **k)

    # F: geheime Satzformen
    if geheim:
        formen = {v: [f for f in fs if f not in FREI[v]] for v, fs in geheim.items()}
        leben.TEILE.clear()
        fragen = [(*neuland(z, r, alle)[:2],) for _ in range(je * 2)]
        aus = []
        for t, s in fragen:
            stell(s)
            aus.append(frag(z.bittsatz(t, formen), t, s))
        e["geheime sätze"] = sum(aus) / len(aus)
        e["_teile"] = [(ok, *t) for ok, t in zip(aus, leben.TEILE)]
    # die Übungsformen mit neuen Paaren
    aus = []
    for _ in range(je):
        t, s, _ = neuland(z, r, alle)
        stell(s)
        aus.append(frag(z.bittsatz(t, FREI), t, s))
    e["übungssätze"] = sum(aus) / len(aus)

    # N: Bitte und Verbot derselben Sache, nur beides zusammen richtig zählt
    tausch = {}
    if vergleich:                       # Gegenprobe: "nicht" durch ein anderes häufiges Wort ersetzt
        tausch = {z._wort("nicht"): z._wort("bitte")}
    paare, laesst, tausche, ohne, irrt = [], [], [], [], []
    for _ in range(je):
        t, s, anders = neuland(z, r, eine)
        stell(s)
        ja, nein, statt = z.alter_bittsatz(t), z.neinsatz(t), z.neinsatz(t, anders)
        tat_ja = frag(ja, t, s)
        frag(nein, t, s)
        still = not z.getan
        paare.append(tat_ja and still)
        laesst.append(still)
        if vergleich:
            frag(nein, t, s, tausch=tausch)
            tausche.append(not z.getan)
        ohne.append(frag(statt, (t[0], anders, None), s))
        irrt.append(any(x == t for x in z.getan))
    e["bitte und verbot"], e["verbot befolgt"] = sum(paare) / je, sum(laesst) / je
    if vergleich:
        e["verbot, nicht getauscht"] = sum(tausche) / je
    e["dies, nicht das"], e["dies, nicht das: gerade das"] = sum(ohne) / je, sum(irrt) / je

    # S: sagt es, was es will? Die Eltern kennen seinen Wunsch nicht.
    if g.worte.sprechen:
        gesagt, bekommt, geraten, worte = [], [], [], []
        for i in range(je):
            if i % 4 == 3:              # aufgemacht haben wollen
                x = z.regal["buch", z.gesperrt["buch"], r.random() < .5]
                s, v = szene(z, r, x, z.regal["buch", r.choice([f for f in FARBEN if f != z.gesperrt["buch"]]), True], z.regal[r.choice([n for n in SPIELZEUG if n != "buch"]), z.gesperrt["buch"], True]), "öffne"
            else:
                (v, x, _), s, _ = neuland(z, r, ["nimm"])
            for arm in ("", "raten"):
                stell(s)
                z.hoch, z.klemmt, z.zuletzt = {k for k in z.ort if z.dinge[k].art == "spielzeug"} if v == "nimm" else set(), {x}, None
                z.leben = z.hunger = 1.0
                z.t += 20
                g.wahrnehmen(z.wahrnehmung())
                g.worte.sieh(g.w)
                p = g.worte.sprechen
                p.wunsch = (v, x, "zu hoch" if v == "nimm" else "klemmt")
                rede = p.will(g.w, g.arten, g.nr)
                if not rede:
                    (bekommt if not arm else geraten).append(False)
                    continue
                satz = rede[1]
                if arm:
                    satz = r.sample(sorted(w for w in p.zahl if w != ">"), len(satz))
                else:
                    worte.append(len(satz))
                    gesagt.append((satz, f"{v} {z.dinge[x].name} {z.dinge[x].farbe}"))
                z.ereignisse = []
                z._antworte(satz)
                if not arm:
                    gesagt[-1] += (" ".join(str(q) for q in (z.zuletzt[0], z.dinge[z.zuletzt[1]].name, z.dinge[z.zuletzt[1]].farbe)) if z.zuletzt else "-",)
                (geraten if arm else bekommt).append(z.zuletzt == ({"nimm": "reiche"}.get(v, v), x))
        e["bekommt, was es will"], e["mit geratenen worten"] = sum(bekommt) / je, sum(geraten) / je
        e["worte je satz"] = sum(worte) / max(1, len(worte))
        e["_gesagt"] = [(" ".join(a), *b) for a, *b in gesagt[:40]]
    return e


def lauf(a):
    saat, schritte, kw = a
    kw = dict(kw)
    geheim = json.loads(GEHEIM.read_text()) if kw.pop("geheim", False) else None
    if (falte := kw.pop("falte", None)) is not None:       # zum Einstellen: ein Drittel der Übungsformen nie hören und damit prüfen
        geheim = {v: fs[falte::3] for v, fs in ALLE.items()}
        for v, fs in ALLE.items():
            FREI[v] = [f for i, f in enumerate(fs) if i % 3 != falte]
    else:
        FREI.update(ALLE)
    je_einfach = kw.pop("je_einfach", 40)
    nur_tu = kw.pop("nur_tu", False)
    schalten = kw.pop("werte", {})
    from kortex.sprechen import Sprechen
    from kortex.worte import Worte
    global NORMAL
    NORMAL = NORMAL or {(c, k): v for c in (Sprechen, Worte) for k, v in vars(c).items() if k.isupper()}
    for (c, k), v in NORMAL.items():
        setattr(c, k, v)
    for k, v in schalten.items():
        setattr(Sprechen if hasattr(Sprechen, k) else Worte, k, v)
    if kw.pop("schnell", False):
        import schnell
        z = leben.Zuhause(saat, **{**VOLL, **kw})
        g = schnell.Kern(z.hallo(), saat)
        g.wahrnehmen(z.wahrnehmung())
    else:
        g, z = leben.neu(saat, **{**VOLL, **kw})
    g.worte.verneint = not nur_tu
    reden, wie_oft = [], 0
    for _ in range(3):
        n = z.gewuenscht
        s = g.worte.sprechen
        a = len(s.verlauf) if s else 0
        leben.lebe(g, z, schritte // 3)
        if s:
            reden.append((z.gewuenscht - n) / max(1, len(s.verlauf) - a))
    e = pruefe(g, z, saat, geheim=geheim)
    z.frei = False                      # Prüfung der Stufe 1: für alle Fassungen dieselben einfachen Sätze
    e["alt"] = {k: v for k, v in leben.pruefe(g, z, saat, je_einfach).items() if k[0] != "_"}
    e["reden"] = reden
    e["gelobt"] = sum(g.worte.gelobt[-80:]) / 80
    e["hilft"] = {f"{k[0][0]} {k[0][1]} {k[1]}": v for k, v in (g.worte.sprechen.hilft if g.worte.sprechen else {}).items()}
    return {"saat": saat, **e}


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    ab, bis, schritte = map(int, sys.argv[1:4])
    with ProcessPoolExecutor(4) as p:
        rs = list(p.map(lauf, [(s, schritte, {}) for s in range(ab, bis)]))
    for k in rs[0]:
        if isinstance(rs[0][k], float):
            print(k, round(sum(r[k] for r in rs) / len(rs), 3), [round(r[k], 2) for r in rs])
    for k in rs[0]["alt"]:
        print("alt:", k, round(sum(r["alt"][k] for r in rs) / len(rs), 3))
    print([[round(x, 2) for x in r["reden"]] for r in rs], rs[0]["hilft"])
    for r in rs[:2]:
        print(*r["_gesagt"], sep="\n")
