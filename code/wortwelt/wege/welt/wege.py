"""Zuhause mit echten Plätzen: Dinge stehen links, rechts, vorne, hinten, oben oder zueinander, und Kortex kann in Richtungen gehen.

Aus der Sicht dessen, der von vorn ins Zimmer schaut: x -1 links bis 1 rechts, z -1 hinten bis 1 vorne, y 0 am Boden bis 1 oben im Regal.
Kortex sieht nur Zahlen. Welche Worte die Eltern dafür haben, sagt ihm niemand.
"""
import random

import zuhause
from zuhause import DER, HEISS, OFFEN, VERB, ZWEI, Zuhause

VERB.setdefault("geh", ("gehen", "gehe", "gehst", "geht", "geh", ""))
RICHTUNG = {"l": (-1, 0), "r": (1, 0), "v": (0, 1), "h": (0, -1)}
WEGE = {f"weg_{r}{n}": (r, n) for r in RICHTUNG for n in (1, 2, 3)}
SCHRITT = .3
NACH = {"l": ("nach links",), "r": ("nach rechts",), "v": ("nach vorne", "nach vorn", "vor"), "h": ("nach hinten", "zurück")}
ORTE = {"links": lambda x, z, y: x < -.3, "rechts": lambda x, z, y: x > .3, "vorne": lambda x, z, y: z > .45 and y < .1, "hinten": lambda x, z, y: z < -.35 and y < .9,
        "oben": lambda x, z, y: y > .8, "in der mitte": lambda x, z, y: abs(x) < .25 and y < .9}
BEI = {"links": "linke", "rechts": "rechte", "vorne": "vordere", "hinten": "hintere", "oben": "obere"}
flach = lambda y: abs(y) < .1
LAGE = {"links": lambda x, z, y: -.65 < x < -.1 and abs(z) < .3 and flach(y), "rechts": lambda x, z, y: .1 < x < .65 and abs(z) < .3 and flach(y),
        "neben": lambda x, z, y: .1 < abs(x) < .45 and abs(z) < .3 and flach(y), "vor": lambda x, z, y: abs(x) < .2 and .1 < z < .65 and flach(y),
        "hinter": lambda x, z, y: abs(x) < .2 and -.65 < z < -.1 and flach(y), "auf": lambda x, z, y: abs(x) < .15 and abs(z) < .15 and .35 < y < .7,
        "in": lambda x, z, y: abs(x) < .15 and abs(z) < .15 and .1 < y < .35}


class Wege(Zuhause):
    WO = .5                     # so oft geht es darum, wo etwas ist oder wohin er gehen soll
    NIE = {("r", 3), ("h", 2)}  # diese Wege sagt im Training nie jemand

    def __init__(self, saat, **k):
        self.zeige_wo = True
        self.platz, self.ich_da = {}, [0, .1]
        super().__init__(saat, **k)

    @classmethod
    def aus(cls, z):
        """Macht aus einem Zuhause ohne Plätze eines mit"""
        z.__class__ = cls
        z.platz, z.ich_da, z.zeige_wo = {}, [0, .1], True
        z.stelle()
        return z

    # --- Plätze --------------------------------------------------------------------

    def neue_szene(self, *a, **k):
        super().neue_szene(*a, **k)
        self.platz, self.ich_da = {}, [0, .1]
        self.stelle()

    def _frei(self, x, z, eng=.2):
        return all(abs(x - p[0]) > eng or abs(z - p[1]) > .22 for p in self.platz.values() if p[2] < .1)

    def stelle(self):
        """Gibt allem, was noch keinen Platz hat, einen"""
        r, neu = self.r, [k for k in self.ort if k not in self.platz]
        self.platz = {k: p for k, p in self.platz.items() if k in self.ort}
        plaetze = {"möbel": [(-.82, -.6), (-.28, -.65), (.28, -.65), (.82, -.6)], "mensch": [(-.95, r.uniform(-.1, .8)), (.95, r.uniform(-.1, .8))], "tier": [(r.uniform(-.6, -.35), r.uniform(-.1, .8)), (r.uniform(.35, .6), r.uniform(-.1, .8))]}
        for art, frei in plaetze.items():
            frei = [p for p in frei if self._frei(*p)]
            r.shuffle(frei)
            for k in [k for k in neu if self.dinge[k].art == art]:
                x, z = frei.pop() if frei else (r.uniform(-.8, .8), r.uniform(.2, .9))
                self.platz[k] = [x + r.uniform(-.04, .04), z + r.uniform(-.05, .05), 0]
        kleine = [k for k in neu if k not in self.platz]
        oben = [k for k in kleine if k in self.hoch]
        for i, k in enumerate(oben):
            self.platz[k] = [(i - (len(oben) - 1) / 2) * min(.26, 1.5 / len(oben)), -.95, 1]
        for k in kleine:
            if k in self.platz:
                continue
            for _ in range(60):
                l = r.choice([l for l in self.platz if self.platz[l][2] < .1] or [None])
                if l and r.random() < .5:
                    d, p = self.dinge[l], self.platz[l]
                    wie = r.choice(["neben", "vor", "hinter"] + (["auf", "in"] * 2 if d.art == "möbel" and d.name not in HEISS else []))
                    if wie == "hinter" and d.name in ("schrank", "ofen") or wie in ("auf", "in") and any(q[2] > .1 and abs(q[0] - p[0]) < .15 for q in self.platz.values()):
                        continue
                    x, z, y = self.neben(l, wie)
                else:
                    x, z, y = r.uniform(-.75, .75), r.uniform(-.1, .95), 0
                if abs(x) <= .97 and -1 <= z <= 1 and (y or self._frei(x, z)):
                    break
            self.platz[k] = [x, z, y]

    def neben(self, l, wie):
        x, z, _ = self.platz[l]
        r, weit = self.r, .3 if self.dinge[l].art == "möbel" else .24
        s = r.choice((-1, 1))
        if abs(x + s * weit) > .97:
            s = -s
        return {"neben": (x + s * weit, z + r.uniform(-.03, .1), 0), "vor": (x + r.uniform(-.06, .06), z + .35, 0), "hinter": (x + r.uniform(-.08, .08), z - .33, 0),
                "auf": (x + r.uniform(-.04, .04), z + .01, .5), "in": (x + r.uniform(-.04, .04), z + .01, .2), "bei": (x + s * .15, z + .02, .05)}[wie]

    def _zu_ihm(self, k):
        x, z, _ = self.platz[k]
        self.ich_da = [max(-.9, min(.9, x + (-.24 if x > self.ich_da[0] else .24))), max(-.35, min(1, z + .1))]

    # --- Körper --------------------------------------------------------------------

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"].append({"name": "geh", "argumente": [{"name": "ziel", "art": "richtung", "arten": ["richtung"], "werte": sorted(WEGE)}]})
        return h

    def wahrnehmung(self):
        w = super().wahrnehmung()
        e = w["eigenschaften"]
        if self.zeige_wo:
            for k, (x, z, y) in [*self.platz.items(), ("ich", (*self.ich_da, 0))]:
                if k in e:
                    e[k] = {**e[k], "rechts": round(x, 3), "vorn": round(z, 3), "oben": y}
        for k, (r, n) in WEGE.items():
            e[k] = {"rechts": RICHTUNG[r][0] * .6, "vorn": RICHTUNG[r][1] * .6, "weite": n}
        w["richtungen"] = sorted(WEGE)
        return w

    def handle(self, v, ziel=None):
        if v == "geh":
            (dx, dz), n = RICHTUNG[WEGE[ziel][0]], WEGE[ziel][1]
            self.ich_da = [max(-.9, min(.9, self.ich_da[0] + dx * n * SCHRITT)), max(-.35, min(1, self.ich_da[1] + dz * n * SCHRITT))]
            self.t += 20
            self.uhr += 1
            self.ereignisse = []
            self.getan.append((v, ziel, None))
            if not self.prüfung:
                self._eltern(v, (v, ziel, None))
            return True, None, self.ereignisse
        hand, szene = self.hand, self.ort
        if isinstance(ziel, str) and ziel in self.platz:
            self._zu_ihm(ziel)
        self._wie = (v, ziel, hand)
        ok, grund, er = super().handle(v, ziel)
        if self.ort is szene:
            self.richte()
        return ok, grund, er

    def richte(self):
        """Was er eben hingelegt oder jemandem gegeben hat, liegt jetzt dort"""
        for k in [k for k in self.ort if k not in self.platz]:
            v, ziel, hand = getattr(self, "_wie", (None,) * 3)
            if k == hand and v in ZWEI and ziel in self.platz:
                p = self.neben(ziel, {"lege_in": "in", "lege_auf": "auf", "lege_neben": "neben", "reiche": "bei"}[v])
            elif k == hand:
                p = (max(-.95, min(.95, self.ich_da[0] + self.r.choice((-.2, .2)))), min(1, self.ich_da[1] + .1), 0)
            else:
                continue
            self.platz[k] = list(p)
        self.stelle()

    def _tu(self, v, z):
        r = super()._tu(v, z)
        self.richte()                           # die Eltern sprechen gleich danach und sollen sehen, wo alles liegt
        return r

    def _gib(self, k):
        self._wie = (None, None, self.hand)
        super()._gib(k)
        self.richte()

    # --- Sprechen ------------------------------------------------------------------

    def _dat(self, k):
        if k == "ich":
            return "dir"
        return self.nenne(k, "dat", False)

    def lagen(self, k):
        """Wie man sagen kann, wo k ist: [(satzteil, eindeutig unter Gleichnamigen, eindeutig unter allen Dingen, relativ)]"""
        x, name, aus = self.platz[k], self.dinge[k].name, []
        andere = [o for o in self.platz if o != k and not self.dinge[o].wesen]
        for w, gilt in ORTE.items():
            if gilt(*x):
                aus.append((w, not any(gilt(*self.platz[o]) for o in andere if self.dinge[o].name == name), False, False))
        namen = [self.dinge[l].name for l in self.platz]
        for l in [*self.platz, "ich"]:
            if l == k or l != "ich" and (namen.count(self.dinge[l].name) > 1 or l == self.wer):
                continue
            p = (*self.ich_da, 0) if l == "ich" else self.platz[l]
            for w, gilt in LAGE.items():
                if w in ("auf", "in") and (l == "ich" or self.dinge[l].art != "möbel"):
                    continue
                if not gilt(*(a - b for a, b in zip(x, p))):
                    continue
                passen = [o for o in andere if o != l and gilt(*(a - b for a, b in zip(self.platz[o], p)))]
                dat = self._dat(l)
                if w in ("links", "rechts"):
                    teil = self.r.choice([f"{w} von {dat}", f"{w} neben {dat}"])
                    teil = teil.replace("von dem ", "vom ")
                else:
                    teil = f"{w} {dat}".replace("in dem ", "im ")
                aus.append((teil, not any(self.dinge[o].name == name for o in passen), not passen, True))
        return aus

    def satzteile(self, tat):
        if tat[0] == "geh":
            r, n = WEGE[tat[1]]
            nach = self.r.choice(NACH[r])
            zahl = {1: self.r.choice(["", "", "einen schritt "]), 2: "zwei schritte ", 3: "drei schritte "}[n]
            return zahl + nach if zahl or nach != "vor" else "nach vorne"
        return super().satzteile(tat)

    def wo_bitte(self, tat, teil, ding=False, bei=False):
        """Bitte um tat, wobei teil sagt, welches Ding gemeint ist"""
        v, x, y = tat
        g = "n" if ding else self.dinge[x].g
        name = "ding" if ding else self.dinge[x].name
        fall = "dat" if v == "geh_hin" else "akk"
        if bei:
            ende = "en" if fall == "dat" or g == "m" else "e"
            x_text = f"{DER[fall][g]} {BEI[teil][:-1]}{ende} {name}"
        else:
            x_text = f"{DER[fall][g]} {name} {teil}"
        nenn, _, _, _, befehl, ab = VERB[v]
        if v == "geh_hin":
            t = ("zur " + x_text[4:]) if x_text.startswith("der ") else "zum " + x_text[4:]
        elif v == "reiche":
            t = f"{self.nenne(y, 'dat')} {x_text}"
        else:
            t = x_text
        return " ".join(self.r.choice([f"{befehl} {t} {ab}", f"{befehl} {t} {ab}", f"{befehl} bitte {t} {ab}", f"kannst du {t} {nenn}"]).split())

    def wo_aufgabe(self):
        """-> (satz, tat) oder None"""
        for _ in range(20):
            t = self.machbar()
            if t[0] in ("lege_in", "lege_auf", "lege_neben") or t[0] == "reiche" and t[2] != self.wer or t[1] not in self.platz or self.dinge[t[1]].wesen:
                continue
            ding = self.r.random() < .35
            gut = [l for l in self.lagen(t[1]) if l[2 if ding else 1]]
            if not gut:
                continue
            l = self.r.choice([x for x in gut if x[3]] or gut) if self.r.random() < .6 else self.r.choice(gut)
            return self.wo_bitte(t, l[0], ding, not ding and l[0] in BEI and self.r.random() < .4), t

    def _eltern(self, v, tat):
        r = self.r
        if self.bitte and self.bitte[0][0] == "geh" and v == "schau":       # die Eltern oben kennen nur Bitten um Dinge
            (ziel, _), self.bitte = self.bitte, None
            gut = self.getan == [ziel]
            self.klappt += .03 * (gut - self.klappt)
            if gut:
                self.sage(r.choice(["gut gemacht", "super", "ja genau"]), "lob")
            else:
                self.sage("nein", "tadel")
                if r.random() < self.VORMACHEN:
                    self.sage(self.erzaehlsatz(ziel, "ich"), "bericht", gesehen=list(ziel))
            return
        if self.bitte or r.random() > self.WO:
            if tat and tat[0] == "geh" and not self.bitte:
                self.sage(self.erzaehlsatz(tat, "du"), "bericht")
                return
            return super()._eltern(v, tat)
        x = r.random()
        if x < .35:
            k = r.choice([k for k in self.platz if k != self.wer])
            l = self.lagen(k)
            if not l:
                return
            rel = [a for a in l if a[3]]
            teil = r.choice(rel if rel and r.random() < .65 else l)[0]
            n = self.nenne(k, "nom")
            self.sage(r.choice([f"{n} ist {teil}", f"{teil} ist {n}", f"da {teil} ist {n}", f"schau mal {teil} ist {n}"]), "zeigen", blick=k)
        elif x < .6:
            weg = r.choice([w for w, a in WEGE.items() if a not in self.NIE])
            self.bitte, self.getan = ((("geh", weg, None)), "tu"), []
            self.sage(self.wegsatz(weg), "bitte")
        elif (a := self.wo_aufgabe()):
            self.bitte, self.getan = (a[1], "tu"), []
            self.sage(a[0], "bitte")

    def wegsatz(self, weg):
        t = self.satzteile(("geh", weg, None))
        return self.r.choice([f"geh {t}", f"geh bitte {t}", f"lauf {t}", f"kannst du {t} gehen", *([t] if "schritt" in t else [])])
