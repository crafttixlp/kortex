"""python sprachteil_messen.py <x.pkl von sammle.py> <saat>: heutiges Sprechen, Sprachteil und Zähler bei denselben Gedanken.
Der Sprachteil lernt hier aus den Sätzen in der Reihenfolge, in der er sie im Leben hörte."""
import json, pickle, sys
import leben, reden, wege, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim
from plaudern import PERFEKT, WEIL, ZEIT
from zuhause import FARBEN
from kortex.gespraech import SELBST, DU
from kortex.sprachteil import Sprachteil, Zaehler
P.Wege, wege.Wege.NIE = Daheim, set(); reden.Plaudern = Plauderheim

H = pickle.load(open(sys.argv[1], "rb")); saat = int(sys.argv[2])
g, z = pickle.load(open(sys.argv[1] + ".leben", "rb")); G = g.gespraech
import os
if x := os.environ.get("NETZ"):
    for k, v in json.loads(x).items():
        setattr(Sprachteil, k, v)
if x := os.environ.get("GEH"):
    for k, v in json.loads(x).items():
        setattr(type(G), k, v)
netz, zaehl = Sprachteil(saat), Zaehler()
from kortex.gespraech import Zeichen, TAT as TAT_
G.zeitwort, G.grundwort = {}, {}
if not G.wiebei:                        # nur für Übungsläufe von vor dieser Fassung: alles stand als {wie} da, das Wort selbst ging verloren
    G.wiebei = {w: {1, 2, 3} for d in G.wiewort.values() for w in d if w != "einen"}
for i, (q, s) in enumerate(H):          # wie im Leben: erst die Zeitworte, dann der Sprachteil, nachts neu deuten
    if q["wer"]:
        w = [x for x in s if x[0] != "{"]
        G.zeitwort.setdefault((q["wer"], q["v"]), Zeichen()).dazu(w, q["alter"])
        q.setdefault("warum", "-")
        G.grundwort.setdefault((q["wer"], q["v"]), Zeichen()).dazu(w, q["warum"])
        q["grund"] = q["warum"] if q["warum"] in G._gruende(w) else None
        q["wann"] = q["alter"] if G._zeiten(w) else None
    netz.hoere(q, s)
    if i % 500 == 499:
        netz.neu_deuten(G._zeiten, G._gruende, G._wie_worte)
    if q["wer"]:
        zaehl.hoere(q, s)
kennt = {(q["v"], q["ding"], q["ziel"]) for q, s in H if q["wer"]} | {(None, q["ding"]) for q, s in H if not q["wer"] and s[-1] in PERFEKT.values()}
z.nacht_alt = z.nacht
hoerte = {v: sum(PERFEKT[v] in s for q, s in H if q["v"] == v) for v in PERFEKT}      # wie oft er das Tatwort bei dieser Tat hörte


MIT = set()               # Sätze mit Artikel vor Personen, extra gezählt


def erlaubt(t, r, zeit, grund):
    """Alle Sätze, die Menschen in dieser Welt dafür sagen würden"""
    e = {"v": t["v"], "x": t["x"], "y": t["y"], "wer": t["wer"]}
    sub = {SELBST: "ich", DU: "du"}.get(r) or z.heisst(t["wer"])
    aus = set()
    for z.FARBIG in (0, 1):
        aus |= {z._tatsatz(e, sub, w) for w in ("", *zeit)}
    if t["v"] == "baue":
        vom = f"von {z._np(t['x'], 'dat', False)}".replace("von dem ", "vom ")
        aus |= {f"{sub} {'bin' if sub == 'ich' else 'bist' if sub == 'du' else 'ist'} der erschaffer {vom}"}
    if t["v"] == "reiche" and z.dinge[t["y"]].art == "mensch":          # so sagen es die Leute hier auch, beim Bitten: "gib dem papa den ball"
        n, d = z.dinge[t["y"]].name, z.dinge[t["y"]].g
        MIT.update(b for a in aus if (b := a.replace(f" {n} ", f" {'der' if d == 'f' else 'dem'} {n} ")) != a)
    if grund and (w := WEIL.get(grund, {}).get(sub)):
        aus |= {f"{a} {w}" for a in aus}
    return aus


e = {k: {"n": 0, "satz": 0, "gut": 0, "falsch erzählt": 0, "worte": 0, "neu n": 0, "ich": [], "neu gut": 0} for k in ("heute", "netz", "zähler")}
bsp = []
seh = set()
for t in reversed(G.taten):
    for r in ((SELBST, DU) if t["wer"] == "ich" else ("wer",)):       # DU: so würde er es erzählen, wenn er der andere wäre
        q = G._gedanke(t, r)
        if not q or t["v"] not in PERFEKT or t["x"] not in z.dinge or t["y"] and t["y"] not in z.dinge or t["wer"] not in (*z.dinge, "ich"):
            continue
        k = (q["v"], r, q["ding"], q["ziel"], q["alter"], q["grund"], t["wer"])
        if k in seh:
            continue
        seh.add(k)
        if q["wann"] == "früher":
            q["wann"] = None
        name = G._nenne(t["wer"]) if r == "wer" else ""
        fuell = lambda s: " ".join({"{ding}": q["ding"], "{ziel}": q["ziel"], "{wer}": name}.get(x) or x for x in s)
        zeit = {"eben": ["eben", "heute"], "heute": ["heute"], "gestern": ["gestern"]}.get(q["wann"], [])
        alle = erlaubt(t, r, zeit, q["grund"])
        werte = {"heute": G._fuelle(("tat", t["v"], r), {"ding": q["ding"], **({"ziel": q["ziel"]} if q["ziel"] else {})})}
        if werte["heute"] and r == "wer":
            werte["heute"][0] = name or werte["heute"][0]
        for n, f in (("netz", netz), ("zähler", zaehl)):
            q = {**q, "grund": q["warum"] if q["warum"] != "-" else None}
            if n == "netz":
                a = G._suche(netz, q)
                werte[n] = G._setze_ein(q, a[0], name) if a else None
                continue
            q["grund"] = None
            a = f.sage(q)
            if a and n == "zähler" and not G.hoert_sich(q, a[0]):
                a = None                    # derselbe innere Vergleich, damit nur das Finden der Worte verschieden ist
            werte[n] = fuell(a[0]).split() if a and (n != "netz" or a[1] > .5) else None
        neu = (q["v"], q["ding"], q["ziel"]) not in kennt and (None, q["ding"]) not in kennt or (q["v"], q["ding"], q["ziel"]) not in kennt and q["ziel"]
        if neu and hoerte[q["v"]] >= 3 and "DIAG" in os.environ and " ".join(werte["netz"] or []) not in alle:
            q2 = {**q, "grund": None, "wie": None}
            zeile = []
            def spur(fr, ev, arg):
                if ev == "call": return spur if fr.f_code.co_name == "hoert_sich" else None
                if ev == "return": zeile.append(fr.f_lineno)
                return spur
            soll = [x for x in sorted(alle, key=len) if x.split()[0] in ("ich", "du") and not {"eben","heute","gestern","weil"} & set(x.split()) or q["wann"] and q["wann"] in x.split()][:1]
            for x in soll:
                t2 = ["{ziel}" if w == q["ziel"] else "{ding}" if w == q["ding"] else w for w in x.split()]
                sys.settrace(spur); ho = G.hoert_sich(q2, t2); sys.settrace(None)
                fehlt = [w for w in t2 if w not in netz.worte]
                nie = () if q["wann"] else {w for w in netz.worte if w[0] not in "{<>" and G._anzeichen(G.zeitwort, [w], G.VERDACHT)}
                verboten = sorted(set(t2) & set(nie))
                roh = netz.sage(q2, None, nie=nie); print("DIAG", q["v"], q["wann"], "gesagt", " ".join(werte["netz"] or ["-"]), "| soll", x, "| hoert", ho, zeile[-1:], "klingt", netz._klingt(q2, t2), "fehlt", fehlt, "verboten", verboten, "gehoert", hoerte[q["v"]], "roh", roh, "ding", q["ding"], q["ziel"], t["x"], t["y"])
        for n, a in werte.items():
            d = e[n]
            d["n"] += 1
            d["neu n"] += bool(neu)
            kann = bool(neu) and hoerte[q["v"]] >= 3
            d["kann n"] = d.get("kann n", 0) + kann
            if not a:
                continue
            s = " ".join(a)
            gut = s in alle
            d["mit artikel"] = d.get("mit artikel", 0) + (not gut and s in MIT)
            d["satz"] += 1; d["gut"] += gut; d["worte"] += len(a) * gut; d["neu gut"] += bool(neu) and gut; d["kann gut"] = d.get("kann gut", 0) + (kann and gut)
            # Inhalt: Tat, Ding, wer und Zeit müssen stimmen, auch wenn ein Artikel falsch ist
            teile = set(a); soll = {z.dinge[x].name for x in (t["x"], t["y"]) if x}
            namen = {x.name for x in z.dinge.values()} - {z.heisst(t["wer"])}
            farben = {f for w in a if (f := z._stamm(w)) in FARBEN}
            zeitw = teile & {"eben", "heute", "gestern"}
            if r == SELBST and gut:
                d["ich"].append(len(a)); d["weil"] = d.get("weil", 0) + ("weil" in a)
            d["bunt"] = d.get("bunt", 0) + bool(farben)
            d["falsch erzählt"] += bool((teile & namen) - soll or (teile & set(PERFEKT.values())) - {PERFEKT[t["v"]]} or zeitw - set(zeit) or farben - {z.dinge[t['x']].farbe}
                                        or {"hunger" if x == "hunger" else "bitte" for x in teile & {"hunger", "gesagt"}} - {q["warum"]})
        bsp.append((q["v"], q["wann"], bool(neu), {n: " ".join(a or ["-"]) + (" ✓" if a and " ".join(a) in alle else "") for n, a in werte.items()}))
out = {n: {"n": d["n"], "sagt etwas": round(d["satz"] / d["n"], 3), "richtig von allen": round(d["gut"] / d["n"], 3), "richtig von gesagten": round(d["gut"] / max(1, d["satz"]), 3),
           "falsch erzählt": round(d["falsch erzählt"] / max(1, d["satz"]), 3), "worte": round(d["worte"] / max(1, d["gut"]), 2), "worte ich": round(sum(d["ich"]) / max(1, len(d["ich"])), 2), "neu, Wort bekannt": f"{d.get('kann gut', 0)}/{d.get('kann n', 0)}", "mit farbe": d.get("bunt", 0), "dem papa": d.get("mit artikel", 0), "mit weil": d.get("weil", 0), "neu": f"{d['neu gut']}/{d['neu n']}"} for n, d in e.items()}
if "fragen" in sys.argv:                     # alle Fragearten, gleiche Fragen, mit und ohne Sprachteil
    for n, teil in (("heute", ()), ("netz", (netz,))):
        G.sprachteil = teil
        f = reden.pruefe(g, z, saat, 30)
        G.sprachteil = ()
        out[n]["fragen"] = round(sum(v["richtig"] for v in f.values()) / len(f), 3)
        out[n]["was hast du gemacht"] = f["tat"]
print(saat, "Sätze", len(H), "verstanden", sum(1 for q, _ in H if q["wer"]))
for n, d in out.items(): print(" ", n, d)
if len(sys.argv) > 3:
    import random
    for x in random.Random(0).sample(bsp, min(int(sys.argv[3]), len(bsp))): print("   ", x)
json.dump(out, open(sys.argv[1] + os.environ.get("NAME", "") + ".json", "w"), ensure_ascii=False)
