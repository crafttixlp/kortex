"""Zuhause mit Höhe: Kortex kann hinauf und hinunter, in eine Richtung bauen und in eine Richtung graben ("bau dich nach oben").

ich_y: 0 am Boden, bis 1 oben, bis -.9 im Loch. Wer hoch genug steht, kommt an das, was oben im Regal liegt.
Wege heißen weg_<richtung><weite>. Kortex sieht davon nur, wohin sie führen (rechts, vorn, oben) und wie weit; Worte dafür sagt ihm niemand.
"""
from daheim import Daheim
from plaudern import Plaudern
from wege import NACH, RICHTUNG, SCHRITT, WEGE, Wege
from zuhause import VERB

VERB.setdefault("bau_hin", ("bauen", "baue", "baust", "baut", "bau", ""))
VERB.setdefault("grab", ("graben", "grabe", "gräbst", "gräbt", "grab", ""))
RAUM = {**{r: (x, z, 0) for r, (x, z) in RICHTUNG.items()}, "o": (0, 0, 1), "u": (0, 0, -1)}
HWEGE = {**WEGE, **{f"weg_{r}{n}": (r, n) for r in "ou" for n in (1, 2, 3)}}
HNACH = {**NACH, "o": ("nach oben", "nach oben", "hoch", "rauf"), "u": ("nach unten", "nach unten", "runter")}
RICHT = ("geh", "bau_hin", "grab")
STEIGEN = [("geh", "gehen", "gehe", "gehst", "geht"), ("kletter", "klettern", "klettere", "kletterst", "klettert"), ("steig", "steigen", "steige", "steigst", "steigt")]
OBEN = .5                       # ab hier reicht er ins Regal


class Hoehe(Wege):
    HOCH = .5                   # so oft geht es, wenn die Eltern sonst um etwas bäten oder etwas zeigten, um Richtungen
    NIE_SO = {("grab", "l"), ("bau_hin", "r")}      # das sagt im Training nie jemand; beide Teile kennt er aus anderen Sätzen

    @classmethod
    def aus(cls, z, von=None):
        z = super().aus(z) if not hasattr(z, "platz") else z
        z.__class__ = cls
        z.ich_y, z.gebautes, z.loecher = 0, [], []
        return z

    def neue_szene(self, *a, **k):
        self.ich_y, self.gebautes, self.loecher = 0, [], []
        super().neue_szene(*a, **k)

    # --- Körper --------------------------------------------------------------------

    def hallo(self):
        h = super().hallo()
        for f in h["faehigkeiten"]:
            if f["name"] == "geh":
                f["argumente"][0]["werte"] = sorted(HWEGE)
        h["faehigkeiten"] += [{"name": n, "argumente": [{"name": "ziel", "art": "richtung", "arten": ["richtung"], "werte": sorted(HWEGE)}]} for n in ("bau_hin", "grab")]
        return h

    def wahrnehmung(self):
        w = super().wahrnehmung()
        e = w["eigenschaften"]
        if self.zeige_wo and "ich" in e:
            e["ich"] = {**e["ich"], "oben": round(self.ich_y, 2)}
        for k, (r, n) in HWEGE.items():
            x, z, y = RAUM[r]
            e[k] = {"rechts": x * .6, "vorn": z * .6, "oben": y * .6, "weite": n}
        w["richtungen"] = sorted(HWEGE)
        return w

    def moeglich(self, v, weg):
        """Geht das von hier aus?"""
        (r, n), y = HWEGE[weg], self.ich_y
        if v == "grab":
            return y <= 0 and (r != "u" or y - n * SCHRITT >= -.95) and (r != "o" or y + n * SCHRITT <= .05)
        if r == "o":
            return y + n * SCHRITT <= 1
        if r == "u":
            return v == "geh" and (y - n * SCHRITT >= -.05 if y > 0 else False)
        return True

    def handle(self, v, ziel=None):
        if v not in RICHT:
            return super().handle(v, ziel)
        self.t += 20
        self.uhr += 1
        self.ereignisse = []
        if not (ok := self.moeglich(v, ziel)):
            if not self.prüfung:
                self._eltern(v, None)
            return False, "geht nicht", self.ereignisse
        (r, n), (x0, z0), y0 = HWEGE[ziel], self.ich_da, self.ich_y
        dx, dz, dy = RAUM[r]
        if dy:
            self.ich_y = round(y0 + dy * n * SCHRITT, 2)
            if v != "geh":
                (self.gebautes if v == "bau_hin" else self.loecher).extend([x0, z0, round(y0 + dy * i * SCHRITT, 2)] for i in range(n))
        elif v == "geh":
            self.ich_da, self.ich_y = [max(-.9, min(.9, x0 + dx * n * SCHRITT)), max(-.35, min(1, z0 + dz * n * SCHRITT))], 0
        else:
            (self.gebautes if v == "bau_hin" else self.loecher).extend([x0 + dx * i * .2, z0 + dz * i * .2, y0] for i in range(1, n + 1))
        self.getan.append((v, ziel, None))
        if not self.prüfung:
            self._eltern(v, (v, ziel, None))
        return ok, None, self.ereignisse

    def _zu_ihm(self, k):
        super()._zu_ihm(k)
        if k not in self.hoch or self.ich_y < OBEN:
            self.ich_y = 0

    def _tu(self, v, z):
        da = z in self.hoch and self.ich_y >= OBEN      # von hier oben kommt er heran
        if da:
            self.hoch.discard(z)
        aus = super()._tu(v, z)
        if da and z in self.ort:
            self.hoch.add(z)
        return aus

    # --- Sprechen ------------------------------------------------------------------

    def _richtung(self, v, weg):
        """'zwei schritte nach links', 'dich nach oben', 'drei blöcke hoch'"""
        r, n = HWEGE[weg]
        nach, was = self.r.choice(HNACH[r]), ("schritt", "schritte") if v == "geh" else ("block", "blöcke")
        zahl = {1: self.r.choice(["", "", f"einen {was[0]} "]), 2: f"zwei {was[1]} ", 3: f"drei {was[1]} "}[n]
        if not zahl and nach == "vor":
            nach = "nach vorne"
        dich = "dich " if v != "geh" and not zahl and self.r.random() < .5 else ""
        return dich + zahl + nach

    def satzteile(self, tat):
        return self._richtung(*tat[:2]) if tat[0] in RICHT else super().satzteile(tat)

    def erzaehlsatz(self, tat, wer):
        if tat[0] not in RICHT:
            return super().erzaehlsatz(tat, wer)
        t = self._richtung(*tat[:2]).replace("dich ", {"du": "dich ", "ich": "mich "}.get(wer, "sich "))
        _, ich, du, er = VERB[tat[0]][:4] if tat[0] != "geh" or HWEGE[tat[1]][0] not in "ou" else self.r.choice(STEIGEN)[1:]
        return f"{'du ' + du if wer == 'du' else 'ich ' + ich if wer == 'ich' else self.dinge[wer].name + ' ' + er} {t}"

    def wegsatz(self, weg, v="geh"):
        t = self._richtung(v, weg)
        if v == "geh":
            tu, nenn = self.r.choice(STEIGEN)[:2] if HWEGE[weg][0] in "ou" else self.r.choice([("geh", "gehen"), ("geh", "gehen"), ("lauf", "laufen")])
        else:
            tu, nenn = VERB[v][4], VERB[v][0]
        return self.r.choice([f"{tu} {t}", f"{tu} {t}", f"{tu} bitte {t}", f"kannst du {t} {nenn}", *([t] if "schritt" in t else [])])

    def wegbitte(self, nie=False):
        """Etwas mit Richtung, das von hier aus geht. nie: nur, was im Training niemand sagt"""
        alle = [(v, w) for v in RICHT for w, (r, n) in HWEGE.items() if self.moeglich(v, w) and ((v, r) in self.NIE_SO or v == "geh" and (r, n) in self.NIE) == nie]
        v = self.r.choice(sorted({v for v, _ in alle}))
        r = self.r.choice(sorted({HWEGE[w][0] for u, w in alle if u == v}))
        return v, self.r.choice([w for u, w in alle if u == v and HWEGE[w][0] == r]), None

    def _eltern(self, v, tat):
        r = self.r
        if self.bitte and self.bitte[0][0] in RICHT:
            if v != "schau":
                if self.uhr > self.SZENE + 12 or len(self.getan) > 6:
                    self.bitte = None
                return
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
        if self.bitte:
            return super()._eltern(v, tat)
        if tat and tat[0] in RICHT:
            if (tat[0], HWEGE[tat[1]][0]) not in self.NIE_SO:
                self.sage(self.erzaehlsatz(tat, "du"), "bericht")
            return
        if r.random() > self.HOCH:
            return super()._eltern(v, tat)
        t = self.wegbitte()
        if self.ich_y > 0 and r.random() < .4:          # wer oben steht, wird oft wieder heruntergeholt
            t = "geh", r.choice([w for w in ("weg_u1", "weg_u2", "weg_u3") if self.moeglich("geh", w)]), None
        if r.random() < .25:
            self.sage(self.erzaehlsatz(t, "ich"), "bericht", gesehen=list(t))
        else:
            self.bitte, self.getan = (t, "tu"), []
            self.sage(self.wegsatz(t[1], t[0]), "bitte")


class Hof(Plaudern, Daheim, Hoehe):
    pass
