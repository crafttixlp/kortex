"""Gehirn: verbindet die Bereiche. Eingabe: Wahrnehmung und Ergebnis, Ausgabe: Handlung mit Begründung."""
import random
from dataclasses import dataclass, replace

from . import ziele
from .aufmerksamkeit import REAKTION, Aufmerksamkeit
from .beduerfnisse import NAMEN, dringlichkeit
from .gedaechtnis import Ortsgedaechtnis, Tagebuch
from .lage import aenderung, lage_aus
from .lernen import erfuellt, lerne
from .merkmale import merkmale
from .neugier import Neugier
from .strom import JE_ERLEBNIS, Gedankenstrom
from .planung import UNENDLICH, Plan, aufschlag, entfernung
from .selbstbild import BEKANNT, NEU, Selbstbild, kenntnis
from .weltmodell import Weltmodell, ursachen


@dataclass
class Schalter:
    """Jeder Bereich einzeln abschaltbar, um zu messen, ob er etwas bringt."""
    gedaechtnis: bool = True
    beduerfnisse: bool = True
    weltmodell: bool = True
    neugier: bool = True
    planung: bool = True
    bremse: bool = True
    vorsicht: bool = True       # Neugier hält Abstand zu Gefährlichem
    satt: bool = True           # satt gescheitertes Essen spricht nicht gegen das Essen
    satt_genau: bool = True     # ... und auch nicht dafür, dass dabei etwas gefehlt hätte
    billig_zuerst: bool = True  # billigste Zutat zuerst holen, kein Pendeln
    aufmerksamkeit: bool = True # reagiert mitten in einer Handlung auf Plötzliches, wenn der Körper es meldet
    nachsehen: bool = False     # bricht dafür auch ab, um zu Neuem hinzugehen
    gedankenstrom: str = "an"   # "" aus, "still" denkt, redet aber nicht mit, Vergleich: "zufall" rät, "stur" probiert bloß alles nochmal
    netze: str = "wachsend"     # "" aus, "wachsend" nur wo Regeln versagen, "immer" überall (Vergleich)
    selbstbild: bool = True     # kennt den eigenen Irrtum und berichtigt mit dem Wagemut zusammen die Schätzungen
    wagemut: object = "allein"  # True, False oder "allein": nur, solange die Aufmerksamkeit nicht mitläuft. Leben zuerst; wie viel Gefahr es annimmt, hängt davon ab, wie sehr es etwas will
    ruhen: bool = True          # Gescheitertes ruht immer länger, Greifbares bekommt ein paar ernsthafte Versuche
    notsuche: bool = True       # weiß es gegen eine Not kein Mittel, sucht es gezielt danach (nur wo der Körper "hilft" meldet)
    ueben: bool = False         # übt ungefährlich, was sein Ziel verlangt und noch nicht sicher klappt (aus: mehr Tode)


class Gehirn:
    ABSCHWEIFEN = 0.10          # so oft folgt es der Neugier, obwohl es einen Plan hat

    ZWEIFEL = 0.3               # so oft wird eine vermutete Voraussetzung überprüft
    VERBOTEN = 0.5              # ab dieser Todesgefahr bremst es sich ganz
    WAGNIS = 0.25               # mehr Todesgefahr nimmt die Neugier mit Vorsicht nicht in Kauf
    AUSGERUHT = 0.85            # so viel Leben braucht sie für unbekannte Gefahren
    RESERVE = 0.8               # sie rechnet dabei, als hätte sie nur so viel von ihrem Leben
    OHNE_VERMUTETES = 1.0       # so viel vom Reiz bleibt, solange das Vermutete noch fehlt
    AUSSICHTSLOS = 0.1          # so viel vom Reiz bleibt, wenn eine Einsicht dagegen spricht
    NAHELIEGEND = 0.5           # Reiz, wenn er vermutet, dass er bloß hingehen muss
    VERMUTUNG = 0.25            # Reiz, eine eigene Vermutung zu prüfen (Unbekanntes mit guten Aussichten: bis 1)
    VORSICHTIG, BEREIT = 0.12, 0.5  # angenommene Todesgefahr: ohne besonderen Wunsch, bei größtem Wunsch
    NOT = 0.2                   # Reiz von Bekanntem, solange es gegen eine Not kein Mittel weiß
    SUCHE = 4.0                 # Reiz von allem, was in der Not neu helfen könnte
    NEUER_VERSUCH = 0.4         # Reiz, etwas Gescheitertes zu wiederholen, wenn es nun greifbar ist
    TOD = 1.5                   # so viel mal mehr als das Leben, das es noch hatte, hat ein Tod wohl gekostet
    ERNSTHAFT = 3               # so oft probiert es Greifbares, bevor es aufgibt: Einmal kann Pech sein
    UEBEN = 0.15                # Reiz des Übens, nimmt mit der Zahl der Versuche ab
    SAMMELN = 0.3               # Gewicht von Sammeln gegenüber Ausprobieren

    def __init__(self, hallo, fernziele=(), saat=0, schalter=None, tagebuch=None, grundwissen=None,
                 mitschreiben=False):
        self.s = schalter or Schalter()
        self.fernziele = [tuple(z) for z in fernziele]
        self.saat, self.welt = saat, hallo.get("welt")
        self.mitschrift = [] if mitschreiben else None      # Erfahrungen ohne Orte, fürs Grundwissen
        self.weite = hallo.get("sichtweite") or 16
        self.faehig = {}
        for f in hallo["faehigkeiten"]:
            a = (f.get("argumente") or [None])[0]
            self.faehig[f["name"]] = a
        # Angeborenes, wenn der Körper es meldet: "hilft": ["hunger"] heißt, diese Fähigkeit ist dafür da
        self.instinkt = {f["name"]: set(f.get("hilft") or ()) for f in hallo["faehigkeiten"]}
        self.orte, self.modell, self.neugier = Ortsgedaechtnis(), Weltmodell(satt=self.s.satt, satt_genau=self.s.satt_genau, tod_zaehlt=not self.s.ruhen), Neugier()
        self.selbst = Selbstbild() if self.s.selbstbild and self.s.weltmodell else None
        self.aufmerksamkeit = Aufmerksamkeit(self.s.nachsehen) if self.s.aufmerksamkeit else None
        self.strom = Gedankenstrom(saat, self.s.gedankenstrom == "zufall", self.s.gedankenstrom == "stur") if self.s.gedankenstrom else None
        self.gedacht = 0                        # Gedanken seit der letzten Handlung, zusätzlich zu den üblichen
        wach = bool(self.aufmerksamkeit) and set(REAKTION.values()) <= set(hallo.get("reaktionen") or ())
        # Beides zusammen kam gemessen weniger weit als Aufmerksamkeit allein. Dann lernt das Selbstbild nur mit.
        self.wagemut = self.s.wagemut is True or self.s.wagemut == "allein" and not wach
        self.berichtigt = bool(self.selbst) and not (wach and self.s.wagemut == "allein")
        self.netze = None
        if self.s.netze:
            try:
                from .netze import WachsendeNetze   # numpy wird nur hier gebraucht
                self.netze = WachsendeNetze(saat, immer=self.s.netze == "immer")
            except ImportError:                 # läuft auch ohne, dann wie vor den Netzen
                print("Hinweis: numpy fehlt, Kortex läuft ohne Netze.")
                self.s = replace(self.s, netze="", vorsicht=False)
        self.besiegt, self.bekannt = {}, {"block": set(), "wesen": set(), "gegenstand": set()}
        self.tempo = 5.0                        # Ticks je Block, wird gelernt
        self.nr, self.bisher, self.w, self.lage = 0, None, None, None
        self.warum, self._merkmale = "", {}
        self.tagebuch = Tagebuch(tagebuch) if tagebuch else None
        if self.tagebuch:
            self.welt, grundwissen = self.tagebuch.beginne(self.welt, grundwissen)
        if grundwissen:
            grundwissen.gib_an(self)
        if self.tagebuch:
            for e in self.tagebuch.alle():      # dasselbe Leben geht weiter
                self._verarbeite(e)

    # --- Wahrnehmen und Lernen -------------------------------------------------

    def wahrnehmen(self, w):
        """Neue Wahrnehmung ohne abgeschlossene Handlung (z. B. nach dem Start)."""
        self._sieh(w)
        self.w, self.lage, self._merkmale = w, lage_aus(w, self.besiegt), {}

    def _sieh(self, w):
        if not self.s.gedaechtnis:
            self.orte.leeren()
        bl, we = w.get("bloecke") or [], w.get("wesen") or []
        self.bekannt["block"].update(b["name"] for b in bl)
        self.bekannt["wesen"].update(x["art"] for x in we)
        self.bekannt["gegenstand"].update(w.get("inventar") or {})
        self.orte.sieh([(b["name"], b["pos"]) for b in bl] + [(x["art"], x["pos"]) for x in we],
                       w["ich"]["pos"], w["ich"].get("dimension"), w["t"], self.weite)

    def erlebe(self, handlung, ergebnis, danach, ereignisse=(), vorfall=None):
        """Eine Handlung ist zu Ende: speichern, dann daraus lernen.
        vorfall: was unterwegs plötzlich geschah (siehe aufmerksamkeit.py)"""
        e = {"vor": self.w, "handlung": handlung, "ergebnis": ergebnis, "nach": danach,
             "ereignisse": list(ereignisse), "bisher": self.bisher}
        if vorfall:
            e["vorfall"] = vorfall
        if self.gedacht:
            e["gedacht"] = self.gedacht         # damit ein Neustart denselben Strom ergibt
        if self.tagebuch:
            self.tagebuch.schreibe(self.nr, e)
        self._verarbeite(e)

    def denke(self):
        """Weiterdenken, während nichts passiert. -> der Gedanke"""
        if self.strom and self.lage is not None:
            self.gedacht += 1
            return self.strom.denke(self)

    def _verarbeite(self, e):
        if self.strom and self.gedacht < e.get("gedacht", 0):       # Neustart: Zwischengedanken nachholen
            if self.w is None:
                self.wahrnehmen(e["vor"])
            while self.gedacht < e["gedacht"]:
                self.denke()
        self.gedacht = 0
        if self.w is None or self.w["t"] != e["vor"]["t"]:
            self.wahrnehmen(e["vor"])
        vor, w0, h, erg = self.lage, self.w, e["handlung"], e["ergebnis"]
        tot = any(x["art"] == "tod" for x in e["ereignisse"])
        for x in e["ereignisse"]:
            if x["art"] == "besiegt":
                a = x["daten"]["art"]
                self.besiegt[a] = self.besiegt.get(a, 0) + 1
        self.bisher = e["bisher"]
        if self.selbst:                         # was es vorher gesagt hätte, ohne das Selbstbild
            voraus, _, p, _ = self.modell.erwarte(h)
            gesagt = self._roh(h, voraus, p if erfuellt(voraus, vor) else 0.0)
        self.wahrnehmen(e["nach"])
        self.nr += 1
        vorfall, erklaert = e.get("vorfall"), 0.0
        if vorfall and self.aufmerksamkeit:
            erklaert = self.aufmerksamkeit.lerne(vorfall, tot)
        if vorfall and vorfall["reaktion"]:     # abgebrochen ist nicht gescheitert: über die Handlung nichts lernen
            return
        delta = aenderung(vor, self.lage)
        ok = bool(erg["ok"]) and not tot
        dauer = max(1, e["nach"]["t"] - w0["t"])
        schaden = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
        verlust = 1.0 if tot else max(schaden, -delta.get("leben", 0), 0)
        if tot and self.s.ruhen:                # Wer mit 8 % Leben beim Holzhacken stirbt, hat nichts Tödliches getan
            verlust = min(1.0, max(schaden, self.TOD * vor.get("leben", 1)))
        if not tot:
            verlust = max(0, verlust - erklaert)
        if h.startswith("gehe_zu:") and ok:
            d = entfernung(w0["ich"]["pos"], e["nach"]["ich"]["pos"])
            if d > 1:
                self.tempo += 0.1 * (dauer / d - self.tempo)
        wo = self._gebiet(e["nach"])
        neue_gegend = wo != self._gebiet(w0)
        x = {k: v for k, v in merkmale(w0, vor, h.partition(":")[2]).items() if not k.startswith("hat:")}
        erfahrung = h, vor, delta, ok, dauer, verlust, erg.get("fehlt"), neue_gegend, x
        if self.mitschrift is not None:
            self.mitschrift.append(erfahrung)
        if self.selbst:
            self.selbst.lerne(h, self.modell.wissen.get(h), gesagt, ok, tot)
        if self.s.weltmodell:
            lerne(erfahrung, self.modell, self.neugier, self.netze, wo if neue_gegend else None)
        if self.strom:
            self.strom.erlebt(self, h, vor, ok, tot, verlust)
            for _ in range(JE_ERLEBNIS):
                self.strom.denke(self)

    def _einschaetzen(self, h, voraus, p, leben=None):
        """Wie _roh, aber um den bekannten eigenen Irrtum berichtigt."""
        p, risiko = self._roh(h, voraus, p, leben)
        if self.berichtigt:
            w = self.modell.wissen.get(h)
            p = self.selbst.sage("gelingen", h, w, p)
            if self.s.bremse and kenntnis(w) == NEU:    # Bekanntes schätzt das Weltmodell schon richtig
                risiko = self.selbst.sage("gefahr", h, w, risiko)
        return p, risiko

    def _roh(self, h, voraus, p, leben=None):
        """-> (gelingen, todesgefahr). Wo ein Netz mitredet und die Lage passt, zählt das Netz."""
        leben, risiko = self.lage.get("leben", 1) if leben is None else leben, None
        if self.netze and erfuellt(voraus, self.lage):
            arg = h.partition(":")[2]
            x = self._merkmale.get(arg)
            if x is None:
                x = self._merkmale[arg] = merkmale(self.w, self.lage, arg)
            netz_p, risiko = self.netze.gelingen(h, x), self.netze.risiko(h, x, leben)
            p = p if netz_p is None else netz_p
        if not self.s.bremse:
            return p, 0
        return p, self.modell.risiko(h, leben) if risiko is None else risiko

    @staticmethod
    def _gebiet(w):
        x, _, z = w["ich"]["pos"]
        return w["ich"].get("dimension"), x // 16, z // 16

    # --- Entscheiden -----------------------------------------------------------

    def _moeglich(self):
        """Alle Handlungen, die es überhaupt kennt."""
        dim = self.w["ich"].get("dimension")
        for name, a in self.faehig.items():
            if a is None:
                yield name
            elif a["art"] == "ort":
                for d, x in sorted(self.orte.orte, key=str):
                    if d == dim and "nahe:" + x not in self.lage:
                        yield f"{name}:{x}"
            else:
                for x in a.get("werte") or sorted(self.bekannt[a["art"]]):
                    yield f"{name}:{x}"

    def _optionen(self):
        dim, pos = self.w["ich"].get("dimension"), self.w["ich"]["pos"]
        o, jetzt = {}, ursachen(self.lage)
        for h in self._moeglich():
            voraus, folgen, p, dauer = self.modell.erwarte(h)
            w = self.modell.wissen.get(h)
            if w and not w.gut and self.neugier.neues(
                    h, jetzt, self.modell, {k: n for k, n in voraus.items() if k not in jetzt}) == 0 and all(
                    self.lage.get(k, 0) >= n for k, n in voraus.items() if not k.startswith("nahe:")):
                continue                        # so schon gescheitert und nichts Neues dazugekommen
            if "hunger" in folgen and w and self.lage.get("hunger", 1) > w.satt_ab:
                continue                        # satt
            if "leben" in folgen and self.lage.get("hunger", 1) < w.hunger_ab:
                voraus = {**voraus, "hunger": w.hunger_ab}      # hungrig heilt es nicht: erst essen
            p, risiko = self._einschaetzen(h, voraus, p)
            verb, _, arg = h.partition(":")
            a = self.faehig[verb]
            if a and a["art"] == "ort":
                dauer = self.tempo * entfernung(pos, self.orte.naechster(arg, dim, pos))
                voraus, folgen = {}, {"nahe:" + arg: folgen.get("nahe:" + arg, (0.9, 1))}
            if risiko > self.VERBOTEN:
                continue
            o[h] = (voraus, folgen, p, aufschlag(1 + dauer / 20, risiko))
        for d, x in self.orte.orte:             # Dinge in anderen Dimensionen: erst hinüber, dann hingehen
            if d != dim:
                for verb, a in self.faehig.items():
                    if a and a["art"] == "ort":
                        o[f"{verb}:{x}@{d}"] = ({f"in:{d}": 1}, {"nahe:" + x: (0.9, 1)}, 0.9, 30)
        return o

    def entscheide(self):
        """-> (handlung, fähigkeit, argumente)"""
        zufall = random.Random(f"{self.saat}/{self.nr}")
        moeglich = list(self._moeglich())
        h = None
        plan = Plan(self.lage, self._optionen(), self.s.billig_zuerst) if self.s.weltmodell else None
        liste = ziele.reihenfolge(self.lage, self.fernziele, self.bisher, self.s.beduerfnisse)
        fern = sorted((z for z in liste if z[1] == "fernziel"),
                      key=lambda z: plan.preis.get(z[2][0], UNENDLICH) if plan else 0)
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
        verb, _, arg = h.partition(":")
        a = self.faehig[verb]
        if a is None:
            return h, verb, {}
        ich = self.w["ich"]
        wert = list(self.orte.naechster(arg, ich.get("dimension"), ich["pos"])) if a["art"] == "ort" else arg
        return h, verb, {a["name"]: wert}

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

    def _uebungswert(self, h, p):
        """Üben lohnt, wenn die Fähigkeit dem Fernziel dient, schon einmal klappte und noch unsicher ist."""
        verb, w = h.partition(":")[0], self.modell.wissen.get(h)
        arten = self.modell.muster_folge.get(verb, ())
        if kenntnis(w) != BEKANNT or not any(z[0].partition(":")[0] in arten and self.lage.get(z[0], 0) < z[1]
                                             for z in self.fernziele):
            return 0.0
        return self.UEBEN * Selbstbild.ungewiss(p) / (1 + w.versuche / 20)

    def _zweifel(self, kette):
        """Aberglaube prüfen: Geht es vielleicht auch ohne die vermutete Voraussetzung?"""
        jetzt = ursachen(self.lage)
        for h in kette[:-1]:
            w = self.modell.wissen.get(h)
            if w and w.gut and self.neugier.neues(h, jetzt, self.modell) >= 1 and all(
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

    def _unerprobt(self, ding, noete):
        """Hat es mit diesem Ding noch nichts versucht, das von Natur aus gegen die Not hilft?"""
        verben = [v for v, hilft in self.instinkt.items() if hilft & set(noete)]
        return not verben or any(f"{v}:{ding}" not in self.modell.wissen for v in verben)

    def _neugierig(self, moeglich, plan, zufall):
        if not self.s.neugier:
            self.warum = "zufall"
            return zufall.choice(moeglich)
        jetzt = ursachen(self.lage)
        kandidaten, ziele_v = [], {}            # ziele_v: was für eine Vermutung erst besorgt wird
        ernst = max(dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT
        noete = [k for k, d in dringlichkeit(self.lage).items() if d >= ziele.FERNZIEL_WERT and any(
            k in v for v in self.instinkt.values()) and not (
            plan and plan.schritte(k))] if self.s.notsuche else []
        not_ = not noete and self.wagemut and ernst
        geht = self.w.get("geht") or {}         # was der Körper sicher weiß: {fähigkeit: [argumente]}, leer = gar nicht
        mitreden = self.strom and self.s.gedankenstrom != "still" and not ernst      # Hunger und Gefahr gehen vor
        for h in moeglich:
            verb, _, arg = h.partition(":")
            if verb in geht and (arg or None) not in geht[verb] and not (
                    (w := self.modell.wissen.get(h)) and w.gut):
                continue
            voraus, folgen, p, dauer = self.modell.erwarte(h)
            fehlt = {k: n for k, n in voraus.items() if self.lage.get(k, 0) < n}
            v = self.neugier.wert(h, jetzt, self.modell, fehlt)
            if self.s.ueben and not fehlt:
                v += self._uebungswert(h, self._einschaetzen(h, voraus, p)[0])
            w = self.modell.wissen.get(h)
            if self.s.ruhen:
                greifbar = arg and not (w and w.gut) and self._greifbar(h)
                n = w.ernsthaft if w else 0
                wach = 1.0 if greifbar and n < self.ERNSTHAFT else self.neugier.ausgeruht(h, jetzt, self.modell, fehlt)
                if greifbar and wach == 1.0:    # Greifbares verdient ein paar Versuche, auch wenn Ähnliches nie gelang
                    v = max(v, self.NEUER_VERSUCH / (1 + n) / (1 + self._abstand(arg) / 10))
                v *= wach
            if not_ and folgen and not any(k in folgen for k in NAMEN):
                v *= self.NOT                   # Bekanntes hilft hier nicht: Not macht erfinderisch
            weg = 0
            if fehlt:                           # erst Voraussetzungen schaffen, dann ausprobieren
                weg = plan.kosten(fehlt) if plan and self.s.planung and h in plan.optionen else UNENDLICH
                if weg == UNENDLICH:
                    v, weg = 0.02 * v, 0
            if mitreden and (noch := self.strom.fehlt(h, self.lage)) is not None:      # eigene Vermutung prüfen
                w2 = plan.kosten(noch) if noch and plan and h in plan.optionen else 0 if not noch else UNENDLICH
                # was er sofort oder durch bloßes Hingehen prüfen kann, reizt mehr
                reiz = self.VERMUTUNG if any(not k.startswith("nahe:") for k in noch) else self.NAHELIEGEND
                reiz *= self.strom.lohn(h)          # so weit hat ihm diese Art Gedanke bisher geholfen
                if w2 < UNENDLICH and reiz > v:
                    v, weg = reiz, w2
                    ziele_v[h] = noch
                elif noch and not fehlt:        # er vermutet, was noch fehlt: so wie jetzt lohnt es kaum
                    v *= self.OHNE_VERMUTETES
            elif mitreden and self.strom.ruht(h, self.nr):
                v *= self.AUSSICHTSLOS
            v /= (1 + (dauer / 20 + weg) / 10) ** 0.5
            if self.s.vorsicht:
                v *= v and self._mut(h, voraus, p, v)
            elif risiko := self._einschaetzen(h, voraus, p)[1]:
                v *= (1 - risiko) ** 2 if risiko <= self.VERBOTEN else 0
            if noete:                           # erst hier: Hoffnung macht nicht leichtsinnig
                v *= self._hoffnung(h, noete)
            kandidaten.append((v + 1e-6 * zufall.random(), h, bool(weg)))
        if plan and self.s.planung:             # oder etwas besorgen, das neue Versuche möglich macht
            gebraucht = {k for w in self.modell.wissen.values() for k in w.voraus}
            for f, preis in plan.preis.items():
                w = self.modell.wissen.get(plan.weg.get(f))
                if f.startswith("hat:") and w and w.gut:
                    v = (self.SUCHE if noete and not self.lage.get(f) and self._unerprobt(f[4:], noete) else 1) * self.SAMMELN * self.neugier.sammelwert(f, self.lage, gebraucht) / (1 + preis / 10) ** 0.5
                    kandidaten.append((v, f, True))
        for v, x, mit_plan in sorted(kandidaten, reverse=True):
            if not mit_plan:
                self.warum = f"{'vermutung' if x in ziele_v else 'neugier'}: {x} ({v:.2f})"
                return self._wage(x, 1.0, plan) or x if self.wagemut else x
            if ziele_v.get(x):                  # erst das Vermutete besorgen
                k = min(ziele_v[x], key=lambda k: (not k.startswith("hat:"), plan.preis.get(k, UNENDLICH), k))
                kette = plan.schritte(k)
                if kette and "@" not in kette[-1] and self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                    self.warum = f"vermutung: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                    return kette[-1]
                continue
            kette = plan.schritte(x) if x.startswith("hat:") else plan.schritte_zu(x)
            if kette and "@" not in kette[-1]:
                if self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                    continue
                self.warum = f"neugier: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                return kette[-1]
        return moeglich[0]
