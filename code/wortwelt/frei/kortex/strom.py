"""Gedankenstrom: Kortex denkt immer weiter, auch während er etwas tut und wenn nichts passiert.

Ein Gedanke folgt aus dem vorigen (Faden) und aus dem, was gerade geschah. Wichtiges unterbricht den Faden,
danach nimmt er ihn wieder auf. Was oft gedacht wurde, wird schwächer und erholt sich mit der Zeit.

Ein Faden über ein Rätsel ("Warum klappt das nicht?"):
  frage -> erinnerung an etwas Ähnliches, das klappte -> vermutung, was fehlt -> vorhaben
Vermutungen sind kein Wissen: Das Weltmodell bleibt unberührt. Sie dürfen nur mitreden, was die Neugier als Nächstes
ausprobiert (siehe Gehirn._neugierig). Erst der echte Versuch bestätigt oder widerlegt sie.

Ähnlich heißt: gleiche Fähigkeit und gemeinsame Namensteile. Namen von Dingen kennt der Strom nicht, nur ihre Bauart.
"""
import random
from collections import deque

from .weltmodell import ursachen

JE_ERLEBNIS = 3             # so viele Gedanken laufen neben jeder Handlung mit
ERHOLUNG = 0.98             # so schnell verblasst, dass etwas gerade erst gedacht wurde
GENUG = (9,)                # so viel will er von etwas Neuem haben, um damit zu probieren
AUSDAUER = 60               # so viele Handlungen verfolgt er einen Einfall, dann lässt er ihn los
NOCHMAL_AUCH = True         # auch dann noch alles nochmal probieren, wenn er schon bauen kann
LERNT_EINSICHT = False      # Einsichten nur auf Probe. Gemessen ohne Nutzen, daher aus
PROBE = 100                 # so viele Handlungen gilt die erste Einsicht, nach jeder Bestätigung doppelt so lange
LERNT_ART = False           # folgt Gedankenarten mehr, die geholfen haben. Gemessen mehr Tode, daher aus
VERGESSEN = 0.98            # alte Treffer zählen je Versuch etwas weniger
VORAB = 20                  # so viele Versuche wiegt die Annahme, dass Gedanken nicht besser sind als blindes Probieren
NOCHMAL = 3                 # so viele neue Dinge, bis er etwas nie Gelungenes ganz von vorn probiert
DAZU = 2                    # so viele andere Dinge nimmt er dazu
MEHR_DAVON = 0              # so viele Ideen werden auch mit größeren Mengen vermutet
VIEL = 10                   # mehr als das vermutet er nicht
HOECHSTENS = 3              # Vermutungen je Rätsel, danach lässt er es ruhen, bis er Neues kennt


def teile(name):
    return name.split("_")


def _arg(handlung):
    return handlung.partition(":")[2]


class Gedankenstrom:
    def __init__(self, saat, zufaellig=False, stur=False):
        self.stur = stur                # Vergleich: probiert nur alles nochmal, wenn er Neues hat
        self.saat, self.zufaellig = saat, zufaellig     # zufaellig: Vergleich, rät statt nachzudenken
        self.n = 0                      # Gedanken insgesamt
        self.spur = deque(maxlen=60)    # die letzten Gedanken, zum Mitlesen
        self.faden, self.wartend = [], []       # Rest des jetzigen Fadens, unterbrochene Fäden
        self.muede = {}                 # worüber -> (Stärke, wann)
        self.vermutung = {}             # handlung -> {fakt: menge}
        self.verworfen = {}             # handlung -> [frozenset(fakten)]
        self.spaeter, self.spaeter_mehr = [], []        # Einfälle, die noch warten; solche mit größerer Menge
        self.dabei = set()              # was er beim letzten Rundum-Probieren schon hatte
        self.vorrat = None              # läuft gerade ein Einfall: welches Ding, wie viel, was noch zu probieren ist
        self.aussichtslos = {}          # Handlung -> bis wann er sie nach einer Einsicht nur noch selten versucht
        self.probe, self.irrtum = {}, {}        # je Fähigkeit: wie lange Einsichten gelten; wie oft sie falsch waren
        self.quelle = {}                # Handlung -> Art des Gedankens, aus dem die Vermutung kam
        self.nutzen = {}                # Gedankenart -> [Versuche, erste Erfolge]
        self.stand = {}                 # handlung -> wie viele Dinge er kannte, als ihm nichts mehr einfiel
        self.ding = {}                  # Dinge, die er schon hatte -> Gedanke, bei dem er sie zuerst sah
        self.zuletzt = set()            # Namensteile des letzten Gedankens
        self.bestaetigt = self.widerlegt = 0
        self.tut = None                 # was er zuletzt getan hat

    # --- Anstöße von außen --------------------------------------------------------

    def erlebt(self, g, handlung, vor, ok, tot, verlust):
        """Eine Handlung ist zu Ende."""
        self.tut = handlung
        if self.vorrat and g.nr > self.vorrat["bis"]:       # dauert zu lange: loslassen
            for h in self.vorrat["offen"]:
                if self.vermutung.get(h) is self.vorrat["v"]:
                    del self.vermutung[h]
            self._naechster_einfall()
        for k in g.lage:
            if k.startswith("hat:") and k not in self.ding:
                self.ding[k] = self.n
                self._unterbrich([{"art": "einfall", "ding": k}])
        v = self.vermutung.get(handlung)
        self._lerne_nutzen(g, handlung, ok, v is not None and all(vor.get(k, 0) >= n for k, n in v.items()))
        self._pruefe_einsicht(g, handlung, ok)
        if v and ok:
            del self.vermutung[handlung]
            self.bestaetigt += 1
            self._unterbrich([{"art": "bestaetigt", "handlung": handlung, "braucht": v}])
            self._probiert(handlung)
        elif v and not tot and all(vor.get(k, 0) >= n for k, n in v.items()):
            del self.vermutung[handlung]
            self.widerlegt += 1
            self.verworfen.setdefault(handlung, []).append(frozenset(v))
            if not self._probiert(handlung):
                self._unterbrich([{"art": "widerlegt", "handlung": handlung, "braucht": v}, *self._raetsel(handlung)])
        if tot or verlust >= 0.3:
            self._unterbrich([{"art": "schreck", "handlung": handlung, "tod": tot}])

    def _lerne_nutzen(self, g, handlung, ok, bedacht):
        """Zählt je Gedankenart, wie oft etwas nie Gelungenes dadurch zum ersten Mal gelang. "blind" ist der Vergleich."""
        w = g.modell.wissen.get(handlung)
        if w is None or len(w.gut) > (1 if ok else 0):
            return
        n = self.nutzen.setdefault(self.quelle.get(handlung, "vermutung") if bedacht else "blind", [0.0, 0.0])
        n[0], n[1] = n[0] * VERGESSEN + 1, n[1] * VERGESSEN + bool(ok)

    def lohn(self, handlung):
        """Um wie viel besser war diese Art Gedanke bisher als blindes Probieren? 1 = gleich gut"""
        if not LERNT_ART:
            return 1
        bv, bt = self.nutzen.get("blind", (0, 0))
        blind = (bt + 1) / (bv + 20)
        v, t = self.nutzen.get(self.quelle.get(handlung, "vermutung"), (0, 0))
        return min(3, max(0.2, (t + VORAB * blind) / (v + VORAB) / blind))

    def _pruefe_einsicht(self, g, handlung, ok):
        if handlung not in self.aussichtslos:
            return
        verb = handlung.partition(":")[0]
        if ok:                                  # geirrt: Dann stimmt wohl auch das Übrige zu dieser Fähigkeit nicht
            del self.aussichtslos[handlung]
            if LERNT_EINSICHT:
                self.irrtum[verb] = self.irrtum.get(verb, 0) + 1
                self.probe[verb] = PROBE
                self.aussichtslos = {h: b for h, b in self.aussichtslos.items() if h.partition(":")[0] != verb}
        elif LERNT_EINSICHT and g.nr >= self.aussichtslos[handlung]:     # nachgeprüft und bestätigt
            self.probe[verb] = 2 * self.probe.get(verb, PROBE)
            self.aussichtslos[handlung] = g.nr + self.probe[verb]

    def ruht(self, handlung, jetzt):
        return self.aussichtslos.get(handlung, 0) > jetzt

    def _probiert(self, handlung):
        """Gehörte der Versuch zu einem Einfall? Ist alles durchprobiert, fragt er sich, ob es nur zu wenig war."""
        r = self.vorrat
        if not r or handlung not in r["offen"]:
            return False
        r["offen"].discard(handlung)
        if not r["offen"]:
            self._naechster_einfall()
        return True

    def _naechster_einfall(self):
        r, self.vorrat = self.vorrat, None
        if r:
            mehr = [m for m in GENUG if m > r["menge"] > 1]
            if self.spaeter:
                self._unterbrich([{"art": "einfall", "ding": self.spaeter.pop(), "menge": GENUG[0]}])
                if mehr:
                    self.spaeter_mehr = (self.spaeter_mehr + [(r["ding"], mehr[0])])[-6:]
            elif self.spaeter_mehr or mehr:
                self.spaeter_mehr = self.spaeter_mehr + ([(r["ding"], mehr[0])] if mehr else [])
                d, m = self.spaeter_mehr.pop()
                self._unterbrich([{"art": "einfall", "ding": d, "menge": m}])

    def _unterbrich(self, faden):
        if self.faden:
            self.wartend = (self.wartend + [self.faden])[-3:]
        self.faden = list(faden)

    @staticmethod
    def _raetsel(h):
        return [{"art": "wieso", "handlung": h}, {"art": "erinnerung", "handlung": h}, {"art": "vermutung", "handlung": h}]

    # --- Denken -------------------------------------------------------------------

    def denke(self, g):
        """Ein Gedanke weiter. -> der Gedanke"""
        self.n += 1
        zufall = random.Random(f"strom{self.saat}/{self.n}")
        while True:
            if not self.faden and self.wartend:
                self.faden = self.wartend.pop()
            if not self.faden:
                self.faden = self._neuer_faden(g, zufall)
            x = self.faden.pop(0)
            x = getattr(self, "_" + x["art"], lambda g, x, z: x)(g, x, zufall)
            if x:
                break
            self.faden = []
        self.zuletzt = set(teile(_arg(x.get("handlung") or x.get("ding") or "")))
        self.spur.append(x)
        return x

    def _kennt(self, g):
        return len(self.ding) + len(g.bekannt["block"]) + len(g.bekannt["wesen"])

    def _frische(self, worueber):
        s, n = self.muede.get(worueber, (0, 0))
        return 1 / (1 + s * ERHOLUNG ** (self.n - n))

    def _ermuede(self, worueber):
        s, n = self.muede.get(worueber, (0, 0))
        self.muede[worueber] = (s * ERHOLUNG ** (self.n - n) + 1, self.n)

    def _neuer_faden(self, g, zufall):
        """Abschweifen: Was ist wichtig, frisch und liegt nahe am letzten Gedanken?"""
        liste = [(0.05 * self._frische("jetzt"), "jetzt", [{"art": "jetzt"}])]
        for h, w in () if self.stur else g.modell.wissen.items():
            if w.gut or not w.arg or h in self.vermutung or h in self.aussichtslos or self.stand.get(h) == self._kennt(g):
                continue
            if not self.zufaellig and h not in self.aussichtslos and self._sieht_aussichtslos_aus(g, h, w):
                liste.append((self._frische("einsicht"), "einsicht", [{"art": "einsicht", "handlung": h}]))
                continue
            versucht, gelungen = g.neugier.verben.get(h.partition(":")[0], ((), ()))
            aussicht = (len(gelungen) + 1) / (len(versucht) + 1)          # Rätsel, die sich lösen lassen könnten
            nah = 2 if self.zuletzt & set(teile(w.arg)) else 1
            liste.append((aussicht * nah * self._frische(h), h, self._raetsel(h)))
        _, worueber, faden = max(((s * zufall.uniform(0.7, 1), k, f) for s, k, f in liste), key=lambda x: (x[0], x[1]))
        self._ermuede(worueber)
        return faden

    def _jetzt(self, g, x, zufall):
        return {"art": "jetzt", "handlung": self.tut}

    def _einfall(self, g, x, zufall):
        """Etwas Neues in der Hand: Wozu ist das gut? Vielleicht lässt sich daraus etwas machen, wenn genug da ist."""
        ding, menge = x["ding"], x.get("menge", GENUG[0])
        if self.stur or not self._macht(g):
            return self._nochmal(g, x)
        if NOCHMAL_AUCH and "menge" not in x and not self.vorrat:
            y = self._nochmal(g, x)
            if y.get("nochmal"):                # danach geht er dem einzelnen Ding nach
                self.spaeter = [d for d in self.spaeter if d != x["ding"]] + [x["ding"]]
                return y
        offen = [h for h in self._baubar(g) if not self.ruht(h, g.nr)]
        name = ding.partition(":")[2]
        # Stoff für etwas: Der Name des Materials steckt im Ding und vorn im Gesuchten
        stoff = any(t in name for h in offen for t in teile(_arg(h))[:-1] or teile(_arg(h)))
        rezept = next((w for w in g.modell.wissen.values() if w.gut and ding in w.folgen and w.verbraucht - {ding}), None)
        fertig = rezept and rezept.folgen[ding][1] <= 1 and (
            max(rezept.voraus.values(), default=1) > 1 or any(teile(_arg(h))[-1] == teile(name)[-1] for h in offen))
        if fertig:                              # aufwendig gebaut oder so etwas wie das Gesuchte: wohl ein Werkzeug, eines reicht
            menge = 1
        passt = rezept or stoff or self.zufaellig
        if not offen or not passt:              # nichts, wobei es helfen könnte
            return {**x, "wozu": []}
        if self.vorrat and "menge" not in x:    # erst zu Ende probieren, was er gerade vorhat
            self.spaeter = [d for d in self.spaeter if d != ding] + [ding]
            return {**x, "wozu": [], "spaeter": True}
        brauchte = {}                           # was beim Bauen bisher oft dazugehörte
        for h, w in g.modell.wissen.items():
            if w.gut and h.partition(":")[0] in {o.partition(":")[0] for o in offen}:
                for k in w.voraus:
                    if k.startswith("hat:") and k != ding:
                        brauchte[k] = brauchte.get(k, 0) + 1
        dazu = sorted(brauchte, key=lambda k: (-brauchte[k], -self.ding.get(k, 0), k))[:DAZU]
        if self.zufaellig:
            alle = [k for k in self.ding if k != ding]
            dazu = zufall.sample(alle, min(DAZU, len(alle)))
            ding = zufall.choice(list(self.ding))
        v = {ding: menge, **{k: GENUG[0] for k in dazu if k != ding}}
        for h in offen:
            self.vermutung[h] = v
            self.quelle[h] = "einfall"
        self.vorrat = {"ding": x["ding"], "menge": menge, "offen": set(offen), "v": v, "bis": g.nr + AUSDAUER}
        return {**x, "menge": menge, "braucht": v, "wozu": offen[:3]}

    def _nochmal(self, g, x):
        """Eine Fähigkeit ging noch nie. Vielleicht nur, weil er nichts in der Hand hatte? Mit genug Neuem alles noch einmal."""
        hat = {k: 1 for k in g.lage if k.startswith("hat:")}
        neu = [k for k in hat if k not in self.dabei]
        offen = sorted(h for h in g._moeglich() if (g.faehig[h.partition(":")[0]] or {}).get("art") == "gegenstand"
                       and "hat:" + _arg(h) not in self.ding and not ((w := g.modell.wissen.get(h)) and w.gut))
        if self.vorrat or len(neu) < NOCHMAL or not offen:
            return {**x, "wozu": []}
        self.dabei.update(hat)
        if self.zufaellig:
            return {**x, "wozu": []}
        v = {k: 1 for k in neu}
        for h in offen:
            self.vermutung[h] = v
            self.quelle[h] = "nochmal"
        self.vorrat = {"ding": x["ding"], "menge": 1, "offen": set(offen), "v": v, "bis": g.nr + AUSDAUER}
        return {**x, "menge": 1, "braucht": v, "wozu": offen[:3], "nochmal": True}

    @staticmethod
    def _macht(g):
        """Fähigkeiten, die nachweislich aus Dingen etwas anderes machen."""
        return {h.partition(":")[0] for h, w in g.modell.wissen.items()
                if w.gut and any(k.startswith("hat:") and k[4:] != w.arg for k in w.verbraucht)}

    def _baubar(self, g):
        """Noch nie Gelungenes bei Fähigkeiten, die aus Dingen etwas machen."""
        verben = self._macht(g)
        return sorted(h for h in g._moeglich() if h.partition(":")[0] in verben
                      and not ((w := g.modell.wissen.get(h)) and w.gut))

    def _wieso(self, g, x, zufall):
        return {**x, "warum": True}

    def _vorbilder(self, g, h):
        """Gelungenes mit derselben Fähigkeit, das Ähnlichste zuerst. -> [(ähnlich, handlung)]"""
        verb, _, arg = h.partition(":")
        t = teile(arg)
        o = []
        for h2, w in g.modell.wissen.items():
            v2, _, a2 = h2.partition(":")
            if v2 != verb or not w.gut or not a2:
                continue
            t2 = teile(a2)
            ende = 0
            while ende < min(len(t), len(t2)) and t[-1 - ende] == t2[-1 - ende]:
                ende += 1
            o.append((2 * ende + len(set(t) & set(t2)) - ende, len(w.gut), h2))
        return [(s, h2) for s, _, h2 in sorted(o, key=lambda x: (-x[0], -x[1], x[2]))]

    def _erinnerung(self, g, x, zufall):
        v = self._vorbilder(g, x["handlung"])
        if not v:                               # nichts Ähnliches erlebt: gleich vermuten
            return self._vermutung(g, self.faden.pop(0), zufall)
        return {**x, "an": v[0][1], "braucht": dict(g.modell.wissen[v[0][1]].voraus)}

    def _vermutung(self, g, x, zufall):
        h = x["handlung"]
        weg = self.verworfen.get(h, [])
        if len(weg) < HOECHSTENS * (1 + len(self.ding) // 12):
            for v in self._mit_mengen(g, h, self._ideen(g, h, zufall)):
                if v and frozenset(v) not in weg and not self._schon_gescheitert(g, h, v):
                    self.vermutung[h] = v
                    self.quelle[h] = "vermutung"
                    return {**x, "braucht": v}
        self.stand[h] = self._kennt(g)
        return {"art": "ratlos", "handlung": h}

    def _mit_mengen(self, g, h, ideen):
        """Erst jede Idee, wie sie ist; danach die ersten noch einmal mit mehr: Vielleicht war es nur zu wenig."""
        ideen = list(ideen)
        yield from ideen
        if self.zufaellig:
            return
        for v in ideen[:MEHR_DAVON]:
            da = [f for f in g.modell.wissen[h].schlecht if all(f.get(k, 0) >= n for k, n in v.items())]
            hat = [k for k in v if k.startswith("hat:")]
            if da and hat:                      # so viel davon hat nicht gereicht
                k = max(hat, key=lambda k: self.ding.get(k, 0))
                hatte = max(f.get(k, 0) for f in da)
                if hatte < VIEL:
                    yield {**v, k: min(VIEL, 2 * hatte + 1)}

    @staticmethod
    def _schon_gescheitert(g, h, v):
        return any(all(f.get(k, 0) >= n for k, n in v.items()) for f in g.modell.wissen[h].schlecht)

    def _ideen(self, g, h, zufall):
        """Vermutungen, die naheliegendste zuerst."""
        verb, _, arg = h.partition(":")
        dinge = list(self.ding)
        if self.zufaellig:
            for _ in range(5):
                yield {k: 1 for k in zufall.sample(dinge, min(len(dinge), zufall.randint(1, 3)))}
            return
        for art, vs in (("block", "nahe:"), ("wesen", "nahe:"), ("gegenstand", "hat:")):
            if arg in g.bekannt[art] and g.faehig[verb]["art"] != "ort" and not (vs == "hat:" and verb in self._macht(g)):
                yield {vs + arg: 1}             # das Einfachste zuerst: Dafür muss es wohl da sein
        meine = teile(arg)
        for aehnlich, h2 in self._vorbilder(g, h)[:4]:
            a2 = _arg(h2)
            fremd = [t for t in teile(a2) if t not in meine]
            eigen = [t for t in meine if t not in teile(a2)]
            fest, offen = {}, []
            for k, n in g.modell.wissen[h2].voraus.items():
                vs, _, name = k.partition(":")
                if name == a2:                  # das Ding selbst: hier durch das eigene ersetzen
                    fest[vs + ":" + arg] = n
                elif vs != "hat" or (aehnlich and not any(t in name for t in fremd)):
                    fest[k] = n                 # kommt nicht vom Unterschied, gilt wohl auch hier
                else:
                    offen.append((k, n))
            if aehnlich:                        # Material tauschen: dort heißt es nach dem einen Stoff, hier nach dem anderen
                passend = [d for d in dinge if any(t in d for t in eigen) and d != "hat:" + arg]
                for d in sorted(passend, key=lambda d: (-self.ding[d], d)):
                    yield {**fest, d: max((n for _, n in offen), default=1)}
                if offen:
                    yield {**fest, **dict(offen)}
            for k, n in g.modell.wissen[h2].voraus.items():     # das Werkzeug steigern: gleiche Art, andere Ausführung
                if k.startswith("hat:"):
                    art = teile(k[4:])[-1]
                    for d in sorted(dinge, key=lambda d: (-self.ding[d], d)):
                        if d != k and teile(d[4:])[-1] == art:
                            yield {**{a: b for a, b in fest.items() if a != k}, d: 1}
        passend = [d for d in dinge if any(t in d for t in meine) and d != "hat:" + arg]
        haeufig = {}                            # was diese Fähigkeit sonst oft braucht
        for _, h2 in self._vorbilder(g, h):
            for k in g.modell.wissen[h2].voraus:
                if k.startswith("hat:"):
                    haeufig[k] = haeufig.get(k, 0) + 1
        oft = sorted(haeufig, key=lambda k: (-haeufig[k], k))[:4]
        for d in sorted(passend, key=lambda d: (-self.ding[d], d)):
            yield {d: 1}
            yield from ({d: 1, k: 1} for k in oft if k != d)

    def _einsicht(self, g, x, zufall):
        """Alles, was bei dieser Fähigkeit klappt, brauchte nur das Ding selbst. Dieses hatte er dabei, und es ging nicht."""
        h = x["handlung"]
        self.aussichtslos[h] = g.nr + self.probe.get(h.partition(":")[0], PROBE) if LERNT_EINSICHT else float("inf")
        return {**x, "weil": [h2 for h2 in g.modell.wissen if h2.startswith(h.partition(":")[0] + ":") and g.modell.wissen[h2].gut][:3]}

    def _sieht_aussichtslos_aus(self, g, h, w):
        verb, _, arg = h.partition(":")
        form = None
        gut = [(a, v) for a, v in ((_arg(h2), w2.voraus) for h2, w2 in g.modell.wissen.items()
                                   if w2.gut and h2.partition(":")[0] == verb)]
        if len(gut) < 2 or w.fehler < 2 * 2 ** self.irrtum.get(verb, 0):
            return False
        for vs in ("hat:", "nahe:"):
            if all(set(v) == {vs + a} for a, v in gut):
                form = vs
        return bool(form) and any(f.get(form + arg, 0) for f in w.schlecht)

    # --- Mitreden -------------------------------------------------------------------

    def fehlt(self, h, lage):
        """Was laut Vermutung noch fehlt, oder None, wenn er zu dieser Handlung keine hat."""
        v = self.vermutung.get(h)
        return None if v is None else {k: n for k, n in v.items() if lage.get(k, 0) < n}
