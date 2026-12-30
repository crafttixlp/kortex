"""Wörter lernen wie ein Kind: hören, was gesagt wird, während etwas geschieht, und dann selbst etwas sagen.

Kortex kennt am Anfang kein einziges Wort. Er bekommt nur
- was er gerade erlebt: eine Menge von Zeichen aus seinem Körper (was geschieht, was da ist). Sie sind für ihn Nummern, keine deutschen Namen.
- einen Satz als Zeichenfolge, dazu die Lücken zwischen den Wörtern.
- wenn er selbst spricht: ob er verstanden wurde.
Welches Wort was meint, welche Wörter nichts heißen und was gerade gar nicht gemeint ist (es steht ja immer auch anderes herum), muss er herausfinden.

Verfahren: Wörter und Erlebtes werben umeinander (nach Fazly, Alishahi, Stevenson 2010). Was sich ein Wort schon sicher erklärt, erklärt ein anderes nicht noch einmal.
Er lernt Satz für Satz, ohne die alten Sätze aufzuheben.
"""
import math
import random
from collections import defaultdict

STUECK = 3              # aus so langen Stücken baut er sich ein Bild von einem unbekannten Wort


def stuecke(wort):
    w = f"<{wort}>"
    return {w[i:i + STUECK] for i in range(len(w) - STUECK + 1)}


class Ohr:
    GLATT = 0.05        # so viel traut er jeder nie erlebten Verbindung zu
    LEER = 1.0          # so stark wirbt "das Wort meint nichts davon"
    NEU = 4.0           # so viele Male muss er ein Wort hören, bis er es halb so gern sagt wie möglich
    STUR = 1.0          # so viele gedachte Male ohne besondere Bedeutung bringt jedes Wort mit
    KLAR = 0.5          # wie sehr Wörter, die etwas Bestimmtes meinen, mehr zählen als solche, die überall fallen
    AEHNLICH = 0.4      # ab so viel gemeinsamen Stücken hilft ein bekanntes Wort bei einem unbekannten
    HAUPT = 1.0         # wie sehr zählt vor allem das, was ein Wort hauptsächlich meint (sonst hieße "eisen" auch gleich "gefunden")
    NUR = 4.0           # ein Wort meint möglichst nur eins: Meint es vor allem etwas anderes, redet es hier kaum mit
    NOTFALLS = 0.05     # so viel zählt trotzdem, womit es sonst zusammen vorkam. Entscheidet nur, wenn sonst nichts spricht
    WERBEN = True       # aus: einfaches Mitzählen (zum Vergleich)

    def __init__(self, saat=0):
        self.zufall = random.Random(saat)
        self.bund = defaultdict(lambda: defaultdict(float))     # wort -> zeichen -> wie viel davon meinte es
        self.gehoert = defaultdict(float)                       # wort -> wie oft
        self.da = defaultdict(float)                            # zeichen -> wie oft erlebt
        self.saetze = 0
        self.von = defaultdict(set)                             # stück -> wörter
        self.lob = defaultdict(lambda: [1.0, 1.0])              # (zeichen, wort) -> [verstanden, nicht verstanden]

    # --- hören -------------------------------------------------------------------------------------------------------
    def _p(self, z, w):
        """Wie wahrscheinlich ist, dass gerade z da ist, wenn w fällt und z meint?"""
        n = max(1, len(self.da))
        b = self.bund.get(w)
        return ((b.get(z, 0.0) if b else 0.0) + self.GLATT) / (self.gehoert.get(w, 0.0) + self.GLATT * n)

    def hoert(self, satz, erlebt):
        worte = satz.split()
        self.saetze += 1
        for z in erlebt:
            self.da[z] += 1
        for w in set(worte):
            if w not in self.gehoert:
                for s in stuecke(w):
                    self.von[s].add(w)
        if self.WERBEN:
            anteil = {}
            for z in erlebt:                                    # jedes Zeichen verteilt sich auf die Wörter, die es wohl meinen
                g = {w: self._p(z, w) / self._ueblich(z) for w in set(worte)}
                s = sum(g.values()) + self.LEER
                for w, x in g.items():
                    anteil[z, w] = x / s
            for (z, w), a in anteil.items():
                self.bund[w][z] += a
        else:
            for w in set(worte):
                for z in erlebt:
                    self.bund[w][z] += 1
        for w in set(worte):
            self.gehoert[w] += 1

    def _ueblich(self, z):
        return (self.da[z] + 1) / (self.saetze + 2)

    # --- verstehen ---------------------------------------------------------------------------------------------------
    def _hinweis(self, w):
        """zeichen -> wie sehr spricht w dafür (0 = sagt nichts)"""
        n = self.gehoert.get(w, 0.0)
        if n:
            b, summe = self.bund[w], sum(self.bund[w].values())
            p = {z: (x + self.STUR * self._anteil(z)) / (summe + self.STUR) for z, x in b.items()}
            klar = sum(q * math.log(q / self._anteil(z)) for z, q in p.items() if q > 0)     # sagt das Wort überhaupt etwas Bestimmtes?
            f = max(0.0, klar) ** self.KLAR
            return {z: f * q ** self.HAUPT * math.log(q / self._anteil(z)) for z, q in p.items()}
        eigene, zahl = stuecke(w), defaultdict(int)             # nie gehört: klingt es wie etwas Bekanntes?
        for s in eigene:
            for v in self.von.get(s, ()):
                zahl[v] += 1
        beste = [(2 * k / (len(eigene) + len(stuecke(v))), v) for v, k in zahl.items()]
        beste = sorted(((a, v) for a, v in beste if a >= self.AEHNLICH), reverse=True)[:3]
        aus = defaultdict(float)
        for a, v in beste:
            for z, x in self._hinweis(v).items():
                aus[z] += a * x / len(beste)
        return aus

    def _anteil(self, z):
        if not hasattr(self, "_summe") or self._stand != self.saetze:
            self._summe, self._stand = sum(self.da.values()), self.saetze
        return self.da[z] / self._summe

    def versteht(self, satz, kandidaten):
        """-> das Zeichen aus kandidaten, um das es wohl geht, und wie sicher"""
        punkte = {z: 0.0 for z in kandidaten}
        for w in satz.split():
            h = self._hinweis(w)
            oben = max(h.values(), default=0)
            for z in punkte:
                x = h.get(z, 0.0)
                punkte[z] += x * (self.NOTFALLS + (1 - self.NOTFALLS) * (x / oben) ** self.NUR) if x > 0 else x
        r = sorted(punkte.items(), key=lambda x: -x[1])
        return r[0][0], r[0][1] - (r[1][1] if len(r) > 1 else 0)

    # --- sprechen ----------------------------------------------------------------------------------------------------
    def vorschlaege(self, z, wie_viele=20):
        """Wörter, die z meinen könnten. Gut ist, was z meint, nicht vieles sonst, und was er oft genug gehört hat."""
        aus = []
        for w, b in self.bund.items():
            if b.get(z, 0) > 0.3:
                n = self.gehoert[w]
                treu = b[z] / sum(b.values())
                aus.append((treu * n / (n + self.NEU) * math.sqrt(b[z] / (b[z] + 3)), w))
        return sorted(aus, reverse=True)[:wie_viele]

    def sagt(self, z, probiert=False):
        """Ein Wort für z. Probiert er noch, wagt er auch die zweite Wahl."""
        v = self.vorschlaege(z)
        if not v:
            return None
        wert = []
        for g, w in v:
            gut, schlecht = self.lob[z, w]
            q = self.zufall.betavariate(gut, schlecht) if probiert else gut / (gut + schlecht)
            wert.append((g * q, w))
        return max(wert)[1]

    def merkt(self, z, wort, verstanden):
        self.lob[z, wort][0 if verstanden else 1] += 1
