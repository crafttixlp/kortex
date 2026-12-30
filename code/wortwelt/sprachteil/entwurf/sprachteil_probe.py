"""python sprachteil_probe.py <basis.pkl> <saat> <schritte>: lebt weiter, hört mit, sagt dann die letzten Taten in drei Fassungen"""
import sys, time, random
import leben, reden, wege, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim
from kortex.sprachteil import Sprachteil, Zaehler
P.Wege, wege.Wege.NIE = Daheim, set(); reden.Plaudern = Plauderheim
g, z = reden.anfang(sys.argv[1], int(sys.argv[2])); G = g.gespraech
G.sprachteil = (Sprachteil(1), Zaehler()); t = time.time()
HOER = []
class Mit:
    def hoere(self, g, s): HOER.append((g, s))
G.sprachteil += (Mit(),)
for i in range(int(sys.argv[3])): reden.schritt(g, z)
print("sek", round(time.time()-t), "sätze", len(HOER), "worte", len(G.sprachteil[0].worte))
for x in random.Random(1).sample(HOER, 12): print("  gehört", x[0], " ".join(x[1]))
kennt = {(g["v"], g["ding"], g["ziel"]) for g, _ in HOER}
import pickle; pickle.dump(HOER, open("/tmp/hoer.pkl", "wb"))
aus = []
for t in reversed(G.taten[-60:]):
    r = {"ich": "#selbst"}.get(t["wer"], "wer")
    if (q := G._gedanke(t, r)):
        f = lambda e: " ".join(x.replace("{ding}", q["ding"]).replace("{ziel}", q["ziel"] or "").replace("{wer}", G._name(t["wer"]) or "?") for x in e[0]) if e else "-"
        alt = G._fuelle(("tat", t["v"], r), {"ding": q["ding"], **({"ziel": q["ziel"]} if q["ziel"] else {})})
        print("NEU" if (q["v"], q["ding"], q["ziel"]) not in kennt else "   ", q["wann"], "| heute:", " ".join(alt or ["-"]), "| netz:", f(G.sprachteil[0].sage(q)), "| zähler:", f(G.sprachteil[1].sage(q)))
