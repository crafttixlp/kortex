"""Sicherheit: das Gefühl, dass hier gleich etwas wehtut. Angeboren ist nur das Gefühl.

Gelernt wird, woran es das merkt: Alle Zeichen zusammen (Nacht, Wesen und Blöcke in der Nähe, Höhe, Dimension, die eigene Fähigkeit)
sollen erklären, wie viel Leben es je Zeit verlor. Jedes Zeichen bekommt nur, was die anderen nicht schon erklären.
So bleibt Harmloses harmlos, das bloß oft daneben stand, und etwas kann auch schützen (weniger Schaden als sonst).
Was gegen die Angst hilft, lernt das Weltmodell wie bei Hunger und Essen.
"""
import math

SCHICHT = 16        # so viele Blöcke Höhe gelten als eine Gegend
VORLAUF = 4000      # so viele Ticks braucht ein Zeichen, bis es ernst genommen wird
HOECHSTENS = 1200   # eine lange Handlung (Schlafen) zählt höchstens so lang
IMMER = "immer"     # der übliche Schaden, den kein Zeichen erklärt
MUEDEN = 0.5        # so viel bleibt von der Angst, wenn ein Versuch dagegen nichts brachte
NACHHALL = 1500     # nach so vielen Ticks ist die Erinnerung an eine Angst auf ein Drittel gesunken
FERN = 0.6          # so oft muss ein Angreifer danach weg sein, damit etwas als Zuflucht vor ihm gilt
ERHOLT = 1.15       # so schnell kommt sie danach mit jeder Handlung wieder


def zeichen(lage, y):
    return {k for k in lage if k == "nacht" or k.startswith(("nahe:", "in:"))} | {f"höhe:{int(y // SCHICHT)}"}


class Sicherheit:
    def __init__(self, sicht=2400):
        self.sicht = sicht          # so viele Ticks denkt es voraus
        self.wach = 1.0             # wie sehr es gerade auf die Angst hört: Was sich nicht ändern lässt, daran gewöhnt es sich
        self.zusammen = {}          # zeichen -> {zeichen: gemeinsame zeit}
        self.weh = {}               # zeichen -> verlorenes Leben
        self.gewicht = {}           # zeichen -> zusätzlicher Verlust je Tick
        self.schutz = set()         # was dazukam, als es ihm zuletzt wieder besser ging
        self.schreck = 0.0          # wie groß die Angst davor war, klingt ab
        self.weg = {}               # (fähigkeit, zeichen) -> [so oft war es da, davon danach weg]

    def lerne(self, vor, y, handlung, dauer, schaden):
        if vor.get("hunger", 1) <= 0:           # mit leerem Magen tut alles weh, das sagt nichts über den Ort
            return
        t = min(dauer, HOECHSTENS)
        da = sorted(zeichen(vor, y) | {IMMER, "tun:" + handlung.partition(":")[0]})
        for a in da:
            z = self.zusammen.setdefault(a, {})
            for b in da:
                z[b] = z.get(b, 0.0) + t
            self.weh[a] = self.weh.get(a, 0.0) + schaden
        for a in da:                            # reicht einmal: Es wird nach jeder Handlung weiter verbessert
            z = self.zusammen[a]
            rest = self.weh[a] - sum(n * self.gewicht.get(b, 0.0) for b, n in z.items() if b != a)
            self.gewicht[a] = rest / (z[a] + (VORLAUF if a != IMMER else 0))

    def gefahr(self, lage, y):
        """So viel Leben verliert es hier in nächster Zeit wohl mehr als sonst."""
        return max(0.0, sum(self.gewicht.get(z, 0.0) for z in zeichen(lage, y))) * self.sicht

    def gefuehl(self, lage, y):
        """1 = sicher, 0 = große Angst. Wer schwach ist, fühlt sich schneller bedroht."""
        return round(math.exp(-self.gefahr(lage, y) / max(0.2, lage.get("leben", 1))), 4)

    def merke(self, handlung, vorher, nachher, dauer, tot=False):
        """Was gab Schutz, und welche Fähigkeit führt davon weg? vorher, nachher: Lagen mit "sicher"."""
        verb, a, b = handlung.partition(":")[0], {k for k in vorher if k.startswith("nahe:")}, {k for k in nachher if k.startswith("nahe:")}
        for z in a:
            n = self.weg.setdefault((verb, z), [0, 0])
            n[0] += 1
            n[1] += z not in b and not tot        # nach dem Tod ist alles weg, das zählt nicht
        self.schreck *= math.exp(-dauer / NACHHALL)
        self.schutz &= b
        if nachher["sicher"] >= vorher["sicher"] + 0.03 and b - a:
            self.schutz, self.schreck = b - a, 1 - vorher["sicher"]
        if not self.schutz:
            self.schreck = 0.0

    def haelt_fern(self, verb, arten):
        """Ist ein Angreifer nach dieser Fähigkeit meistens weg? Unversucht verdient sie einen Versuch."""
        n, weg = map(sum, zip(*(self.weg.get((verb, "nahe:" + a), (0, 0)) for a in arten))) if arten else (0, 0)
        return (weg + 1) / (n + 1) >= FERN

    def bleiben(self, handlung, lage, y):
        """-> Faktor bis 1: Führt die Handlung aus dem Schutz hinaus, solange draußen noch Gefahr droht, reizt sie weniger."""
        if not self.schutz:
            return 1.0
        draussen = {k: v for k, v in lage.items() if not k.startswith("nahe:")}
        droht = max(self.schreck, 1 - self.gefuehl(draussen, y))
        verb = handlung.partition(":")[0]
        weg = max((w + 0.5) / (n + 1) for n, w in (self.weg.get((verb, z), (0, 0)) for z in self.schutz))
        return (1 - weg * min(1.0, 2 * droht)) ** 2

    def gewoehne(self, vorher, nachher, versucht):
        """versucht: Die letzte Handlung sollte gegen die Angst helfen."""
        if versucht and nachher < vorher + 0.03:
            self.wach *= MUEDEN
        else:
            self.wach = min(1.0, self.wach * ERHOLT)
