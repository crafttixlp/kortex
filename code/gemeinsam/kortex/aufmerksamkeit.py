"""Aufmerksamkeit: Taucht mitten in einer Handlung plötzlich etwas auf, kommt nur das Stärkste auf eine kleine Bühne.

Was dort steht, bestimmt die Reaktion, und nur das wird für den Ausgang verantwortlich gemacht.
Unbekanntes bekommt am Anfang leicht einen Platz. Kortex lernt je Signal, ob es gefährlich, nützlich oder egal ist.
Schmerz ist der einzige Reflex. Aus dem eigenen Tod lernt dieser Teil nicht (Entscheidung des Nutzers).
"""
REAKTION = {"weg": "ausweichen", "hin": "zuwenden"}     # so heißen sie in "reaktionen" im hallo


class Aufmerksamkeit:
    PLAETZE = 3
    LERNE = 0.3         # Schrittweite beim Zuordnen von Schmerz und Nutzen
    DRAN = 0.085        # so stark hält die laufende Sache fest
    REIZ = 0.6          # wie stark Unbekanntes am Anfang lockt
    GEWOEHNEN = 0.005   # wie schnell sich die Ablenkbarkeit an die Erfahrung anpasst
    NACHSEHEN = 0.99    # Furcht lässt ohne neue Erfahrung langsam nach, sonst prüft er nie wieder
    REFLEX = 0.2        # erwartete Wucht nach Schmerz, bevor er es besser weiß
    GEWINN = 0.15       # so viel zählt ein Fund

    def __init__(self):
        # nutzen füllt nur noch ein altes Tagebuch: Zu Neuem läuft er nicht mehr hin (in Minecraft lief er so zu Gegnern).
        self.gefahr, self.nutzen, self.gesehen = {}, {}, {}
        self.offen = 1.0            # Ablenkbarkeit: 1 = wie ein kleines Kind
        self.reflex = self.REFLEX

    def _reiz(self, x):
        return self.REIZ * self.offen / (1 + self.gesehen.get(x, 0))

    def _staerke(self, x):
        return max(self.gefahr.get(x, 0.0), self.nutzen.get(x, 0.0), self._reiz(x))

    def waehle(self, signale):
        """-> was auf die Bühne kommt, das Stärkste zuerst"""
        return sorted(signale, key=lambda x: (-self._staerke(x), x))[:self.PLAETZE]

    def reagiere(self, buehne, schmerz, leben):
        """-> None (weitermachen) oder ("weg", None)"""
        furcht = sum(self.gefahr.get(x, 0.0) for x in buehne)
        if schmerz:
            furcht = max(furcht, self.reflex)
        if furcht / max(leben, 0.1) > self.DRAN:
            return "weg", None
        return None

    def lerne(self, vorfall, tot):
        """vorfall: {buehne, reaktion, schmerz (vor der Reaktion), schaden, fund}
        -> wie viel des Schadens die Bühne erklärt; dafür kann die laufende Handlung nichts"""
        b, schaden = vorfall["buehne"], vorfall["schaden"]
        if tot or not b:
            return 0.0
        art, ziel = vorfall["reaktion"] or (None, None)
        erwartet = sum(self.gefahr.get(x, 0.0) for x in b)
        for x in b:
            self.gesehen[x] = self.gesehen.get(x, 0) + 1
        if art == "weg" and not vorfall["schmerz"] and not schaden:
            for x in b:                         # ausgewichen: es bleibt offen, ob etwas gekommen wäre
                if x in self.gefahr:
                    self.gefahr[x] *= self.NACHSEHEN
        else:
            for x in b:
                self.gefahr[x] = max(0.0, self.gefahr.get(x, 0.0) + self.LERNE * (schaden - erwartet) / len(b))
        gewinn = self.GEWINN if vorfall["fund"] else 0.0
        if art == "hin":
            self.nutzen[ziel] = self.nutzen.get(ziel, 0.0) + self.LERNE * (gewinn - self.nutzen.get(ziel, 0.0))
        if vorfall["schmerz"] and art != "weg":
            self.reflex += 0.1 * (max(0.0, schaden - vorfall["schmerz"]) - self.reflex)
        self.offen += self.GEWOEHNEN * (min(1.0, (schaden + gewinn) / 0.2) - self.offen)
        return min(schaden, erwartet)
