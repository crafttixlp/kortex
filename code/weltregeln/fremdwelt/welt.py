"""Zwei Aufgaben aus Crafter-OO (https://github.com/codezakh/crafter_oo, MIT, Commit 9bb7e12), der Testwelt von "One Life to Learn".
Die Welt ist nicht von uns und nicht für Regeln gebaut. Sie wird nur benutzt, nichts daran ist geändert; hier fehlt bloß das Zeichnen der Bilder.

griffe: Was bewirkt meine Handlung? Ausgang = was am Ort und im Beutel anders ist ("wood+1", "bewegt", "nichts" ...).
wesen:  Was tut ein Wesen (Kuh, Zombie, Skelett, Pfeil) als Nächstes: stehen, vier Richtungen, weg."""
import numpy as np
from crafter_oo import constants, engine, objects, worldgen
from loguru import logger

logger.disable("crafter_oo")
RICHTUNG = [(1, 0), (-1, 0), (0, 1), (0, -1)]
SCHRITT = ["steht", "rechts", "links", "runter", "rauf", "weg"]
ARTEN = {"Cow": 0, "Zombie": 1, "Skeleton": 2, "Arrow": 3}
STOFFE = ["rand"] + [m for m in constants.materials] + ["Player", "Cow", "Zombie", "Skeleton", "Arrow", "Plant", "Fence"]
DINGE = [n for n in constants.items if n not in ("health", "food", "drink", "energy")]
AKT = list(constants.actions)
NAH = 10


def _zelle(welt, p):
    if not (0 <= p[0] < welt.area[0] and 0 <= p[1] < welt.area[1]):
        return 0
    stoff, ding = welt[tuple(p)]
    return STOFFE.index(type(ding).__name__ if ding is not None else stoff)


def _licht(t):
    return 1 - np.abs(np.cos(np.pi * ((t / 300) % 1 + 0.3))) ** 3


class Leben:
    def __init__(self, saat):
        self.rng = np.random.default_rng(saat)
        self.w = engine.World((64, 64), constants.materials, (12, 12))
        self.w.reset(seed=int(self.rng.integers(2 ** 31 - 1)))
        self.w.daylight = _licht(0)
        self.ich = objects.Player(self.w, (32, 32))
        self.w.add(self.ich)
        worldgen.generate_world(self.w, self.ich)
        self.t, self.richtung = 0, 0
        if self.rng.random() < .5:                      # jedes zweite Leben beginnt mit vollem Beutel, sonst sieht kaum jemand ein Handwerk
            for n in DINGE:
                self.ich.inventory[n] = int(self.rng.integers(0, 5))

    def _will(self):
        """Eine einfache, für alle gleiche Art zu leben: laufen, was davorsteht anfassen, ab und zu basteln."""
        r = self.rng.random()
        ding = _zelle(self.w, self.ich.pos + np.array(self.ich.facing))
        if STOFFE[ding] not in ("grass", "sand", "path", "rand") and r < .5:
            return AKT.index("do")
        if r < .8:
            if self.rng.random() < .3:
                self.richtung = int(self.rng.integers(4))
            return AKT.index("move_" + ["right", "left", "down", "up"][self.richtung])
        return int(self.rng.integers(len(AKT)))

    def schritt(self, griffe, wesen):
        from crafter_oo.functional_env import balance_chunk
        ich, w = self.ich, self.w
        self.t += 1
        w.daylight = _licht(self.t)
        a = self._will()
        ich.action = AKT[a]
        if not ich.sleeping:
            vor = ich.inventory.copy()
            wo, ziel = ich.pos.copy(), ich.pos + np.array(ich.facing)
            z = _zelle(w, ziel)
            nah = w.nearby(ich.pos, 1)[0]
            x = [a, z, *(_zelle(w, ich.pos + np.array(r)) for r in RICHTUNG), *(vor[n] for n in DINGE), int("table" in nah), int("furnace" in nah)]
        else:
            x = None
        ich.update()
        if x is not None:
            anders = [f"{n}{ich.inventory[n] - vor[n]:+d}" for n in DINGE if ich.inventory[n] != vor[n]]
            anders += [n + "+" for n in ("food", "drink") if ich.inventory[n] > vor[n]]
            if (ich.pos != wo).any():
                anders.append("bewegt")
            elif _zelle(w, ziel) != z:
                anders.append("dort " + STOFFE[_zelle(w, ziel)])
            griffe.append((x, " ".join(anders) or ("schläft" if ich.sleeping else "nichts")))
        merk = []
        for o in w.objects:
            if type(o).__name__ in ARTEN and (abs(d := ich.pos - o.pos)).sum() <= NAH:
                blick = tuple(o.facing) if isinstance(o, objects.Arrow) else (0, 0)
                merk.append((o, o.pos.copy(), [ARTEN[type(o).__name__], *d, *(_zelle(w, o.pos + np.array(r)) for r in RICHTUNG), RICHTUNG.index(blick) + 1 if any(blick) else 0]))
        for o in w.objects:
            if o is not ich and ich.distance(o) < 18:
                o.update()
        da = {id(o) for o in w.objects}
        for o, p, x in merk:
            d = tuple(o.pos - p)
            wesen.append((x, "weg" if id(o) not in da else SCHRITT[RICHTUNG.index(d) + 1] if any(d) else "steht"))
        if self.t % 10 == 0:
            for c, objs in w.chunks.items():
                balance_chunk(c, objs, ich, w, w.daylight)
        return ich.health > 0 and self.t < 1000


def erlebnisse(saat, griffe=0, wesen=0):
    """-> ((X, Ausgang, Leben), dasselbe für Wesen), so viele Fälle wie verlangt, in der Reihenfolge des Erlebens"""
    g, w, gl, wl, i = [], [], [], [], 0
    while len(g) < griffe or len(w) < wesen:
        l = Leben(saat * 1000 + i)
        while l.schritt(g, w):
            pass
        gl += [i] * (len(g) - len(gl))
        wl += [i] * (len(w) - len(wl))
        i += 1
    aus = []
    for f, l, n in ((g, gl, griffe), (w, wl, wesen)):
        aus.append((np.array([x for x, _ in f[:n]]), [y for _, y in f[:n]], np.array(l[:n])))
    return aus


def _gleich(name, i, namen):
    return [(f"{name} ist {n}", i, "=", k) for k, n in enumerate(namen)]


GRIFF_FRAGEN = _gleich("Handlung", 0, AKT) + _gleich("davor", 1, STOFFE) + sum((_gleich(r, 2 + i, STOFFE) for i, r in enumerate(SCHRITT[1:5])), []) + \
    [(f"{n} >= {g}", 6 + i, ">", g) for i, n in enumerate(DINGE) for g in (1, 2, 3, 4, 6)] + [("Werkbank nah", 6 + len(DINGE), ">", 1), ("Ofen nah", 7 + len(DINGE), ">", 1)]
WESEN_FRAGEN = _gleich("Art", 0, ARTEN) + sum((_gleich(r, 3 + i, STOFFE) for i, r in enumerate(SCHRITT[1:5])), []) + _gleich("fliegt", 7, SCHRITT[:5]) + \
    [(f"{n} >= {g}", i, ">", g) for i, n in ((1, "dx"), (2, "dy")) for g in range(-NAH + 1, NAH + 1)] + [(f"Abstand >= {g}", 8, ">", g) for g in range(1, NAH + 1)] + \
    [("|dx| >= |dy|", 9, ">", 0), ("|dy| >= |dx|", 9, "<", 1)]


def _dazu(auf, X):
    if auf == "griffe":
        return X
    a = np.abs(X[:, 1:3])
    return np.column_stack([X, a.sum(1), a[:, 0] - a[:, 1]])


def merkmale(auf, X):
    """Ja/Nein-Fragen und ihre Verneinung"""
    X = _dazu(auf, X)
    a = np.column_stack([X[:, i] == g if art == "=" else X[:, i] >= g if art == ">" else X[:, i] < g for _, i, art, g in (GRIFF_FRAGEN if auf == "griffe" else WESEN_FRAGEN)])
    return np.concatenate([a, ~a], 1)


def namen(auf):
    n = [f[0] for f in (GRIFF_FRAGEN if auf == "griffe" else WESEN_FRAGEN)]
    return n + ["nicht (" + x + ")" for x in n]
