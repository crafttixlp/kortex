"""Gefahrenwelt: die Serverwelt mit Sturz, Ertrinken und Feuer, und mit Holz, Stein und Tieren wie auf dem echten Server (Hürde in HUERDEN.md).

Sturz: kleine und selten große Schäden unterwegs und beim Arbeiten; tödlich fast nur, wenn er schon schwach ist.
Ertrinken: Manche Orte am Wasser haben ein Loch, aus dem er kaum herauskommt. Es ist immer derselbe Ort, er kann ihn also meiden.
Feuer: An wenigen Orten ist Lava zu sehen. Dort verbrennt er sich leicht, und fast immer tödlich.
Holz ist fast überall zu sehen, aber in gut der Hälfte der Leben kommt er nie heran, wie auf dem Server.
Die Serverwelt bleibt daneben unverändert, damit ältere Messungen gelten. Die Zahlen zum Einstellen stehen in WERTE.
"""
from serverwelt import WERTE as SERVERWELT
from serverwelt import Serverwelt

STURZ = {"erkunden": 0.8, "gehe_zu": 1.3, "dorf_suchen": 1.7, "fliehen": 1.7, "abbauen": 1.7, "angreifen": 1.0, "graben": 0.3, "hinaus": 0.5}    # Vielfache, ausgezählt an Schaden ohne Feind
TIEFE = (0.05, 60), (0.1, 12), (0.15, 12), (0.2, 6), (0.25, 3), (0.3, 3), (0.5, 1), (1.0, 1)      # Schaden je Sturz: wie oft
STEINE = {"granite": 0.15, "andesite": 0.13, "diorite": 0.08}
STECKT = {**dict.fromkeys(("erkunden", "gehe_zu", "dorf_suchen", "benutzen", "angreifen"), ("kein_weg", 62)), "abbauen": ("nicht_erreichbar", 10), "platzieren": ("kein_freier_platz", 4)}
SETZBAR = "sand", "gravel", "coarse_dirt", *(f"brettding{i}" for i in range(0, 30, 3))

WERTE = {
    "trifft": {**SERVERWELT["trifft"], "skeleton": 0.11}, "erreichbar": {**SERVERWELT["erreichbar"], "gehe_zu": 0.25},
    "sturz": 5.5e-5,                              # je Tick, mal STURZ
    "loch": 0.025, "hinein": 0.3, "heraus": 0.04, "luft": 0.25,     # Anteil der Wasserorte mit Loch, fällt bei Ankunft hinein, kommt je Handlung heraus, Luft wird je Handlung knapp
    "lava": 0.01, "verbrennt": 0.08,            # Anteil der Orte, je Handlung dort
    "holz": {"oak_log": 0.71, "jungle_log": 0.84}, "holzglueck": 0.4, "holz_nah": (0.02, 0.32),    # zu sehen; Leben, die herankommen; so oft geht es dort
    "stein": 0.71, "kohle": 0.05, "eisen": 0.01, "kuh": 0.02, "fisch": 0.35, "ungrabbar": 0.45, "tief": 0.1,
    "grube": 0.72, "frei": 0.15,                # nach dem Graben steht er so oft im Loch: Weitergraben geht nicht, hinaus schon; kommt je Handlung auch von selbst frei
}


class Gefahrenwelt(Serverwelt):
    def __init__(self, saat, werte=None, **k):
        super().__init__(saat, {**WERTE, **(werte or {})}, **k)
        z, w = self.z, self.w
        self.holzglueck, self.loch, self.grube, self.knapp, self.brennt = z.random() < w["holzglueck"], False, False, False, False
        for n in w["holz"]:                     # beide Baumarten geben dasselbe Holz
            self.abbau[n] = (), "log", 1
        for n in STEINE:
            self.abbau[n] = self.abbau["stone"][0], n, 1
        self.setzbar = self.setzbar | set(SETZBAR)
        for p, o in self.orte["overworld"].items():
            for n in ("log", "gravel", "wheat", "stone", "coal_ore", "iron_ore", "cow"):
                o.pop(n, None)
            for n, anteil, menge in (*((n, a, 4) for n, a in w["holz"].items()), ("stone", w["stein"], 30), *((n, a, 20) for n, a in STEINE.items()),
                                     ("coal_ore", w["kohle"], 8), ("iron_ore", w["eisen"], 6), ("cow", w["kuh"], 2), ("lava", w["lava"], 99)):
                if z.random() < anteil and not (n == "lava" and p == self.start):
                    o[n] = menge
            self.vorrat["overworld"][p] = {"cow": 2} if "cow" in o else {}

    def _fest(self, was, anteil):
        if was.startswith("nah") and was.endswith("_log"):
            anteil = self.w["holz_nah"][self.holzglueck]
        return super()._fest(was, self.w.get(was, anteil) if was in ("ungrabbar", "tief") else anteil)

    def _tiere(self):
        return [f for f in super()._tiere() if self._fest(f["id"], self.w["fisch"] / 0.35)]

    def wahrnehmung(self):
        w = super().wahrnehmung()
        w["geht"]["schlafen"] = []
        w["geht"]["abbauen"] = [b for b in w["geht"]["abbauen"] if b != "dirt"]     # Erde meldet der Körper nicht
        if self.grube:
            w["geht"].update(hinaus=[None], graben=[])
        if self.loch:
            w["geht"].update(hinaus=[], graben=[])
        return w

    # --- Loch im Wasser ---

    def _geh(self, ziel):
        dauer = super()._geh(ziel)
        self.loch = "water" in self._hier() and self._fest("loch", self.w["loch"]) and self.z.random() < self.w["hinein"]
        self.grube = False
        return dauer

    def handle(self, faehigkeit, arg=None):
        if self.loch and self.z.random() < self.w["heraus"]:
            self.loch = False
        self.grube = self.grube and self.z.random() > self.w["frei"]
        self.knapp, self.brennt = self.loch and self.z.random() < self.w["luft"], False
        e, ereignisse = super().handle("stecken", faehigkeit) if self.loch and faehigkeit in STECKT else super().handle(faehigkeit, arg)
        if e["grund"] == "tod":
            self.loch = self.grube = False
        return e, ereignisse

    def _stecken(self, faehigkeit):
        self.grund, dauer = STECKT[faehigkeit]
        return False, dauer

    # --- Handeln und Zeit ---

    def _graben(self, _):
        if self.dim != "overworld" or self.grube:
            return False, 40
        z, h = self.z, self._hier()
        for ding, p in (("dirt", 0.35), ("sand", 0.06), ("gravel", 0.02)):
            if z.random() < p:
                self._gib(ding, z.randint(1, 3))
        if any(d.endswith("pickaxe") for d in self.inv) and z.random() < 0.35:
            self._gib("cobblestone", z.randint(1, 4))
        for block, p in (("stone", 0.2), ("coal_ore", 0.01), ("iron_ore", 0.003)):
            if z.random() < p:
                h[block] = h.get(block, 0) + 3
        self.grube = z.random() < self.w["grube"]
        return True, z.choice((40, 50, 60, 450))

    def _hinaus(self, _):
        self.grube = False
        return super()._hinaus(None)

    def _platzieren(self, ding):                # Kram steht danach da, der Körper meldet ihn aber nicht als Block
        if ding in SETZBAR and ding in self.inv:
            self._gib(ding, -1)
            return True, 10
        return super()._platzieren(ding)

    def _zeit(self, dauer):
        super()._zeit(dauer)
        z, w = self.z, self.w
        if self.dim != "overworld":
            return
        if not self.loch and z.random() < w["sturz"] * STURZ.get(self.modus, 0.7) * dauer:
            self._umwelt("sturz", z.choices(*zip(*TIEFE))[0])
        if self.knapp:
            self._umwelt("ertrinken", 0.1 * dauer / 20)
            self.knapp = z.random() < 0.8
        if self.brennt or "lava" in self._hier() and z.random() < w["verbrennt"] * dauer / 100:
            self._umwelt("feuer", 0.2)
            self.brennt = z.random() < 0.7

    def _umwelt(self, ursache, schaden):
        if self.leben > 0:
            self.ursache = ursache
            self._schaden(round(schaden, 3))
