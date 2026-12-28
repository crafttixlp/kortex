"""Bringt Lesen etwas? python pruefen/texte_messen.py <saetze.jsonl> <text.txt> ..."""
import json
import random
import sys
import time
from pathlib import Path

from verstehen_messen import f1, spanne
from sprechen.finder import Finder
from sprechen.lesen import Gelesen
from sprechen.netz import Netz
from sprechen.verstehen import Versteher
from sprechen.woerter import Woerter

m = lambda x: sum(x) / max(len(x), 1)       # noqa: E731
saetze = [json.loads(z) for z in open(sys.argv[1], encoding="utf-8")]
w, mass = Woerter(), Woerter()
t = time.time()
g = Gelesen(w)
n = sum(g.lies(Path(p).read_text("utf-8")) for p in sys.argv[2:])
s = g.werte_aus()
print(f"{n} Wörter in {time.time() - t:.0f} s: {len(s['kat'])} eingeordnet, {len(s['art'])} mit Geschlecht, {len(s['woerter'])} im Wortschatz")
wn = Woerter()
wn.gelesen(s)
netz, finder = Netz.lade(), Finder.lade()
va, vn = Versteher(woerter=w, netz=netz, finder=finder), Versteher(woerter=wn, netz=netz, finder=finder)
a, b, fa, fb = [], [], [], []
for d in saetze:
    soll = [f for f in d["fakten"] if f[0] != "ist_ein"]
    e = []
    for v, p, q in ((va, a, fa), (vn, b, fb)):
        ist = [f for f in v.verstehe(d["text"], d.get("frage_davor")).fakten if f[0] != "ist_ein"]
        p.append(f1(ist, soll, mass))
        q.append(float(any(f1([f], soll, mass) == 0 for f in ist) if soll else bool(ist)))
        e.append(ist)
    if "zeige" in sys.argv[0:0] or a[-1] != b[-1] and "ZEIGE" in __import__("os").environ:
        print(f"{a[-1]:.2f} -> {b[-1]:.2f}", d["text"], soll, e)
print(f"Fakten-F1 {m(a):.3f} -> {m(b):.3f}  {spanne([y - x for x, y in zip(a, b)])}")
print(f"mit falschem Fakt {m(fa):.3f} -> {m(fb):.3f}  {spanne([y - x for x, y in zip(fa, fb)])}")
# Kategorien: ein Fünftel der Wörter wegnehmen
r = random.Random(80600)
alle = sorted({w.grund(k) for k in g.gross if g._bekannt(k) and g.gross[k] >= 3})
r.shuffle(alle)
ra, rn, xa, xn = [], [], [], []
for i in range(5):
    weg = set(alle[i::5])
    st = g.werte_aus(ohne=weg)
    o1, o2 = (Woerter() for _ in range(2))
    for o in (o1, o2):
        for k in weg:
            for v in o.nach_gramm.values():
                v.pop(k, None)
            o.kat.pop(k, None)
    o2.gelesen(st)
    for k in weg:
        for o, p, q in ((o1, ra, xa), (o2, rn, xn)):
            c, s_, _ = o.vermute(k)
            c = c if s_ >= 0.4 else None
            p.append(float(c == mass.kategorien(k)[0]))
            q.append(float(bool(c) and c != mass.kategorien(k)[0]))
print(f"{len(alle)} Wörter erraten: richtig {m(ra):.3f} -> {m(rn):.3f} {spanne([y - x for x, y in zip(ra, rn)])}, falsch {m(xa):.3f} -> {m(xn):.3f} {spanne([y - x for x, y in zip(xa, xn)])}")
json.dump(s, open("/tmp/gelesen.json", "w"), ensure_ascii=False)
