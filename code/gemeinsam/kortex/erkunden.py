"""Erkunden: Was probiert es aus Neugier, auf einen Tipp hin oder in der Not aus? Teil von Gehirn (gehirn.py)."""
from bisect import insort

from . import ziele
from .beduerfnisse import NAMEN, dringlichkeit
from .tipps import REIZ, SUCHT
from .planung import UNENDLICH, entfernung
from .weltmodell import ursachen


class Erkunden:
    OHNE_VERMUTETES = 1.0       # so viel vom Reiz bleibt, solange das Vermutete noch fehlt
    AUSSICHTSLOS = 0.1          # so viel vom Reiz bleibt, wenn eine Einsicht dagegen spricht
    NAHELIEGEND = 0.5           # Reiz, wenn er vermutet, dass er bloß hingehen muss
    VERMUTUNG = 0.25            # Reiz, eine eigene Vermutung zu prüfen (Unbekanntes mit guten Aussichten: bis 1)
    NOT = 0.2                   # Reiz von Bekanntem, solange es gegen eine Not kein Mittel weiß
    SUCHE = 4.0                 # Reiz von allem, was in der Not neu helfen könnte
    NEUER_VERSUCH = 0.4         # Reiz, etwas Gescheitertes zu wiederholen, wenn es nun greifbar ist
    ERNSTHAFT = 3               # so oft probiert es Greifbares, bevor es aufgibt: Einmal kann Pech sein
    WERKZEUG = 6.0              # so viel mehr reizt, was wohl Neues möglich macht
    SAMMELN = 0.3               # Gewicht von Sammeln gegenüber Ausprobieren

    def _neugierig(self, moeglich, plan, zufall):
        if not self.s.neugier:
            self.warum = "zufall"
            return zufall.choice(moeglich)
        jetzt = ursachen(self.lage)
        geraten = {}                            # handlung -> Wert, wenn es ein Tipp ist
        kandidaten, ziele_v = [], {}            # ziele_v: was für eine Vermutung erst besorgt wird
        ernst = max(dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT
        noete = [k for k, d in dringlichkeit(self.lage).items() if d >= ziele.FERNZIEL_WERT and any(
            k in v for v in self.instinkt.values()) and not (
            plan and plan.schritte(k))] if self.s.notsuche else []
        not_ = not noete and self.wagemut and ernst
        mitreden = self.strom and self.s.gedankenstrom != "still" and not ernst      # Hunger und Gefahr gehen vor
        gesucht = {k[4:] for _, b in self.tipps.versuche() for k in b if k.startswith("hat:") and not self.lage.get(k) and not (
            plan and k in plan.preis)} if self.tipps and not ernst else ()      # geraten, aber er weiß noch nicht, woher
        nuetzlich = self.modell.oeffner.nuetzlich(self.modell, self.bekannt["gegenstand"]) if self.s.werkzeugsinn and self.modell.oeffner and self.w.get("geht") else None
        for h in moeglich:
            verb, _, arg = h.partition(":")
            voraus, folgen, p, dauer = self._erwarte(h)
            fehlt = {k: n for k, n in voraus.items() if self.lage.get(k, 0) < n}
            # Was gerade nicht geht, aber nach einer geprüften Regel mit etwas Besorgbarem ginge, ist einen Plan wert
            oeffnet = self.uebertragen.oeffnet(h, self.modell.wissen) if self.uebertragen and self.s.regeln and not ernst and self.s.planung and not (
                (w := self.modell.wissen.get(h)) and w.gut) else None
            if self.umsonst.get(h, 0) >= self.GENUG or self._gesperrt(h) and not oeffnet and not (((w := self.modell.wissen.get(h)) and w.gut or h in self.modell.bedarf) and (fehlt or not self.s.geht_genau)):
                continue
            if self._ruht(h):
                zufall.random()
                continue
            if self.tipps and self.tipps.ruht(h):
                zufall.random()
                continue
            v = self.neugier.wert(h, jetzt, self.modell, fehlt)
            if nuetzlich and arg not in self.bekannt["gegenstand"] and "hat:" + arg in folgen:
                v *= 1 + self.WERKZEUG * nuetzlich(arg)
            w = self.modell.wissen.get(h)
            if self.s.ruhen:
                greifbar = arg and not (w and w.gut) and self._greifbar(h)
                n = w.ernsthaft if w else 0
                wach = 1.0 if greifbar and n < self.ERNSTHAFT else self.neugier.ausgeruht(h, jetzt, self.modell, fehlt)
                if greifbar and wach == 1.0:    # Greifbares verdient ein paar Versuche, auch wenn Ähnliches nie gelang
                    versuch = self.NEUER_VERSUCH / (1 + n) / (1 + self._abstand(arg) / 10)
                    if self.uebertragen:        # Ahnung ordnet die Reihenfolge, verbietet aber nichts
                        versuch *= self.uebertragen.zutrauen(h, self.neugier, self.modell.wissen)
                    v = max(v, versuch)
                v *= wach
            if not_ and folgen and not any(k in folgen for k in NAMEN):
                v *= self.NOT                   # Bekanntes hilft hier nicht: Not macht erfinderisch
            weg = 0
            if fehlt:                           # erst Voraussetzungen schaffen, dann ausprobieren
                weg = plan.kosten(fehlt) if plan and self.s.planung and h in plan.optionen else UNENDLICH
                if weg == UNENDLICH:
                    if self.s.geht_streng and self._gesperrt(h):
                        zufall.random()         # sonst verschiebt der Schalter alle späteren Zufallszahlen und Vergleiche trügen
                        continue                # kein Weg dorthin, und der Körper sagt, dass es so nicht geht
                    v, weg = 0.02 * v, 0
            if mitreden and (noch := self.strom.fehlt(h, self.lage)) is not None:      # eigene Vermutung prüfen
                w2 = plan.kosten(noch) if noch and plan and h in plan.optionen else 0 if not noch else UNENDLICH
                # was er sofort oder durch bloßes Hingehen prüfen kann, reizt mehr
                reiz = self.VERMUTUNG if any(not k.startswith("nahe:") for k in noch) else self.NAHELIEGEND
                if w2 < UNENDLICH and reiz > v:
                    v, weg = reiz, w2
                    ziele_v[h] = noch
                elif noch and not fehlt:        # er vermutet, was noch fehlt: so wie jetzt lohnt es kaum
                    v *= self.OHNE_VERMUTETES
            elif mitreden and self.strom.ruht(h, self.nr):
                v *= self.AUSSICHTSLOS
            if arg in gesucht:
                v *= SUCHT
            v *= self._schonung(h)
            if self.gegend:
                v *= self._ortslust(h)
            if self.worte and arg:
                v *= self.worte.lust(arg)
            if self.uebertragen and self.s.regeln and not ernst and not fehlt and not (w and w.versuche):
                v *= self.uebertragen.pruefreiz(h)
            if self.uebertragen and not ernst and plan and self.s.planung and (b := oeffnet or self.uebertragen.braucht(h, self.modell.wissen)):
                noch = {**fehlt, **b[0]}        # bei Ähnlichem ging es damit: erst das besorgen
                w2 = plan.kosten(noch)
                if w2 < UNENDLICH and b[1] / (1 + w2 / 10) ** 0.5 > v / (1 + weg / 10) ** 0.5:
                    v, weg = b[1], w2
                    ziele_v[h] = noch
            if oeffnet and h not in ziele_v and self._gesperrt(h):
                continue                        # ohne das Fehlende geht es nicht
            if self.uebertragen and not (w and w.gut):
                v *= self.uebertragen.lust(h, self.modell.wissen, self.lage.get("leben", 1))
            v /= (1 + (dauer / 20 + self._schmerz(h) + weg) / 10) ** 0.5
            if self.s.vorsicht:
                v *= v and self._mut(h, voraus, p, v)
            elif risiko := self._einschaetzen(h, voraus, p)[1]:
                v *= (1 - risiko) ** 2 if risiko <= self.VERBOTEN else 0
            if noete:                           # erst hier: Hoffnung macht nicht leichtsinnig
                v *= self._hoffnung(h, noete)
            if self.sicherheit and not weg:
                v *= self.sicherheit.bleiben(h, self.lage, self.w["ich"]["pos"][1])
            winzig = 1e-6 * zufall.random()
            if self.s.langeweile and not v and self._einschaetzen(h, voraus, p)[1] > self.VERBOTEN:
                winzig -= 1
            kandidaten.append((v + winzig, h, bool(weg)))
        if self.tipps and not ernst:            # Hunger und Gefahr gehen vor
            for v, h, mit_plan, noch in self._geraten(plan):
                kandidaten.append((v, h, mit_plan))
                geraten[h] = v
                if noch:
                    ziele_v[h] = noch
                else:
                    ziele_v.pop(h, None)
        if plan and self.s.planung:             # oder etwas besorgen, das neue Versuche möglich macht
            gebraucht = {k for w in self.modell.wissen.values() for k in w.voraus}
            for f, preis in plan.preis.items():
                w = self.modell.wissen.get(plan.weg.get(f))
                if f.startswith("hat:") and w and w.gut and f[4:] not in self.hergegeben:
                    v = (self.SUCHE if noete and not self.lage.get(f) and self._unerprobt(f[4:], noete) else 1) * self.SAMMELN * self.neugier.sammelwert(f, self.lage, gebraucht) / (1 + preis / 10) ** 0.5
                    kandidaten.append((v, f, True))
        kandidaten.sort(reverse=True)
        geprueft = set()
        while kandidaten:
            v, x, mit_plan = kandidaten.pop(0)
            if v < 0 and not mit_plan and (self.pech or any(n >= self.GENUG for n in self.umsonst.values())):
                break                           # lieber Vergebliches noch einmal als etwas Tödliches
            if not mit_plan:
                self.warum = f"{'tipp' if geraten.get(x) == v else 'vermutung' if x in ziele_v else 'neugier'}: {x} ({v:.2f})"
                return self._wage(x, 1.0, plan) or x if self.wagemut else x
            if ziele_v.get(x):                  # erst das Vermutete besorgen
                k = min(ziele_v[x], key=lambda k: (not k.startswith("hat:"), plan.preis.get(k, UNENDLICH), k))
                kette = plan.schritte(k)
                if kette and "@" not in kette[-1] and self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                    self.warum = f"{'tipp' if geraten.get(x) == v else 'vermutung'}: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                    return kette[-1]
                continue
            kette = plan.schritte(x) if x.startswith("hat:") else plan.schritte_zu(x)
            if kette and self.besitz and x.startswith("hat:") and x not in geprueft:       # was unterwegs Ärger bringt, verleidet das Ganze
                geprueft.add(x)
                if (s := min((self._schonung(h) for h in kette if self.besitz.woraus(h)), default=1.0)) < 1:
                    insort(kandidaten, (v * s, x, mit_plan), key=lambda k: (-k[0]))
                    continue
            if kette and self.sicherheit and (x, "bleiben") not in geprueft:       # der erste Schritt dahin führt vielleicht aus dem Schutz
                geprueft.add((x, "bleiben"))
                if (s := self.sicherheit.bleiben(kette[-1], self.lage, self.w["ich"]["pos"][1])) < 1:
                    insort(kandidaten, (v * s, x, mit_plan), key=lambda k: (-k[0]))
                    continue
            if kette and "@" not in kette[-1]:
                if self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                    continue
                self.warum = f"neugier: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                if self.s.pruefend and len(kette) > 1 and zufall.random() < self.ZWEIFEL:
                    k = self._zweifel(kette)
                    if k and not self._gesperrt(k) and self._mut(k, *self.modell.erwarte(k)[::2], v):
                        return k
                return kette[-1]
        if self.pech or any(n >= self.GENUG for n in self.umsonst.values()):     # nichts anderes übrig: alles wieder zulassen
            self.umsonst.clear()
            self.pech.clear()
            return self._neugierig(moeglich, plan, zufall)
        return moeglich[0]

    def _geraten(self, plan):
        """Kandidaten der Neugier aus Tipps -> [(wert, handlung, muss erst etwas besorgen, was)]"""
        o = []
        for h, braucht in self.tipps.versuche():
            verb, _, arg = h.partition(":")
            a = self.faehig[verb]
            if a and a["art"] == "ort" and not self.orte.naechster(arg, self.w["ich"].get("dimension"), self.w["ich"]["pos"]):
                continue
            noch = self._tipp_fehlt(h, braucht)
            weg = plan.kosten(noch) if noch and plan else 0
            if weg == UNENDLICH or not noch and (self._gesperrt(h) or a and a["art"] == "ort" and "nahe:" + arg in self.lage):
                continue
            voraus, _, p, _ = self._erwarte(h)
            v = REIZ / (1 + weg / 10) ** 0.5 * self._schonung(h)
            if self.gegend:
                v *= self.gegend.lust(self.w["ich"], h, a and a["art"] == "ort" and self.orte.naechster(arg, self.w["ich"].get("dimension"), self.w["ich"]["pos"]))
            if self.s.vorsicht:
                v *= self._mut(h, voraus, p, v)
            if v > 0:
                o.append((v, h, bool(noch), noch))
        return o

    def _tipp_fehlt(self, h, braucht):
        """Was fehlt noch, um es wie geraten zu versuchen? Dazu gehört, davor zu stehen."""
        verb, _, arg = h.partition(":")
        a, noch = self.faehig.get(verb), dict(braucht)
        if a and a["art"] in ("block", "wesen"):
            noch["nahe:" + arg] = 1
        return {k: n for k, n in noch.items() if self.lage.get(k, 0) < n}

    def _hoffnung(self, h, noete):
        """Wie sehr könnte das gegen eine Not helfen, für die es noch kein Mittel kennt?"""
        verb, w = h.partition(":")[0], self.modell.wissen.get(h)
        if w and w.gut:
            if set(noete) & w.folgen.keys():
                return 1.0
            sucht = verb == h and any(k.startswith("nahe:") for k in w.folgen)
            return 1.0 if sucht else self.NOT   # anderswo suchen hilft eher als Bekanntes
        if not self._greifbar(h) or w and w.ernsthaft >= self.ERNSTHAFT:
            return self.NOT
        if self.modell.ahnung(h, self.lage.get("leben", 1)) > self.VORSICHTIG:
            return 1.0                          # eine zweite Not hilft nicht gegen die erste
        if self.instinkt.get(verb, set()) & set(noete) or self.modell.bringt(verb) > 0.3:
            return self.SUCHE
        return 1.0

    def _unerprobt(self, ding, noete):
        """Hat es mit diesem Ding noch nichts versucht, das von Natur aus gegen die Not hilft?"""
        verben = [v for v, hilft in self.instinkt.items() if hilft & set(noete)]
        return not verben or any(f"{v}:{ding}" not in self.modell.wissen for v in verben)

    def _ortslust(self, h):
        verb, _, arg = h.partition(":")
        return self.gegend.lust(self.w["ich"], h, verb == "gehe_zu" and self.orte.naechster(arg, self.w["ich"].get("dimension"), self.w["ich"]["pos"]))

    def _abstand(self, ding):
        """Blöcke bis zum nächsten bekannten Ort davon, 0 für Besitz"""
        ich = self.w["ich"]
        if "hat:" + ding in self.lage or (ich.get("dimension"), ding) not in self.orte.orte:
            return 0.0
        return entfernung(ich["pos"], self.orte.naechster(ding, ich.get("dimension"), ich["pos"]))

    def _greifbar(self, h):
        """Ist da, worauf sich die Handlung richtet?"""
        arg = h.partition(":")[2]
        return not arg or "nahe:" + arg in self.lage or "hat:" + arg in self.lage
