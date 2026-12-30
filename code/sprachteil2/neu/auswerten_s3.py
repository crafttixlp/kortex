import collections, glob, json, random, sys
n = sys.argv[2] if len(sys.argv) > 2 else ""; F = [json.load(open(f)) for f in sorted(glob.glob(f"{sys.argv[1]}/*-selbst{n}.json"))]; print(len(F), "Leben")
R = {}
for a in ("gelernt", "stumm", "immer", "regel", "bestens"):
    c = collections.Counter()
    for f in F: c.update(f[a])
    R[a] = c; q = lambda x, y: c[x] / max(1, c[y])
    print(f"{a:8} Wohl je Leben {c['wohl'] / len(F):6.1f} | starker Wunsch, jemand frei: erfüllt {q('stark gut', 'stark n'):.0%}, redet {q('stark redet', 'stark n'):.0%} | schwacher: redet {q('schwach redet', 'schwach n'):.0%} | nichts los: redet {q('nichts redet', 'nichts n'):.0%} | beschäftigt: redet {q('beschäftigt redet', 'beschäftigt n'):.0%} | Sätze richtig {q('richtig', 'mit grund'):.0%} falsch verstanden {q('falsch verstanden', 'gesagt'):.1%}")
g, b = R["gelernt"], R["bestens"]; q = lambda x, y: g[x] / max(1, g[y])
besser = sum(f["gelernt"]["wohl"] > max(f["immer"]["wohl"], f["regel"]["wohl"]) for f in F)
for k, v in {"1 starker Wunsch wird erfüllt >= 80 %": q("stark gut", "stark n") >= .8, "2 schweigt, wenn nichts los oder jemand beschäftigt ist >= 85 %": 1 - (g["nichts redet"] + g["beschäftigt redet"]) / (g["nichts n"] + g["beschäftigt n"]) >= .85,
             "3 falsch verstanden <= 3 %": q("falsch verstanden", "gesagt") <= .03, f"4 Wohl >= 85 % vom Möglichen, besser als immer und Regel in {besser} von {len(F)} Leben": g["wohl"] >= .85 * b["wohl"] and besser >= .8 * len(F)}.items():
    print(k, "gehalten" if v else "VERFEHLT")
