"""Nimmt aus dem Gesprächsleben nur, was er über Gespräche gelernt hat, und lässt Worte und Bitten, wie sie vorher waren.
   PYTHONHASHSEED=0 python worte_behalten.py <vorher.pkl> <mit-reden.pkl> <ziel.pkl> <saat>"""
import copy, json, pickle, sys
from pathlib import Path
import leben, messen3, wege_pruefen as P
import reden, neugier_reden, plauderheim

g0, z0 = pickle.loads(Path(sys.argv[1]).read_bytes())
g, z = pickle.loads(Path(sys.argv[2]).read_bytes())
saat = int(sys.argv[4])
neu, alt = g.worte, g0.worte
alt.faehig, alt.bitte = neu.faehig, None
alt.eigen = {**alt.eigen, **{k: v for k, v in neu.eigen.items() if k not in alt.eigen}}     # nur wie die neuen Dinge aussehen
for w in neu.bild:                      # Namen, die er vorher nicht kannte ("turm"), dürfen dazu
    if w not in alt.bild:
        alt.bild[w] = neu.bild[w]
        if w in neu.hiess:
            alt.hiess[w] = neu.hiess[w]
g.worte = g.gespraech.w = alt
g.gespraech._pr, g.gespraech._nz, g.gespraech._gr, g.gespraech.offen = {}, (-1, {}), -1, None
z.frage_offen = z.bitte = None
Path(sys.argv[3]).write_bytes(pickle.dumps((g, z), 4))
h, y = copy.deepcopy((g, z0))
h.gespraech.FRAGT, h.gespraech.ERZAEHLT, y.t = "", False, max(z0.t, z.t)
a = leben.pruefe(h, y, saat, 80)
print(json.dumps({"bitten": a["neu"], "folge": a["reihenfolge"], **P.pruefe(h, y, saat)[0], **messen3.pruefe(h, y, saat, 30)}, ensure_ascii=False, default=str), flush=True)
g.worte.sucht, z.MENSCH = False, True        # so wie auf der Seite: nicht raten, der Mensch entscheidet, was ihm guttut
for k, v in neugier_reden.gehoert(g, z, saat).items():
    print(k, v, flush=True)
print(json.dumps({k: (v["richtig"], v["falsch"]) for k, v in reden.pruefe(g, z, saat, 30).items()}, ensure_ascii=False), flush=True)
print({k: v for k, v in neugier_reden.neues(g, z, "neugier", saat, 300).items() if k != "beispiele"})
