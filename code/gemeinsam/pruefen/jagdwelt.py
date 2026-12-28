"""Karge Übungswelt mit Angreifern, die ihn verfolgen, bis er sie los ist (nach den Tagebüchern vom echten Server, 27.12.2026).

Je Saat gibt es fünf Arten, unter Tarnnamen: Welche schnell, stark oder zäh ist, muss er selbst herausfinden.
Je nach Körper bleibt er beim Fliehen oft stecken ("kampf") oder trifft beim Wehren selten ("flucht"), wer weitermacht, wird weiter geschlagen. "raeuber" meldet der Körper nicht als Feind,
und meistens tut er nichts, wie andere Spieler.
"""
import math
import random

from kargwelt import Kargwelt

#          tempo (1 = so schnell wie er), schaden je 10 s, zähigkeit, feind, greift an
SORTEN = {"langsam": (0.6, 0.35, 0.5, True, 1.0), "schnell": (1.3, 0.25, 0.3, True, 1.0), "stark": (0.8, 0.7, 1.5, True, 1.0),
          "scheu": (0.9, 0.3, 0.8, True, 0.15), "raeuber": (1.0, 0.35, 0.7, False, 0.3)}
# so oft kommt er beim Fliehen nicht vom Fleck, so oft trifft er beim Wehren
KOERPER = {"kampf": (0.4, 0.6), "flucht": (0.05, 0.15)}
WAFFEN = "wooden_sword", "stone_sword", "iron_sword", "diamond_sword", "stone_axe", "iron_axe"


class Jagdwelt(Kargwelt):
    ALLE = 2500         # Ticks bis zum nächsten Angreifer, im Mittel

    def __init__(self, saat, reagieren=True, koerper="kampf", **k):
        super().__init__(saat, instinkt=True, unscharf=True, **k)
        del self._fliehen                       # in der kargen Welt eine Sackgasse, hier nicht
        self.steckt, self.trifft = KOERPER[koerper]
        self.reagieren, self.z = reagieren, random.Random(f"jagd{saat}")
        sorten = list(SORTEN)
        self.z.shuffle(sorten)
        self.jaeger = {f"jaeger{i}": s for i, s in enumerate(sorten)}
        self.da, self.naechster, self.jagdtode = None, self.z.expovariate(1 / self.ALLE), 0

    def hallo(self):
        h = super().hallo()
        for f in h["faehigkeiten"]:
            if self.reagieren and f["name"] in ("fliehen", "angreifen"):
                f["hilft"] = ["bedrohung"]
        return h

    def bewaffnet(self):
        return any(self.inv.get(w) for w in WAFFEN)

    def wahrnehmung(self):
        w = super().wahrnehmung()
        w["ich"]["bewaffnet"] = self.bewaffnet()
        for x in w["wesen"]:
            if self.gegner[x["art"]][0] >= 0.3:
                x["pos"] = [x["pos"][0], x["pos"][1] + 9, x["pos"][2]]     # die alten Gegner warten nur, sie verfolgen nicht
        if self.da:
            x, y, z = w["ich"]["pos"]
            art = {"id": "jaeger", "art": self.da["art"], "pos": [x + self.da["ab"], y, z], "leben": 1}
            if SORTEN[self.jaeger[self.da["art"]]][3]:
                art["feind"] = True
            w["wesen"].append(art)
        w["geht"]["fliehen"] = [None] if self.da else []
        return w

    def _fliehen(self, _):
        if not self.da:
            return False, 10
        if self.z.random() < self.steckt:
            return False, 60
        tempo = SORTEN[self.jaeger[self.da["art"]]][0]
        self.entkommt = True                    # der Vorsprung enthält schon, dass der andere nachläuft
        self.da["ab"] += 20 * (1.15 - tempo) + self.z.uniform(0, 6)
        return True, 100

    def _angreifen(self, art):
        if not self.da or art != self.da["art"]:
            return (False, 20) if art in self.jaeger else super()._angreifen(art)
        if self.da["ab"] > 8:
            return False, 40
        self.da["ab"], self.da["boese"] = 1.5, True
        for schlag in range(1, 9):
            if self.z.random() < self.trifft:
                self.da["leben"] -= 0.3 if self.bewaffnet() else 0.12
            if self.da["leben"] <= 0:
                self.da = None
                self.ereignisse.append({"art": "besiegt", "daten": {"art": art}})
                return True, 15 * schlag
        return False, 120

    def handle(self, faehigkeit, arg=None):
        self.im_kampf, self.entkommt = self.da, False
        return super().handle(faehigkeit, arg)

    def _zeit(self, dauer):
        gejagt = getattr(self, "im_kampf", None)
        if gejagt:                              # wer schläft oder lange etwas tut, wird vom ersten Schlag unterbrochen
            tempo, schaden, _, _, _ = SORTEN[self.jaeger[gejagt["art"]]]
            t = min(dauer, 200)
            anlauf = max(0.0, gejagt["ab"] - 2) / (0.2 * tempo)
            if gejagt["boese"]:
                self._schaden(schaden * self._schutz() * max(0.0, t - anlauf) / 200 * self.z.uniform(0.5, 1.5))
                if not self.entkommt:
                    gejagt["ab"] = max(1.5, gejagt["ab"] - 0.2 * tempo * t * 0.5)
            if self.leben <= 0:
                self.jagdtode += 1
                self.leben = -1.0               # daran heilt nichts mehr
            if self.da and (self.da["ab"] > 16 or self.z.random() < t / 1200):
                self.da = None                  # abgehängt, oder er verliert das Interesse
        super()._zeit(dauer)
        self.im_kampf = None
        if self.leben <= 0:
            self.da = None
        if not self.da and self.t >= self.naechster and self.dim == "overworld":
            art = self.z.choice(sorted(self.jaeger))
            s = SORTEN[self.jaeger[art]]
            self.da = {"art": art, "ab": self.z.uniform(3, 8), "leben": s[2], "boese": self.z.random() < s[4]}
            self.naechster = self.t + self.z.expovariate(1 / self.ALLE)


class Schuetzenwelt(Jagdwelt):
    """Dazu Schützen: Sie bleiben 8 bis 14 Blöcke entfernt und treffen trotzdem, bis er weit genug weg ist oder sie besiegt."""

    def __init__(self, saat, **k):
        super().__init__(saat, **k)
        self.schuetzen = {"jaeger8", "jaeger9"}
        self.jaeger.update(dict.fromkeys(self.schuetzen, "schnell"))      # zäh wie "schnell"

    def _angreifen(self, art):
        if self.da and art == self.da["art"] and art in self.schuetzen and self.da["ab"] > 8:
            self.da["ab"] = 7.0                 # erst hinlaufen, dabei wird er getroffen
            return False, 60
        return super()._angreifen(art)

    def _zeit(self, dauer):
        d = self.im_kampf if getattr(self, "im_kampf", None) else None
        if d and d["art"] in self.schuetzen:
            ab = d["ab"]
            if ab <= 16:
                d["ab"] = 2.0                   # für den Schaden zählt die Entfernung nicht
            entkommt, self.entkommt = self.entkommt, True
            super()._zeit(dauer)
            self.entkommt = entkommt
            d["ab"] = ab
            if self.da is d and ab > 16:
                self.da = None
        else:
            super()._zeit(dauer)
        if self.da and self.da is not d and self.da["art"] in self.schuetzen:
            self.da["ab"], self.da["boese"] = self.z.uniform(8, 14), True


def naehe(w):
    return min((math.dist(x["pos"], w["ich"]["pos"]) for x in w["wesen"] if x["art"].startswith("jaeger")), default=99)
