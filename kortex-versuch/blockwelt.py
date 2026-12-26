"""Kleine 3D-Blockwelt mit einfacher Physik. Alles in numpy, viele Welten gleichzeitig.
Bloecke: 0 Luft, 1 Stein, 2 Sand, 3 Wasser, 4 Lava, 5 Holz. Achsen: (Welt, x, y, z), z zeigt nach oben."""
import numpy as np

LUFT, STEIN, SAND, WASSER, LAVA, HOLZ = range(6)
K = 6


def neue_welten(rng, n, groesse=(10, 10, 8), art="A"):
    """art A: Sand und Wasser. art B: Lava und Holz. art AB: alles gemischt."""
    X, Y, Z = groesse
    hoehe = rng.integers(1, max(2, Z // 2), size=(n, X, Y))
    z = np.arange(Z)
    w = np.where(z[None, None, None] < hoehe[..., None], STEIN, LUFT)
    loecher = rng.random(w.shape) < 0.25
    w = np.where(loecher & (z > 0), LUFT, w)
    stoffe = {"A": (SAND, WASSER), "B": (LAVA, HOLZ), "AB": (SAND, WASSER, LAVA, HOLZ)}[art]
    for s in stoffe:
        w = np.where(rng.random(w.shape) < (0.10 if s in (SAND, HOLZ) else 0.03), s, w)
    w[..., 0] = STEIN  # Boden
    return w.astype(np.int8)


def aktionen(rng, w, art="A"):
    """je Welt: Zielzelle, abbauen (0) oder Block setzen (1..5)"""
    n, X, Y, Z = w.shape
    ziel = np.stack([rng.integers(0, X, n), rng.integers(0, Y, n), rng.integers(1, Z, n)], 1)
    auswahl = {"A": [0, 1, 2, 3], "B": [0, 1, 4, 5], "AB": [0, 1, 2, 3, 4, 5]}[art]
    return ziel, rng.choice(auswahl, n)


def nachbar(m, achse, d):
    r = np.roll(m, d, axis=achse).copy()
    s = [slice(None)] * 4
    s[achse] = 0 if d == 1 else -1
    r[tuple(s)] = False
    return r


def schritt(w, ziel, was):
    w = w.copy()
    i = np.arange(len(w))
    x, y, z = ziel.T
    alt = w[i, x, y, z]
    w[i, x, y, z] = np.where(was == 0, LUFT, np.where(alt == LUFT, was, alt))
    neu = w.copy()
    # Sand faellt durch Luft und Wasser, die beiden Zellen tauschen
    faellt = np.zeros(w.shape, bool)
    faellt[..., 1:] = (w[..., 1:] == SAND) & np.isin(w[..., :-1], (LUFT, WASSER))
    unten = np.zeros(w.shape, bool)
    unten[..., :-1] = faellt[..., 1:]
    neu[..., 1:] = np.where(faellt[..., 1:], w[..., :-1], neu[..., 1:])
    neu[unten] = SAND
    # Wasser fliesst nach unten, auf festem Grund auch zur Seite
    ist = w == WASSER
    ueber = nachbar(ist, 3, -1)
    fest = np.ones(w.shape, bool)
    fest[..., 1:] = ~np.isin(w[..., :-1], (LUFT, WASSER))
    q = ist & fest
    seite = nachbar(q, 1, 1) | nachbar(q, 1, -1) | nachbar(q, 2, 1) | nachbar(q, 2, -1)
    neu[(w == LUFT) & (ueber | seite) & ~unten] = WASSER
    # Lava tropft, Holz neben Lava verbrennt zu Lava, Lava neben Wasser wird Stein
    lava = w == LAVA
    neu[(w == LUFT) & nachbar(lava, 3, -1) & ~unten] = LAVA
    um = lambda m: np.logical_or.reduce([nachbar(m, a, d) for a in (1, 2, 3) for d in (1, -1)])
    neu[(w == HOLZ) & um(lava)] = LAVA
    neu[lava & um(ist)] = STEIN
    return neu


def eingabe(w, ziel, was):
    n, X, Y, Z = w.shape
    e = np.zeros((n, X, Y, Z, 2 * K), np.float32)
    e[..., :K] = np.eye(K, dtype=np.float32)[w]
    e[np.arange(n), ziel[:, 0], ziel[:, 1], ziel[:, 2], K + was] = 1
    return e


def daten(rng, n, groesse=(10, 10, 8), art="A", vorlauf=6):
    w = neue_welten(rng, n, groesse, art)
    v = rng.integers(0, vorlauf, n)  # nicht nur frische Welten
    for t in range(vorlauf - 1):
        w = np.where((v > t)[:, None, None, None], schritt(w, *aktionen(rng, w, art)), w)
    a = aktionen(rng, w, art)
    return w, a, schritt(w, *a)
