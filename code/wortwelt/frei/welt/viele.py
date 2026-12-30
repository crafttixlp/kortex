"""Mehrzahl: Von manchem gibt es mehrere, und die Eltern sagen "die Bälle", "zwei Äpfel", "alle Kekse".

Neu in den Daten: `viele` nennt alles, worauf jemand zeigt oder womit er etwas tut. Dass "Bälle" mehr als eins meint, sagt Kortex niemand.
"""
from draussen import Hof2
from zuhause import ESSBAR, FARBEN, OFFEN, SPIELZEUG, VERB

MEHRZAHL = {"ball": "bälle", "apfel": "äpfel", "banane": "bananen", "keks": "kekse", "tasse": "tassen", "buch": "bücher", "puppe": "puppen", "schuh": "schuhe",
            "löffel": "löffel", "mütze": "mützen", "klotz": "klötze", "auto": "autos"}
ZAHLWORT = {2: "zwei", 3: "drei", 4: "vier"}


class Hof3(Hof2):
    VIELE = .4                                      # so oft liegt von einem Ding mehreres da
    MEHRTUN = .4                                     # so oft geht es dann um mehrere
    NIE_MEHR = {"schuh", "banane", "klotz"}         # davon sagt im Üben nie jemand die Mehrzahl
    viel = None
    GRENZE = 4                                      # höchstens so viele auf einmal

    def neue_szene(self, *a, **k):
        super().neue_szene(*a, **k)
        self.viel = None
        if a or k or not hasattr(self, "wohl") or self.r.random() > self.VIELE:
            return
        r = self.r
        n = r.choice(sorted(SPIELZEUG))
        da = [x for x in self.ort if self.dinge[x].name == n]
        frei = [x for x in (self.regal[n, f, g] for f in FARBEN if f != self.gesperrt[n] for g in (True, False)) if x not in da]
        for x in r.sample(frei, max(0, min(len(frei), r.choice((2, 3, 3, 4)) - len(da)))):
            self.ort[x] = [r.randint(-6, 6), 0, r.randint(-6, 6)]
        for x in self.ort:
            if self.dinge[x].name == n:
                self.hoch.discard(x)
                self.klemmt.discard(x)
        self.stelle()

    def mehrere(self, nie=False):
        """{name: alle davon}, wenn es mehrere sind und er an alle herankommt"""
        d = {}
        for x in self.ort:
            if self.dinge[x].name in MEHRZAHL:
                d.setdefault(self.dinge[x].name, []).append(x)
        return {n: ks for n, ks in d.items() if 2 <= len(ks) <= self.GRENZE and not self.hoch & set(ks) and not self.klemmt & set(ks) and (nie is None or (n in self.NIE_MEHR) == nie)}

    def mehrsatzteil(self, name, n, alle):
        return f"{ZAHLWORT[n]} {MEHRZAHL[name]}" if not alle else self.r.choice(["die {}", "die {}", "alle {}"]).format(MEHRZAHL[name])

    def mehrtat(self, nie=False):
        """-> {v, name, n, alle, ks} oder None"""
        r, da = self.r, self.mehrere(nie)
        if not da:
            return None
        name = r.choice(sorted(da))
        v = r.choice(["schüttle", "wirf", *["iss"] * (name in ESSBAR), *["öffne"] * (name in OFFEN)])
        alle = r.random() < .5
        n = len(da[name]) if alle else r.randint(2, len(da[name]))
        return {"v": v, "name": name, "n": n, "alle": alle, "ks": da[name]}

    def mehrsatz(self, m, form="bitte"):
        nenn, ich, _, _, befehl, teil = VERB[m["v"]]
        t, r = self.mehrsatzteil(m["name"], m["n"], m["alle"]), self.r.random()
        if m["v"] == "reiche":
            t = f"{'dir' if form == 'ich' else 'mir'} {t}"
        if form == "ich":
            return " ".join(f"ich {ich} {t} {teil}".split())
        return " ".join((f"{befehl} {t} {teil}" if r < .55 else f"{befehl} bitte {t} {teil}" if r < .75 else f"{'kannst du' if r < .9 else 'du sollst'} {t} {nenn}").split())

    def mehr_richtig(self, m, getan):
        if m["v"] == "reiche":
            getan = [t for t in getan if t[0] != "nimm" and (t[0] != "reiche" or t[2] == self.wer)] + [t for t in getan if t[0] == "reiche" and t[2] != self.wer] * 9
        return len(getan) == m["n"] == len({x for _, x, _ in getan}) and all(v == m["v"] and x in m["ks"] for v, x, _ in getan)

    def _eltern(self, v, tat):
        r = self.r
        if self.viel:
            if v == "schau":
                m, self.viel, self.bitte = self.viel, None, None
                if self.mehr_richtig(m, self.getan):
                    self.sage(r.choice(["gut gemacht", "super", "ja genau"]), "lob")
                else:
                    self.sage("nein", "tadel")
                    ks = [k for k in m["ks"] if k in self.ort or k == self.hand]
                    if len(ks) == len(m["ks"]) and r.random() < self.VORMACHEN:
                        ks = r.sample(ks, m["n"])
                        self.sage(self.mehrsatz(m, "ich"), "bericht", gesehen=[m["v"], ks[0], self.wer if m["v"] == "reiche" else None], viele=ks)
            elif self.uhr > self.SZENE + 30 or len(self.getan) > 24:
                self.viel = self.bitte = None
            return
        if not self.bitte and not self.frage_offen and r.random() < self.MEHRTUN and (m := self.mehrtat()):
            x = r.random()
            if x < .35:                             # zeigen
                ks = m["ks"] if m["alle"] else r.sample(m["ks"], m["n"])
                w = MEHRZAHL[m["name"]]
                self.sage(r.choice(["das sind {}", "da sind {}", "schau mal {}"]).format(f"{ZAHLWORT[len(ks)]} {w}" if r.random() < .5 else w), "zeigen", blick=ks[0], viele=ks)
            elif x < .5:
                ks = r.sample(m["ks"], m["n"])
                self.sage(self.mehrsatz(m, "ich"), "bericht", gesehen=[m["v"], ks[0], None], viele=ks, tut=self.wer) if m["v"] != "reiche" else None
            elif x < .75:                           # mehrere sind da, gemeint ist eins
                self.bitte, self.getan = ((m["v"], r.choice(m["ks"]), self.wer if m["v"] == "reiche" else None), "tu"), []
                self.gebeten += 1
                self.sage(self.bittsatz(self.bitte[0]), "bitte")
            else:
                self.viel, self.bitte, self.getan = m, ((m["v"], m["ks"][0], None), "viel"), []
                self.gebeten += 1
                self.sage(self.mehrsatz(m), "bitte")
            return
        super()._eltern(v, tat)
