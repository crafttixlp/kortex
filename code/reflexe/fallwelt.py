"""Fallwelt: viele Stürze zugleich, nachgerechnet nach Minecraft Java 1.21.1 (Quellen: REGELN.md).

Höhen gelten ab der Oberfläche, auf der er landen würde. Ein Schritt ist ein Spieltick (1/20 s).
Reihenfolge je Tick wie bei Mineflayer: Körper bewegt sich, Reflex sieht und handelt, dann geht die
neue Position zum Server. Der Server rechnet eine Handlung also mit der Position des Ticks davor.
"""
import numpy as np

AUGE, REICH_BLOCK, REICH_WESEN = 1.62, 4.5, 3.0
BOOT_HOCH, SEITE = 0.5625, 1.1          # Boot 1,375 breit: 1,1 daneben berührt es ihn nicht
BOOT_NAH = SEITE - 1.375 / 2
NICHTS, UNTEN, SEITLICH, EINSTEIGEN = range(4)
AKTIONEN = ["nichts", "benutzen_unten", "benutzen_seitlich", "einsteigen"]
SINNE = ["abstand_nah", "abstand_weit", "tempo", "zeit_bis_boden", "fallhoehe", "verzoegerung", "aufprall", "am_boden",
         "hand_leer", "boot_da", "seit_klick", "abstand_bei_klick", "fuellbar", "halb", "nass", "heiss"]
ZITTERN = 0.1
WACH = 30.0                              # erst so nah am Boden entscheidet er
# Untergründe: (fuellbar, Höhe im Block, nass, heiss)
BODEN = {"fest": (0, 1.0, 0, 0), "halb": (1, 0.5, 0, 0), "laub": (1, 1.0, 0, 0), "wasser": (0, 0.0, 1, 0),
         "heiss": (0, 1.0, 0, 1), "schnee": (0, 0.5, 0, 0), "seelensand": (0, 0.875, 0, 0), "truhe": (1, 0.875, 0, 0)}


def ziehe(rng, n, hoehen, pings, boeden):
    """n zufällige Stürze aus Bereichen [(von, bis), ...]."""
    def aus(bereiche):
        b = np.array(bereiche, float)
        i = rng.integers(len(b), size=n)                                  # jeder Bereich gleich oft
        return rng.uniform(b[i, 0], b[i, 1])
    b = np.array([BODEN[x] for x in boeden], float)[rng.integers(len(boeden), size=n)]
    return {"hoehe": aus(hoehen), "ping": aus(pings), "v0": -rng.choice([0, 0.0784], n), "boden": b}


class Fallwelt:
    def __init__(self, faelle, ding, rng):
        self.ding, self.rng = ding, rng
        self.n = n = len(faelle["hoehe"])
        self.hoehe = faelle["hoehe"]
        self.y, self.v = self.hoehe.copy(), faelle["v0"].copy()
        self.fuellbar, self.hoch, self.nass, self.heiss = faelle["boden"].T
        self.ping = faelle["ping"]
        self.gemessen = np.maximum(0, self.ping * rng.uniform(0.85, 1.15, n)) / 50   # was er vom Ping weiß
        self.zittern = faelle.get("zittern", ZITTERN)
        self.t = 0
        nie = np.full(n, 10**6)
        self.y_davor = self.y.copy()
        self.wasser_ab, self.quelle = nie.copy(), np.zeros(n, bool)      # Server: Wasser in seiner Säule ab Tick
        self.quelle_unten = np.zeros(n, bool)
        self.im_laub = np.zeros(n, bool)
        self.leer = np.zeros(n, bool)                                     # Server: Eimer leer / Boot weg
        self.boot = np.zeros(n, int)                                      # Server: 0 keins, 1 unter ihm, 2 daneben
        self.sieht_leer, self.sieht_boot = np.zeros(n, bool), np.zeros(n, bool)
        self.meldung = nie.copy()                                         # Tick, in dem die Antwort ankommt
        self.klick, self.klicks = np.full(n, -99), np.zeros(n)
        self.klick_y = np.full(n, 6.0)                                    # wie hoch er beim letzten Klick war
        self.drin = np.zeros(n, bool)
        self.wartet = np.zeros(n, int)                                    # verspätete Handbewegung
        self.unten, self.seit_unten = np.zeros(n, bool), np.zeros(n, int)
        self.schaden, self.fertig = np.zeros(n), np.zeros(n, bool)
        self._falle()
        while True:                                                       # bis alle nah genug sind
            fern = ~self.unten & (self.y > WACH)
            if not fern.any():
                break
            self._falle(fern)

    def _falle(self, maske=None):
        m = (~self.unten & ~self.drin & ~self.fertig) if maske is None else maske
        self.y_davor = np.where(m, self.y, self.y_davor)
        decke = np.where(self.boot == 1, BOOT_HOCH, 0.0)                  # Boot genau unter ihm: er landet darauf
        neu = np.maximum(self.y + self.v, decke)
        self.gelandet = m & (self.y + self.v <= decke)
        self.y = np.where(m, neu, self.y)
        self.v = np.where(m, (self.v - 0.08) * 0.98, self.v)
        self.v = np.where(self.gelandet, 0, self.v)

    def sehe(self):
        tempo = -self.v
        zeit = np.where(self.unten | self.gelandet, 0, self.y / np.maximum(tempo, 0.08))
        seit = np.minimum(self.t - self.klick, 10) / 10
        return np.stack([
            np.minimum(self.y, 6) / 3, self.y / 15, tempo, np.minimum(zeit, 8) / 4, np.minimum(self.hoehe, 40) / 20,
            np.minimum(self.gemessen, 6) / 3, (self.gelandet & ~self.unten) * 1.0, self.unten * 1.0, self.sieht_leer * 1.0,
            self.sieht_boot * 1.0, seit,
            np.minimum(self.klick_y, 6) / 3, self.fuellbar, (self.hoch < 0.9) * 1.0, self.nass, self.heiss], 1)

    def schritt(self, a):
        """Handeln, dann erfährt der Server die neue Position. Danach fällt der Körper weiter."""
        lebt = ~self.fertig
        # Zittrige Hand: Jede zehnte Bewegung kommt einen Tick zu spät. So muss er etwas Spielraum lernen.
        spaet = (a != NICHTS) & (self.rng.random(self.n) < self.zittern)
        a, self.wartet = np.where(self.wartet > 0, self.wartet, np.where(spaet, NICHTS, a)), np.where(spaet, a, NICHTS)
        a = np.where(lebt, a, NICHTS)
        geklickt = a != NICHTS
        self.klicks += geklickt
        auge = self.y_davor + AUGE                                        # Server kennt nur die letzte Position
        neben = np.where(a == SEITLICH, SEITE, 0.0)
        reicht = np.isin(a, (UNTEN, SEITLICH)) & (np.hypot(auge, neben) <= REICH_BLOCK) & ~self.drin
        tat = np.zeros(self.n, bool)
        if self.ding == "eimer":
            setzt = reicht & ~self.leer
            nimmt = reicht & self.leer & self.quelle & ((a == UNTEN) == self.quelle_unten)
            tat = setzt | nimmt
            haelt = setzt & (self.heiss == 0) & (self.nass == 0)
            self.leer = np.where(setzt, True, np.where(nimmt | (reicht & self.leer & (self.nass == 1)), False, self.leer))
            self.quelle = (self.quelle | haelt) & ~nimmt
            self.quelle_unten = np.where(haelt, a == UNTEN, self.quelle_unten)
            # Volles, füllbares Laub nimmt das Wasser in sich auf: Er landet darüber und berührt es nicht.
            schluckt = (self.fuellbar == 1) & (self.hoch > 0.889)
            self.im_laub = np.where(haelt, schluckt, self.im_laub)
            ab = self.t + np.where(a == UNTEN, 0, 5)                      # von nebenan fließt es 5 Ticks
            zu = (self.fuellbar == 1) & (a == SEITLICH)                   # aus halben Blöcken fließt nichts Verlässliches
            self.wasser_ab = np.where(haelt & ~schluckt & ~zu, ab, np.where(nimmt, 10**6, self.wasser_ab))
        else:
            setzt = reicht & ~self.leer
            tat = setzt
            self.leer |= setzt
            self.boot = np.where(setzt, np.where(a == UNTEN, 1, 2), self.boot)
            seite = np.where(self.boot == 2, BOOT_NAH, 0.0)
            ab_boot = np.hypot(seite, np.maximum(0, self.y + AUGE - BOOT_HOCH))
            self.drin |= (a == EINSTEIGEN) & self.sieht_boot & (ab_boot <= REICH_WESEN)
        # Antwort: Server-Tick, dazu Hin- und Rückweg
        d = 1 + np.floor((self.ping + self.rng.uniform(0, 50, self.n) + self.rng.exponential(5, self.n)) / 50).astype(int)
        self.meldung = np.where(tat, self.t + d, self.meldung)
        self.klick = np.where(geklickt, self.t, self.klick)
        self.klick_y = np.where(geklickt, self.y_davor, self.klick_y)

        # Die Position kommt beim Server an: Landung
        neu = lebt & self.gelandet & ~self.unten
        nass = (self.nass == 1) | (self.wasser_ab <= self.t)
        hart = neu & ~nass & ~self.drin
        fall = self.hoehe - np.where(self.boot == 1, BOOT_HOCH, 0.0)
        self.schaden = np.where(hart, np.maximum(0, np.ceil(fall - 3)), self.schaden)
        self.unten |= neu
        self.seit_unten += self.unten
        tot = self.schaden >= 20
        aus = self.seit_unten > (20 if self.ding == "eimer" else 0)
        self.fertig |= lebt & (tot | aus | self.drin)
        self.t += 1
        kommt = self.t >= self.meldung
        self.sieht_leer = np.where(kommt, self.leer, self.sieht_leer)
        self.sieht_boot = np.where(kommt, self.boot > 0, self.sieht_boot)
        self._falle()
        jetzt = lebt & self.fertig
        return jetzt, np.where(jetzt, self.lohn(), 0) - 0.02 * geklickt

    def lohn(self):
        """Nur, was er spürt: heil 1, Schmerz weniger, Tod -1; am Ende ein leerer Eimer kostet etwas."""
        verlust = 0.2 * (self.leer if self.ding == "eimer" else 0)
        return np.where(self.schaden >= 20, -1.0, 1 - self.schaden / 20 * 1.5 - verlust)
