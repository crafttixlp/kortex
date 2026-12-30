"""Mehr Welt: Garten mit Baum, Brunnen und Hoftieren, neue Dinge und neue Tätigkeiten (werfen, pflanzen, hacken, schieben, trinken).

Die Wörter gibt es fast alle auch in Minecraft. Mal ist er drinnen, mal draußen; ein paar der neuen Dinge liegen auch im Zimmer.
"""
import json
import re
from pathlib import Path

from daheim import Daheim
from hoehe import Hoehe
from plaudern import PERFEKT, Plaudern
from zuhause import ESSBAR, VERB, Ding

# name: (geschlecht, form: rund lang flach weich hohl eckig beine fell, größe, farbe)
KLEIN = {
    "stein": ("m", (.7, .1, .2, 0, 0, .4, 0, 0), .35, (.5, .5, .5)), "brot": ("n", (.4, .6, .2, .6, 0, .2, 0, 0), .3, (.75, .5, .25)),
    "karotte": ("f", (.3, .95, 0, .1, 0, .2, 0, 0), .25, (.95, .5, .1)), "ei": ("n", (.8, .35, 0, 0, .2, 0, 0, 0), .12, (.97, .93, .85)),
    "blume": ("f", (.4, .7, .3, .9, 0, 0, 0, .1), .3, (.9, .4, .7)), "schaufel": ("f", (0, 1, .5, 0, .1, .5, .2, 0), .8, (.4, .4, .45)),
    "eimer": ("m", (.6, .3, 0, 0, 1, .2, 0, 0), .45, (.6, .65, .7)), "stock": ("m", (.1, 1, 0, .1, 0, .1, 0, 0), .6, (.5, .3, .15)),
    "kuchen": ("m", (.8, 0, .4, .7, 0, .3, 0, 0), .4, (.95, .75, .7)), "holz": ("n", (.5, .8, 0, 0, 0, .6, 0, 0), .5, (.55, .35, .2))}
GROSS = {
    "baum": ("m", (.6, 1, 0, .2, 0, 0, .1, .5), 1.9, (.2, .55, .2)), "busch": ("m", (.8, .1, 0, .6, 0, 0, 0, .6), 1.0, (.2, .5, .15)),
    "zaun": ("m", (0, .9, .3, 0, .4, .9, .6, 0), 1.1, (.6, .4, .2)), "boot": ("n", (.3, .9, .2, 0, .9, .2, 0, 0), 1.4, (.5, .3, .15)),
    "leiter": ("f", (0, 1, .6, 0, .5, .7, .4, 0), 1.7, (.6, .45, .25)), "brunnen": ("m", (.8, .2, 0, 0, .9, .5, 0, 0), 1.1, (.55, .55, .6))}
VIEH = {
    "kuh": ("f", (.4, .7, 0, .4, 0, .3, 1, .6), 1.4, (.5, .35, .25)), "schaf": ("n", (.7, .4, 0, 1, 0, 0, .9, 1), .9, (.95, .95, .92)),
    "schwein": ("n", (.7, .5, 0, .6, 0, 0, .8, .1), .8, (.95, .65, .65)), "huhn": ("n", (.7, .1, 0, .5, 0, 0, .5, .6), .4, (.95, .9, .85)),
    "pferd": ("n", (.2, .8, 0, .4, 0, 0, 1, .7), 1.6, (.45, .25, .1))}
HOFDINGE = {**KLEIN, **GROSS, **VIEH}
ESSBAR |= {"brot", "karotte", "kuchen"}
NEUTUN = {"wirf": ("werfen", "werfe", "wirfst", "wirft", "wirf", ""), "pflanze": ("pflanzen", "pflanze", "pflanzt", "pflanzt", "pflanz", ""),
          "hack": ("hacken", "hacke", "hackst", "hackt", "hack", ""), "schiebe": ("schieben", "schiebe", "schiebst", "schiebt", "schieb", ""),
          "trink": ("austrinken", "trinke", "trinkst", "trinkt", "trink", "aus"), "bau_ab": ("abbauen", "baue", "baust", "baut", "bau", "ab")}
VERB.update(NEUTUN)
PERFEKT.update(wirf="geworfen", pflanze="gepflanzt", hack="gehackt", schiebe="geschoben", trink="ausgetrunken", bau_ab="abgebaut")
PFLANZLICH, HACKBAR, SCHIEBBAR, TRINKBAR, ABBAUBAR = {"blume", "karotte"}, {"baum", "busch"}, {"kiste", "tisch", "korb", "bett", "boot", "leiter"}, {"tasse", "eimer"}, {"stein", "zaun", "turm", "haus", "leiter"}
ECHT = json.loads((Path(__file__).parent / "saetze_echt.json").read_text())      # wie Menschen bitten, mit Häufigkeit; aus Tatoeba (CC BY 2.0 FR)
KOMM = ["komm zu mir", "komm zu mir", "komm her", "komm mal her", "komm bitte zu mir", "komm mal zu mir", "kannst du zu mir kommen"]


class Draussen(Hoehe):
    ECHT = .3               # so oft bitten die Eltern so, wie echte Menschen es schrieben
    TIPP = .15              # so oft steckt in einer Bitte ein Tippfehler
    HER = .2                # so oft rufen sie ihn zu sich
    GARTEN = .5             # so oft ist er draußen
    NEUES_TUN = .5          # so oft geht es dann um eine der neuen Tätigkeiten: Neues übt man öfter
    NIE_TUN = {("wirf", "stein"), ("schiebe", "boot"), ("streichle", "schaf"), ("nimm", "eimer"), ("iss", "karotte"), ("geh_hin", "brunnen"), ("bau_ab", "zaun")}     # sagt im Training nie jemand

    @classmethod
    def aus(cls, z, von=None):
        super().aus.__func__(cls, z, von)
        z.garten = False
        for tafel, art in ((KLEIN, "spielzeug"), (GROSS, "möbel"), (VIEH, "tier")):
            for n, (g, form, gr, farbe) in tafel.items():
                if (n, None, None) not in z.regal:
                    k = z.regal[n, None, None] = z._neu(Ding(n, art, g, form, gr))
                    z.eigen[k].update({f: round(x + z.r.gauss(0, .03), 3) for f, x in zip("rgb", farbe)})
        return z

    def neue_szene(self, spielzeug=None, dazu=(), garten=None):
        r = self.r
        super().neue_szene(spielzeug, dazu)
        self.garten = False
        if spielzeug is not None or not hasattr(self, "wohl"):
            return
        self.garten = r.random() < self.GARTEN if garten is None else garten
        da = lambda art: [k for k in self.ort if self.dinge[k].art == art and k not in dazu]
        hol = lambda tafel, n: [self.regal[x, None, None] for x in r.sample([x for x in tafel if x != "holz"], n)]
        weg = da("spielzeug")[-3:]
        neu = hol(KLEIN, 3)
        if self.garten:
            weg += da("möbel") + da("tier")
            neu += hol(GROSS, 4) + hol(VIEH, 2)
        for k in weg:
            del self.ort[k]
            self.hoch.discard(k)
            self.klemmt.discard(k)
        for k in neu:
            self.ort[k] = [r.randint(-6, 6), 0, r.randint(-6, 6)]
        self.platz = {}
        self.stelle()

    # --- Körper --------------------------------------------------------------------

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"] += [{"name": n, "argumente": [{"name": "ziel", "art": "block", "arten": ["block"]}]} for n in NEUTUN]
        return h

    def _tu(self, v, z):
        if v not in NEUTUN:
            return super()._tu(v, z)
        if z != self.hand and z not in self.ort:
            return False, "nicht da"
        if z in self.hoch and self.ich_y < .5:
            return False, "zu hoch"
        d, r = self.dinge[z], self.r
        if v == "trink":
            return (True, None) if d.name in TRINKBAR else (False, "geht nicht")
        if v == "schiebe":
            if d.name not in SCHIEBBAR:
                return False, "geht nicht"
            x, tief, y = self.platz.get(z) or [0, .2, 0]
            neu = x + (-.25 if x > 0 else .25)
            for k, p in self.platz.items():             # was darauf oder darin liegt, kommt mit
                if k != z and .1 < p[2] < .9 and abs(p[0] - x) < .15 and abs(p[1] - tief) < .15:
                    p[0] += neu - x
            self.platz[z] = [neu, tief, y]
            return True, None
        if v == "bau_ab":
            if d.name not in ABBAUBAR:
                return False, "geht nicht"
            if z != self.hand:
                del self.ort[z]
                self.platz.pop(z, None)
                if d.name == "stein" and not self.hand:         # den hat er dann, der Rest zerfällt
                    self.hand = z
            return True, None
        if v == "hack":
            if d.name not in HACKBAR:
                return False, "geht nicht"
            holz = self.regal["holz", None, None]
            wo = self.platz.pop(z, None) or [0, .2, 0]
            del self.ort[z]
            if holz not in self.ort and holz != self.hand:
                self.ort[holz] = [1, 0, 1]
                self.platz[holz] = [wo[0], wo[1] + .2, 0]
            return True, None
        if d.art not in ("spielzeug", "neu") or v == "pflanze" and d.name not in PFLANZLICH:
            return False, "geht nicht"
        if z == self.hand:
            self.hand = None
            self.ort[z] = [1, 0, 1]
        self.hoch.discard(z)
        x = self.ich_da[0]
        self.platz[z] = [max(-.9, min(.9, x + (.12 if v == "pflanze" else r.choice((-1, 1)) * r.uniform(.4, .8)))), r.uniform(.2, .9), 0]
        self.stelle()
        return True, None

    # --- Sprechen ------------------------------------------------------------------

    def satzteile(self, tat):
        return self.nenne(tat[1], "akk") if tat[0] in NEUTUN else super().satzteile(tat)

    def bittsatz(self, tat, formen=None):
        v, x, y = tat
        if v == "geh_hin" and x == self.wer and self.r.random() < .7:
            return self.r.choice(KOMM)
        if v in ECHT and (v != "reiche" or y == self.wer) and self.r.random() < self.ECHT:
            return self.echte_bitte(ECHT, tat)
        return self.alter_bittsatz(tat) if v in NEUTUN else super().bittsatz(tat, formen)

    def echte_bitte(self, formen, tat):
        f = formen[tat[0]]
        return self.fuelle(self.r.choices(list(f), [n ** .5 for n in f.values()])[0], tat)

    def sage(self, satz, melodie, **mehr):
        if melodie == "bitte" and not self.prüfung and self.r.random() < self.TIPP:
            satz = self.vertippt(satz)
        super().sage(satz, melodie, **mehr)

    def vertippt(self, satz):
        """Ein Fehler, wie er beim schnellen Schreiben passiert"""
        r, w = self.r, satz.split()
        if r.random() < .5 and {"den", "dem", "das", "nach"} & set(w):
            return re.sub(r"\bnach (?=oben|unten|links|rechts|vorne|hinten)", "nach", satz) if "nach" in w and r.random() < .5 else " ".join({"den": "denn", "dem": "den", "das": "dass"}.get(x, x) for x in w)
        i = r.randrange(len(w))
        x = w[i]
        if len(x) > 3:
            j = r.randrange(1, len(x) - 1)
            w[i] = r.choice([x[:j] + x[j + 1:], x[:j] + x[j] + x[j:], x[:j] + x[j + 1] + x[j] + x[j + 2:]])
        return " ".join(w)

    def _nie(self, t):
        return (t[0], self.dinge[t[1]].name) in self.NIE_TUN

    def neutat(self, nie=False):
        r = self.r
        da = {"wirf": lambda d: d.art == "spielzeug", "pflanze": lambda d: d.name in PFLANZLICH, "hack": lambda d: d.name in HACKBAR,
              "schiebe": lambda d: d.name in SCHIEBBAR, "trink": lambda d: d.name in TRINKBAR, "bau_ab": lambda d: d.name in ABBAUBAR}
        alle = [(v, k, None) for v, p in da.items() for k in self.ort if p(self.dinge[k]) and k not in self.hoch and self._nie((v, k)) == nie]
        return (v := r.choice(sorted({t[0] for t in alle}))) and r.choice([t for t in alle if t[0] == v]) if alle else None

    def ausgedacht(self):
        if self.NEUES_TUN and self.r.random() < self.HER:
            return "geh_hin", self.wer, None
        if self.r.random() < self.NEUES_TUN and (t := self.neutat()):
            return t
        while self._nie(t := super().ausgedacht()):
            pass
        return t

    def _eltern(self, v, tat):
        if tat and not self.bitte and tat[1] in self.dinge and self._nie(tat):
            return
        super()._eltern(v, tat)


class Hof2(Plaudern, Daheim, Draussen):
    def _taten(self, *a, **k):
        return [e for e in super()._taten(*a, **k) if e["x"] == "ich" or not self._nie((e["v"], e["x"]))]
