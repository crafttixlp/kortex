"""python auswerten_s5.py <ordner> [name]: Gesamtfassung gegen S1 am selben Leben"""
import collections, glob, json, os, random, sys
O, N = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "-end"; L = []
for f in sorted(glob.glob(f"{O}/*-stufe2{N}.json")):
    g = f"{O}/{os.path.basename(f).split('-')[0]}.pkl-S1.json"
    if not os.path.exists(g): print("ohne S1:", f); continue
    e, a = json.load(open(f)), json.load(open(g))["netz"]; x, y = map(int, a["neu, Wort bekannt"].split("/")); s = a["n"] * a["sagt etwas"]
    L.append((e, {"neu gut": x, "neu n": y, "n": a["n"], "sagt": s, "gut": a["n"] * a["richtig von allen"], "falsch": s * a["falsch erzählt"]}))
def z(T):
    m, o, a, A, F, arten = [collections.Counter() for _ in range(5)] + [collections.defaultdict(collections.Counter)]
    for e, b in T:
        m.update(e["mit"]); o.update(e["ohne"]); a.update(b)
        for k, x in e["lagen"].items():
            A.update(x); arten[k].update(x)
            if k.startswith("farbe"): F.update(x)
    q = lambda x, i, j: x[i] / max(1, x[j]); alle = A["netz bekannt sagt"] + A["netz fremd sagt"]
    return dict(neu=q(m, "neu gut", "neu n"), s1=q(a, "neu gut", "neu n"), plus=q(m, "neu gut", "neu n") - q(a, "neu gut", "neu n"), gut=q(m, "gut", "sagt"), gut1=q(a, "gut", "sagt"), falsch=q(m, "falsch", "sagt"), falsch1=q(a, "falsch", "sagt"),
                sagt=q(m, "sagt", "n"), sagt1=q(a, "sagt", "n"), verdraengt=q(o, "neu gut", "neu n") - q(m, "neu gut", "neu n"), fremd=q(A, "netz fremd gut", "netz fremd n"), bekannt=q(A, "netz bekannt gut", "netz bekannt n"),
                lage_gut=(A["netz bekannt gut"] + A["netz fremd gut"]) / max(1, alle), anderes=A["netz anderes"] / max(1, alle), farbe=q(F, "netz bekannt gut", "netz bekannt n"), farbe_fremd=q(F, "netz fremd gut", "netz fremd n"),
                arten=sum((x["netz bekannt gut"] + x["netz fremd gut"]) / (x["netz bekannt n"] + x["netz fremd n"]) >= .7 for x in arten.values()))
R = z(L); r = random.Random(0); B = [z(r.choices(L, k=len(L))) for _ in range(2000)]; S = {k: (lambda b: (b[50], b[1949]))(sorted(x[k] for x in B)) for k in R}
print(len(L), "Leben")
for k, v in R.items(): print(f"{k:12} {v:.4g}   95%-Spanne {S[k][0]:.4g} bis {S[k][1]:.4g}")
for k, v in {"1 neue Verbindungen sicher >= 70 %": S["neu"][0] >= .7, "2 sicher besser als S1, mindestens 3 Punkte": S["plus"][0] > 0 and R["plus"] >= .03,
             "3 Gesagtes >= 93 % richtig, höchstens 1 Punkt unter S1": R["gut"] >= .93 and R["gut"] >= R["gut1"] - .01, "4 falsch erzählt <= 1,5 %": R["falsch"] <= .015,
             "5 Farben bekannt >= 80 %, fremd >= 60 %": R["farbe"] >= .8 and R["farbe_fremd"] >= .6, "6 Lagen fremd >= 80 %, 17 von 19 Satzarten, meint anderes <= 3 %": R["fremd"] >= .8 and R["arten"] >= 17 and R["anderes"] <= .03,
             "7 Lagen verdrängen nichts (<= 2 Punkte)": R["verdraengt"] <= .02}.items(): print(k, "gehalten" if v else "VERFEHLT")
