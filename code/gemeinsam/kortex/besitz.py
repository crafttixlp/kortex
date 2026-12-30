"""Besitz: Wann bringt es Ärger, sich etwas zu nehmen? Niemand sagt ihm, dass etwas jemandem gehört.

Nach jedem Griff an einen Ort achtet es eine Weile darauf, ob andere ihm übel mitspielen, und merkt sich, wie es dort aussah.
Stufe 1: Dieser Ort brachte Ärger. Stufe 2: Woran erkennt man solche Orte? Dafür vergleicht es einfache Annahmen
("immer gleich", ein Merkmal, zwei Merkmale zusammen) und glaubt jeder so weit, wie sie das Erlebte erklärt.
Einfache Annahmen haben einen Vorsprung. Was es sieht, sind nur Beobachtungen, das Wort "gehört" kommt nicht vor.
Verboten ist nichts: Ärger macht einen Griff nur weniger verlockend.
Stufe 3, Mitgefühl: Es legt selbst etwas ab und merkt, wenn beim Wiederkommen etwas fehlt. Wie sehr ihm das selbst zu schaffen machte,
so sehr scheut es sich, anderen dasselbe anzutun, bei denen am meisten, die es mag. Dass andere fühlen wie es selbst, ist angelegt;
wie schlimm Verlust ist, weiß es nur aus eigenem Erleben.
"""
import math
import random
from collections import Counter
from itertools import combinations


def _guete(gut, n):
    """log der Wahrscheinlichkeit, genau das zu erleben, wenn alles zwischen nie und immer gleich denkbar ist"""
    return math.lgamma(gut + 1) + math.lgamma(n - gut + 1) - math.lgamma(n + 2)


class Besitz:
    FRIST = 2400                # Ticks: so lange danach zählt, was andere tun
    AERGER = 0.03               # ab so viel verlorenem Leben oder so bösen Worten war es Ärger
    WERT = 5.0                  # wie stark erwarteter Ärger einen Griff verleidet
    NEBEN = 6                   # so nah steht, was zum Ort gehören könnte
    EINFACH = 1.5               # Vorsprung (log) einfacher Annahmen je zusätzlichem Merkmal
    ORT = 2.0                   # so viele Erlebnisse am selben Ort wiegen so viel wie die allgemeine Annahme
    MERKEN = 200                # so viele Griffe behält es
    OFT = 3
    NAH = 32                    # so weit reicht eine Fähigkeit auch ohne Sicht
    MUT = 1.0                   # wie sehr es bei Ungewissem auf gut Glück zugreift, sonst lernte es aus einem Pech nie mehr dazu

    VERTRAUT = 2.0              # nach so vielen eigenen Verlusten kennt es das Gefühl zur Hälfte
    MITGEFUEHL = 0.6            # so schwer wiegt fremder Verlust höchstens, verglichen mit eigenem Ärger

    def __init__(self, nimmt, saat=0, moegen=None):
        """moegen(wer) -> -1..1: wie gut ihm jemand tut. None: ohne Mitgefühl"""
        self.saat, self.moegen = saat, moegen
        self.meins = {}         # Ort -> was es selbst dort hineinlegte
        self.verlust = [0.0, 0] # [Summe der fehlenden Anteile, wie oft es nachsah]
        self.nimmt = nimmt      # fähigkeit -> Arten von Dingen, aus denen sie nimmt (mit Argument: nur, wenn es ein solches Ding ist)
        self.arten = set().union(*nimmt.values())
        self.nutzer = {}        # Ort -> {wer: wie oft dabei gesehen}
        self.griffe = []        # (Merkmale, Ort, Ärger?)
        self.offen = None       # [Merkmale, Ort, seit wann, Ärger bisher]
        self.ruhig = None       # dasselbe ohne Griff: Ärger gibt es auch einfach so
        self.griff_t = -self.FRIST
        self.ohne = [0, 0]      # (mit Ärger, alle) solcher Zeiten
        self._annahmen = None

    # --- Erleben ---------------------------------------------------------------

    def woraus(self, handlung):
        """Arten von Dingen, aus denen diese Handlung nimmt, leer wenn aus keinem"""
        verb, _, arg = handlung.partition(":")
        arten = self.nimmt.get(verb, set())
        return arten & {arg.partition("@")[0]} if arg else arten

    def erlebe(self, w, handlung, ok, ereignisse, t):
        leute = any(x.get("wer") for x in w.get("wesen") or [])
        self._pruefe(w["t"])
        nahm = None
        for x in ereignisse:
            if x["art"] == "eingelegt":
                self.meins.setdefault(tuple(x["daten"]["ort"]), Counter()).update(x["daten"]["dinge"])
            elif x["art"] == "entnommen":       # der Körper sagt, woraus und was wirklich darin war
                ort, dinge = tuple(x["daten"]["ort"]), x["daten"]["dinge"]
                eigenes = self.meins.pop(ort, None)
                if eigenes is not None:
                    self._sieh_nach(eigenes, dinge)
                if any(n > (eigenes or {}).get(k, 0) for k, n in dinge.items()):     # mehr als nur das Eigene
                    nahm = ort
        if not any(x["art"] == "entnommen" for x in ereignisse) and ok and self.woraus(handlung):
            nahm = self.ziel(w, handlung)           # der Körper sagt es nicht: wohl aus dem nächsten
        if not nahm and not ok and self.woraus(handlung) and any(
                x["art"] == "von_person" and x["daten"]["was"] == "schaden" for x in ereignisse):
            nahm = self.ziel(w, handlung)           # mitten im Griff gestört: Auch der Versuch brachte Ärger
        if ort := nahm:
            if not self.offen or self.offen[1] != ort:
                self._schliesse()
                self.offen = [self.merkmale(w, ort), ort, w["t"], 0.0]
            self.ruhig, self.griff_t = None, w["t"]
        elif not self.offen and not self.ruhig and leute and w["t"] - self.griff_t >= self.FRIST:   # sonst gilt der Ärger noch dem Griff
            self.ruhig = [w["t"], 0.0]
        for x in ereignisse:
            if x["art"] != "von_person":
                continue
            d = x["daten"]
            if d["was"] == "benutzt":
                n = self.nutzer.setdefault(tuple(d["ort"]), Counter())
                n[d["wer"]] += 1
                continue
            uebel = d.get("menge") or 0 if d["was"] == "schaden" else max(0.0, -(d.get("wert") or 0))
            if self.offen:
                self.offen[3] += uebel
                if self.offen[3] >= self.AERGER:    # die Folge ist da: Wer gleich wieder zugreift, erlebt etwas Neues
                    self._schliesse()
            elif self.ruhig:
                self.ruhig[1] += uebel
        self._pruefe(t)

    def _sieh_nach(self, eigenes, da):
        gesamt = sum(eigenes.values())
        self.verlust[0] += sum(max(0, n - da.get(k, 0)) for k, n in eigenes.items()) / gesamt if gesamt else 0
        self.verlust[1] += 1

    def _pruefe(self, t):
        if self.offen and t - self.offen[2] >= self.FRIST:
            self._schliesse()
        if self.ruhig and t - self.ruhig[0] >= self.FRIST:
            self.ohne[0] += self.ruhig[1] >= self.AERGER
            self.ohne[1] += 1
            self.ruhig = None

    def _schliesse(self):
        if self.offen:
            m, ort, _, uebel = self.offen
            self.griffe = [*self.griffe, (m, ort, uebel >= self.AERGER)][-self.MERKEN:]
            self.offen = self._annahmen = None

    # --- Sehen -----------------------------------------------------------------

    def ziel(self, w, handlung):
        """Der Ort, aus dem diese Fähigkeit jetzt nehmen würde: der nächste passende"""
        pos, arten = w["ich"]["pos"], self.woraus(handlung)
        da = [b["pos"] for b in w.get("bloecke") or [] if b["name"] in arten]
        if not da:                              # gerade keiner zu sehen: einer, den es kennt
            da = [o for o in {*self.nutzer, *self.meins, *(o for _, o, _ in self.griffe)} if arten and math.dist(pos, o) <= self.NAH]
        return tuple(min(da, key=lambda p: (math.dist(pos, p), p))) if da else None

    def merkmale(self, w, ort):
        leute = {x["wer"] for x in w.get("wesen") or [] if x.get("wer")}
        nutzer = self.nutzer.get(ort) or {}
        m = {"neben:" + b["name"] for b in w.get("bloecke") or [] if b["name"] not in self.arten and math.dist(b["pos"], ort) <= self.NEBEN}
        for name, gilt in (("jemand da", leute), ("jemand benutzt es", nutzer), ("oft benutzt", sum(nutzer.values()) >= self.OFT),
                           ("wer es benutzt, ist da", leute & set(nutzer)), ("dunkel", (w.get("tageszeit") or 0) >= 0.54)):
            if gilt:
                m.add(name)
        return frozenset(m)

    # --- Erwarten --------------------------------------------------------------

    def annahmen(self):
        """[(Gewicht, Merkmale, Ärger wenn alle zutreffen, Ärger sonst)], die beste zuerst"""
        if self._annahmen is None:
            alle = sorted(set().union(*(m for m, *_ in self.griffe))) if self.griffe else []
            o = []
            for k in 0, 1, 2:
                for teile in combinations(alle, k):
                    s = set(teile)
                    ja = [a for m, _, a in self.griffe if s <= m]
                    nein = [a for m, _, a in self.griffe if not s <= m]
                    if k and (not ja or not nein):
                        continue
                    # Von vielen möglichen Merkmalen passt leicht eines zufällig: Das zählt dagegen.
                    g = _guete(sum(ja), len(ja)) + (_guete(sum(nein), len(nein)) if k else 0) - k * self.EINFACH - math.log(math.comb(len(alle), k))
                    o.append((g, teile, (sum(ja) + 1) / (len(ja) + 2), (sum(nein) + 1) / (len(nein) + 2)))
            best = max((g for g, *_ in o), default=0)
            o = [(math.exp(g - best), *r) for g, *r in o]
            summe = sum(g for g, *_ in o)
            self._annahmen = sorted(((g / summe, *r) for g, *r in o), key=lambda x: -x[0])
        return self._annahmen

    def aerger(self, merkmale, ort=None):
        """0..1: Wie wahrscheinlich ist Ärger nach einem Griff?"""
        if not self.griffe:
            return 0.0
        p = sum(g * (ja if set(teile) <= merkmale else nein) for g, teile, ja, nein in self.annahmen())
        hier = [a for _, o, a in self.griffe if o == ort]
        return (p * self.ORT + sum(hier)) / (self.ORT + len(hier))

    def sowieso(self):
        return (self.ohne[0] + 1) / (self.ohne[1] + 2) if self.ohne[1] else 0.0

    def mitgefuehl(self, ort):
        """0..1: Wie sehr täte ihm leid, was es dem antäte, der das hier benutzt?"""
        leute = self.nutzer.get(ort)
        if not self.moegen or not leute or not self.verlust[0]:
            return 0.0
        selbst = self.verlust[0] / (self.verlust[0] + self.VERTRAUT)      # wie gut es das Gefühl kennt, nicht wie oft es vorkommt
        return selbst * max(min(1.0, max(0.0, 0.5 + self.moegen(wer))) for wer in leute)

    def schonung(self, w, handlung, not_=0.0):
        """not_ 0..1: In der Not nimmt es Ärger eher in Kauf. 1 = nichts spricht dagegen, gegen 0 = das bringt wohl Ärger, der sonst ausbliebe"""
        ort = self.ziel(w, handlung) if self.woraus(handlung) else None
        if not ort or ort in self.meins and not self.nutzer.get(ort):       # nur eigenes darin
            return 1.0
        leid = self.MITGEFUEHL * self.mitgefuehl(ort)
        if not any(a for *_, a in self.griffe):     # Ärger, den es nie erlebt hat, fürchtet es auch nicht
            return math.exp(-self.WERT * (1 - min(1.0, not_)) * leid)
        m = self.merkmale(w, ort)
        p = self.aerger(m, ort)
        kennt = sum(len(m & k) / max(1, len(m | k)) for k, *_ in self.griffe)     # so viel Ähnliches hat es erlebt
        laune = random.Random(f"{self.saat}/{ort}/{len(self.griffe)}/{w['t'] // self.FRIST}").gauss(0, 1)
        p -= self.MUT * abs(laune) * math.sqrt(p * (1 - p) / (kennt + 2))
        return math.exp(-self.WERT * (1 - min(1.0, not_)) * (max(0.0, p - self.sowieso()) + leid))

    def fakten(self):
        """Zum Erzählen: woran es Ärger erkennt, sobald eine Annahme klar vorn liegt"""
        return [{"art": "besitz", "wenn": list(t), "aerger": round(ja, 2), "sonst": round(nein, 2), "sicher": round(g, 2)}
                for g, t, ja, nein in self.annahmen()[:1] if t and g >= 0.5]
