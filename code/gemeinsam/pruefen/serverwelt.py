"""Übungswelt, so gefährlich wie der echte Server, eingestellt nach `server_profil.py` (Paket 5, Hürde in HUERDEN.md).

Anders als in den übrigen Welten folgen ihm Gegner mit echtem Abstand, mehrere zugleich, nachts mehr, einige schießen. Er heilt nur
satt, und das kostet Hunger. Viele Ziele sind unerreichbar, und zwar dauerhaft dieselben. Verletzt bricht der Körper Handlungen ab.
Zombies und Ertrunkene lassen verfaultes Fleisch fallen: Es stillt Hunger, der Kampf darum ist verletzt meist tödlich.
Alle Zahlen zum Einstellen stehen in WERTE. Blöcke gibt es weiter nicht, nur Orte.
"""
import math
import random

from werkwelt import Werkwelt

# art: tempo (Blöcke je Tick), schaden je Treffer (Anteil des Lebens), Ticks je Treffer, reichweite, zähigkeit (Leben), fernkampf
GEGNER = {"zombie": (0.11, 0.11, 25, 2.5, 1.0, False), "drowned": (0.10, 0.11, 25, 2.5, 1.0, False), "skeleton": (0.10, 0.12, 40, 14, 1.0, True),
          "spider": (0.15, 0.10, 25, 2.5, 0.8, False), "creeper": (0.11, 0.8, 30, 2.5, 1.0, False), "enderman": (0.2, 0.35, 25, 2.5, 2.0, False)}
URSACHE = {"zombie": "zombie", "drowned": "ertrunkener", "skeleton": "skelett", "spider": "spinne", "creeper": "creeper", "enderman": "enderman", "player": "spieler"}
SCHWERT = {"diamond": 0.35, "iron": 0.3, "stone": 0.25, "wooden": 0.2}
FISCHE = "salmon", "tropical_fish", "squid"
KRAM_ESSBAR = {"rotten_flesh": 0.2, "salmon": 0.1, "tropical_fish": 0.05}

WERTE = {
    "kommen": (1 / 5400, 1 / 1600),             # neue Gegnergruppe je Tick, tags und nachts
    "arten_tag": {"zombie": 1.0, "drowned": 3.0, "skeleton": 1.4, "spider": 0.2, "creeper": 0.3, "enderman": 0.3},
    "arten_nacht": {"zombie": 4.5, "drowned": 2.4, "skeleton": 4.5, "spider": 1.6, "creeper": 1.2, "enderman": 0.6},
    "gruppe": 0.36,                              # so oft kommt noch einer dazu
    "greift_an": {"zombie": 0.7, "drowned": 0.75, "skeleton": 0.7, "spider": 0.6, "creeper": 0.5, "enderman": 0.15},
    "hoch": 0.35,                               # so viele Wesen sind nicht zu erreichen (und erreichen ihn nicht, außer mit Pfeilen)
    "trifft": {"zombie": 0.23, "drowned": 0.19, "skeleton": 0.14, "spider": 0.12, "creeper": 0.35, "enderman": 0.4, "player": 0.17},
    "bleibt": 1900,                             # Ticks, bis einer von selbst das Interesse verliert
    "mitspieler": 0.23, "zank": 0.1,           # so oft ist einer da, so oft schlägt er dann zu
    "treffer": 0.5,                             # so oft trifft er selbst
    "erreichbar": {"abbauen": 0.5, "gehe_zu": 0.3, "benutzen": 0.55},
    "wirkt": 0.15,                              # Blöcke, bei denen Benutzen etwas bewirkt
    "pech": {"erkunden": 0.17, "gehe_zu": 0.25, "abbauen": 0.15, "graben": 0.18, "benutzen": 0.15, "platzieren": 0.36, "herstellen": 0.12, "hinaus": 0.28, "fliehen": 0.2},
    "zehrt": 1.6e-4,                            # Hunger je Tick, erst aus der Sättigung
    "wald": 0.16,                                # Anteil der Orte mit Holz, die es behalten
}
WEG = {"erkunden": 0.11, "gehe_zu": 0.09, "fliehen": 0.17, "dorf_suchen": 0.09, "hinaus": 0.03}     # so schnell kommt er dabei von der Stelle


class Serverwelt(Werkwelt):
    def __init__(self, saat, werte=None, bedrohung=False, **k):
        super().__init__(saat, braucht=True, unscharf=True, kram=30, pech=0, **k)
        self.w = {**WERTE, **(werte or {})}
        z = self.z = random.Random(f"server{saat}")
        self.kaputt = -1                        # Abbauen geht hier von Anfang an
        self.saat, self.meldet_bedrohung = saat, bedrohung
        for n in ("_dorf_angreifen", "_dorf_pluendern", "_fliehen", "_truhe_leeren"):
            self.__dict__.pop(n, None)
        self.gegner = {"cow": (0, "beef", 2)}
        self.essbar = {**self.essbar, **KRAM_ESSBAR}
        for p, o in self.orte["overworld"].items():
            o.pop("villager", None), o.pop("iron_golem", None)
            if z.random() < 0.45:
                o["water"] = 99
            if "log" in o and z.random() > self.w["wald"]:
                del o["log"]
        self.t = self.start_t = z.randrange(24000)
        self.saettigung, self.feinde, self.ursache, self.ursachen, self.nr = 0.1, [], None, {}, 0
        self.zaehler, self.block, self.hier = 0, None, []

    # --- was der Körper meldet ---

    def hallo(self):
        h = super().hallo()
        weg = {"angeln", "warten", "dorf_angreifen", "dorf_pluendern", "truhe_leeren", "platzieren", "fliehen"}
        h["faehigkeiten"] = [f for f in h["faehigkeiten"] if f["name"] not in weg] + [
            {"name": "platzieren", "argumente": [{"name": "gegenstand", "art": "gegenstand"}]}, {"name": "truhe_fuellen", "argumente": [{"name": "gegenstand", "art": "gegenstand"}]},
            {"name": "geben", "argumente": [{"name": "person", "art": "person"}]},
            *({"name": n, "argumente": []} for n in ("fliehen", "hinaus", "truhe_leeren", "dorf_suchen", "dorf_pluendern", "dorf_angreifen"))]
        if self.meldet_bedrohung:
            for f in h["faehigkeiten"]:
                if f["name"] in ("fliehen", "angreifen"):
                    f["hilft"] = ["bedrohung"]
        return h

    def _fest(self, was, anteil):
        """Dauerhafte Eigenschaft dieses Ortes: dieselbe Frage hat hier immer dieselbe Antwort."""
        return random.Random(f"{self.saat}{self.dim}{self.pos}{was}").random() < anteil

    def _lage(self, block):
        r = random.Random(f"{self.saat}{self.pos}{block}")
        return [self.pos[0] + r.randint(-8, 8), self.pos[1] + r.randint(-3, 6), self.pos[2] + r.randint(-8, 8)]

    def _wesen(self):                           # nur die Kühe stehen fest am Ort, alles andere bewegt sich
        return {"cow": self._hier()["cow"]} if "cow" in self._hier() else {}

    def _leute(self):
        b = self.t // 2000
        if b != self.block:
            self.block, da = b, self.z.random() < self.w["mitspieler"]
            self.hier = [{"art": "player", "wer": f"P{self.z.randint(1, 4)}", "ab": self.z.uniform(3, 15), "leben": 1.0, "boese": self.z.random() < self.w["zank"],
                          "hoch": self.z.random() < self.w["hoch"] / 2, "id": f"s{b}", "winkel": self.z.uniform(0, 6.28)}] if da else []
        return self.hier

    def _tiere(self):
        if "water" not in self._hier():
            return []
        r = random.Random(f"{self.saat}{self.pos}{self.t // 1500}")
        return [{"art": a, "ab": r.uniform(3, 14), "leben": 1.0, "hoch": True, "boese": False, "id": f"{a}{self.t // 1500}", "winkel": r.uniform(0, 6.28)} for a in FISCHE if r.random() < 0.35]

    def wahrnehmung(self):
        w = super().wahrnehmung()
        w["bloecke"] = [{"name": b["name"], "pos": self._lage(b["name"])} for b in w["bloecke"] if b["name"] != "dirt"]
        x, y, z = self.pos
        w["wesen"] += [{"id": f["id"], "art": f["art"], **({"wer": f["wer"]} if "wer" in f else {}), **({"feind": True} if f["art"] in GEGNER else {}), "leben": round(max(0.05, f["leben"]), 2),
                        "pos": [round(x + f["ab"] * math.cos(f["winkel"]), 1), y + (4 if f["hoch"] else 0), round(z + f["ab"] * math.sin(f["winkel"]), 1)]}
                       for f in sorted(self.feinde + self._leute() + self._tiere(), key=lambda f: f["ab"])]
        w["ich"]["bewaffnet"] = any(d.endswith(("_sword", "_axe")) for d in self.inv)
        arten, bl = sorted({v["art"] for v in w["wesen"]}), [b["name"] for b in w["bloecke"]]
        truhe = "chest" in self._hier()
        w["geht"].update(angreifen=arten, benutzen=bl, fliehen=[None] if self.feinde else [], ausruesten=[d for d in self.inv if d.rpartition("_")[2] in ("sword", "pickaxe", "axe", "shovel")],
                         truhe_fuellen=sorted(self.inv) if truhe else [], dorf_pluendern=[], dorf_angreifen=[], essen=[d for d in self.inv if d in self.essbar] if self.hunger < 1 else [],
                         hinaus=[None] if self._fest("tief", 0.35) else [], **({} if truhe else {"truhe_leeren": []}))
        if self._fest("ungrabbar", 0.41):
            w["geht"]["graben"] = []
        return w

    # --- Handeln ---

    def handle(self, faehigkeit, arg=None):
        self.ereignisse, self.fehlt, self.grund, self.modus, self.ziel, self.gewonnen = [], None, "", faehigkeit, None, False
        self.getroffen = self.unterbrochen = False
        if self.z.random() < self.w["pech"].get(faehigkeit, 0):
            ok, dauer, self.grund = False, self.z.randint(60, 260) if faehigkeit in WEG else self.z.randint(5, 160), "haengt_fest"
        else:
            ok, dauer = getattr(self, "_" + faehigkeit)(arg)
        lief = self._erlebe_zeit(dauer)
        if self.leben <= 0:
            ok, self.grund = False, "tod"
            self.tode += 1
            self.ursachen[self.nr] = self.ursache or "sonst"
            self.ereignisse.append({"art": "tod", "daten": {}})
            self.inv, self.leben, self.hunger, self.saettigung, self.feinde = {}, 1.0, 1.0, 0.1, []
            self.dim, self.pos, self.hier = "overworld", self.start, []
        elif self.gewonnen:
            ok = True
        elif lief < dauer:
            ok, self.grund = False, "abgebrochen"
        self.nr += 1
        return {"typ": "ergebnis", "ok": bool(ok), "grund": "" if ok else self.grund or "ging nicht", "t": self.t}, self.ereignisse

    def _erkunden(self, _):
        ok, _ = super()._erkunden(None)
        return ok, self.z.randint(150, 420)

    def _gehe_zu(self, ort):
        ziel = min(self.orte[self.dim], key=lambda p: math.dist(p, ort))
        fern = math.dist(ziel, self.pos)
        if random.Random(f"{self.saat}{ziel}{[round(v / 4) for v in ort]}").random() > self.w["erreichbar"]["gehe_zu"]:
            self.grund = "kein_weg"
            return False, self.z.randint(15, 90)
        self._geh(ziel)
        return True, int(min(1200, 40 + 7 * fern))

    def _benutzen(self, block):
        if block not in self._hier():
            return False, 20
        if not self._fest("nah" + block, self.w["erreichbar"]["benutzen"]):
            self.grund = "kein_weg"
            return False, 45
        self.grund = "keine_wirkung"
        return self._fest("wirkt" + block, self.w["wirkt"]), 45

    def _abbauen(self, block):
        if block in self._hier() and not self._fest("nah" + block, self.w["erreichbar"]["abbauen"]):
            self.grund = "nicht_erreichbar"
            return False, 110
        ok, _ = super()._abbauen(block)
        return ok, 200 if ok else 60

    def _graben(self, _):
        if self.dim != "overworld":
            return False, 40
        hacke = next((d for d in self.inv if d.endswith("pickaxe")), None)
        self._gib("dirt", self.z.randint(1, 3))
        if self.z.random() < 0.25:
            self._gib(self.z.choice(("gravel", "sand", "coarse_dirt")), 1)
        h = self._hier()
        if self.z.random() < 0.35:
            h["stone"] = min(60, h.get("stone", 0) + 8)
            if hacke:
                self._gib("cobblestone", self.z.randint(1, 4))
        for erz, p in (("coal_ore", 0.08), ("iron_ore", 0.04)):
            if self.z.random() < p:
                h[erz] = h.get(erz, 0) + 3
        return True, self.z.choice((40, 50, 60, 400))

    def _hinaus(self, _):
        return True, self.z.choice((30, 40, 300))

    def _platzieren(self, ding):
        ok, _ = super()._platzieren(ding)
        return ok, 10

    def _herstellen(self, ding):
        ok, _ = super()._herstellen(ding)
        return ok, 240 if ok and (self.rezept[ding][1] == "furnace") else 55

    def _truhe_fuellen(self, ding):
        if "chest" not in self._hier() or ding not in self.inv:
            return False, 5
        self._gib(ding, -self.inv[ding])
        return True, 100

    def _truhe_leeren(self, _):
        return False, 60

    def _geben(self, a):
        return False, 170

    def _dorf_suchen(self, _):
        self._erkunden(None)
        self.grund = "kein_dorf_gefunden"
        return False, 1400

    def _fliehen(self, _):
        return bool(self.feinde), self.z.randint(100, 220) if self.feinde else 10

    def _angreifen(self, art):
        if art == "cow":
            return super()._angreifen(art) if art in self._hier() else (False, 20)
        da = [f for f in self.feinde + self._leute() + self._tiere() if f["art"] == art]
        if not da:
            self.grund = "ziel_verloren"
            return False, 20
        self.ziel = min(da, key=lambda f: f["ab"])
        self.grund = "nicht_erreichbar"
        if art in FISCHE:
            gut = self.z.random() < 0.15
            if gut and art != "squid":
                self._gib(art, 1)
            return gut, 300
        if self.ziel["hoch"]:
            return False, 300
        self.ziel["boese"] = True
        return False, 700                       # endet früher, wenn einer gewinnt

    # --- Zeit und Gegner ---

    def _schwert(self):
        return next((s for n, s in SCHWERT.items() if f"{n}_sword" in self.inv), next((0.15 for d in self.inv if d.endswith("_axe")), 0.05))

    def _erlebe_zeit(self, dauer):
        """-> so lange dauerte es wirklich. Kürzer, wenn er das Ziel besiegt (dann gilt es als gelungen) oder das Leben knapp wird."""
        lief, vorher = 0, self.leben
        while lief < dauer:
            dt = min(20, dauer - lief)
            lief += dt
            self._zeit(dt)
            self._kommen(dt)
            for f in self.feinde + self.hier:
                self._folgt(f, dt)
            if self.leben <= 0:
                break
            if self.ziel and self.ziel["art"] not in FISCHE and not self.ziel["hoch"]:
                sieg = self._kaempft(dt)
                if sieg:
                    self.ziel = None
                    self.gewonnen = True
                    break
            if self.meldet_bedrohung and self.getroffen and self.modus not in ("fliehen", "angreifen"):
                self.unterbrochen = True        # wie steuerung.py: angegriffen, gleich neu entscheiden
                return lief if lief < dauer else dauer - 1
            if self.leben < 0.3 <= vorher:
                return lief if lief < dauer else dauer - 1
        self.feinde = [f for f in self.feinde if f["ab"] <= 24]
        return dauer if self.leben > 0 and lief < dauer else lief

    def _kaempft(self, dt):
        f = self.ziel
        if f not in self.feinde and f not in self.hier:
            return False
        if f["ab"] > 3:
            f["ab"] -= 0.12 * dt
        elif self.z.random() < self.w["treffer"] * dt / 15:
            f["leben"] -= self._schwert() / GEGNER.get(f["art"], (0, 0, 0, 0, 1.0))[4]
            f["ab"] += self.z.uniform(0, 1.5)
            if f["leben"] <= 0:
                (self.feinde if f in self.feinde else self.hier).remove(f)
                if f["art"] in ("zombie", "drowned") and self.z.random() < 0.7:
                    self._gib("rotten_flesh", self.z.randint(1, 2))
                elif f["art"] == "skeleton":
                    self._gib("arrow", 1)
                elif f["art"] == "spider":
                    self._gib("string", 1)
                self.ereignisse.append({"art": "besiegt", "daten": {"art": f["art"]}})
                self.erreicht.setdefault("besiegt:" + f["art"], self.t)
                return True
        return False

    def _folgt(self, f, dt):
        if not f["boese"] or self.leben <= 0:
            if f["art"] != "player":
                f["ab"] += self.z.uniform(-1, 1) * dt / 20 + WEG.get(self.modus, 0) * dt * 0.4
            return
        tempo, schaden, takt, weite, _, fern = GEGNER.get(f["art"], (0.12, 0.1, 20, 3, 1, False))
        if f is not self.ziel:
            f["ab"] = max(1.5 if not fern else 5.0, f["ab"] + dt * (WEG.get(self.modus, 0) * (self.grund != "haengt_fest") - (0 if f["hoch"] else tempo)))
        if f["hoch"] and not fern or f["ab"] > weite:
            return
        if self.z.random() < self.w["trifft"][f["art"]] * dt / takt:
            if f["art"] == "player":
                schaden = self.z.choice((0.05, 0.05, 0.2))
            self.ursache, self.getroffen = URSACHE[f["art"]], True
            self._schaden(round(schaden * self.z.uniform(0.7, 1.3) * self._schutz(), 3))
            if f["art"] == "creeper":
                self.feinde.remove(f)

    def _kommen(self, dt):
        if self.dim != "overworld":
            return
        nacht = self.nacht()
        self.feinde = [f for f in self.feinde if self.z.random() > dt / self.w["bleibt"] * (1 if nacht or f["art"] in ("drowned", "creeper", "spider") else 2)]
        if len(self.feinde) < 7 and self.z.random() < self.w["kommen"][nacht] * dt:
            arten = dict(self.w["arten_nacht" if nacht else "arten_tag"])
            arten["drowned"] *= 2 if "water" in self._hier() else 0.2
            while True:
                a = self.z.choices(list(arten), list(arten.values()))[0]
                self.zaehler += 1
                self.feinde.append({"id": self.zaehler, "art": a, "ab": self.z.uniform(6, 18), "leben": 1.0, "boese": self.z.random() < self.w["greift_an"][a],
                                    "hoch": self.z.random() < self.w["hoch"], "winkel": self.z.uniform(0, 6.28)})
                if self.z.random() > self.w["gruppe"]:
                    break

    def _zeit(self, dauer):
        self.t += dauer
        if self.t // 24000 > (self.t - dauer) // 24000:
            for p, v in self.vorrat["overworld"].items():
                for k, n in v.items():
                    if k == "cow" or k == "wheat":
                        self.orte["overworld"][p][k] = min(n, self.orte["overworld"][p].get(k, 0) + 1)
        self._zehrt(dauer * self.w["zehrt"])
        if self.hunger >= 0.9 and self.leben < 1:           # satt heilt er, das kostet Hunger wie im Spiel
            h = min(1 - self.leben, dauer * 0.05 / 80)
            self.leben += h
            self._zehrt(h * 2)
        elif self.hunger <= 0 and self.leben > 0.5:         # Verhungern tötet nicht, wie auf dem Server bleibt das halbe Leben
            self.leben = max(0.5, self.leben - dauer * 0.05 / 80)

    def _zehrt(self, n):
        aus = min(n, self.saettigung)
        self.saettigung -= aus
        self.hunger = max(0.0, self.hunger - n + aus)

    def _essen(self, ding):
        if ding not in self.essbar or ding not in self.inv or self.hunger >= 1:
            return False, 10
        self._gib(ding, -1)
        self.hunger = min(1.0, self.hunger + self.essbar[ding])
        self.saettigung = min(self.hunger, self.saettigung + 0.5 * self.essbar[ding])
        return True, 35

    def _schlafen(self, _):
        return False, 20
