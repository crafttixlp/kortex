"""Werkwelt: karge Übungswelt mit dem Weg von Holz bis Eisen wie im echten Spiel.

Werkbank und Ofen muss man hinstellen und in ihrer Nähe sein. Werkzeug nutzt sich ab. Stein liegt selten offen, graben hilft.
Vieles Herstellbare ist nutzlos. Jede sechste Handlung scheitert ohne Grund, wie auf dem echten Server.
"""

from kargwelt import Kargwelt

HALTBAR = {"wooden": 59, "stone": 131, "iron": 250, "diamond": 1561}
ART = "pickaxe", "axe", "shovel", "sword"
BRENNT = "coal", "planks", "log"


class Werkwelt(Kargwelt):
    def __init__(self, saat, braucht=False, pech=1 / 6, werkzeug=False, kram=0, enge=False, **k):
        super().__init__(saat, instinkt=True, hunger=1.5, **k)
        del self._platzieren                                # in der kargen Welt eine Sackgasse, hier nicht
        self.braucht, self.pech, self.gehabt, self.benutzt, self.werkzeug, self.enge = braucht, pech, set(), {}, werkzeug, enge
        for n in ("stone", "coal_ore", "iron_ore"):         # wie im Dschungel: kaum Stein an der Oberfläche
            for i, o in enumerate(self.orte["overworld"].values()):
                if n in o and i % 4:
                    del o[n]
        self.gegner = {**self.gegner, "iron_golem": (1.3, "poppy", 1)}     # Eisen nur aus Erz
        hand, tisch, ofen = None, "crafting_table", "furnace"
        r = self.rezept
        for n in [n for n in r if n.startswith("kram")]:
            del r[n]
        r["planks"], r["stick"] = ({"log": 1}, hand, None, 4), ({"planks": 2}, hand, None, 4)
        r["crafting_table"] = ({"planks": 4}, hand, None, 1)
        r["furnace"] = ({"cobblestone": 8}, tisch, None, 1)
        r["iron_ingot"], r["cooked_beef"] = ({"raw_iron": 1}, ofen, None, 1), ({"beef": 1}, ofen, None, 1)
        for stoff, zutat in (("wooden", "planks"), ("stone", "cobblestone"), ("iron", "iron_ingot"), ("diamond", "diamond")):
            for art, n, stiele in (("pickaxe", 3, 2), ("axe", 3, 2), ("shovel", 1, 2), ("sword", 2, 1)):
                r[f"{stoff}_{art}"] = ({zutat: n, "stick": stiele}, tisch, None, 1)
        r["door"], r["chest"], r["ladder"] = ({"planks": 6}, tisch, None, 3), ({"planks": 8}, tisch, None, 1), ({"stick": 7}, tisch, None, 3)
        r["bowl"], r["bucket"], r["torch"] = ({"planks": 3}, tisch, None, 4), ({"iron_ingot": 3}, tisch, None, 1), ({"coal": 1, "stick": 1}, hand, None, 4)
        for n in ("bread", "bow", "iron_armor"):
            r[n] = (r[n][0], tisch, None, 1)
        for i in range(kram):                               # wie im Spiel: viel Herstellbares, das nichts Neues ermöglicht
            r[f"brettding{i}"] = {"planks": 1 + i % 6}, tisch if i % 3 else hand, None, 1
        self.setzbar = {"crafting_table", "furnace", "chest", "door", "ladder", "torch", "planks", "log", "cobblestone", "dirt"}
        for n in self.setzbar:                              # Hingestelltes lässt sich wieder abbauen
            self.abbau.setdefault(n, ((), n, 1))
        self.abbau["log"] = (), "log", 1
        self.abbau["stone"] = self.abbau["stone"][0], "cobblestone", 1
        self.abbau["coal_ore"] = self.abbau["coal_ore"][0], "coal", 1
        self.abbau["iron_ore"] = self.abbau["iron_ore"][0], "raw_iron", 1
        self.abbau["furnace"] = self.abbau["cobblestone"] = self.abbau["stone"][0], "furnace", 1
        self.abbau["cobblestone"] = self.abbau["stone"][0], "cobblestone", 1

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"] = [f for f in h["faehigkeiten"] if f["name"] != "platzieren"] + [
            {"name": "platzieren", "argumente": [{"name": "gegenstand", "art": "gegenstand"}]}, {"name": "graben", "argumente": []}]
        if self.enge:
            h["faehigkeiten"].append({"name": "wegwerfen", "argumente": [{"name": "gegenstand", "art": "gegenstand"}], "hilft": ["platz"]})
        return h

    def _stapel(self, ding):
        return 1 if ding.rpartition("_")[2] in ART or ding in ("bow", "bucket", "iron_armor") else 64

    def _belegt(self):
        return sum(-(-n // self._stapel(k)) for k, n in self.inv.items())

    def _gib(self, k, n):
        if n > 0 and self.enge:                             # 36 Plätze; was nicht hineinpasst, ist weg
            s, da = self._stapel(k), self.inv.get(k, 0)
            passt = -da % s + s * max(0, 36 - self._belegt())
            if passt < n:
                self.verloren = getattr(self, "verloren", 0) + 1
            n = min(n, passt)
        if n:
            super()._gib(k, n)

    def _entbehrlich(self):
        """Was der Körper zum Wegwerfen anbietet: nur bei höchstens zwei freien Plätzen, das beste Werkzeug je Art nie."""
        if self._belegt() < 34:
            return []
        beste = {}
        for i, stoff in enumerate(HALTBAR):
            for a in ART:
                if f"{stoff}_{a}" in self.inv:
                    beste[a] = f"{stoff}_{a}"
        return [d for d in self.inv if self.inv[d] > 1 or d not in beste.values() and d not in ("bow", "iron_armor")]

    def _wegwerfen(self, ding):
        if ding not in self._entbehrlich():
            return False, 10
        self._gib(ding, -min(self.inv[ding], self._stapel(ding)))
        self.weg = getattr(self, "weg", 0) + 1
        return True, 20

    def _brennstoff(self, zutaten):
        return next((b for b in BRENNT if self.inv.get(b, 0) > zutaten.get(b, 0)), None)

    def _machbar(self, ding):
        zutaten, wo, _, _ = self.rezept[ding]
        return (all(self.inv.get(k, 0) >= n for k, n in zutaten.items()) and (wo not in ("crafting_table", "furnace") or wo in self._hier())
                and (wo != "furnace" or self._brennstoff(zutaten)) and (wo in (None, "crafting_table", "furnace") or wo in self.inv))

    def wahrnehmung(self):
        w = super().wahrnehmung()
        self.gehabt |= self.inv.keys()
        w["geht"].update(essen=[d for d in self.inv if d in self.essbar] if self.hunger <= 0.98 else [], herstellen=[d for d in self.rezept if self._machbar(d)], platzieren=[d for d in self.inv if d in self.setzbar])
        w["bloecke"] = w["bloecke"][:60]
        if self.enge:
            w["geht"]["wegwerfen"] = self._entbehrlich()
        if self.braucht:
            b = w["braucht"] = {"herstellen": {}}
            for d, (zutaten, wo, _, _) in self.rezept.items():
                if self.gehabt & zutaten.keys():
                    hat = dict(zutaten)
                    if wo == "furnace":
                        hat[self._brennstoff(zutaten) or "coal"] = 1
                    elif wo and wo != "crafting_table":
                        hat[wo] = 1
                    b["herstellen"][d] = {"hat": hat, "nahe": [wo] if wo in ("crafting_table", "furnace") else []}
            if self.werkzeug:                               # auch, welches Werkzeug ein Block verlangt: das erste, von dem es schon eine Zutat kennt
                b["abbauen"] = {n: {"hat": {t: 1}, "nahe": []} for n in self._hier() if n in self.abbau and self.abbau[n][0]
                                and (t := next((t for t in self.abbau[n][0] if t in self.inv or t in self.gehabt or t in b["herstellen"]), None))}
        return w

    def handle(self, faehigkeit, arg=None):
        if faehigkeit in ("abbauen", "gehe_zu", "platzieren", "graben", "herstellen") and self.r.random() < self.pech:
            return super().handle("pech_gehabt")
        return super().handle(faehigkeit, arg)

    def _pech_gehabt(self, _):
        return False, 100

    def _platzieren(self, ding):
        if ding not in self.setzbar or ding not in self.inv:
            return False, 20
        self._gib(ding, -1)
        h = self._hier()
        h[ding] = h.get(ding, 0) + 1
        return True, 30

    def _graben(self, _):
        h = self._hier()
        if self.dim != "overworld":
            return False, 40
        h["stone"] = min(60, h.get("stone", 0) + 15)
        for erz, p in (("coal_ore", 0.25), ("iron_ore", 0.15)):
            if self.r.random() < p:
                h[erz] = h.get(erz, 0) + 3
        return True, 600

    def _abbauen(self, block):
        werkzeug = [w for w in self.abbau.get(block, ((),))[0] if w in self.inv]
        ok, dauer = super()._abbauen(block)
        if ok and werkzeug:
            w = werkzeug[0]
            self.benutzt[w] = self.benutzt.get(w, 0) + 1
            if self.benutzt[w] >= HALTBAR[w.partition("_")[0]]:
                self.benutzt[w] = 0
                self._gib(w, -1)
        return ok, dauer

    def _herstellen(self, ding):
        if ding == "nether_portal":
            return super()._herstellen(ding)
        if not self._machbar(ding):
            return False, 10
        zutaten, wo, _, n = self.rezept[ding]
        if wo == "furnace":
            self._gib(self._brennstoff(zutaten), -1)
        for k, v in zutaten.items():
            self._gib(k, -v)
        self._gib(ding, n)
        return True, 240 if wo == "furnace" else 40


