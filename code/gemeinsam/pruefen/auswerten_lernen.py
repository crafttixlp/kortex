"""Vergleicht an (lernt), fest (lernt nicht) und stur in den Messdateien 75*.jsonl.   python pruefen/auswerten_lernen.py <datei.jsonl> ..."""
import json
import random
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from messen import spanne                       # noqa: E402

r = {}
for f in sys.argv[1:]:
    for z in Path(f).read_text().splitlines():
        x = json.loads(z)
        r.setdefault(x["variante"], {})[x["saat"]] = {**x, "drache": x["sieg"] is not None}
for w, name in (("~", "unscharf"), ("", "scharf")):
    print(f"\n{name}, {len(r['stur' + w])} Saaten")
    for v in ("stur", "fest", "an"):
        x = r[v + w].values()
        print(f"  {v:5s}" + " | ".join(f"{k} {sum(y[k] for y in x) / len(x):.3f}" for k in ("meilen", "frueh", "tode", "drache")))
    for a, b in (("an", "stur"), ("fest", "stur"), ("an", "fest")):
        t = []
        for k in ("meilen", "frueh", "tode", "drache"):
            m, u, o = spanne([r[a + w][s][k] - r[b + w][s][k] for s in sorted(r[a + w])], random.Random(1))
            t.append(f"{k} {m:+.3f} [{u:+.3f}, {o:+.3f}]{'*' if u > 0 or o < 0 else ''}")
        print(f"  {a} gegen {b}: " + " | ".join(t))
print("\n* belegt: 95-%-Spanne ohne 0, gepaart je Saat")
