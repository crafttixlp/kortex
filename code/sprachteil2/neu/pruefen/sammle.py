"""python sammle.py <basis.pkl> <saat> <schritte> <ziel.pkl> ...: nur mithören, welche Sätze er mit welchem Gedanken verbindet"""
import pickle, sys
import leben, reden, wege, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim
P.Wege, wege.Wege.NIE = Daheim, set(); reden.Plaudern = Plauderheim
g, z = reden.anfang(sys.argv[1], int(sys.argv[2])); G = g.gespraech
H = []
class Mit:
    def hoere(self, g, s): H.append((g, s))
G.sprachteil, G.zeitwort, G.grundwort = (Mit(),), {}, {}
import os; z.WEIL, z.FARBIG = float(os.environ.get("WEIL", 0)), float(os.environ.get("FARBIG", .7)); G.wiewort, G.wiebei = {}, {}
halt = {int(a): b for a, b in zip(sys.argv[3::2], sys.argv[4::2])}        # <schritte> <ziel.pkl> [<schritte> <ziel.pkl> ...]
for i in range(max(halt)):
    reden.schritt(g, z)
    if ziel := halt.get(i + 1):
        teil, G.sprachteil = G.sprachteil, ()
        for was, wohin in ((H, ziel), ((g, z), ziel + ".leben")):
            with open(wohin + ".neu", "wb") as f:
                pickle.dump(was, f)
            os.replace(wohin + ".neu", wohin)
        G.sprachteil = teil
