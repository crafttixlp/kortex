"""Kleines Netz: schätzt aus Wörtern und Buchstabenfolgen, was für eine Nachricht es ist (art) und worum es geht (thema).

Es macht nur Vorschläge. Geübt wird mit üben.py (numpy), gerechnet wird hier ohne Zusatzpakete.
"""
import base64
import json
import math
import re
import struct
import zlib
from pathlib import Path

EIN, KNOTEN = 4096, 24
MUNDART = dict(x.split("=") for x in """wos=was wås=was wat=was dat=das des=das wia=wie wiaso=wieso wo=wo host=hast hosd=hast håst=hast haste=hast hob=hab i=ich ick=ich ik=ich a=ein n=ein nen=ein ne=ein ned=nicht net=nicht nich=nicht
is=ist isch=ist san=sind woaßt=weißt waaßt=weißt woast=weißt weisst=weißt weest=weißt woaß=weiß di=dich mi=dich dia=dir da=da do=da scho=schon ma=mal moi=mal kannste=kannst konnst=kannst kannsd=kannst machst=machst machste=machst mochst=machst machsch=machst
biste=bist bisd=bist isses=ist gehts=geht geits=geht gibts=gibt gern=gern geh=geh vü=viel vui=viel eppes=etwas ebbes=etwas nix=nichts nüscht=nichts mein=mein mei=mein dei=dein oan=ein oane=eine ziag=zieh gfoit=gefällt gfallt=gefällt""".split())


def zellen(text, frage, woerter):
    """Nachricht -> Nummern der aktiven Eingänge"""
    t = " ".join(re.findall(r"\w+|[?!]", text.lower()))
    ws = [MUNDART.get(w, w) for w in t.split()]
    z = {f"w:{w}" for w in ws} | {f"p:{a} {b}" for a, b in zip(["<", *ws], [*ws, ">"])} | {f"frage:{frage}", f"laenge:{min(len(ws), 8)}"}
    z |= {f"g:{s[i:i + 4]}" for w in ws for s in [f"<{w}>"] for i in range(len(s) - 3)}
    for w in ws:
        z |= {f"k:{k}" for k in woerter.kategorien(w)[:1]} if len(w) > 3 else set()
    z |= {f"frage:{frage}:{a}" for a in list(z) if a.startswith("k:")}
    return sorted({zlib.crc32(a.encode()) % EIN for a in z})


def zahlen(d, k):
    roh = base64.b64decode(d[k])
    return [x * d["mass_" + k] for x in struct.unpack(f"<{len(roh)}b", roh)]


class Netz:
    def __init__(self, d):
        self.arten, self.themen = d["arten"], d["themen"]
        self.a, self.b, self.c, self.d = (zahlen(d, k) for k in "abcd")

    @classmethod
    def lade(cls, pfad=None):
        return cls(json.loads(Path(pfad or Path(__file__).with_name("netz.json")).read_text()))

    @staticmethod
    def weich(xs):
        g = max(xs)
        e = [math.exp(x - g) for x in xs]
        s = sum(e)
        return [x / s for x in e]

    def sage(self, text, frage, woerter):
        """-> ({art: p}, {thema: p})"""
        z = zellen(text, frage, woerter)
        f = 1 / math.sqrt(len(z))
        h = [math.tanh(self.b[j] + f * sum(self.a[i * KNOTEN + j] for i in z)) for j in range(KNOTEN)]
        m = len(self.arten) + len(self.themen)
        o = [self.d[k] + sum(h[j] * self.c[j * m + k] for j in range(KNOTEN)) for k in range(m)]
        n = len(self.arten)
        return dict(zip(self.arten, self.weich(o[:n]))), dict(zip(self.themen, self.weich(o[n:])))
