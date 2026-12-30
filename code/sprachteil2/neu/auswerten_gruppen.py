"""python auswerten_gruppen.py <ordner> [k]: vier Fassungen, Spannen über ganze Gruppen gezogen"""
import collections, glob, json, random, sys
F = [json.load(open(f)) for f in sorted(glob.glob(f"{sys.argv[1]}/gruppe-*-k{sys.argv[2] if len(sys.argv) > 2 else 1}.json"))]
A = ("allein", "anfaenger", "guter", "menschen")
def w(T, art):
    c = collections.Counter()
    for f in T:
        for x in f["werte"][art]: c.update(x)
    return {"gesagt richtig": c["gut"] / max(1, c["sagt"]), "neu richtig": c["neu gut"] / max(1, c["neu n"]), "von allen richtig": c["gut"] / c["n"], "falsch erzählt": c["falsch"] / max(1, c["sagt"]), "_": (c["neu gut"], c["neu n"])}
print(len(F), "Gruppen,", 3 * len(F), "Lernende")
for a in A:
    x = w(F, a); print(f"{a:10}", "  ".join(f"{k} {v:.1%}" for k, v in x.items() if k != "_"), "neu", x["_"])
c = collections.Counter()
for f in F: c.update(f["gesagt"])
print("Sätze untereinander:", {k: v for k, v in c.items()})
r = random.Random(0); B = {a: collections.defaultdict(list) for a in A[1:]}
for _ in range(2000):
    T = r.choices(F, k=len(F)); W = {a: w(T, a) for a in A}
    for a in A[1:]:
        for k in W[a]:
            if k != "_": B[a][k].append(100 * (W[a][k] - W["allein"][k]))
for a in A[1:]:
    print(f"{a} minus allein, Punkte:", " | ".join(f"{k} {sorted(v)[1000]:+.1f} [{sorted(v)[50]:+.1f}, {sorted(v)[1949]:+.1f}]" for k, v in B[a].items()))
