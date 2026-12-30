"""Eine Saat vollständig messen: python messen_reden.py <stand.pkl> <saat> <ziel.json> [voll|papagei]"""
import copy, json, pickle, sys, time
from pathlib import Path
import leben
from reden import anfang, schritt, pruefe
from neugier_reden import gehoert, neues
from stur_reden import Papagei

pkl, saat, ziel, art = sys.argv[1], int(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]
SCHRITTE, JE = 5000, 30
t = time.time()
fertiges = Path(str(ziel)[:-5] + ".pkl")
weiter = art == "voll" and fertiges.exists() and ziel.exists()      # nach einem Abbruch der Prüfung: dasselbe Leben, nur was noch fehlt
g, z = pickle.loads(fertiges.read_bytes()) if weiter else anfang(pkl, saat)
if art == "papagei":                    # dasselbe Leben, nur merkt es sich Fragen und Antworten statt zu verstehen
    g.gespraech.__class__ = Papagei
for _ in range(0 if weiter else SCHRITTE):
    schritt(g, z)
if not weiter:
    fertiges.write_bytes(pickle.dumps((g, z), 4))
e = json.loads(ziel.read_text()) if weiter else {"saat": saat, "art": art, "leben_s": round(time.time() - t)}


def fertig(name, wert):
    e[name] = wert
    ziel.write_text(json.dumps(e, ensure_ascii=False, indent=1))


if not weiter:
    fertig("reden", pruefe(g, z, saat, JE))
if art == "voll":
    # Versteht er die alten Bitten noch? Dasselbe Zimmer ohne Gespräche, dieselben Sätze, vorher und nachher
    g0, z0 = pickle.loads(Path(pkl).read_bytes())
    fertig("bitten vorher", leben.pruefe(g0, z0, saat, 40))
    z0.t = max(z0.t, z.t)
    h = copy.deepcopy(g)
    h.gespraech.FRAGT, h.gespraech.ERZAEHLT, h.gespraech.offen = "", False, None      # eine noch offene Frage gehört nicht in diese Prüfung
    fertig("bitten nachher", leben.pruefe(h, z0, saat, 40))
    fertig("ohne faden", pruefe(g, z, saat, JE, faden=False)["nachfrage"])
    fertig("gehört", gehoert(g, z, saat))
    for a in ("neugier", "zufall", ""):
        fertig("neues " + (a or "nie"), neues(g, z, a, saat, 400))
    leute = sorted({z.dinge[k].name for k in z.ort if z.dinge[k].art == "mensch"})
    fertig("neues oma unwirsch", neues(g, z, "neugier", saat, 400, {"oma": .05}))
fertig("dauer_s", round(time.time() - t))
