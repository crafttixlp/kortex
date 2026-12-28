"""Kleine Blockwelt: Kammern mit Tueren. Das Wesen muss hinlaufen, um einen Block zu benutzen.

Kammersorten: lernbar (feste Regel zustand -> gegenstand, verschieden schwer), trivial (immer dasselbe),
rauschen (gleiche Zustaende, Gegenstand zufaellig), flimmern (immer neue Zustaende, Gegenstand zufaellig),
leer. Die Blockart verraet die Sorte nicht.
"""
import random
from collections import deque

KAMMER = 8                      # Innenmass 7x7 plus Wand
GEGENSTAENDE = 8
SICHT = 6
MISCHUNGEN = {                  # Anzahl Kammern je Sorte (Summe 36)
    "gemischt": dict(lernbar=8, trivial=8, rauschen=8, flimmern=4, leer=8),
    "ohne_flimmern": dict(lernbar=8, trivial=8, rauschen=12, flimmern=0, leer=8),
    "karg": dict(lernbar=4, trivial=12, rauschen=8, flimmern=8, leer=4),
}
NACHBARN = ((1, 0), (-1, 0), (0, 1), (0, -1))


class Welt:
    def __init__(self, seed, mischung="gemischt", seite=6):
        z = self.zufall = random.Random(seed)
        self.groesse = g = seite * KAMMER + 1
        self.wand = [[x % KAMMER == 0 or y % KAMMER == 0 for y in range(g)] for x in range(g)]
        for i in range(seite):
            for j in range(seite):      # Tueren: in jede Innenwand eine Luecke
                if i:
                    self.wand[i * KAMMER][j * KAMMER + z.randrange(1, KAMMER)] = False
                if j:
                    self.wand[i * KAMMER + z.randrange(1, KAMMER)][j * KAMMER] = False
        sorten = [s for s, n in MISCHUNGEN[mischung].items() for _ in range(n)]
        z.shuffle(sorten)
        namen = list(range(len(sorten)))
        z.shuffle(namen)
        self.bloecke, self.sorte, self.regel = {}, {}, {}
        for k, s in enumerate(sorten):
            if s == "leer":
                continue
            art = f"block_{namen[k]}"
            self.sorte[art] = s
            if s == "lernbar":
                self.regel[art] = [z.randrange(GEGENSTAENDE) for _ in range(z.choice((4, 8, 16, 32)))]
            elif s == "trivial":
                self.regel[art] = [z.randrange(GEGENSTAENDE)]
            i, j = k % seite, k // seite
            frei = [(i * KAMMER + a, j * KAMMER + b) for a in range(2, KAMMER - 1) for b in range(2, KAMMER - 1)]
            for pos in z.sample(frei, 3):
                self.bloecke[pos] = [art, self._zustand(art)]
        while True:
            self.pos = (z.randrange(1, g - 1), z.randrange(1, g - 1))
            if self.begehbar(self.pos):
                break

    def _zustand(self, art):
        s, z = self.sorte[art], self.zufall
        if s == "flimmern":
            return z.randrange(10 ** 12)
        if s == "rauschen":
            return z.randrange(16)
        return z.randrange(len(self.regel[art]))

    def begehbar(self, p):
        return not self.wand[p[0]][p[1]] and p not in self.bloecke

    def benutze(self, p):
        """Block neben dem Wesen benutzen. Gibt (art, zustand, gegenstand) zurueck."""
        assert abs(p[0] - self.pos[0]) + abs(p[1] - self.pos[1]) == 1
        art, zustand = self.bloecke[p]
        regel = self.regel.get(art)
        g = regel[zustand] if regel else self.zufall.randrange(GEGENSTAENDE)
        self.bloecke[p][1] = self._zustand(art)
        return art, zustand, g


class Gedaechtnis:
    """Was das Wesen bisher gesehen hat (Karte mit Sichtweite SICHT)."""

    def __init__(self, groesse):
        self.groesse = groesse
        self.gesehen = set()
        self.bloecke = {}

    def schaue(self, welt):
        x, y = welt.pos
        for a in range(max(0, x - SICHT), min(self.groesse, x + SICHT + 1)):
            for b in range(max(0, y - SICHT), min(self.groesse, y + SICHT + 1)):
                if (a, b) not in self.gesehen:
                    self.gesehen.add((a, b))
                    if (a, b) in welt.bloecke:
                        self.bloecke[(a, b)] = welt.bloecke[(a, b)][0]


def wege(welt, ged):
    """Breitensuche ueber bekannte Felder: Wege zu allen Bloecken und zum naechsten unbekannten Gebiet."""
    weite = {welt.pos: 0}
    davor = {welt.pos: None}
    ziele, rand = {}, None
    schlange = deque([welt.pos])
    while schlange:
        p = schlange.popleft()
        d = weite[p]
        for dx, dy in NACHBARN:
            q = (p[0] + dx, p[1] + dy)
            if q not in ged.gesehen:
                if rand is None and 0 <= q[0] < ged.groesse and 0 <= q[1] < ged.groesse:
                    rand = (d, p)
                continue
            if q in ged.bloecke:
                ziele.setdefault(q, (d, p))
            elif not welt.wand[q[0]][q[1]] and q not in weite:
                weite[q], davor[q] = d + 1, p
                schlange.append(q)
    return ziele, rand, davor


def pfad(davor, p):
    out = []
    while davor[p] is not None:
        out.append(p)
        p = davor[p]
    return out[::-1]
