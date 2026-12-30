"""Zahlen von 1 bis 10: Jemand zählt vor, fragt "wie viele", vergleicht und rechnet, erst mit Dingen, die daliegen, dann nur mit Worten."""
from draussen import KLEIN
from viele import MEHRZAHL, ZAHLWORT, Hof3
from zuhause import FARBEN, HEISS, SPIELZEUG, Ding

ZAHLEN = ["eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"]
ZAHLWORT.update({i + 1: w for i, w in enumerate(ZAHLEN) if i})
MEHRZAHL.update(stein="steine", karotte="karotten", ei="eier", blume="blumen", brot="brote", eimer="eimer", kuchen="kuchen", stock="stöcke")
SINGULAR = {"m": "einen", "f": "eine", "n": "ein"}


LAUT = {"reihe": ["zähl mal", "zähl bitte", "zähl mal laut", "kannst du zählen", "kannst du schon zählen", "wie weit kannst du zählen", "zähl so weit du kannst", "zeig mal wie weit du zählen kannst",
                  "ich will dich zählen hören", "zähl mir was vor", "fang an zu zählen", "bis wohin kannst du zählen", "zähl mal vor", "zähle bitte laut", "zähle so weit du kannst"],
        "bis": ["zähl bis {n}", "zähl mal bis {n}", "kannst du bis {n} zählen", "zähl von eins bis {n}", "zähl bitte laut bis {n}", "ich möchte dass du bis {n} zählst", "schaffst du es bis {n} zu zählen", "zähle bis {n}"],
        "jedes": ["zähl die {m}", "zähl mal die {m}", "kannst du die {m} zählen", "zähl alle {m}", "zähl die {m} laut", "zähle bitte die {m}"]}
LAUT_NIE = {"reihe": ["zähl so weit wie du kannst", "los zähl", "zähl doch mal für mich", "magst du mal zählen", "zähl jetzt laut"], "bis": ["zähl hoch bis {n}", "bitte bis {n} zählen", "zähl für mich bis {n}"],
            "jedes": ["zähl doch mal die {m}", "zähl mir die {m}"]}


class Hof4(Hof3):
    LAUT = .12              # so oft soll jemand laut zählen
    NIE_BIS = {4, 7}
    ZAEHL = .3                                                          # so oft liegt eine Menge zum Zählen da
    NIE_GEZAEHLT = {"stein", "karotte", "ei", "schuh"}                  # das wird im Üben nie gezählt
    NIE_SUMME = {(2, 3), (4, 3), (1, 5), (3, 6), (5, 5), (6, 2), (2, 7), (8, 1), (4, 4)}      # a + b und (a + b) - b kommen im Üben nie vor
    mengen = None
    GRENZE = 6

    def _klone(self, n, zahl):
        """zahl Stück davon, die sich in der Farbe unterscheiden dürfen"""
        self.__dict__.setdefault("klone", {})
        ks = self.klone.setdefault(n, [])
        vorlage = next(d for d in self.dinge.values() if d.name == n)
        while len(ks) < zahl:
            bunt = n in SPIELZEUG
            f = self.r.choice([f for f in FARBEN if f != self.gesperrt[n]]) if bunt else ""
            k = self._neu(Ding(n, "spielzeug", vorlage.g, vorlage.form, vorlage.groesse, f, self.r.random() < .5 if bunt else None))
            if not bunt:
                self.eigen[k].update({c: round(x + self.r.gauss(0, .03), 3) for c, x in zip("rgb", KLEIN[n][3])})
            ks.append(k)
        return self.r.sample(ks, zahl)

    def neue_szene(self, *a, **k):
        super().neue_szene(*a, **k)
        self.mengen = None
        if not a and not k and hasattr(self, "wohl") and self.r.random() < self.ZAEHL:
            self.zaehlszene()

    def zaehlszene(self, nie=False, zahlen=None):
        r = self.r
        namen = sorted(self.NIE_GEZAEHLT if nie else set(MEHRZAHL) - self.NIE_GEZAEHLT)
        zahlen = zahlen or ([r.randint(1, 10)] if r.random() < .5 else r.sample(range(1, 8), 2))
        weg = [x for x in self.ort if self.dinge[x].art in ("spielzeug", "neu", "werk")] + sorted((x for x in self.ort if self.dinge[x].art == "möbel"), key=lambda x: self.dinge[x].name in HEISS)[2:]
        for x in weg:
            del self.ort[x]
            self.hoch.discard(x)
            self.klemmt.discard(x)
        self.mengen = {n: self._klone(n, z) for n, z in zip(r.sample(namen, len(zahlen)), zahlen)}
        self.platz = {x: p for x, p in self.platz.items() if x in self.ort}
        plaetze = [(-.72 + .24 * i, .02 + .26 * j) for j in range(4) for i in range(7)]
        for i, (n, ks) in enumerate(self.mengen.items()):
            seite = sorted(plaetze, key=lambda p: (p[0] > 0) == (i == 0) if len(zahlen) > 1 else r.random())[:len(ks)]
            for x, p in zip(ks, seite):
                self.ort[x] = [3, 0, 3]
                self.platz[x] = [p[0] + r.uniform(-.03, .03), p[1] + r.uniform(-.03, .03), 0]
                plaetze.remove(p)

    # --- Fragen -------------------------------------------------------------------------

    def _viele_oder_eins(self, n, z):
        return f"{ZAHLWORT[z]} {MEHRZAHL[n]}" if z > 1 else f"{SINGULAR[next(d.g for d in self.dinge.values() if d.name == n)]} {n}"

    def zahlfrage(self, art, nie=False):
        """-> frage wie denk_frage; nie: nur, was im Üben nicht vorkommt"""
        r, f = self.r, {"art": art, "blick": None, "ding": None, "an": "ich"}
        if art == "laut":
            wie = r.choice(["reihe", "bis", "jedes"] if self.mengen else ["reihe", "bis"])
            satz = r.choice((LAUT_NIE if nie else LAUT)[wie])
            if wie == "jedes":
                n = r.choice(sorted(self.mengen))
                z = len([k for k in self.mengen[n] if k in self.ort])
                satz = satz.format(m=MEHRZAHL[n])
            else:
                z = 10 if wie == "reihe" else r.choice([i for i in range(2, 11) if (i in self.NIE_BIS) == nie])
                satz = satz.format(n=ZAHLEN[z - 1])
            if not z:
                return None
            f.update(satz=satz, wie=wie, zahl=z, antworten=[" ".join(ZAHLEN[:z])])
        elif art == "menge":
            if not self.mengen:
                return None
            n = r.choice(sorted(self.mengen))
            z = len([k for k in self.mengen[n] if k in self.ort])
            if not z:
                return None
            m = MEHRZAHL[n]
            f.update(satz=r.choice([f"wie viele {m} sind da", f"wie viele {m} liegen da", f"wie viele {m} siehst du", f"wie viele {m} sind das"]), zahl=z)
            f["antworten"] = [ZAHLEN[z - 1]] * 2 + ([f"{ZAHLWORT[z]} {m}"] if z > 1 else [])
        elif art in ("mehr", "weniger"):
            if r.random() < .5 and self.mengen and len(self.mengen) == 2:
                (a, x), (b, y) = [(MEHRZAHL[n], len([k for k in ks if k in self.ort])) for n, ks in r.sample(sorted(self.mengen.items()), 2)]
                f["satz"] = r.choice([f"wovon gibt es {art} {a} oder {b}", f"sind da {art} {a} oder {b}", f"was ist {art} {a} oder {b}"])
            else:
                x, y = r.sample(range(1, 11), 2)
                a, b = ZAHLEN[x - 1], ZAHLEN[y - 1]
                if ((x, y) in self.NIE_SUMME or (y, x) in self.NIE_SUMME) != nie:
                    return None
                f["satz"] = f"was ist {art} {a} oder {b}"
            if x == y or not x or not y:
                return None
            f["antworten"] = [a if (x > y) == (art == "mehr") else b]
            f["wort"] = f["antworten"][0]
        else:
            a = r.randint(1, 9)
            b = r.randint(1, 10 - a)
            if ((a, b) in self.NIE_SUMME) != nie:
                return None
            n = r.choice(sorted(self.NIE_GEZAEHLT if nie else set(MEHRZAHL) - self.NIE_GEZAEHLT))
            m = MEHRZAHL[n]
            if art == "plus":
                x, y, z = a, b, a + b
                formen = ["was ist {x} plus {y}", "wie viel ist {x} plus {y}", "was ist {x} und {y}"]
                gesch = [f"du hast {{x}} {m} und bekommst {{y}} dazu wie viele hast du dann", f"da liegen {{x}} {m} und {{y}} kommen dazu wie viele sind es"]
            else:
                x, y, z = a + b, b, a
                formen = ["was ist {x} minus {y}", "wie viel ist {x} minus {y}", "was ist {x} weniger {y}"]
                gesch = [f"du hast {{x}} {m} und gibst {{y}} weg wie viele hast du dann", f"da liegen {{x}} {m} und {{y}} kommen weg wie viele sind es"]
            f.update(satz=r.choice(formen * 2 + (gesch if x > 1 else [])).format(x=ZAHLEN[x - 1], y=ZAHLEN[y - 1]), zahl=z, antworten=[ZAHLEN[z - 1]], rechnung=(x, y))
        return f

    ZAHLARTEN = ("menge", "mehr", "weniger", "plus", "minus", "laut")

    def urteil(self, f, worte):
        if f["art"] not in self.ZAHLARTEN:
            return super().urteil(f, worte)
        w = self._klar(worte)
        if "weiß" in w and "nicht" in w:
            return "weiß nicht"
        if f["art"] == "laut":
            return "richtig" if w == f["antworten"][0].split() else "falsch"
        if "wort" in f:
            return "richtig" if f["wort"] in w and len([x for x in w if x in MEHRZAHL.values() or x in ZAHLEN]) == 1 else "falsch"
        return "richtig" if [x for x in w if x in ZAHLEN] == [ZAHLEN[f["zahl"] - 1]] else "falsch"

    # --- Eltern --------------------------------------------------------------------------

    def zaehle_vor(self):
        r = self.r
        if r.random() < .3:                             # nur so aufgesagt
            for i, w in enumerate(ZAHLEN):
                self.sage(w, "zaehlen", erstes=i == 0)
            return
        n = r.choice(sorted(self.mengen))
        ks = [k for k in self.mengen[n] if k in self.ort]
        for i, k in enumerate(ks):
            self.sage(ZAHLEN[i], "zaehlen", blick=k, erstes=i == 0)
        if len(ks) > 1:
            self.sage(f"das sind {ZAHLWORT[len(ks)]} {MEHRZAHL[n]}", "zeigen", blick=ks[0], viele=ks)

    def _eltern(self, v, tat):
        r = self.r
        if self.mengen and not self.bitte and not self.viel and not self.frage_offen and r.random() < .8:
            x = r.random()
            if x < .35:
                return self.zaehle_vor()
            leute = sorted(k for k in self.ort if self.dinge[k].art == "mensch")
            fragt = r.choice(leute)
            an = "ich" if r.random() < .5 else next((k for k in leute if k != fragt), "ich")
            if f := self.zahlfrage(r.choice(self.ZAHLARTEN)):
                f["an"] = an
                self._stelle(f, fragt)
                if an == "ich":
                    self.frage_offen = {**f, "seit": self.t}
                else:
                    self.sag(an, r.choice(f["antworten"]), "antwort", an=fragt)
                return
        if not (self.bitte or self.viel or self.frage_offen) and r.random() < self.LAUT and (f := self.zahlfrage("laut")):
            leute = sorted(k for k in self.ort if self.dinge[k].art == "mensch")
            fragt = r.choice(leute)
            an = "ich" if r.random() < .5 else next((k for k in leute if k != fragt), "ich")
            f["an"] = an
            self._stelle(f, fragt)
            if an == "ich":
                self.frage_offen = {**f, "seit": self.t}
            else:
                self.sag(an, f["antworten"][0], "antwort", an=fragt)
            return
        super()._eltern(v, tat)

    def nachfrage(self, f, an, fragt):
        return None if f["art"] in self.ZAHLARTEN else super().nachfrage(f, an, fragt)

    def mehrtat(self, nie=False):
        """Auch: gib mir drei Bälle"""
        m = super().mehrtat(nie)
        if m and self.r.random() < .35 and self.wer in self.ort:
            m["v"] = "reiche"
        return m
