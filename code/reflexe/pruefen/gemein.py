import os, sys, pathlib
os.environ["OPENBLAS_NUM_THREADS"] = "1"      # sonst bremsen sich gleichzeitige Läufe aus
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import numpy as np
from fallwelt import *
from lernen import *
UEB_H, UEB_P = [(4, 12), (16, 24), (32, 50), (70, 120)], [(0, 20), (40, 70), (110, 160)]
UEB_B = ["fest", "fest", "halb", "laub", "wasser", "heiss", "schnee"]
FREMD_H, FREMD_P = [(12, 16), (24, 32), (50, 70)], [(20, 40), (70, 110), (160, 200)]
WEIT_H = [(120, 200)]     # höher als je geübt
FREMD_B = ["seelensand", "truhe"]
ZUEB = 0.3
def ueben(rng, n): return {**ziehe(rng, n, UEB_H, UEB_P, UEB_B), 'zittern': ZUEB}   # erschwert: Hand zittert dreimal so oft

def regel(abstand):
    """Fertig einprogrammiert: klicken, sobald der Boden so nah ist; danach aufnehmen oder einsteigen."""
    def f(w):
        a = np.zeros(w.n, int)
        frei = (w.klick < 0) & (w.y <= abstand)
        a[frei] = UNTEN if w.ding == "eimer" else SEITLICH
        if w.ding == "eimer": a[w.unten & w.sieht_leer & (w.t - w.klick > 8) & (w.nass == 0)] = UNTEN
        else: a[w.sieht_boot & (w.y <= 1.9)] = EINSTEIGEN
        return a, None
    return f

def zeitregel(ticks):
    """Feste Zeit: so viele Ticks nach Beginn des Sturzes klicken, danach wie oben."""
    def f(w):
        if not hasattr(w, "vor"):      # Ticks bis zum Aufwachen nachrechnen
            v, h, k = np.zeros(w.n), w.hoehe.copy(), np.zeros(w.n)
            for _ in range(400):
                m = h > w.y_davor + 1e-9; h = np.where(m, h + v, h); v = np.where(m, (v - .08) * .98, v); k += m
            w.vor = k
        a, _ = regel(-1)(w)
        a[(w.klick < 0) & (w.vor + w.t >= ticks)] = UNTEN if w.ding == "eimer" else SEITLICH
        return a, None
    return f

def zufall(rng, p):
    return lambda w: (np.where(rng.random(w.n) < p, rng.integers(1, 4, w.n), 0), None)

def dauerklick(w):
    a = np.full(w.n, UNTEN if w.ding == "eimer" else SEITLICH)
    a[w.sieht_boot] = EINSTEIGEN
    return a, None

def moeglich(w):
    """Bestmögliches Spiel mit Wissen über die Regeln: so früh wie möglich setzen, einsteigen sobald es reicht."""
    a = np.zeros(w.n, int)
    if w.ding == "eimer":
        a[(w.klick < 0) & (w.y_davor + AUGE <= REICH_BLOCK) & (w.nass == 0)] = UNTEN
        a[w.unten & w.sieht_leer & (w.t - w.klick > 8) & (w.seit_unten < 19)] = UNTEN
    else:
        a[(w.klick < 0) & (np.hypot(w.y_davor + AUGE, SEITE) <= REICH_BLOCK)] = SEITLICH
        a[w.sieht_boot & (np.hypot(BOOT_NAH, w.y + AUGE - BOOT_HOCH) <= REICH_WESEN)] = EINSTEIGEN
    return a, None
heil = lambda w: (w.schaden == 0)
