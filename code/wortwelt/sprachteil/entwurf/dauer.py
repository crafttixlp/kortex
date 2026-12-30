"""Hilft mehr Übungszeit? Ein Leben von null an, danach nur noch Gespräche, unterwegs geprüft.
PYTHONHASHSEED=0 python dauer.py <saat> <ordner> [prüfpunkte=2500,5000,10000,20000,40000] [je=30]"""
import copy, json, pickle, sys, time
from pathlib import Path
import leben, leben3, reden, wege, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim

saat, ordner, t = int(sys.argv[1]), Path(sys.argv[2]), time.time()
punkte = [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else "2500,5000,10000,20000,40000").split(",")]
je = int(sys.argv[4]) if len(sys.argv) > 4 else 30
ordner.mkdir(parents=True, exist_ok=True)
basis, aus = ordner / f"{saat}-basis.pkl", ordner / f"{saat}.json"
P.Wege, wege.Wege.NIE = Daheim, set()
reden.Plaudern = Plauderheim
if not basis.exists():
    g, z = leben3.neu(saat)
    leben.lebe(g, z, 12000)
    g, z = P.weiter(g, z)
    leben.lebe(g, z, 12000)
    basis.write_bytes(pickle.dumps((g, z), 4))
print(saat, "basis", round(time.time() - t), flush=True)

GESAGT = []
_stelle = reden.stelle_frage
reden.stelle_frage = lambda g, z, f, fragt: (GESAGT.append((f["art"], (x := _stelle(g, z, f, fragt)))), x)[1]


def sprache():
    """Was für Sätze sagt er? Länge und wie viele verschiedene, nur richtige Antworten"""
    s = [tuple(a) for _, (u, a) in GESAGT if a and u == "richtig"]
    return {"laenge": round(sum(map(len, s)) / max(1, len(s)), 2), "verschieden": round(len(set(s)) / max(1, len(s)), 3),
            "ab 4 worten": round(sum(len(x) > 3 for x in s) / max(1, len(s)), 3), "n": len(s)}


def pruefe(g, z):
    GESAGT.clear()
    q = reden.pruefe(g, z, saat, je)
    s = sprache()
    h, y = copy.deepcopy((g, z))
    h.gespraech.FRAGT, h.gespraech.ERZAEHLT, h.gespraech.offen = "", False, None
    b = leben.pruefe(h, y, saat, 60)
    return {"fragen": q, "sprache": s, "bitten": b["neu"], "folge": b["reihenfolge"]}


stand = ordner / f"{saat}-stand.pkl"
e = json.loads(aus.read_text()) if aus.exists() else {}
if stand.exists():                              # nach einer Unterbrechung geht dasselbe Leben weiter
    n, g, z = pickle.loads(stand.read_bytes())
else:
    n, (g, z) = 0, reden.anfang(basis, saat)
for p in punkte:
    if str(p) in e:
        continue
    while n < p:
        reden.schritt(g, z)
        n += 1
        if n % 1000 == 0:
            neu = stand.with_suffix(".neu")
            neu.write_bytes(pickle.dumps((n, g, z), 4))
            neu.replace(stand)
            print(saat, n, round(time.time() - t), flush=True)
    t1 = time.time()
    e[str(p)] = {**pruefe(g, z), "gross_mb": round(len(pickle.dumps(g, 4)) / 1e6, 1)}
    aus.write_text(json.dumps(e, ensure_ascii=False, indent=1))
    m = [v["richtig"] for v in e[str(p)]["fragen"].values()]
    print(saat, "PUNKT", p, "fragen", round(sum(m) / len(m), 3), e[str(p)]["sprache"], "bitten", round(e[str(p)]["bitten"], 3), "prüfung", round(time.time() - t1), flush=True)
