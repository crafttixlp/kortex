"""Erkunden: Was probiert es aus Neugier, auf einen Tipp hin oder in der Not aus? Teil von Gehirn (gehirn.py)."""
from bisect import insort

from . import ziele
from .beduerfnisse import NAMEN, dringlichkeit
from .tipps import REIZ, SUCHT
from .haende import ziel_von
from .planung import UNENDLICH, entfernung
from .weltmodell import ursachen


class Umschau:
    """Was für alle Kandidaten einer Umschau der Neugier gleich ist."""
    __slots__ = ("plan", "zufall", "jetzt", "ernst", "noete", "not_", "mitreden", "gesucht", "nuetzlich", "ziele", "geraten")


class Kandidat:
    """Eine Handlung, die es ausprobieren könnte: wert ist ihr Reiz, weg der Preis, erst Fehlendes zu besorgen."""
    __slots__ = ("h", "arg", "voraus", "folgen", "p", "dauer", "fehlt", "oeffnet", "wissen", "wert", "weg")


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
        u = self._umschau(plan, zufall)
        if self.haende:                         # Griffe bewertet haende.reize
            sonst = [h for h in moeglich if not self.haende.eigen(h, self.modell)]
        kandidaten = [k for h in (sonst if self.haende else moeglich) if (k := self._bewerte(h, u))]
        if self.haende:
            kandidaten += self._griffe_dazu(u)
        if self.tipps and not u.ernst:          # Hunger und Gefahr gehen vor
            kandidaten += self._tipps_dazu(u)
        if plan and self.s.planung:             # oder etwas besorgen, das neue Versuche möglich macht
            kandidaten += self._sammeln(u)
        kandidaten.sort(reverse=True)
        if h := self._waehle(kandidaten, u):
            return h
        if self.pech or any(n >= self.GENUG for n in self.umsonst.values()):     # nichts anderes übrig: alles wieder zulassen
            self.umsonst.clear()
            self.pech.clear()
            return self._neugierig(moeglich, plan, zufall)
        return moeglich[0]

    def _umschau(self, plan, zufall):
        u = Umschau()
        u.plan, u.zufall, u.jetzt = plan, zufall, ursachen(self.lage)
        u.geraten = {}                          # handlung -> Wert, wenn es ein Tipp ist
        u.ziele = {}                            # handlung -> was für eine Vermutung erst besorgt wird
        u.ernst = max(dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT
        u.noete = [k for k, d in dringlichkeit(self.lage).items() if d >= ziele.FERNZIEL_WERT and any(
            k in v for v in self.instinkt.values()) and not (
            plan and plan.schritte(k))] if self.s.notsuche else []
        u.not_ = not u.noete and self.wagemut and u.ernst
        u.mitreden = self.strom and self.s.gedankenstrom != "still" and not u.ernst      # Hunger und Gefahr gehen vor
        u.gesucht = {k[4:] for _, b in self.tipps.versuche() for k in b if k.startswith("hat:") and not self.lage.get(k) and not (
            plan and k in plan.preis)} if self.tipps and not u.ernst else ()      # geraten, aber er weiß noch nicht, woher
        u.nuetzlich = self.modell.oeffner.nuetzlich(self.modell, self.bekannt["gegenstand"]) if self.s.werkzeugsinn and self.modell.oeffner and self.w.get("geht") else None
        return u

    # --- Bewerten: jeder Schritt ändert Wert und Weg des Kandidaten, die Reihenfolge zählt ---

    def _bewerte(self, h, u):
        """-> (wert, handlung, muss erst etwas besorgen) oder None, wenn sie jetzt nicht in Frage kommt.
        Wer ausscheidet, zieht trotzdem eine Zufallszahl, wo das hier steht: Sonst verschöben sich alle späteren, und Vergleiche trügen."""
        k = self._kandidat(h, u)
        if not k:
            return None
        if self._ruht(h) or self.tipps and self.tipps.ruht(h):
            u.zufall.random()
            return None
        self._grundreiz(k, u)
        if k.fehlt and not self._weg_zum_fehlenden(k, u):
            u.zufall.random()
            return None                         # kein Weg dorthin, und der Körper sagt, dass es so nicht geht
        self._eigene_vermutung(k, u)
        self._vorlieben(k, u)
        self._von_aehnlichem(k, u)
        if k.oeffnet and h not in u.ziele and self._gesperrt(h):
            return None                         # ohne das Fehlende geht es nicht
        self._aufwand_und_gefahr(k, u)
        winzig = 1e-6 * u.zufall.random()
        if self.s.langeweile and not k.wert and self._einschaetzen(h, k.voraus, k.p)[1] > self.VERBOTEN:
            winzig -= 1
        return k.wert + winzig, h, bool(k.weg)

    def _kandidat(self, h, u):
        """-> der Kandidat oder None, wenn die Handlung gesperrt ist und auch ein Plan nichts daran ändert"""
        k = Kandidat()
        k.h, k.arg, k.weg = h, h.partition(":")[2], 0
        k.voraus, k.folgen, k.p, k.dauer = self._erwarte(h)
        k.fehlt = {x: n for x, n in k.voraus.items() if self.lage.get(x, 0) < n}
        w = k.wissen = self.modell.wissen.get(h)
        # Was gerade nicht geht, aber nach einer geprüften Regel mit etwas Besorgbarem ginge, ist einen Plan wert
        k.oeffnet = self.uebertragen.oeffnet(h, self.modell.wissen) if self.uebertragen and self.s.regeln and not u.ernst and self.s.planung and not (
            w and w.gut) else None
        if self.umsonst.get(h, 0) >= self.GENUG:
            return None
        if self._gesperrt(h) and not k.oeffnet and not ((w and w.gut or h in self.modell.bedarf) and (k.fehlt or not self.s.geht_genau)):
            return None
        return k

    def _grundreiz(self, k, u):
        """Wie neu ist es, und verdient es noch ernsthafte Versuche?"""
        h, arg, w = k.h, k.arg, k.wissen
        v = self.neugier.wert(h, u.jetzt, self.modell, k.fehlt)
        if u.nuetzlich and arg not in self.bekannt["gegenstand"] and "hat:" + arg in k.folgen:
            v *= 1 + self.WERKZEUG * u.nuetzlich(arg)
        if self.s.ruhen:
            greifbar = arg and not (w and w.gut) and self._greifbar(h)
            n = w.ernsthaft if w else 0
            wach = 1.0 if greifbar and n < self.ERNSTHAFT else self.neugier.ausgeruht(h, u.jetzt, self.modell, k.fehlt)
            if greifbar and wach == 1.0:        # Greifbares verdient ein paar Versuche, auch wenn Ähnliches nie gelang
                versuch = self.NEUER_VERSUCH / (1 + n) / (1 + self._abstand(arg) / 10)
                if self.uebertragen:            # Ahnung ordnet die Reihenfolge, verbietet aber nichts
                    versuch *= self.uebertragen.zutrauen(h, self.neugier, self.modell.wissen)
                v = max(v, versuch)
            v *= wach
        if u.not_ and k.folgen and not any(x in k.folgen for x in NAMEN):
            v *= self.NOT                       # Bekanntes hilft hier nicht: Not macht erfinderisch
        k.wert = v

    def _weg_zum_fehlenden(self, k, u):
        """Erst Voraussetzungen schaffen, dann ausprobieren. -> False, wenn es keinen Weg gibt und es ohne nicht geht"""
        k.weg = u.plan.kosten(k.fehlt) if u.plan and self.s.planung and k.h in u.plan.optionen else UNENDLICH
        if k.weg == UNENDLICH:
            if self.s.geht_streng and self._gesperrt(k.h):
                return False
            k.wert, k.weg = 0.02 * k.wert, 0
        return True

    def _eigene_vermutung(self, k, u):
        """Was der Gedankenstrom über diese Handlung vermutet."""
        if not u.mitreden:
            return
        noch = self.strom.fehlt(k.h, self.lage)
        if noch is None:
            if self.strom.ruht(k.h, self.nr):
                k.wert *= self.AUSSICHTSLOS
            return
        weg = u.plan.kosten(noch) if noch and u.plan and k.h in u.plan.optionen else 0 if not noch else UNENDLICH
        # was er sofort oder durch bloßes Hingehen prüfen kann, reizt mehr
        reiz = self.VERMUTUNG if any(not x.startswith("nahe:") for x in noch) else self.NAHELIEGEND
        if weg < UNENDLICH and reiz > k.wert:
            k.wert, k.weg = reiz, weg
            u.ziele[k.h] = noch
        elif noch and not k.fehlt:              # er vermutet, was noch fehlt: so wie jetzt lohnt es kaum
            k.wert *= self.OHNE_VERMUTETES

    def _vorlieben(self, k, u):
        """Tipps, Personen und Besitz, gefährliche Höhen, Worte, eigene Regeln."""
        h, w = k.h, k.wissen
        if k.arg in u.gesucht:
            k.wert *= SUCHT
        k.wert *= self._schonung(h)
        if self.gegend:
            k.wert *= self._ortslust(h)
        if self.worte and k.arg:
            k.wert *= self.worte.lust(k.arg)
        if self.uebertragen and self.s.regeln and not u.ernst and not k.fehlt and not (w and w.versuche):
            k.wert *= self.uebertragen.pruefreiz(h)

    def _von_aehnlichem(self, k, u):
        """Bei Ähnlichem ging es mit etwas Bestimmtem: erst das besorgen."""
        if self.uebertragen and not u.ernst and u.plan and self.s.planung and (b := k.oeffnet or self.uebertragen.braucht(k.h, self.modell.wissen)):
            noch = {**k.fehlt, **b[0]}
            weg = u.plan.kosten(noch)
            if weg < UNENDLICH and b[1] / (1 + weg / 10) ** 0.5 > k.wert / (1 + k.weg / 10) ** 0.5:
                k.wert, k.weg = b[1], weg
                u.ziele[k.h] = noch

    def _aufwand_und_gefahr(self, k, u):
        h, w, v = k.h, k.wissen, k.wert
        if self.uebertragen and not (w and w.gut):
            v *= self.uebertragen.lust(h, self.modell.wissen, self.lage.get("leben", 1))
        v /= (1 + (k.dauer / 20 + self._schmerz(h) + k.weg) / 10) ** 0.5
        if self.s.vorsicht:
            v *= v and self._mut(h, k.voraus, k.p, v)
        elif risiko := self._einschaetzen(h, k.voraus, k.p)[1]:
            v *= (1 - risiko) ** 2 if risiko <= self.VERBOTEN else 0
        if u.noete:                             # erst hier: Hoffnung macht nicht leichtsinnig
            v *= self._hoffnung(h, u.noete)
        if self.sicherheit and not k.weg:
            v *= self.sicherheit.bleiben(h, self.lage, self.w["ich"]["pos"][1])
        k.wert = v

    def _griffe_dazu(self, u):
        o = []
        for v, h, noch in self.haende.reize(self, u.plan, u.zufall):
            o.append((v * (self.NOT if u.noete or u.not_ else 1), h, bool(noch)))
            u.ziele[h] = noch
        return o

    def _tipps_dazu(self, u):
        o = []
        for v, h, mit_plan, noch in self._geraten(u.plan):
            o.append((v, h, mit_plan))
            u.geraten[h] = v
            if noch:
                u.ziele[h] = noch
            else:
                u.ziele.pop(h, None)
        return o

    def _sammeln(self, u):
        """-> Dinge, die es auf Vorrat besorgen könnte"""
        o, gebraucht = [], {k for w in self.modell.wissen.values() for k in w.voraus}
        for f, preis in u.plan.preis.items():
            w = self.modell.wissen.get(u.plan.weg.get(f))
            if f.startswith("hat:") and w and w.gut and f[4:] not in self.hergegeben:
                v = (self.SUCHE if u.noete and not self.lage.get(f) and self._unerprobt(f[4:], u.noete) else 1) * self.SAMMELN * self.neugier.sammelwert(f, self.lage, gebraucht) / (1 + preis / 10) ** 0.5
                o.append((v, f, True))
        return o

    # --- Wählen ---

    def _waehle(self, kandidaten, u):
        """Der reizvollste Kandidat, zu dem es einen Weg gibt, der es nicht umbringt. -> Handlung oder None"""
        plan, geprueft = u.plan, set()
        while kandidaten:
            v, x, mit_plan = kandidaten.pop(0)
            if v < 0 and not mit_plan and (self.pech or any(n >= self.GENUG for n in self.umsonst.values())):
                return None                     # lieber Vergebliches noch einmal als etwas Tödliches
            tipp = u.geraten.get(x) == v
            if not mit_plan:
                self.warum = f"{'tipp' if tipp else 'vermutung' if x in u.ziele else 'neugier'}: {x} ({v:.2f})"
                return self._wage(x, 1.0, plan) or x if self.wagemut else x
            if u.ziele.get(x):                  # erst das Vermutete besorgen
                k = min(u.ziele[x], key=lambda k: (k.startswith("in_hand:"), not k.startswith("hat:"), plan.preis.get(k, UNENDLICH), k))
                kette = plan.schritte(k)
                if kette and "@" not in kette[-1] and self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                    self.warum = f"{'tipp' if tipp else 'vermutung'}: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                    return kette[-1]
                continue
            kette = plan.schritte(x) if x.startswith("hat:") else plan.schritte_zu(x)
            if not kette:
                continue
            if (s := self._verleidet(x, kette, geprueft)) < 1:
                insort(kandidaten, (v * s, x, mit_plan), key=lambda k: (-k[0]))
                continue
            if "@" in kette[-1] or self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                continue
            self.warum = f"neugier: {x} ({v:.2f}) über " + " < ".join(kette[:6])
            if self.s.pruefend and len(kette) > 1 and u.zufall.random() < self.ZWEIFEL:
                k = self._zweifel(kette)
                if k and not self._gesperrt(k) and self._mut(k, *self.modell.erwarte(k)[::2], v):
                    return k
            return kette[-1]
        return None

    def _verleidet(self, x, kette, geprueft):
        """Was unterwegs Ärger bringt oder aus dem Schutz führt, verleidet das Ganze, jedes nur einmal. -> Faktor, 1 = gar nicht"""
        if self.besitz and x.startswith("hat:") and x not in geprueft:
            geprueft.add(x)
            if (s := min((self._schonung(h) for h in kette if self.besitz.woraus(h)), default=1.0)) < 1:
                return s
        if self.sicherheit and (x, "bleiben") not in geprueft:       # der erste Schritt dahin führt vielleicht aus dem Schutz
            geprueft.add((x, "bleiben"))
            return self.sicherheit.bleiben(kette[-1], self.lage, self.w["ich"]["pos"][1])
        return 1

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
