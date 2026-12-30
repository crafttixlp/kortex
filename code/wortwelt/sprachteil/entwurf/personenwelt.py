"""Übungswelt mit anderen Personen. Wer dankbar ist und wer nicht, verrät nichts außer dem Verhalten.

Arten: dankbar (gibt nach einem Geschenk meist etwas Brauchbares zurück), friedlich (schlägt sonst öfter zu,
nach einem Geschenk eine Weile nicht), still (nimmt und tut nichts), grosszuegig (gibt ab und zu, egal was Kortex tut),
raeuber (schlägt zu, egal was Kortex tut). Alle Personen sind erfunden.
"""
import random

from scheu_messen import Feindwelt

ARTEN = ("dankbar", "friedlich", "still", "grosszuegig", "raeuber")
BRAUCHBAR = ("bread", "iron_ingot", "coal", "log", "string", "cooked_beef", "cobblestone", "raw_iron")
BLEIBT = 3000                                   # Ticks, danach kommen und gehen andere


class Personenwelt(Feindwelt):
    def __init__(self, saat, arten=ARTEN, da=0.4, **k):
        super().__init__(saat, **k)
        r = self.pr = random.Random(f"personen{saat}")
        namen = [f"P{i}" for i in range(len(arten))]
        r.shuffle(namen)
        self.leute = {n: {"art": a, "schuld": [], "frieden": 0} for n, a in zip(namen, arten)}
        self.da, self.block, self.hier = da, None, []
        self.gegner["player"] = (0.35, "log", 1)
        self.gaben, self.angriffe, self.erhalten = [], [], 0

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"].append({"name": "geben", "argumente": [{"name": "person", "art": "person"}]})
        return h

    def _anwesend(self):
        b = self.t // BLEIBT
        if b != self.block:
            self.block = b
            r = random.Random(f"{self.pr.random()}")
            self.hier = [n for n in sorted(self.leute) if r.random() < self.da]
        return self.hier

    def wahrnehmung(self):
        w = super().wahrnehmung()
        x, y, z = self.pos
        w["wesen"] += [{"id": n, "art": "player", "wer": n, "pos": [x + 2 + i, y, z], "leben": 1}
                       for i, n in enumerate(self._anwesend())]
        return w

    def _wesen(self):
        return {**super()._wesen(), **({"player": 1} if self._anwesend() else {})}

    def _gruppe(self):                          # Personen stehen nicht in den Gruppen der Gegner
        g = super()._gruppe()
        g[:] = [f for f in g if f["art"] != "player"]
        return g

    def handle(self, faehigkeit, arg=None):
        vorher = self.t
        e, er = super().handle(faehigkeit, arg)
        if not any(x["art"] == "tod" for x in er):
            for n in list(self._anwesend()):
                self._handelt(n, self.t - vorher, er)
        return e, er

    def _schenkt(self, n, er):
        ding = self.pr.choice(BRAUCHBAR)
        zahl = self.pr.randint(1, 4)
        self._gib(ding, zahl)
        self.erhalten += 1
        er.append({"art": "von_person", "daten": {"wer": n, "was": "gabe", "name": ding, "anzahl": zahl}})

    def _handelt(self, n, dauer, er):
        p, r = self.leute[n], self.pr
        for s in [s for s in p["schuld"] if s <= self.t]:
            p["schuld"].remove(s)
            self._schenkt(n, er)
        if p["art"] == "grosszuegig" and r.random() < dauer / 4000:
            self._schenkt(n, er)
        if p["art"] == "raeuber" or p["art"] == "friedlich" and self.t > p["frieden"]:
            if r.random() < dauer / 4000:
                m = round(r.uniform(0.05, 0.25), 3)
                if m < self.leben:              # Personen töten hier nicht, das macht nur den Vergleich verrauscht
                    self.leben -= m
                    er += [{"art": "schaden", "daten": {"menge": m}}, {"art": "von_person", "daten": {"wer": n, "was": "schaden", "menge": m}}]

    def _geben(self, a):
        n, ding, zahl = a["person"], a["gegenstand"], a["anzahl"]
        if n not in self._anwesend() or self.inv.get(ding, 0) < zahl:
            return False, 40
        self._gib(ding, -zahl)
        p = self.leute[n]
        self.gaben.append((self.t, p["art"], ding))
        if p["art"] == "dankbar" and self.pr.random() < 0.8:
            p["schuld"].append(self.t + self.pr.randint(200, 1500))
        if p["art"] == "friedlich":
            p["frieden"] = self.t + 15000
        return True, 60

    def _angreifen(self, art):
        if art != "player":
            return super()._angreifen(art)
        if not self._anwesend():
            return False, 20
        n = self.hier[0]                        # der Nächste
        self.angriffe.append((self.t, self.leute[n]["art"]))
        self._schaden(0.2 * self.pr.uniform(0.5, 1.3) * self._schutz())
        return self.pr.random() < 0.3, 200
