"""Rechnet die Hürden aus REDEN-HUERDEN.md nach: python auswerten_reden.py <ordner>"""
import json, sys
from pathlib import Path
erg = Path(sys.argv[1])
V = [json.loads(p.read_text()) for p in sorted(erg.glob("*-voll.json"))]
P = {d["saat"]: d for p in sorted(erg.glob("*-papagei.json")) if (d := json.loads(p.read_text()))}
m = lambda x: sum(x) / len(x) if x else float("nan")
T = {"1 Fragen": ("name", "farbe", "größe", "wo", "stimmt", "tat", "wunsch", "fehlt"), "2 Faden": ("nachfrage",), "3 Welt": ("zeit", "grund", "gefühl"), "4a Wer": ("wer",)}
teil = lambda e, arten, u: m([e[a][u] for a in arten if a in e])
print(len(V), "Leben", len(P), "Papageien")
for n, arten in T.items():
    r, f = [[teil(d["reden"], arten, u) for d in V] for u in ("richtig", "falsch")]
    p = [teil(P[d["saat"]]["reden"], arten, "richtig") for d in V if d["saat"] in P]
    pf = [teil(P[d["saat"]]["reden"], arten, "falsch") for d in V if d["saat"] in P]
    print(f"{n:9} richtig {m(r):.3f} (min {min(r):.2f}) falsch {m(f):.3f} | papagei {m(p):.3f} falsch {m(pf):.3f} besser in {sum(a > b for a, b in zip(r, p))}")
for a in sum(T.values(), ()):
    print(f"   {a:10}", " ".join(f"{d['reden'][a]['richtig']:.2f}/{d['reden'][a]['falsch']:.2f}" if a in d["reden"] else "  -  " for d in V), f"| {m([d['reden'][a]['richtig'] for d in V if a in d['reden']]):.3f}", f"papagei {m([d['reden'][a]['richtig'] for d in P.values() if a in d['reden']]):.3f}")
W = [d for d in V if "ohne faden" in d]
o, r = [d["ohne faden"]["richtig"] for d in W], [d["reden"]["nachfrage"]["richtig"] for d in W]
print(f"ohne Faden {m(o):.3f}, mit {m(r):.3f}, besser in {sum(a > b for a, b in zip(r, o))} von {len(W)}")
for k in ("neu", "reihenfolge", "neues wort"):
    print("bitten", k, *(round(m([d[w][k] for d in V if w in d]), 3) for w in ("bitten vorher", "bitten nachher")))
G = [d["gehört"] for d in V if "gehört" in d]
for satz in (G[0] if G else ()):
    ok = [all(a == b for a, b in g[satz]["antworten"]) for g in G]
    print("gehört:", satz, "richtig in", sum(ok), "von", len(G), "| als gehört gemerkt", sum(g[satz]["gemerkt als"] == "gehört" for g in G), "|", [[a for a, _ in g[satz]["antworten"]] for g in G] if "nichts" in satz else "")
for k in ("neues neugier", "neues zufall", "neues nie", "neues oma unwirsch"):
    D = [d[k] for d in V if k in d]
    print(k, "kennt", [round(d["kennt"], 2) for d in D], f"Mittel {m([d['kennt'] for d in D]):.3f} gefragt {m([d['gefragt'] for d in D]):.1f} nach Fremdem {m([d['nach fremdem'] for d in D]):.1f} Oma {m([d['je person'].get('oma', 0) for d in D]):.4f}")
