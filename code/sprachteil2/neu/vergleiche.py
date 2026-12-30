"""python vergleiche.py <ordner> <name> ...: dieselben Leben, verschiedene Fassungen"""
import glob, json, os, sys
o = sys.argv[1]; da = None
for n in sys.argv[2:]:
    S = {f[len(o) + 1:-len(f".pkl{n}.json")] for f in glob.glob(f"{o}/*.pkl{n}.json")}
    da = S if da is None else da & S
print(len(da), "Leben")
for n in sys.argv[2:]:
    a = b = c = d = 0; sagt = gut = falsch = N = worte = weil = 0
    for s in da:
        x = json.load(open(f"{o}/{s}.pkl{n}.json"))["netz"]
        p, q = map(int, x["neu, Wort bekannt"].split("/")); a += p; b += q
        k = x["n"] * x["sagt etwas"]; N += x["n"]; sagt += k; gut += x["n"] * x["richtig von allen"]; falsch += k * x["falsch erzählt"]; worte += x["worte"]
    print(f"{n:14} neu {a}/{b} = {a/max(1,b):.1%}  richtig von gesagten {gut/sagt:.1%}  sagt etwas {sagt/N:.1%}  falsch {falsch/sagt:.2%}  Worte {worte/len(da):.2f}")
