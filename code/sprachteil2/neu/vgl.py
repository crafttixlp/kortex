"""python vgl.py <name> ...: gepaart gegen S1, an allen Leben, die beide haben"""
import glob, json, random, sys
L = lambda f: json.load(open(f))["netz"]
for n in sys.argv[1:]:
    P = []
    for f in sorted(glob.glob(f"frisch*/*.pkl-{n}.json")):
        a, b = L(f.replace(f"-{n}.json", "-S1.json")), L(f); P.append((*map(int, a["neu, Wort bekannt"].split("/")), *map(int, b["neu, Wort bekannt"].split("/")), a, b))
    if not P: continue
    q = lambda X: (sum(x[0] for x in X) / sum(x[1] for x in X), sum(x[2] for x in X) / sum(x[3] for x in X))
    r = random.Random(0); B = sorted((lambda t: t[1] - t[0])(q(r.choices(P, k=len(P)))) for _ in range(1000)); N = sum(x[4]["n"] for x in P)
    k = lambda i, a: sum(x[i]["n"] * x[i][a] for x in P) / N
    s = lambda i, a: sum(x[i]["n"] * x[i]["sagt etwas"] * x[i][a] for x in P) / sum(x[i]["n"] * x[i]["sagt etwas"] for x in P)
    print(f"{n:9} {len(P):3} Leben  neu S1 {q(P)[0]:.1%} -> {q(P)[1]:.1%} ({100*(q(P)[1]-q(P)[0]):+.1f} [{100*B[25]:+.1f}, {100*B[974]:+.1f}])  von allen {k(4,'richtig von allen'):.1%} -> {k(5,'richtig von allen'):.1%}  von gesagten {s(4,'richtig von gesagten'):.1%} -> {s(5,'richtig von gesagten'):.1%}  falsch {s(4,'falsch erzählt'):.2%} -> {s(5,'falsch erzählt'):.2%}")
