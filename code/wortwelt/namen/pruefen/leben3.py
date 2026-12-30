import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parents[1] / "welt")]
from familie import Familie
from leben import schritt
from kortex.gehirn import Gehirn, Schalter

def neu(saat, mit=True, **k):
    z = Familie(saat, frei=True, nein=True, reden="eltern", **k)
    g = Gehirn(z.hallo(), saat=saat, schalter=Schalter(worte=True, sagen=True, mitfuehlen=mit, netze="", gedankenstrom="", muster=False, begriffe=""))
    g.wahrnehmen(z.wahrnehmung())
    return g, z
