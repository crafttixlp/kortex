import glob, json, random
D = {v: {f[8:14]: json.load(open(f)) for f in glob.glob(f"frisch3/*.pkl-{v}.json")} for v in ("Alt", "S1")}
S = sorted(set(D["Alt"]) & set(D["S1"])); print(len(S), "vollständige Leben")
def summe(v, a, T):
    X = [D[v][s][a] for s in T]; n = sum(x["n"] for x in X); k = [x["n"] * x["sagt etwas"] for x in X]; q = [list(map(int, x["neu, Wort bekannt"].split("/"))) for x in X]
    return dict(gesagt=sum(x["n"] * x["richtig von allen"] for x in X) / sum(k), sagt=sum(k) / n, falsch=sum(x["falsch erzählt"] * y for x, y in zip(X, k)) / sum(k), neu=(sum(a for a, _ in q), sum(b for _, b in q)),
                q=sum(a for a, _ in q) / max(1, sum(b for _, b in q)), worte=sum(x["worte ich"] for x in X) / len(X), fragen=sum(x.get("fragen", 0) for x in X) / len(X))
R = {(v, a): summe(v, a, S) for v, a in (("S1", "heute"), ("S1", "zähler"), ("Alt", "netz"), ("S1", "netz"))}
for k, r in R.items():
    print(f"{' '.join(k):12} neu {r['neu'][0]}/{r['neu'][1]} = {r['q']:.1%}  richtig von gesagten {r['gesagt']:.1%}  sagt etwas {r['sagt']:.1%}  falsch {r['falsch']:.2%}  Worte {r['worte']:.2f}  Fragen {r['fragen']:.1%}")
n, a, h, z = R["S1", "netz"], R["Alt", "netz"], R["S1", "heute"], R["S1", "zähler"]
r = random.Random(0); B = []
for _ in range(2000):
    T = r.choices(S, k=len(S)); x, y = summe("S1", "netz", T)["q"], summe("Alt", "netz", T)["q"]; B.append((x, x - y))
for i, w in enumerate(("neue Verbindungen S1", "S1 minus Alt")):
    b = sorted(t[i] for t in B); print(f"{w}: 95%-Spanne {b[50]:.1%} bis {b[1949]:.1%}")
for k, v in {"1 Fragen": n["fragen"] >= max(h["fragen"], a["fragen"]) - .02, "2 Länge": n["worte"] >= a["worte"] - .2, "3 richtig": n["gesagt"] >= .85, "4 neu": n["q"] >= .7 and n["q"] >= a["q"] + .03,
             "5 falsch erzählt": n["falsch"] <= .03 and n["falsch"] <= h["falsch"], "6 besser als Zählen": n["gesagt"] > z["gesagt"] or n["q"] > z["q"]}.items():
    print(k, "gehalten" if v else "VERFEHLT")
