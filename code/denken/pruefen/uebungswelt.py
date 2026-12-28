"""Übungswelt: vereinfachtes Minecraft auf Ebene der Fähigkeiten, nur zum Prüfen des Gehirns.

Keine Blöcke, keine Physik: Orte mit Vorkommen, Rezepte, Kämpfe, Hunger, Nacht, drei Dimensionen.
Mengen, Orte und Werkzeugstufen sind je Saat anders. Spricht dieselben Nachrichten wie der echte Körper.

Mit unscharf=True stehen Wesen in Gruppen, mit Abstand und eigenem Leben. Der Kampf hängt dann stufenlos
von eigenem Leben, Zahl, Art, Abstand und Zustand der Gegner ab, nicht nur von der Ausrüstung.
"""
import json
import math
import random
import socketserver

START = dict(overworld=45, nether=12, the_end=1)
HALTBAR = dict(wooden_pickaxe=15, stone_pickaxe=33, iron_pickaxe=62, diamond_pickaxe=390)     # ein Viertel von Minecraft


class Welt:
    def __init__(self, saat, fehlt_melden=False, unscharf=False, regeln=None, verschleiss=False):
        r = self.r = random.Random(f"welt{saat}")
        self.fehlt_melden, self.unscharf = fehlt_melden, unscharf
        self.gruppen = {}
        self.verschleiss, self.abgenutzt = verschleiss, {}
        m = r.randint
        # name: (zutaten, werkzeug im Inventar, muss in der Nähe sein, ausbeute)
        self.rezept = {
            "planks": ({"log": 1}, None, None, 4),
            "stick": ({"planks": 2}, None, None, 4),
            "wooden_pickaxe": ({"planks": m(2, 4), "stick": 2}, None, None, 1),
            "stone_pickaxe": ({"cobblestone": m(2, 4), "stick": 2}, None, None, 1),
            "stone_sword": ({"cobblestone": m(1, 3), "stick": 1}, None, None, 1),
            "furnace": ({"cobblestone": m(5, 9)}, None, None, 1),
            "iron_ingot": ({"raw_iron": 1, "coal": 1}, "furnace", None, 1),
            "iron_pickaxe": ({"iron_ingot": m(2, 4), "stick": 2}, None, None, 1),
            "iron_sword": ({"iron_ingot": m(1, 3), "stick": 1}, None, None, 1),
            "iron_armor": ({"iron_ingot": m(5, 9)}, None, None, 1),
            "flint_and_steel": ({"iron_ingot": 1, "flint": 1}, None, None, 1),
            "bow": ({"string": 3, "stick": 3}, None, None, 1),
            "diamond_pickaxe": ({"diamond": m(2, 4), "stick": 2}, None, None, 1),
            "diamond_sword": ({"diamond": m(1, 3), "stick": 1}, None, None, 1),
            "nether_portal": ({"obsidian": m(4, 8)}, "flint_and_steel", None, 1),
            "ender_eye": ({"blaze_rod": 1, "ender_pearl": 1}, None, None, 2),
            "bread": ({"wheat": 3}, None, None, 1),
            "cooked_beef": ({"beef": 1, "coal": 1}, "furnace", None, 1),
        }
        self.abbau = {  # block: (werkzeuge, beute, menge)
            "log": ((), "log", 2), "dirt": ((), "dirt", 1), "gravel": ((), "flint", 1), "wheat": ((), "wheat", 2),
            "stone": (("wooden_pickaxe", "stone_pickaxe", "iron_pickaxe", "diamond_pickaxe"), "cobblestone", 2),
            "coal_ore": (("wooden_pickaxe", "stone_pickaxe", "iron_pickaxe", "diamond_pickaxe"), "coal", 2),
            "iron_ore": (("stone_pickaxe", "iron_pickaxe", "diamond_pickaxe"), "raw_iron", 2),
            "diamond_ore": (("iron_pickaxe", "diamond_pickaxe"), "diamond", 1),
            "obsidian": (("diamond_pickaxe",), "obsidian", 2),
        }
        self.gegner = {  # art: (stärke, beute, menge)
            "cow": (0, "beef", 2), "villager": (0.05, "bread", 2), "iron_golem": (1.3, "iron_ingot", 4),
            "zombie": (0.35, "rotten_flesh", 1), "spider": (0.35, "string", 2), "enderman": (0.7, "ender_pearl", 1),
            "blaze": (0.7, "blaze_rod", 1), "ender_dragon": (2.4, "dragon_egg", 1),
        }
        self.augen = m(3, 6)
        self.essbar = {"bread": 0.3, "beef": 0.15, "cooked_beef": 0.45, "rotten_flesh": 0.08}
        if regeln is not None:      # Rezeptmengen einer anderen Saat: mehrere Welten mit gleichen Regeln
            vorbild = Welt(regeln)
            self.rezept, self.augen = vorbild.rezept, vorbild.augen
        self.orte = {}
        for dim, n in START.items():
            ps = []
            while len(ps) < n:
                p = (m(-160, 160), 64, m(-160, 160))
                if all(math.dist(p, q) >= 24 for q in ps):
                    ps.append(p)
            self.orte[dim] = {p: self._ort(dim, i) for i, p in enumerate(sorted(ps, key=lambda p: math.dist(p, (0, 64, 0))))}
        o = list(self.orte["overworld"].values())
        for i in r.sample(range(6, len(o)), 2):
            o[i].update({"villager": 5, "iron_golem": 1, "wheat": 12})
        o[r.randrange(30, len(o))]["end_portal_frame"] = 99
        for i in r.sample(range(8, len(o)), 4):
            o[i]["diamond_ore"] = 4
        for i in r.sample(range(8, len(o)), 3):
            o[i]["obsidian"] = 12
        self.dim, self.pos = "overworld", next(iter(self.orte["overworld"]))
        self.start = self.pos
        self.vorrat = {d: {p: {k: v[k] for k in ("cow", "wheat", "log", "villager", "blaze") if k in v}
                           for p, v in ps.items()} for d, ps in self.orte.items()}
        self._schlaf = self._im_bett = False
        self.besucht = {}
        self.inv, self.leben, self.hunger, self.t = {}, 1.0, 1.0, 0
        self.tode, self.erreicht = 0, {}

    def _ort(self, dim, i):
        r = self.r
        if dim == "the_end":
            return {"ender_dragon": 1}
        if dim == "nether":
            return {"blaze": 6} if i and r.random() < 0.35 else {"netherrack": 99, "gravel": 3}
        x = {"dirt": 99}
        for name, p, n in (("log", 0.5, 10), ("stone", 0.5, 30), ("coal_ore", 0.3, 8), ("iron_ore", 0.25, 6),
                           ("gravel", 0.25, 4), ("cow", 0.3, 3)):
            if i == 0 and name == "log" or r.random() < p:
                x[name] = n
        return x

    # --- Nachrichten ---

    def hallo(self):
        def f(name, *a, **k):
            return {"name": name, "argumente": [{"name": a[0], "art": a[1], **k}] if a else []}
        return {"typ": "hallo", "version": "0.2", "welt": "uebungswelt", "sichtweite": 12, "faehigkeiten": [
            f("erkunden"), f("warten"), f("schlafen"), f("angeln"), f("gehe_zu", "ort", "ort"),
            f("abbauen", "block", "block"), f("benutzen", "block", "block"), f("angreifen", "wesen", "wesen"),
            f("essen", "gegenstand", "gegenstand"),
            f("herstellen", "gegenstand", "gegenstand", werte=sorted(self.rezept))]}

    def nacht(self):
        return (self.t % 24000) / 24000 >= 0.54

    def _hier(self):
        return self.orte[self.dim][self.pos]

    def _wesen(self):
        w = {k: n for k, n in self._hier().items() if k in self.gegner}
        if self.nacht() and self.dim == "overworld":
            h = random.Random(f"{self.pos}{self.t // 24000}")
            for art, p in (("zombie", 0.5), ("spider", 0.4), ("enderman", 0.35)):
                if h.random() < p:
                    w[art] = 1
        return w

    def _gruppe(self):
        """Unscharfe Welt: die Wesen am Ort als einzelne Figuren, bleiben etwa zwei Minuten dieselben."""
        zeit, g = self.gruppen.get((self.dim, self.pos), (None, None))
        jetzt = self.t // 2400
        arten = self._wesen()
        if zeit != jetzt:
            h = random.Random(f"{self.pos}{self.dim}{jetzt}")
            g = [{"art": a, "leben": round(h.uniform(0.3, 1), 2), "abstand": h.uniform(1.5, 10), "winkel": h.uniform(0, 6.28)}
                 for a, n in arten.items()
                 for _ in range(1 if a in ("ender_dragon", "iron_golem") else min(n if n > 1 else 4, h.randint(1, 4)))]
        g = [x for x in g if x["art"] in arten]
        self.gruppen[self.dim, self.pos] = (jetzt, g)
        return g

    def _figuren(self):
        x, y, z = self.pos
        if not self.unscharf:
            return [{"id": k, "art": k, "pos": [x, y, z], "leben": 1} for k in self._wesen()]
        return [{"id": f"{f['art']}{i}", "art": f["art"], "leben": f["leben"],
                 "pos": [round(x + f["abstand"] * math.cos(f["winkel"]), 1), y, round(z + f["abstand"] * math.sin(f["winkel"]), 1)]}
                for i, f in enumerate(self._gruppe())]

    def wahrnehmung(self):
        x, y, z = self.pos
        return {"typ": "wahrnehmung", "t": self.t,
                "ich": {"pos": [x, y, z], "leben": round(self.leben, 4), "hunger": round(self.hunger, 4), "dimension": self.dim},
                "inventar": dict(self.inv),
                "bloecke": [{"name": k, "pos": [x, y, z]} for k in self._hier() if k not in self.gegner],
                "wesen": self._figuren(),
                "tageszeit": (self.t % 24000) / 24000}

    # --- Handeln: -> (ergebnis, ereignisse) ---

    def _gib(self, k, n):
        self.inv[k] = self.inv.get(k, 0) + n
        if self.inv[k] <= 0:
            del self.inv[k]
        elif n > 0:
            self.erreicht.setdefault(k, self.t)

    def handle(self, faehigkeit, arg=None):
        self.ereignisse, self.fehlt = [], None
        ok, dauer = getattr(self, "_" + faehigkeit)(arg)
        self._zeit(dauer)
        if self.leben <= 0:
            ok = False
            self.tode += 1
            self.ereignisse.append({"art": "tod", "daten": {}})
            self.inv, self.leben, self.hunger = {}, 1.0, 1.0
            self.abgenutzt = {}
            self.dim, self.pos = "overworld", self.start
        e = {"typ": "ergebnis", "ok": ok, "grund": "" if ok else "ging nicht", "t": self.t}
        if self.fehlt and self.fehlt_melden:
            e["fehlt"] = self.fehlt
        return e, self.ereignisse

    def _schaden(self, s):
        if s > 0:
            self.leben -= s
            self.ereignisse.append({"art": "schaden", "daten": {"menge": s}})

    def _zeit(self, dauer):
        self.t += dauer
        if self.t // 24000 > (self.t - dauer) // 24000:     # über Nacht wächst Lebendiges nach
            for orte, vorrat in ((self.orte[d], self.vorrat[d]) for d in self.orte):
                for p, v in vorrat.items():
                    for k, n in v.items():
                        orte[p][k] = min(n, orte[p].get(k, 0) + 2)
        self.hunger = max(0.0, self.hunger - (400 if self._schlaf else dauer) / 30000)
        self._schlaf = False
        if self.hunger <= 0:
            self._schaden(dauer / 4000)
        elif self.hunger > 0.7:
            self.leben = min(1.0, self.leben + dauer / 3000)
        if self.nacht() and self.dim == "overworld" and not self._im_bett and self.r.random() < dauer / 4000:
            self._schaden(0.3 * self.r.uniform(0.5, 1.3) * self._schutz())
        self._im_bett = False

    def _schutz(self):
        return 0.5 if "iron_armor" in self.inv else 1.0

    def _erkunden(self, _):
        n = sorted((p for p in self.orte[self.dim] if p != self.pos), key=lambda p: math.dist(p, self.pos))[:5]
        if not n:
            return False, 100
        ziel = min(n, key=lambda p: (self.besucht.get((self.dim, p), 0), self.r.random()))
        return True, self._geh(ziel)

    def _geh(self, ziel):
        d = math.dist(ziel, self.pos)
        self.pos = ziel
        self.besucht[self.dim, ziel] = self.besucht.get((self.dim, ziel), 0) + 1
        return int(5 * d) + 1

    def _gehe_zu(self, ort):
        ort = tuple(ort)
        if self.unscharf:           # Wesen stehen neben dem Ort
            ort = min(self.orte[self.dim], key=lambda p: math.dist(p, ort))
        return (True, self._geh(ort)) if ort in self.orte[self.dim] else (False, 40)

    def _warten(self, _):
        return True, 400

    def _schlafen(self, _):
        if not self.nacht():
            return False, 20
        self._im_bett = self.r.random() < 0.8
        self._schlaf = True         # die Nacht wird übersprungen wie in Minecraft
        return True, 24000 - self.t % 24000

    def _angeln(self, _):       # reines Rauschen: jedes Mal etwas anderes Nutzloses
        self._gib(self.r.choice(["bone", "bowl", "leather", "lily_pad", "ink_sac", "tripwire_hook", "stained_junk"]), 1)
        return True, 300

    def _abbauen(self, block):
        if block not in self._hier() or block not in self.abbau:
            return False, 20
        werkzeug, beute, n = self.abbau[block]
        if werkzeug and not any(w in self.inv for w in werkzeug):
            self.fehlt = {werkzeug[0]: 1}
            return False, 80
        self._weg(block)
        self._gib(beute, n)
        if werkzeug and self.verschleiss:
            self._nutze_ab([w for w in werkzeug if w in self.inv][0])
        return True, 60

    def _nutze_ab(self, w):
        """Spitzhacken gehen kaputt, die schwächste passende zuerst (schont die guten)."""
        self.abgenutzt[w] = self.abgenutzt.get(w, 0) + 1
        if self.abgenutzt[w] >= HALTBAR[w]:
            self.abgenutzt[w] = 0
            self._gib(w, -1)

    def _weg(self, k):
        h = self._hier()
        if k in h:
            h[k] -= 1
            if h[k] <= 0:
                del h[k]

    def _herstellen(self, ding):
        zutaten, werkzeug, _, n = self.rezept[ding]
        fehlt = {k: v for k, v in zutaten.items() if self.inv.get(k, 0) < v}
        if werkzeug and werkzeug not in self.inv:
            fehlt[werkzeug] = 1
        if ding == "nether_portal" and self.dim != "overworld":
            return False, 10
        if fehlt:
            self.fehlt = fehlt
            return False, 10
        for k, v in zutaten.items():
            self._gib(k, -v)
        if ding == "nether_portal":
            self._hier()["nether_portal"] = 99
            next(iter(self.orte["nether"].values()))["nether_portal"] = 99
        else:
            self._gib(ding, n)
        return True, 40

    def _benutzen(self, block):
        if block not in self._hier():
            return False, 20
        if block == "nether_portal":
            if self.dim == "overworld":
                self.portal = self.pos
                self.dim, self.pos = "nether", next(iter(self.orte["nether"]))
            else:
                self.dim, self.pos = "overworld", self.portal
            return True, 100
        if block == "end_portal_frame":
            if self.inv.get("ender_eye", 0) < self.augen:
                self.fehlt = {"ender_eye": self.augen}
                return False, 40
            self._gib("ender_eye", -self.augen)
            self.dim, self.pos = "the_end", next(iter(self.orte["the_end"]))
            return True, 100
        return False, 20

    def _angreifen(self, art):
        if art not in self._wesen():
            return False, 20
        staerke, beute, n = self.gegner[art]
        waffe = 3 if "diamond_sword" in self.inv else 2 if "iron_sword" in self.inv else 1 if "stone_sword" in self.inv else 0
        if self.unscharf:
            gruppe = self._gruppe()
            if art not in [f["art"] for f in gruppe]:
                return False, 20
            ziel = min((f for f in gruppe if f["art"] == art), key=lambda f: f["abstand"])
            andere = [f for f in gruppe if f is not ziel and self.gegner[f["art"]][0] >= 0.3
                      and (f["art"] != "iron_golem" or art == "villager")]
            wucht = staerke * ziel["leben"] ** 0.7 + sum(
                self.gegner[f["art"]][0] * f["leben"] ** 0.7 * (0.6 if f["abstand"] < 5 else 0.2) for f in andere)
            p = 1 / (1 + math.exp(-4 * (0.5 + 0.35 * waffe + 0.6 * self.leben - staerke * ziel["leben"] - 0.25 * len(andere))))
        else:
            wucht, ziel = staerke, None
            p = 0.95 if staerke < 0.5 else 0.5 + 0.15 * waffe
        self._schaden(wucht * self.r.uniform(0.7, 1.3) * self._schutz() / (1 + 0.5 * waffe))
        if self.leben <= 0:
            return False, 200
        if art == "ender_dragon" and "bow" not in self.inv:
            p = 0.1
        if self.r.random() > p:
            if ziel:
                ziel["leben"] = round(max(0.15, ziel["leben"] - 0.1 * (1 + waffe)), 2)
            return False, 300
        if ziel:
            self._gruppe().remove(ziel)
        self._weg(art)
        self._gib(beute, n)
        self.ereignisse.append({"art": "besiegt", "daten": {"art": art}})
        self.erreicht.setdefault("besiegt:" + art, self.t)
        return True, 200

    def _essen(self, ding):
        if ding not in self.essbar or ding not in self.inv or self.hunger > 0.98:
            return False, 10
        self._gib(ding, -1)
        self.hunger = min(1.0, self.hunger + self.essbar[ding])
        return True, 32


def server(welt, port=0):
    """Übungswelt als Körper über TCP. Die Welt lebt weiter, wenn das Gehirn neu startet."""
    class Draht(socketserver.StreamRequestHandler):
        def sende(self, m):
            self.wfile.write((json.dumps(m) + "\n").encode())

        def handle(self):
            try:
                self.sende(welt.hallo())
                self.sende(welt.wahrnehmung())
                for zeile in self.rfile:
                    m = json.loads(zeile)
                    if m["typ"] != "aktion":
                        continue
                    e, ereignisse = welt.handle(m["faehigkeit"], next(iter(m["argumente"].values()), None))
                    welt.handlungen = getattr(welt, "handlungen", 0) + 1
                    for x in ereignisse:
                        self.sende({"typ": "ereignis", "t": welt.t, **x})
                    self.sende({**e, "id": m["id"]})
                    self.sende(welt.wahrnehmung())
            except (ConnectionError, BrokenPipeError):
                pass

    class S(socketserver.TCPServer):
        allow_reuse_address = True
    return S(("127.0.0.1", port), Draht)


if __name__ == "__main__":
    import sys
    with server(Welt(int(sys.argv[1]) if len(sys.argv) > 1 else 0), 4711) as s:
        s.serve_forever()
