"""Wertet Messdateien von messen_strom.py zusammen aus.   python pruefen/auswerten_strom.py <datei.jsonl> ..."""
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
MASSE = ("meilen", "frueh", "tode", "drache")
for w, name in (("~", "unscharf"), ("", "scharf")):
    print(f"\n{name}, {len(r['aus' + w])} Saaten")
    for v in ("aus", "an", "zufall", "stur"):
        x = r[v + w].values()
        print(f"  {v:7s}" + " | ".join(f"{k} {sum(y[k] for y in x) / len(x):.2f}" for k in MASSE))
    for a, b in (("an", "aus"), ("an", "zufall"), ("an", "stur"), ("stur", "aus")):
        x, y = r[a + w], r[b + w]
        t = []
        for k in MASSE:
            m, u, o = spanne([x[s][k] - y[s][k] for s in sorted(x)], random.Random(1))
            t.append(f"{k} {m:+.2f} [{u:+.2f}, {o:+.2f}]{'*' if u > 0 or o < 0 else ''}")
        print(f"  {a} gegen {b}: " + " | ".join(t))
print("\n* belegt: 95-%-Spanne ohne 0, gepaart je Saat")
