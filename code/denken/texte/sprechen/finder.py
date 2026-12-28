"""Wortfinder: Ein kleines Netz sieht jedes Wort mit seinen Nachbarn an und schätzt, was es über die Person sagt.

"nach der arbeit bin ich meistens am bouldern" -> bouldern: macht. Gelernt an beschrifteten Sätzen (ueben.py),
damit auch Satzformen gehen, für die es keine Regel gibt. Es macht nur Vorschläge, verstehen.py entscheidet.
"""
import json
import math
import re
import zlib
from pathlib import Path

from .netz import Netz, zahlen

EIN, KNOTEN = 8192, 32
SATZENDE = re.compile(r"[.!?;,:()]")


def stuecke(text):
    """-> [(wort, Nummer des Teilsatzes)]"""
    o, teil = [], 0
    for x in re.findall(r"[\w'&-]+|[.!?;,:()]", text.lower()):
        if SATZENDE.match(x):
            teil += 1
        elif x in ("und", "aber", "weil", "dass", "obwohl", "sondern"):
            teil += 1
            o.append((x, teil))
        else:
            o.append((x, teil))
    return o


def zellen(st, i, frage, woerter, merk):
    """Eingänge für das Wort i: es selbst, seine Nachbarn, sein Teilsatz"""
    def kat(w):
        if w not in merk:
            merk[w] = (woerter.vermute(w)[0] or "-") if len(w) > 3 else "-"
        return merk[w]
    w, teil = st[i]
    k = kat(w)
    z = {f"w:{w}", f"k:{k}", f"e3:{w[-3:]}", f"e2:{w[-2:]}", f"a4:{w[:4]}", f"f:{frage}", f"kf:{k}:{frage}", f"h:{w in woerter.haeufig}",
         f"lang:{min(len(w), 9)}", f"stelle:{min(i, 4)}", f"rest:{min(len(st) - i - 1, 3)}", f"n:{min(len(st), 12) // 3}"}
    for d in (-3, -2, -1, 1, 2, 3):
        x, t = st[i + d] if 0 <= i + d < len(st) else ("<>", teil)
        g = "" if t == teil else "|"
        z |= {f"{d}:{g}{x}", f"{d}k:{g}{kat(x)}"}
        if abs(d) == 1:
            z |= {f"{d}w:{x}:{k}"}
    for x, t in st:
        if t == teil and x != w:
            z |= {f"s:{x}", f"sk:{x}:{k}"}
        elif x in ("nicht", "kein", "keine", "keinen", "früher", "war", "mein", "meine", "will"):
            z.add(f"o:{x}")
    return sorted({zlib.crc32(a.encode()) % EIN for a in z})


class Finder:
    def __init__(self, d):
        self.namen = d["namen"]
        self.a, self.b, self.c, self.d = (zahlen(d, k) for k in "abcd")

    @classmethod
    def lade(cls, pfad=None):
        p = Path(pfad or Path(__file__).with_name("finder.json"))
        return cls(json.loads(p.read_text())) if p.exists() else None

    def sage(self, text, frage, woerter):
        """-> [(wort, beziehung oder "", sicherheit)] der Reihe nach"""
        st, merk, o = stuecke(text), {}, []
        m = len(self.namen)
        for i, (w, _) in enumerate(st):
            z = zellen(st, i, frage, woerter, merk)
            f = 1 / math.sqrt(len(z))
            h = [math.tanh(self.b[j] + f * sum(self.a[e * KNOTEN + j] for e in z)) for j in range(KNOTEN)]
            p = Netz.weich([self.d[k] + sum(h[j] * self.c[j * m + k] for j in range(KNOTEN)) for k in range(m)])
            o.append((w, dict(zip(self.namen, p))))
        return o
