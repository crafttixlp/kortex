import collections, glob, json, sys
n = sys.argv[2] if len(sys.argv) > 2 else ""; F = [json.load(open(f)) for f in sorted(glob.glob(f"{sys.argv[1]}/*-stufe2{n}.json"))]; print(len(F), "Leben")
c = collections.defaultdict(collections.Counter); A = collections.Counter(); B = {"ohne": collections.Counter(), "mit": collections.Counter()}
for f in F:
    for k, x in f["lagen"].items(): c[k].update(x); A.update(x)
    for b in B: B[b].update(f[b])
q = lambda x, n, a: f"{x[f'{n} {a} gut']}/{x[f'{n} {a} n']} {x[f'{n} {a} gut'] / max(1, x[f'{n} {a} n']):.0%}"
for k, x in c.items(): print(f"{k:20} netz bekannt {q(x,'netz','bekannt'):14} fremd {q(x,'netz','fremd'):14} meint anderes {x['netz anderes']:3}   zähler {q(x,'zähler','bekannt'):14} {q(x,'zähler','fremd')}")
sagt = A["netz bekannt sagt"] + A["netz fremd sagt"]
print("alles", q(A, "netz", "bekannt"), q(A, "netz", "fremd"), f"gesagt richtig {(A['netz bekannt gut'] + A['netz fremd gut']) / sagt:.1%} meint anderes {A['netz anderes'] / sagt:.1%}", "zähler", q(A, "zähler", "bekannt"), q(A, "zähler", "fremd"))
for b, x in B.items(): print(f"Stufe 1 {b:5} gesagt richtig {x['gut'] / x['sagt']:.1%} von allen {x['gut'] / x['n']:.1%} neu {x['neu gut']}/{x['neu n']} {x['neu gut'] / max(1, x['neu n']):.1%} falsch {x['falsch'] / x['sagt']:.2%}")
f = lambda n, a: A[f"{n} {a} gut"] / max(1, A[f"{n} {a} n"])
arten = sum((x["netz bekannt gut"] + x["netz fremd gut"]) / (x["netz bekannt n"] + x["netz fremd n"]) >= .7 for x in c.values()); o, m = B["ohne"], B["mit"]; d = lambda x, a, b: x[a] / x[b]
r = (A["netz bekannt gut"] + A["netz fremd gut"]) / sagt
for k, v in {"1 fremd >= 80 %": f("netz", "fremd") >= .8, "2 gesagt richtig, meint nichts anderes": r >= .9 and A["netz anderes"] / sagt <= .03, f"3 Satzarten ({arten} von {len(c)})": arten >= 16,
             "4 Stufe 1 hält": d(m, "neu gut", "neu n") >= max(.7, d(o, "neu gut", "neu n") - .02) and d(m, "gut", "sagt") >= d(o, "gut", "sagt") - .02, "5 besser als Zählen": f("netz", "fremd") >= f("zähler", "fremd") + .1}.items():
    print(k, "gehalten" if v else "VERFEHLT")
