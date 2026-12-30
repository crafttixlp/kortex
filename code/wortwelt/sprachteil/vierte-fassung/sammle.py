"""python sammle.py <basis.pkl> <saat> <schritte> <ziel.pkl>: nur mithören, welche Sätze er mit welchem Gedanken verbindet"""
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
for i in range(int(sys.argv[3])):
    reden.schritt(g, z)
    if i % 1000 == 999:
        print(i + 1, len(H), flush=True)
        pickle.dump(H, open(sys.argv[4], "wb"))
G.sprachteil = ()
pickle.dump((g, z), open(sys.argv[4] + ".leben", "wb"))
