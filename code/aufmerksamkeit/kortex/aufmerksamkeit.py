"""Aufmerksamkeit: eine kleine Bühne. Alles bewirbt sich, nur das Stärkste kommt darauf, und alle Teile arbeiten damit.

Bewerber sind die laufende Sache und alles, was plötzlich auftaucht. Schmerz kommt immer auf die Bühne (einziger Reflex).
Was auf der Bühne steht, bestimmt die Reaktion, und nur das wird für den Ausgang verantwortlich gemacht.
Am Anfang lockt alles Unbekannte. Wie stark, lernt Kortex daraus, wie oft sich Hinsehen gelohnt hat.
Aus dem eigenen Tod lernt dieser Teil nicht (Entscheidung des Nutzers).
"""


class Aufmerksamkeit:
    LERNE = 0.3         # Schrittweite beim Zuordnen von Schmerz und Nutzen
    DRAN = 0.085        # so stark hält die laufende Sache fest
    REIZ = 0.6          # wie stark Unbekanntes am Anfang lockt
    GEWOEHNEN = 0.005   # wie schnell sich die Ablenkbarkeit an die Erfahrung anpasst
    NACHSEHEN = 0.99    # Furcht lässt ohne neue Erfahrung langsam nach, sonst prüft er nie wieder
    PANIK = True        # wenig Leben macht jede Furcht größer
    REFLEX = 0.2        # erwartete Wucht nach Schmerz, bevor er es besser weiß

    def __init__(self, zufall, plaetze=3, auswahl="stark", entwickeln=True):
        self.zufall, self.plaetze, self.auswahl, self.entwickeln = zufall, plaetze, auswahl, entwickeln
        self.gefahr, self.nutzen, self.gesehen = {}, {}, {}
        self.offen = 1.0            # Ablenkbarkeit: 1 = wie ein kleines Kind
        self.reflex = self.REFLEX
        self.buehne = []
        self.warum = ""

    def neu(self, x):
        return 1 / (1 + self.gesehen.get(x, 0))

    def staerke(self, x):
        return max(abs(self.gefahr.get(x, 0.0)), self.nutzen.get(x, 0.0), self.REIZ * self.offen * self.neu(x))

    def waehle(self, signale):
        if self.auswahl == "zufall":
            s = list(signale)
            self.zufall.shuffle(s)
        else:
            s = sorted(signale, key=lambda x: (-self.staerke(x), x))
        return s[:self.plaetze]

    def bemerke(self, signale, schmerz, leben, **_):
        """-> None (weitermachen), "weg" oder ("hin", name)"""
        if not schmerz:
            self.buehne = self.waehle(signale)
        furcht = sum(self.gefahr.get(x, 0.0) for x in self.buehne)
        if schmerz:
            furcht = max(furcht, self.reflex)
        if furcht / (max(leben, 0.1) if schmerz or self.PANIK else 1) > self.DRAN:
            self.warum = "weg von " + ", ".join(self.buehne)
            return "weg"
        if schmerz or not self.buehne:
            return None
        x = max(self.buehne, key=lambda x: self.nutzen.get(x, 0.0) + self.REIZ * self.offen * self.neu(x))
        if self.nutzen.get(x, 0.0) + self.REIZ * self.offen * self.neu(x) > self.DRAN:
            self.warum = "hin zu " + x
            return "hin", x
        return None

    def lerne(self, reaktion, schmerz_vorher, schaden, gewinn, tot):
        """-> wie viel des Schadens die Bühne erklärt (dafür kann die laufende Handlung nichts)"""
        b = self.buehne
        if tot or not b:
            return 0.0
        erklaert = min(schaden, sum(self.gefahr.get(x, 0.0) for x in b))
        for x in b:
            self.gesehen[x] = self.gesehen.get(x, 0) + 1
        if reaktion == "weg" and not schmerz_vorher and not schaden:
            for x in b:                         # ausgewichen: es bleibt offen, ob etwas gekommen wäre
                if x in self.gefahr:
                    self.gefahr[x] *= self.NACHSEHEN
        else:
            fehler = schaden - sum(self.gefahr.get(x, 0.0) for x in b)
            for x in b:
                self.gefahr[x] = max(0.0, self.gefahr.get(x, 0.0) + self.LERNE * fehler / len(b))
        if reaktion and reaktion != "weg":
            x = reaktion[1]
            self.nutzen[x] = self.nutzen.get(x, 0.0) + self.LERNE * (gewinn - self.nutzen.get(x, 0.0))
        if schmerz_vorher and reaktion != "weg":
            self.reflex += 0.1 * (max(0.0, schaden - schmerz_vorher) - self.reflex)
        if self.entwickeln:
            lohn = min(1.0, (schaden + gewinn) / 0.2)
            self.offen += self.GEWOEHNEN * (lohn - self.offen)
        return erklaert


class VolleBuehne(Aufmerksamkeit):
    """Auch die laufende Sache, Bedürfnisse und Erinnerungen kämpfen um dieselben Plätze.

    sache: Steht sie auf der Bühne, lockt Neues umso weniger, je dringender sie ist.
    leben: Steht es auf der Bühne, wiegt Gefahr umso schwerer, je weniger davon da ist.
    hunger: macht unempfindlich für Neues, solange er auf der Bühne steht.
    erinnerung: Ein Signal weckt frühere Erlebnisse aus ähnlicher Lage. Sie bestimmt,
                wie stark es sich bewirbt und was Kortex von ihm erwartet.
    """
    HALT = 1.0          # wie stark Dringendes gegen Ablenkung hält
    FREMD = 0.05        # Gewicht eines Erlebnisses je Unterschied in der Lage
    ZWEIFEL = 6.0       # so viele Erlebnisse wiegt die Gewohnheit gegen die Erinnerung
    MERKEN = 60         # Erlebnisse je Signal
    BEDARF = 0.1        # Gewicht von Bedürfnissen und Sache beim Kampf um die Plätze

    def __init__(self, *a, ohne=(), **k):
        super().__init__(*a, **k)
        self.ohne = set(ohne)
        self.erlebt = {}        # signal -> [(lage, schaden, was sonst auf der Bühne stand)]
        self.lage, self.oben = (), {}

    def erinnere(self, x):
        g, n = self.ZWEIFEL * self.gefahr.get(x, 0.0), self.ZWEIFEL
        for lage, schaden, andere in self.erlebt.get(x, ()):
            w = self.FREMD ** sum(a != b for a, b in zip(lage, self.lage))
            # mit heutigem Wissen neu gedeutet: Was erklären die anderen, die damals dabei waren?
            g, n = g + w * max(0.0, schaden - sum(self.gefahr.get(y, 0.0) for y in andere)), n + w
        return g / n

    def erwartet(self, x):
        return self.oben.get(x, 0.0)

    def bemerke(self, signale, schmerz, leben, lage=(), hunger=1.0, dran=0.0):
        if not schmerz:
            self.lage = lage
            b, wert = {}, {}
            for x in signale:                   # das Signal bringt seine Erinnerung mit
                wert[x] = self.gefahr.get(x, 0.0) if "erinnerung" in self.ohne else self.erinnere(x)
                b[x] = max(wert[x], self.nutzen.get(x, 0.0), self.REIZ * self.offen * self.neu(x))
            if "ziele" not in self.ohne:
                b["sache"] = wert["sache"] = self.BEDARF * dran
            if "beduerfnisse" not in self.ohne:
                for k, v in (("leben", leben), ("hunger", hunger)):
                    b[k] = wert[k] = self.BEDARF * (1 - v) ** 3
            alle = list(b)
            if self.auswahl == "zufall":
                self.zufall.shuffle(alle)
            else:
                alle.sort(key=lambda k: (-b[k], k))
            self.oben = {k: wert[k] for k in alle[:self.plaetze]}
            self.buehne = [x for x in signale if x in self.oben]
        furcht = sum(self.erwartet(x) for x in self.buehne)
        if schmerz:
            furcht = max(furcht, self.reflex)
        if furcht / (max(leben, 0.1) if schmerz or "leben" in self.oben or "beduerfnisse" in self.ohne else 1) > self.DRAN:
            return "weg"
        if schmerz or not self.buehne:
            return None

        def lockt(x):
            return self.nutzen.get(x, 0.0) + self.REIZ * self.offen * self.neu(x)
        x = max(self.buehne, key=lockt)
        halt = self.DRAN + self.HALT * max(self.oben.get("sache", 0.0), self.oben.get("hunger", 0.0))
        return ("hin", x) if lockt(x) > halt else None

    def lerne(self, reaktion, schmerz_vorher, schaden, gewinn, tot):
        if not tot and not (reaktion == "weg" and not schmerz_vorher and not schaden):
            for x in self.buehne:
                e = self.erlebt.setdefault(x, [])
                e.append((self.lage, schaden, [y for y in self.buehne if y != x]))
                del e[:-self.MERKEN]
        return super().lerne(reaktion, schmerz_vorher, schaden, gewinn, tot)


class NurReflex:
    """Vergleich: achtet auf nichts, weicht nur bei Schmerz aus."""
    buehne, offen = (), 0.0

    def bemerke(self, signale, schmerz, leben, **_):
        return "weg" if schmerz else None

    def lerne(self, *_):
        return 0.0


class Aus(NurReflex):
    """Vergleich: Kortex bisher. Bricht erst ab, wenn das Leben knapp wird (NOTFALL in steuerung.py)."""
    def bemerke(self, signale, schmerz, leben, **_):
        return "weg" if schmerz and leben < 0.3 else None
