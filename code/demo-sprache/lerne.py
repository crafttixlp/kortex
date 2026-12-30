"""python lerne.py <kortex9.pkl> <schritte> <ziel.pkl>: eine Kopie lebt weiter, sein Sprachteil hört mit; er kommt dann in den unveränderten Stand der Seite"""
import copy, os, pickle, sys, time, random
sys.dont_write_bytecode = True
D = os.path.expanduser("~/demo")
sys.path[:0] = [D + "/stand", D + "/stand/welt"]
import types
from kortex.sprachteil import Sprachteil
from daheim import Daheim
from plauderheim import Plauderheim

stand = pickle.load(open(sys.argv[1], "rb"))
g, z = copy.deepcopy(stand[:2])
print(type(z).__name__, getattr(z, "MENSCH", None), getattr(z, "reden", None), getattr(z, "prüfung", None), flush=True)
z.MENSCH, z.prüfung, z.reden = False, False, "eltern"
z.WEIL, z.FARBIG = 0.0, .7
G = g.gespraech
G.FRAGT, G.ERZAEHLT = "neugier", True
netz = Sprachteil(1)
G.zeitwort, G.grundwort, G.wiewort, G.wiebei = {}, {}, {}, {}
G.sprachteil = (netz,)
n, t = 0, time.time()
for i in range(int(sys.argv[2])):
    h, v, a = g.entscheide()
    ok, grund, er = z.handle(v, a if v == "rede" else a.get("ziel") or a.get("worte"))
    g.erlebe(h, {"ok": ok, "grund": grund}, z.wahrnehmung(), er)
    if netz.n - n >= 500:
        n = netz.n
        netz.neu_deuten(G._zeiten, G._gruende, G._wie_worte)
    if i % 1000 == 999:
        verst = sum(1 for _, _, q in netz.gehoert[1])
        print(i + 1, "Sätze", netz.n, "verstanden im Fach", verst, round(time.time() - t), "s", flush=True)
        ziel = pickle.loads(pickle.dumps(stand, protocol=4))
        Z = ziel[0].gespraech
        for k in ("sprachteil", "zeitwort", "grundwort", "wiewort", "wiebei"):
            setattr(Z, k, getattr(G, k))
        pickle.dump(ziel, open(sys.argv[3], "wb"), protocol=4)
