"""python3 auswerten.py <ergebnis-ordner>: Hürden, wie vorher festgelegt"""
import ast, re, sys
from pathlib import Path
E = Path(sys.argv[1]); T = {}
for f in E.glob("*-[ABC].log"):
    s, x = f.stem.split("-")
    for l in f.read_text().splitlines():
        if m := re.match(r"  (heute|netz|zähler) (\{.*\})", l):
            T[s, x, m[1]] = ast.literal_eval(m[2])
S = sorted({s for s, _, _ in T if all((s, x, a) in T for x in "ABC" for a in ("heute", "netz", "zähler"))})
print(len(S), "vollständige Leben")


def summe(x, a):
    D = [T[s, x, a] for s in S]
    n = sum(d["n"] for d in D); sagt = sum(d["n"] * d["sagt etwas"] for d in D) or 1; gut = sum(d["n"] * d["richtig von allen"] for d in D)
    q = lambda k: [sum(int(d[k].split("/")[i]) for d in D) for i in (0, 1)]
    neu, alt = q("neu, Wort bekannt"), q("neu")
    return dict(n=n, sagt=round(sagt), alle=gut / n, gesagt=gut / sagt, falsch=sum(d["falsch erzählt"] * d["n"] * d["sagt etwas"] for d in D) / sagt, neu=neu, neuq=neu[0] / max(1, neu[1]), alt=alt,
                worte=sum(d["worte ich"] for d in D) / len(D), fragen=sum(d.get("fragen", 0) for d in D) / len(D))


R = {}
for name, x, a in (("C heute, bisher", "C", "heute"), ("A Sprachteil 14000", "A", "netz"), ("B Sprachteil 28000", "B", "netz"), ("A Zähler", "A", "zähler"), ("B Zähler", "B", "zähler"),
                   ("A heute, farbig", "A", "heute"), ("B heute, farbig", "B", "heute"), ("C Sprachteil, bisher", "C", "netz")):
    r = R[name[0] + a] = summe(x, a)
    print(f"{name:22} n {r['n']} sagt {r['sagt']} richtig von allen {r['alle']:.1%} von gesagten {r['gesagt']:.1%} falsch erzählt {r['falsch']:.2%} neu {r['neu'][0]}/{r['neu'][1]} {r['neuq']:.1%} (alte Zählung {r['alt'][0]}/{r['alt'][1]}) Worte {r['worte']:.2f} Fragen {r['fragen']:.1%}")
h = R["Cheute"]
for x in "AB":
    r, z = R[x + "netz"], R[x + "zähler"]
    lang = sum(T[s, x, "netz"]["worte ich"] - T[s, "C", "heute"]["worte ich"] >= .995 for s in S)
    H = {"1 Fragen": r["fragen"] >= h["fragen"] - .02, f"2 Länge ({lang} von {len(S)} Leben)": lang >= .75 * len(S), "3 richtig": r["gesagt"] >= .85, "4 neu": r["neuq"] >= .7,
         "5 falsch erzählt": r["falsch"] <= .03 and r["falsch"] <= h["falsch"], "6 besser als Zählen": r["gesagt"] > z["gesagt"] or r["neuq"] > z["neuq"]}
    print(x, {k: "gehalten" if v else "VERFEHLT" for k, v in H.items()})
d = R["Bnetz"]["neuq"] - R["Anetz"]["neuq"]
print(f"Längeres Zuhören bei neuen Verbindungen: {100 * d:+.1f} Punkte, verlangt +3:", "gehalten" if d >= .03 else "VERFEHLT")
