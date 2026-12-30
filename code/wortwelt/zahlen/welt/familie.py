"""Zuhause, in dem die anderen Gefühle haben. Man sieht und hört sie ihnen an, gesagt wird Kortex nichts darüber.

Jeder hat eigene Vorlieben: was tröstet, ob Gesellschaft guttut oder man lieber in Ruhe gelassen wird. Dazu mag jeder an manchen Tagen
etwas nicht, sagt dann "nein" oder Ähnliches, und es stört ihn erst richtig, wenn man weitermacht.
Wie sich Befinden in einer Miene zeigt, wird in jedem Leben neu gewürfelt, für alle gleich, auch für Kortex selbst.
"""
import random

import zuhause
from zuhause import Zuhause

MIENE = ("mund", "augen", "stimme", "haltung", "tempo", "farbe")
NEIN = ["nein", "nein lass das", "nicht jetzt", "lass mich bitte", "ich mag das nicht"]
DANKE = ["danke", "oh danke", "das tut gut", "lieb von dir"]
SONST = ["na du", "ach kortex", "hallo", "da bist du ja"]
KLASSEN = {"weich": {"puppe", "mütze", "banane"}, "essen": {"apfel", "keks", "banane"}, "spiel": {"ball", "auto", "klotz", "buch"}}


class Familie(Zuhause):
    TRAURIG, UNLUST = .35, .3
    ABWEHR = NEIN           # für die Prüfung austauschbar

    def __init__(self, saat, **k):
        self.rg = random.Random(f"familie{saat}")
        m = [self.rg.choice((-1, 1)) * self.rg.uniform(.5, 1) for _ in range(4)] + [0, 0]      # zwei Merkmale sagen nichts
        self.rg.shuffle(m)
        self.zeigt = dict(zip(MIENE, m))
        self.wesen, self.wohl, self.unlust, self.schon, self.buch = {}, {}, {}, set(), []
        super().__init__(saat, **k)

    def art(self, k):
        """Vorlieben eines Wesens: Menschen mögen eher Weiches, Tiere eher Essen, aber jeder ist anders"""
        if k not in self.wesen:
            r, tier = self.rg, self.dinge[k].art == "tier"
            allein = r.random() < .25
            self.wesen[k] = {"allein": allein, "mag": r.choices(list(KLASSEN), (1, 5, 1) if tier else (5, 1, 1))[0], "geh_hin": r.choice((.15, .15, 0, -.1)),
                             "streichle": r.choice((.2, .2, 0, -.15)) if tier else 0, "eigen": {f: r.gauss(0, .04) for f in MIENE}}
        return self.wesen[k]

    def neue_szene(self, *a, **k):
        super().neue_szene(*a, **k)
        self.stimmung()

    def stimmung(self):
        r, self.schon = self.rg, set()
        da = [k for k in self.ort if self.dinge[k].wesen]
        self.wohl = {k: r.uniform(.15, .35) if r.random() < self.TRAURIG else r.uniform(.7, .95) for k in da}
        self.unlust = {k: r.choice(("geh_hin", "reiche", "streichle") if self.dinge[k].art == "tier" else ("geh_hin", "reiche")) for k in da if r.random() < self.UNLUST}
        self.genervt = set()

    def _miene(self, wohl, eigen=None):
        return {f: round(z * wohl + (eigen[f] if eigen else 0) + self.rg.gauss(0, .06 if z else .3), 3) for f, z in self.zeigt.items()}

    def hallo(self):
        h = super().hallo()
        for f in h["faehigkeiten"]:
            if f["name"] == "streichle":
                f["argumente"][0]["arten"] = ["wesen"]
        return h

    def wahrnehmung(self):
        w = super().wahrnehmung()
        for x in w["wesen"]:
            x["miene"] = self._miene(self.wohl.setdefault(x["id"], .8), self.art(x["id"])["eigen"])
        w["ich"]["miene"] = self._miene(min(self.leben, self.hunger))
        return w

    def wirkung(self, v, x, k):
        """Was das bei k bewirkt, ohne Rücksicht auf ein Nein"""
        a = self.art(k)
        if self.wohl[k] > .6:
            return 0.0
        if a["allein"]:
            return -.1
        if v == "reiche":
            return (.35 if self.dinge[x].name in KLASSEN[a["mag"]] else 0.0) if (x, k) not in self.schon else 0.0
        return a[v] if v in ("geh_hin", "streichle") else 0.0

    def handle(self, v, ziel=None):
        hand, szene = self.hand, self.ort
        da = isinstance(ziel, str) and ziel in self.ort and self.dinge[ziel].wesen
        if v == "streichle" and da and self.dinge[ziel].art != "tier":
            self.t += 20
            self.ereignisse = []
            return False, "geht nicht", []
        ok, grund, er = super().handle(v, ziel)
        if self.ort is not szene:
            return ok, grund, er                # umgeräumt: ein neuer Tag
        for k in self.wohl:
            self.wohl[k] = min(.95, self.wohl[k] + (.03 if self.art(k)["allein"] else .008))
        if ok and da and v in ("reiche", "geh_hin", "streichle"):
            traurig = self.wohl.setdefault(ziel, .8) < .5
            if self.unlust.get(ziel) == v:
                nochmal = (ziel, v) in self.genervt
                d = -.25 if nochmal else 0.0
                self.genervt.add((ziel, v))
                satz = self.rg.choice(self.ABWEHR)
            else:
                nochmal, d = None, self.wirkung(v, hand, ziel)
                satz = self.rg.choice(DANKE) if d > .1 and self.rg.random() < .6 else self.rg.choice(SONST) if self.rg.random() < .4 else None
            self.schon.add((hand, ziel))
            self.wohl[ziel] = max(.05, min(.95, self.wohl[ziel] + d))
            self.buch.append((v, hand, ziel, d, nochmal, traurig))
            if satz:
                self.ereignisse.append({"art": "gehoert", "daten": {"wer": ziel, "melodie": "zuruf", "worte": [self._wort(x) for x in satz.split()]}})
        return ok, grund, self.ereignisse
