"""Tipps: Was ihm jemand geraten hat, probiert er aus und behält es nur, wenn es hilft.

Ein Tipp ist kein Wissen und kein Befehl: Das Weltmodell bleibt unberührt, Pläne und Ziele auch. Er verschiebt nur, was die
Neugier als Nächstes ausprobiert (Gehirn._neugierig), und schweigt bei Hunger und Gefahr. Woher etwas kam, merkt er sich.

Tipp: {"handlung": "abbauen:stone", "rat": "braucht", "braucht": {"hat:wooden_pickaxe": 1}, "nr": kennung}
rat: "lass" (lange ruhen lassen), "spaeter" (kurz ruhen lassen, dann ernsthaft versuchen),
     "braucht" (erst das besorgen, dann versuchen), "probier" (gleich versuchen)
stand: offen -> geholfen, widerlegt oder verfallen (konnte er nie ausprobieren). "lass" bleibt offen, solange es stimmt.
"""
from collections import deque

REIZ = 0.6                  # so sehr reizt ihn ein Tipp (Unbekanntes mit guten Aussichten: bis 1)
SUCHT = 3.0                 # so viel mehr reizt, was ein noch unbekanntes, geratenes Ding einbringen könnte
VERSUCHE = 3                # so oft versucht er es wie geraten, bevor er den Tipp vergisst: Einmal kann Pech sein
RUHE = {"lass": 400, "spaeter": 100}    # so viele Handlungen ruht es; nach jedem neuen Fehlschlag doppelt so lange
RUHE_MAX = 3200
FRIST = 1500                # so lange wartet er auf eine Gelegenheit
HOECHSTENS = 20             # so viele offene Tipps


class Tipps:
    def __init__(self, pruefen=True):
        self.pruefen = pruefen  # aus: glaubt jeden Tipp für immer (nur zum Vergleich)
        self.offen = {}         # handlung -> Tipp
        self.alle = {}          # kennung -> Tipp, auch erledigte: Daran sieht man, was von wem kam
        self.neues = deque(maxlen=50)         # Tipps, deren Stand sich gerade geändert hat, für die Post
        self.nr = 0

    def nimm(self, tipp, nr):
        """Ein neuer Tipp ersetzt den alten zur selben Handlung. -> False, wenn er ihn schon kannte"""
        if tipp["nr"] in self.alle:
            return False
        x = {**tipp, "braucht": dict(tipp.get("braucht") or {}), "seit": nr, "versuche": 0, "stand": "offen"}
        alt = self.offen.pop(x["handlung"], None)
        if alt:
            alt["stand"] = "ersetzt"
        if x["rat"] in RUHE:
            x["pause"] = RUHE[x["rat"]]
            x["bis"] = nr + x["pause"]
        self.offen[x["handlung"]] = self.alle[x["nr"]] = x
        while len(self.offen) > HOECHSTENS:
            self._ende(next(iter(self.offen.values())), "verfallen")
        return True

    def _ende(self, x, stand):
        if self.offen.get(x["handlung"]) is x:
            del self.offen[x["handlung"]]
        x["stand"], x["ende"] = stand, self.nr
        self.neues.append(x)

    def ruht(self, handlung):
        x = self.offen.get(handlung)
        return bool(x) and x["rat"] in RUHE and self.nr < x["bis"]

    def versuche(self):
        """Womit er es jetzt versuchen will -> [(handlung, {fakt: menge})]"""
        return [(h, x["braucht"]) for h, x in self.offen.items() if x["rat"] in ("braucht", "probier") or x["rat"] == "spaeter" and self.nr >= x["bis"]]

    def lerne(self, handlung, vor, ok, tot, nr, gelang_schon, zu=lambda h: False):
        """Nach jeder Handlung. gelang_schon: vor diesem Mal. zu(h): Der Körper sagt, dass es trotz allem nicht geht"""
        self.nr = nr
        x = self.offen.get(handlung)
        da = x and all(vor.get(k, 0) >= n for k, n in x["braucht"].items())
        if x and ok and not tot:
            if x["rat"] == "lass":              # ging doch. Was er vorher schon konnte, widerlegt nichts
                if not gelang_schon and self.pruefen:
                    self._ende(x, "widerlegt")
            elif da and (x["rat"] != "spaeter" or nr >= x["bis"]):
                x["erstmals"] = not gelang_schon
                self._ende(x, "geholfen")
            else:                               # ging auch ohne: Der Tipp war nicht nötig
                self._ende(x, "widerlegt")
        elif x and da and x["rat"] in RUHE:
            if nr >= x["bis"]:                  # nachgeprüft: stimmt noch
                x["pause"] = min(2 * x["pause"], RUHE_MAX)
                x["bis"] = nr + x["pause"]
                x["versuche"] += 1
                if x["rat"] == "spaeter" and x["versuche"] >= VERSUCHE and self.pruefen:
                    self._ende(x, "widerlegt")
        elif x and da:
            self._umsonst(x)
        for x in list(self.offen.values()):
            if not self.pruefen or x["rat"] == "lass":
                continue
            if x["rat"] == "braucht" and zu(x):
                x["zu"] = x.get("zu", 0) + 1
                if x["zu"] >= 3 * VERSUCHE:
                    self._ende(x, "widerlegt")
                    continue
            if nr - x["seit"] > FRIST:
                self._ende(x, "verfallen")

    def _umsonst(self, x):
        x["versuche"] += 1
        if x["versuche"] >= VERSUCHE and self.pruefen:
            self._ende(x, "widerlegt")

    def herkunft(self, handlung):
        """"tipp", wenn es zum ersten Mal mit einem Tipp gelang, sonst "selbst" """
        return "tipp" if any(x["handlung"] == handlung and x.get("erstmals") for x in self.alle.values()) else "selbst"
