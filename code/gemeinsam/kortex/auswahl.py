"""Auswahl: Welche Handlung kommt als Nächstes, und ist sie das Risiko wert? Teil von Gehirn (gehirn.py)."""
import random

from . import ballast, ziele
from .bekannte import GEBEN, ersatz
from .bedrohung import WEITER
from .beduerfnisse import dringlichkeit
from .planung import UNENDLICH, Plan, entfernung
from .weltmodell import ursachen


class Auswahl:
    ABSCHWEIFEN = 0.10          # so oft folgt es der Neugier, obwohl es einen Plan hat
    ZWEIFEL = 0.3               # so oft wird eine vermutete Voraussetzung überprüft
    WAGNIS = 0.25               # mehr Todesgefahr nimmt die Neugier mit Vorsicht nicht in Kauf
    AUSGERUHT = 0.85            # so viel Leben braucht sie für unbekannte Gefahren
    RESERVE = 0.8               # sie rechnet dabei, als hätte sie nur so viel von ihrem Leben
    VORSICHTIG, BEREIT = 0.12, 0.5  # angenommene Todesgefahr: ohne besonderen Wunsch, bei größtem Wunsch

    def _entscheide(self):
        zufall = random.Random(f"{self.saat}/{self.nr}")
        if self.uebertragen:
            self.uebertragen.takt += 1
        moeglich = list(self._moeglich())
        h = self._wehren(zufall) if self.bedrohung else None
        if h:
            verb, _, arg = h.partition(":")
            return h, verb, {self.faehig[verb]["name"]: arg} if arg else {}
        h = self._platz_schaffen()
        if h:
            verb, _, arg = h.partition(":")
            return h, verb, {self.faehig[verb]["name"]: arg}
        if self.folgen and (weg := self._tun() or self._kommen()):
            return weg
        if self.worte and max(dringlichkeit(self.lage).values()) < ziele.FERNZIEL_WERT and (b := self.worte.schritt(self.lage)):
            verb, _, arg = b.partition(":")
            self.bisher, self.warum = "bitte", f"bitte: {' '.join(self.worte.bitte['worte'])} -> {self.worte.bitte['meint']}"
            return b, verb, {self.faehig[verb]["name"]: arg} if arg else {}
        if self.worte and self.worte.sprechen and (b := self.worte.sprechen.nochmal()):
            verb, _, arg = b.partition(":")
            self.bisher, self.warum = "sprechen", f"sprechen: jetzt nochmal {b}"
            return b, verb, {self.faehig[verb]["name"]: arg}
        if self.worte and self.worte.sprechen and (rede := self.worte.sprechen.will(self.w, self.arten, self.nr)):
            verlangt, satz = rede
            self.bisher, self.warum = "sprechen", f"sprechen: {' '.join(satz)}, will {' '.join(self.worte.sprechen.wunsch[:2])}"
            return f"{self.worte.sprechen.faehigkeit}:{verlangt}|{' '.join(satz)}", self.worte.sprechen.faehigkeit, {"worte": satz}
        if self.s.rezeptwahl and self.letzter_plan:
            self.modell.waehle_rezepte(self.letzter_plan, self.lage)
        plan = self.letzter_plan = Plan(self.lage, self._optionen(), self.s.billig_zuerst) if self.s.weltmodell else None
        if gabe := self._geben(plan):
            return gabe
        if self.uebertragen and plan:
            self.uebertragen.preis = plan.preis
        liste = ziele.reihenfolge(self.lage, self.fernziele + [z for z in self.zwischenziele if z[0] not in self.erreicht], self.bisher, self.s.beduerfnisse)
        fern = sorted((z for z in liste if z[1] == "fernziel"),
                      key=lambda z: plan.preis.get(z[2][0], UNENDLICH) if plan else 0)
        if self.sicherheit:
            liste = sorted(((z[0] * self.sicherheit.wach, *z[1:]) if z[1] == "sicher" else z for z in liste), key=lambda z: -z[0])
            liste = [z for z in liste if z[1] != "sicher" or z[0] >= ziele.FERNZIEL_WERT]
        for wert, art, ziel in [z for z in liste if z[1] != "fernziel"] + fern:
            if art == "fernziel" and zufall.random() < self.ABSCHWEIFEN:
                break
            kette = plan.schritte(ziel[0]) if plan else None
            if not kette or (not self.s.planung and len(kette) > 1):
                continue
            k = kette[-1]
            if "@" in k:
                continue
            if self.wagemut:
                k = self._wage(k, 1.0 if art == "fernziel" else min(1.0, 2 * wert), plan)
                if k is None:                   # das ist es ihm nicht wert
                    continue
            if zufall.random() < self.ZWEIFEL:
                k = self._zweifel(kette) or k
            h, self.bisher = k, art
            self.warum = f"{art}: {ziel[0]} über " + " < ".join(kette[:6])
            break
        if h is None:
            h = self._neugierig(moeglich, plan, zufall)
            self.bisher = "neugier"
        if self.haende:
            h = self.haende.ohne(h)
        verb, _, arg = h.partition(":")
        a = self.faehig[verb]
        if a is None:
            return h, verb, {}
        ich = self.w["ich"]
        wert = list(self.orte.naechster(arg, ich.get("dimension"), ich["pos"])) if a["art"] == "ort" else arg
        return h, verb, {a["name"]: wert}

    def _wehren(self, zufall):
        """-> die Reaktion auf einen nahen Angreifer oder None"""
        art = self.bedrohung.angreifer(self.w)
        moeglich = {v: h for v in self._reaktionen() if not self._gesperrt(h := f"{v}:{art}" if self.faehig[v] else v)} if art else {}
        if not moeglich:
            return None
        v = self.bedrohung.waehle(moeglich, art, self.w, zufall)
        if v == WEITER:
            return None
        self.bisher = "bedrohung"
        self.warum = f"bedrohung: {art}, erwarteter Verlust {self.bedrohung.erwarte(v, art, self.w)[0]:.2f}"
        return moeglich[v]

    def _reaktionen(self):
        return [*self.wehr, self.zuflucht] if self.zuflucht else self.wehr

    def _zuflucht(self):
        """-> die Fähigkeit, die ihn bisher am sichersten machte: Die erwägt er auch, wenn ein Angreifer da ist"""
        gut = [(p * m, v) for v, a in self.faehig.items() if a is None and v not in self.wehr and (w := self.modell.wissen.get(v)) and len(w.gut) >= 2
               for p, m in [w.folgen.get("sicher", (0, 0))] if p >= 0.5]
        gut = [x for x in gut if self.sicherheit.haelt_fern(x[1], self.bedrohung.arten())]     # ruhigere Gegend ist noch kein Schutz vor dem, der einem nachläuft
        return max(gut)[1] if gut else None

    def _platz_schaffen(self):
        """-> eine Handlung, die Entbehrliches hergibt, wenn kaum noch Platz ist"""
        if not self.s.ballast or not self._eng(self.w):
            return None
        essen = {x for v, hilft in self.instinkt.items() if "hunger" in hilft for x in self.entdeckt.get(v, ())}
        tabu = essen | {k[4:] for k, _ in self.fernziele + self.zwischenziele if k.startswith("hat:")}
        x = ballast.waehle([x for x in self.w["geht"][self.platz] if not self.umsonst.get(f"{self.platz}:{x}", 0)], self.lage,
                           self.modell, self.bekannt["gegenstand"], tabu)
        if not x:
            return None
        self.warum = f"platz: {x[0]} ({x[1]:.2f})"
        return f"{self.platz}:{x[0]}"

    def _eng(self, w):
        return bool(self.platz and (w.get("geht") or {}).get(self.platz))

    def _tun(self):
        """-> die Handlung, um die es jemand bat und die es auch will"""
        if not self.auftrag:
            return None
        wer, h, n = self.auftrag
        verb, _, arg = h.partition(":")
        a = self.faehig.get(verb)
        ort = self.orte.naechster(arg, self.w["ich"].get("dimension"), self.w["ich"]["pos"]) if a and a["art"] == "ort" else None
        gabe = a and a["art"] == "person"
        if verb not in self.faehig or not n or a and a["art"] == "ort" and not ort or not gabe and self._gesperrt(h) or gabe and not (self._wo(wer) and self.lage.get("hat:" + arg)):
            self.auftrag, self.erledigt = None, (wer, h, False)
            return None
        self.auftrag[2] -= 1
        self.bisher, self.warum = "bitte", f"bitte: {h} für {wer}, will es selbst ({self.folgen.neigung('tu:' + verb, wer)[0]:.2f})"
        if gabe:
            zahl = max(1, self.lage["hat:" + arg] // self.bekannte.ANTEIL)
            return f"{verb}:{wer}|{arg}", verb, {a["name"]: wer, "gegenstand": arg, "anzahl": zahl}
        return h, verb, {a["name"]: list(ort) if ort else arg} if a else {}

    def _kommen(self):
        """-> ein Schritt zu dem, der es rief und zu dem es will"""
        if not self.kommt:
            return None
        x, verb = self._wo(self.kommt[0]), next((n for n, a in self.faehig.items() if a and a["art"] == "ort"), None)
        self.kommt[1] -= 1
        if not x or not verb or self.kommt[1] < 0 or entfernung(x["pos"], self.w["ich"]["pos"]) <= 3 or max(dringlichkeit(self.lage).values()) >= self.folgen.NOT:
            self.kommt = None
            return None
        self.bisher, self.warum = "bitte", f"bitte: zu {self.kommt[0]}, will es selbst ({self.folgen.neigung('komm', self.kommt[0])[0]:.2f})"
        return f"{verb}:{x['art']}", verb, {self.faehig[verb]["name"]: list(x["pos"])}

    def _geben(self, plan):
        """-> (handlung, fähigkeit, argumente), wenn es gerade jemandem etwas geben mag"""
        verb = next((n for n, a in self.faehig.items() if n == GEBEN and a and a["art"] == "person"), None)
        if not self.bekannte or not verb or max(0.0, *dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT:
            return None
        g = self.bekannte.geschenk(self.w, lambda ding, n: max(self._wert(ding, n, weg=True), ersatz(
            n, self.lage.get("hat:" + ding, 0) - n, plan.preis.get("hat:" + ding, UNENDLICH) if plan else 0)))
        if not g:
            return None
        wer, ding, n, reiz = g
        self.bisher, self.warum = "neugier", f"geben: {ding} an {wer} ({reiz:.2f})"
        return f"{verb}:{wer}|{ding}", verb, {self.faehig[verb]["name"]: wer, "gegenstand": ding, "anzahl": n}

    def _bereit(self, wunsch):
        """So viel Todesgefahr nimmt es für einen Wunsch (0..1) in Kauf."""
        return self.VORSICHTIG + (self.BEREIT - self.VORSICHTIG) * wunsch

    def _wage(self, h, wunsch, plan):
        """-> h, wenn es das wagt; ein Schritt zur Erholung, wenn es angeschlagen ist; None, wenn es das bleiben lässt."""
        gefahr = self._gefahr(h)
        if gefahr <= self.VORSICHTIG:
            return h
        if self.lage.get("leben", 1) < self.AUSGERUHT:
            kette = plan.schritte("leben") if plan else None
            if kette and "@" not in kette[-1] and self._gefahr(kette[-1]) <= self.VORSICHTIG:
                return kette[-1]                # erst erholen, dann wagen
        return h if gefahr <= self._bereit(wunsch) else None

    def _gefahr(self, h):
        voraus, _, p, _ = self.modell.erwarte(h)
        return self._einschaetzen(h, voraus, p)[1]

    def _zweifel(self, kette):
        """Aberglaube prüfen: Geht es vielleicht auch ohne die vermutete Voraussetzung?"""
        jetzt = ursachen(self.lage)
        for h in kette[:-1]:
            w = self.modell.wissen.get(h)
            if w and w.gut and not w.haelt and self.neugier.neues(h, jetzt, self.modell) >= 1 and all(
                    self.lage.get(k, 0) >= n for k, n in w.voraus.items() if k in w.verbraucht or k == "nahe:" + w.arg):
                return h
        return None

    def _mut(self, h, voraus, p, wunsch=0.0):
        """1 = ungefährlich, 0 = lässt die Neugier bleiben."""
        leben = self.lage.get("leben", 1)
        w = self.modell.wissen.get(h)
        if leben < self.AUSGERUHT and (not w or w.versuche < 3):
            risiko = self.modell.ahnung(h, leben)       # Unbekanntes, das gefährlich sein kann: nur ausgeruht
        else:
            risiko = self._einschaetzen(h, voraus, p, self.RESERVE * leben)[1]
        if self.berichtigt:
            risiko = max(risiko, self._einschaetzen(h, voraus, p)[1])
        if self.s.notsuche and leben < self.AUSGERUHT:      # angeschlagen zählt, was mit dieser Fähigkeit sonst geschah
            risiko = max(risiko, self.modell.ahnung(h, leben))
        grenze = self._bereit(min(1.0, wunsch)) if self.wagemut else self.WAGNIS
        if self.s.ruhen:                        # je näher an der Grenze, desto weniger Lust
            return max(0.0, 1 - risiko / grenze)
        return (1 - risiko) ** 2 if risiko <= grenze else 0
