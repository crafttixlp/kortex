"""Zum Einstellen: mehrere Fassungen nebeneinander (Saaten 1000 bis 1011)."""
import json
import sys
from concurrent.futures import ProcessPoolExecutor

import leben2

def zeige(fassungen, saaten=range(1000, 1004), schritte=4000):
    with ProcessPoolExecutor(4) as p:
        rs = list(p.map(leben2.lauf, [(s, schritte, f) for f in fassungen for s in saaten]))
    n = len(saaten)
    for i, f in enumerate(fassungen):
        q = rs[i * n:(i + 1) * n]
        m = lambda k: f"{sum(r.get(k, 0) for r in q) / n:.2f}"
        a = lambda k: f"{sum(r['alt'][k] for r in q) / n:.2f}"
        print(f, "| alt", a("neu"), a("reihenfolge"), a("neues wort"), "| übung", m("übungssätze"), "| paar", m("bitte und verbot"), "lass", m("verbot befolgt"), "ohne", m("dies, nicht das"),
              "| bekommt", m("bekommt, was es will"), "worte", m("worte je satz"), "| lob", m("gelobt"), "reden", [round(sum(r["reden"][j] for r in q if r["reden"]) / n, 2) for j in range(3)], flush=True)
    for r in rs:
        print(r["saat"], round(r.get("bekommt, was es will",0),2), r.get("_gesagt",[])[:7], {k:(round(v[0],1),round(v[1],1)) for k,v in r["hilft"].items() if v[1]>1})
    return rs
if __name__ == "__main__":
    zeige([json.loads(x) for x in sys.argv[2:]], schritte=int(sys.argv[1]))
