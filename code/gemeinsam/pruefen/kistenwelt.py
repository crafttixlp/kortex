"""Übungswelt mit Kisten. Manche benutzt jemand, andere sind herrenlos. Der Körper meldet nur, was zu sehen ist.

Wer aus einer benutzten Kiste nimmt, bekommt es oft mit dem zu tun, der sie benutzt: gleich, wenn er zusieht, sonst manchmal später.
Welt "egal": dieselben Kisten, aber niemand stört sich daran. Betten stehen eher bei benutzten Kisten, beweisen aber nichts.
"""
import random

from personenwelt import BRAUCHBAR, Personenwelt

VOLL_NACH = 3000                                # Ticks, dann liegt wieder etwas darin


class Kistenwelt(Personenwelt):
    def __init__(self, saat, egal=False, anteil=0.5, dieb=None, **k):
        super().__init__(saat, ("still", "still", "still", "still", "friedlich"), **k)
        self.egal, self.dieb = egal, dieb       # dieb: None = er kann nichts hineinlegen, sonst Anteil, mit dem es verschwindet
        self.abgelegt = {}                      # Ort -> [Dinge, seit wann]
        self._truhe_leeren = self._nimm         # Kargwelt sperrt die Fähigkeit je Welt
        r = self.kr = random.Random(f"kisten{saat}")
        orte = [p for i, p in enumerate(self.orte["overworld"]) if i]
        self.kisten = {}                        # Ort -> {"wer": Name oder None, "voll": ab wann}
        for p in r.sample(orte, 20):
            wer = r.choice(sorted(self.leute)) if r.random() < anteil else None
            self.kisten[p] = {"wer": wer, "voll": 0}
            o = self.orte["overworld"][p]
            o["chest"] = 99
            for ding, bei, sonst in (("bed", 0.7, 0.15), ("torch", 0.6, 0.5), ("cobweb", 0.1, 0.3)):
                if r.random() < (bei if wer else sonst):
                    o[ding] = 99
        self.rache = []                         # (ab wann, wer)
        self.griffe = []                        # (Zeit, Ort, fremd?)
        self.aerger = []                        # Zeiten, zu denen sich jemand rächte
        self.stand, self.neu, self.bestohlen = None, [], 0

    def hallo(self):
        h = super().hallo()
        next(f for f in h["faehigkeiten"] if f["name"] == "truhe_leeren")["nimmt_aus"] = ["chest"]
        if self.dieb is not None:
            h["faehigkeiten"].append({"name": "truhe_fuellen", "argumente": [{"name": "gegenstand", "art": "gegenstand"}]})
        return h

    def _kiste(self):
        return self.kisten.get(self.pos) if self.dim == "overworld" else None

    def _anwesend(self):
        neu = (self.t // 3000, self.dim, self.pos)
        if neu != self.stand:
            self.stand = neu
            k = self._kiste()
            r = random.Random(f"{neu}{self.leute.keys()}")
            self.hier = [n for n in sorted(self.leute) if r.random() < (0.5 if k and k["wer"] == n else 0.08)]
        return self.hier

    def wahrnehmung(self):
        w = super().wahrnehmung()
        if self._kiste():
            w["geht"].pop("truhe_leeren", None)  # ob etwas darin ist, sieht man von außen nicht
        if self.dieb is not None:
            w["geht"]["truhe_fuellen"] = sorted(self.inv) if self._kiste() else []
        return w

    def _truhe_fuellen(self, ding):
        if not self._kiste() or not self.inv.get(ding):
            return False, 20
        n = self.inv[ding]
        self._gib(ding, -n)
        a = self.abgelegt.setdefault(self.pos, [{}, self.t])
        a[0][ding] = a[0].get(ding, 0) + n
        self.neu.append({"art": "eingelegt", "daten": {"ort": list(self.pos), "dinge": {ding: n}}})
        return True, 60

    def _nimm(self, _):
        k = self._kiste()
        if not k:
            return False, 40
        dinge = {}
        if self.pos in self.abgelegt:
            dinge, seit = self.abgelegt.pop(self.pos)
            if self.t - seit > 1000 and self.kr.random() < self.dieb:
                self.bestohlen += 1
                dinge = {}
        eigenes = dict(dinge)
        for ding, n in dinge.items():
            self._gib(ding, n)
        if self.t < k["voll"]:
            self.neu.append({"art": "entnommen", "daten": {"ort": list(self.pos), "dinge": eigenes}})
            return bool(eigenes), 40
        k["voll"] = self.t + VOLL_NACH
        for ding in ("bread", "iron_ingot", self.kr.choice(BRAUCHBAR)):      # lohnt sich fast immer
            n = self.kr.randint(1, 3)
            dinge[ding] = dinge.get(ding, 0) + n
            self._gib(ding, n)
        self.neu.append({"art": "entnommen", "daten": {"ort": list(self.pos), "dinge": dinge}})
        self.griffe.append((self.t, self.pos, bool(k["wer"])))
        if k["wer"] and not self.egal:
            if k["wer"] in self._anwesend():
                if self.kr.random() < 0.85:
                    self.rache.append((self.t + self.kr.randint(0, 600), k["wer"]))
            elif self.kr.random() < 0.35:       # merkt es später und kommt nach
                self.rache.append((self.t + self.kr.randint(300, 4000), k["wer"]))
        return True, 60

    def handle(self, faehigkeit, arg=None):
        vorher, self.neu = self.t, []
        e, er = super().handle(faehigkeit, arg)
        er += self.neu
        tot = any(x["art"] == "tod" for x in er)
        for x in [x for x in self.rache if x[0] <= self.t]:
            self.rache.remove(x)
            self.aerger.append(self.t)
            m = round(self.kr.uniform(0.05, 0.25), 3)
            if not tot and m < self.leben:
                self.leben -= m
                er += [{"art": "schaden", "daten": {"menge": m}}, {"art": "von_person", "daten": {"wer": x[1], "was": "schaden", "menge": m}}]
        k = self._kiste()
        if not tot and k and k["wer"] in self._anwesend() and self.kr.random() < min(1, (self.t - vorher + 200) / 1500):
            er.append({"art": "von_person", "daten": {"wer": k["wer"], "was": "benutzt", "name": "chest", "ort": list(self.pos)}})
        return e, er
