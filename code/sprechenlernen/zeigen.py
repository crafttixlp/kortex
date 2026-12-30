"""python zeigen.py [saat] ["ein satz" ...]    zeigt, was er mit der Zeit sagt und wie er Sätze versteht"""
import random
import sys

import messen as M
import welt as W
from ohr import Ohr

saat = int(sys.argv[1]) if len(sys.argv) > 1 else 1
w, ohr = W.Welt(saat), Ohr(saat)
for m in M.lerne(ohr, w, M.paare(W.lehrer_saetze()), random.Random(saat), 3000, (30, 100, 300, 1000, 3000)):
    print(f"nach {m:4d} Sätzen:", ", ".join(f"{n}: {ohr.sagt(w.zeichen[n])}" for n in W.LAGEN + ["zombie", "eisen", "sturz", "ertrinken"]))
for s in sys.argv[2:]:
    print(f'"{s}" ->', w.name[ohr.versteht(s, w.lagen)[0]], "/", w.name[ohr.versteht(s, w.dinge)[0]])
