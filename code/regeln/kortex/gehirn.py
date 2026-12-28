"""Gehirn: verbindet die Bereiche. Eingabe: Wahrnehmung und Ergebnis, Ausgabe: Handlung mit Begründung."""
import random
from dataclasses import dataclass, replace

from . import ziele
from .aufmerksamkeit import REAKTION, Aufmerksamkeit
from .bekannte import GEBEN, Bekannte, eigenwert, ersatz, naechste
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
    verblassen: float = 0.9     # so viel zählt früheres Gelingen im Selbstbild noch, wenn ein gleicher Fall dazukommt; 1 = wie bisher
    heikel: bool = False        # meidet, woran es in diesem Zustand (wenig Leben, verletzt) öfter starb als an anderem
    wagemut: object = "allein"  # True, False oder "allein": nur, solange die Aufmerksamkeit nicht mitläuft. Leben zuerst; wie viel Gefahr es annimmt, hängt davon ab, wie sehr es etwas will
    ruhen: bool = True          # Gescheitertes ruht immer länger, Greifbares bekommt ein paar ernsthafte Versuche
    notsuche: bool = True       # weiß es gegen eine Not kein Mittel, sucht es gezielt danach (nur wo der Körper "hilft" meldet)
    stillstand: bool = True     # was mehrmals nacheinander gar nichts ändert, lässt es, bis sich etwas ändert
    pruefend: bool = True       # überprüft vermutete Voraussetzungen auch, wenn es aus Neugier plant
    zufall_pruefen: bool = True # was bloß zufällig daneben stand, hält es nicht für nötig
    oeffner: bool = True        # lernt aus dem, was der Körper als möglich meldet, was dafür nötig ist
    braucht: bool = True        # plant mit dem, was der Körper als nötig meldet ("braucht")
    werkzeugsinn: bool = True   # will zuerst haben, was wohl Neues möglich macht (Ähnliches hat schon etwas geöffnet)
    scheu: bool = False         # angeschlagen geht es nicht aus Neugier zu Feinden, wo der Körper "feind" meldet (aus: kein belegter Nutzen)
    geht_genau: bool = True     # was laut Körper jetzt nicht geht, versucht es jetzt nicht, auch wenn es schon einmal klappte
    ueben: bool = False         # übt ungefährlich, was sein Ziel verlangt und noch nicht sicher klappt (aus: mehr Tode)
    stufen: bool = False        # grob planen, gleich genug mitnehmen (aus: kein belegter Nutzen)
    muster: bool = True         # schätzt Unbekanntes nach Ähnlichem ein (nur zusammen mit begriffe belegt)
    personen: bool = True       # erkennt andere am Namen, lernt aus dem, was sie tun, und kann etwas geben (nur wo der Körper Namen meldet)
    uebertragen: str = ""       # überträgt Gelerntes nach Eigenschaften, die der Körper meldet: "" aus, "an", Vergleich: "gleich" (alle zählen gleich)
    regeln: str = ""            # findet selbst Regeln über Eigenschaften und prüft sie, bevor es sie benutzt (braucht uebertragen): "" aus, "an", "bewährt" dazu viele kleine Gewichte, die sich ebenso bewähren müssen, Vergleich: "leichtgläubig", "ohne reiz"
    begriffe: str = "und"       # eigene Begriffe: "" aus, "oder", "und", "beide"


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
    GENUG = 8                   # so oft darf eine Handlung nacheinander nichts ändern
    UEBEN = 0.15                # Reiz des Übens, nimmt mit der Zahl der Versuche ab
    GEDULD = 12                 # so viele Schritte bleibt es höchstens an einem Vorhaben
    VORRAT = 24                 # mehr nimmt es auf Vorrat nicht mit
    WERKZEUG = 6.0              # so viel mehr reizt, was wohl Neues möglich macht
    SAMMELN = 0.3               # Gewicht von Sammeln gegenüber Ausprobieren

    def __init__(self, hallo, fernziele=(), saat=0, schalter=None, tagebuch=None, grundwissen=None,
                 mitschreiben=False):
        self.s = schalter or Schalter()
        self.fernziele = [tuple(z) for z in fernziele]
        self.saat, self.welt = saat, hallo.get("welt")
        self.mitschrift = [] if mitschreiben else None      # Erfahrungen ohne Orte, fürs Grundwissen
        self.sichten = []                       # dazu, was wann möglich war
        self.weite = hallo.get("sichtweite") or 16
        self.faehig = {}
        for f in hallo["faehigkeiten"]:
            a = (f.get("argumente") or [None])[0]
            self.faehig[f["name"]] = a
        # Angeborenes, wenn der Körper es meldet: "hilft": ["hunger"] heißt, diese Fähigkeit ist dafür da
        self.instinkt = {f["name"]: set(f.get("hilft") or ()) for f in hallo["faehigkeiten"]}
        self.orte, self.modell, self.neugier = Ortsgedaechtnis(), Weltmodell(satt=self.s.satt, satt_genau=self.s.satt_genau, tod_zaehlt=not self.s.ruhen, zufall_pruefen=self.s.zufall_pruefen), Neugier()
        self.selbst = Selbstbild(self.s.verblassen) if self.s.selbstbild and self.s.weltmodell else None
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
        self.oder = self.und = None
        self.vorhaben = None                    # Stufen: [grobes Ziel der Neugier, übrige Schritte, Menge davon am Anfang]
        self.zuletzt_h = None
        self.zuletzt = None                     # (handlung, dabei bekommene Dinge), wenn die letzte gelang
        if self.s.muster:
            from .muster import Muster
            self.neugier.muster = self.modell.muster = Muster()
        self.uebertragen = None
        if self.s.uebertragen:
            from .uebertragen import Uebertragen
            self.uebertragen = Uebertragen(self.s.uebertragen == "gleich", self.s.muster)
            if self.s.regeln:
                from .regeln import Regeln
                if self.s.regeln == "bewährt":
                    from .bewaehrt import Bewaehrt as Regeln
                elif self.s.regeln == "früh":
                    from .frueh import Frueh as Regeln
                self.uebertragen = Regeln(self.s.muster, self.s.regeln != "leichtgläubig", self.s.regeln != "ohne reiz")
            self.neugier.muster = self.modell.muster = self.uebertragen
        if self.s.begriffe:
            from .begriffe import OderBegriffe, UndBegriffe
            self.oder = OderBegriffe() if self.s.begriffe in ("oder", "beide") else None
            self.und = UndBegriffe(saat) if self.s.begriffe in ("und", "beide", "und ohne hat") else None
        self.umsonst = {}                       # handlung -> wie oft sie nichts änderte, seit sich zuletzt etwas änderte
        self.entdeckt = {}                      # fähigkeit -> Argumente, die der Körper schon einmal als möglich gemeldet hat
        self.bekannte = Bekannte(saat) if self.s.personen else None
        self.feinde = set()                     # Arten, die der Körper als feindlich meldet
        self.besiegt, self.bekannt = {}, {"block": set(), "wesen": set(), "gegenstand": set()}
        self.tempo = 5.0                        # Ticks je Block, wird gelernt
        self.nr, self.bisher, self.w, self.lage = 0, None, None, None
        self.warum, self._merkmale = "", {}
        self.tagebuch = Tagebuch(tagebuch) if tagebuch else None
        if self.tagebuch:
            self.welt, grundwissen = self.tagebuch.beginne(self.welt, grundwissen)
        if grundwissen:
            grundwissen.gib_an(self)
        if self.s.oeffner and not self.modell.oeffner:
            from .oeffner import Oeffner
            self.modell.oeffner = Oeffner()
            if self.uebertragen:                # gib_an ersetzt Modell und Neugier
                self.neugier.muster = self.modell.muster = self.uebertragen
        if self.tagebuch:
            for e in self.tagebuch.alle():      # dasselbe Leben geht weiter
                self._verarbeite(e)

    # --- Wahrnehmen und Lernen -------------------------------------------------

    def wahrnehmen(self, w):
        """Neue Wahrnehmung ohne abgeschlossene Handlung (z. B. nach dem Start)."""
        self._sieh(w)
        self.w, self.lage, self._merkmale = w, lage_aus(w, self.besiegt), {}
        if self.uebertragen:
            self.uebertragen.lage = self.lage
        if self.oder:
            self.oder.ergaenze(self.lage)
        if self.mitschrift is not None and w.get("geht"):
            self.sichten.append((w["geht"], {k: n for k, n in self.lage.items() if k.startswith(("hat:", "nahe:"))}))
        if self.modell.oeffner:
            self.modell.oeffner.sieh(w, self.lage, self.entdeckt, self.faehig, self.modell,
                                      {v for v, hilft in self.instinkt.items() if hilft})
        if self.uebertragen and self.s.regeln:
            for verb, args in (w.get("geht") or {}).items():
                if (a := self.faehig.get(verb)) and a["art"] == "block":
                    for x in sorted({b["name"] for b in w.get("bloecke") or []}):
                        self.uebertragen.beobachte(f"{verb}:{x}", self.lage, x in args)
        if self.s.braucht:
            for verb, dinge in (w.get("braucht") or {}).items():
                for x, b in dinge.items():
                    self.modell.bedarf[f"{verb}:{x}"] = {**{"hat:" + k: n for k, n in (b.get("hat") or {}).items()},
                                                         **{"nahe:" + k: 1 for k in b.get("nahe") or ()}}

    def _sieh(self, w):
        if not self.s.gedaechtnis:
            self.orte.leeren()
        bl, we = w.get("bloecke") or [], w.get("wesen") or []
        self.bekannt["block"].update(b["name"] for b in bl)
        self.bekannt["wesen"].update(x["art"] for x in we)
        for verb, args in (w.get("geht") or {}).items():
            if verb in self.faehig and self.faehig[verb] and self.faehig[verb]["art"] != "ort":
                self.entdeckt.setdefault(verb, set()).update(x for x in args if x)
        self.feinde.update(x["art"] for x in we if x.get("feind"))
        self.bekannt["gegenstand"].update(w.get("inventar") or {})
        if self.uebertragen:
            self.uebertragen.sieh(w.get("eigenschaften"))
        self.orte.sieh([(b["name"], b["pos"]) for b in bl] + [(x["art"], x["pos"]) for x in we],
                       w["ich"]["pos"], w["ich"].get("dimension"), w["t"], self.weite)

    def erlebe(self, handlung, ergebnis, danach, ereignisse=(), vorfall=None):
        """Eine Handlung ist zu Ende: speichern, dann daraus lernen.
        vorfall: was unterwegs plötzlich geschah (siehe aufmerksamkeit.py)"""
        if self.bekannte:                       # was eine Gabe jetzt wert ist, gehört zum Erlebnis
            ereignisse = [{**x, "daten": {**x["daten"], "wert": self._wert(x["daten"]["name"], x["daten"].get("anzahl", 1))}}
                          if x["art"] == "von_person" and x["daten"]["was"] == "gabe" else x for x in ereignisse]
        e = {"vor": self.w, "handlung": handlung, "ergebnis": ergebnis, "nach": danach,
             "ereignisse": list(ereignisse), "bisher": self.bisher}
        if vorfall:
            e["vorfall"] = vorfall
        if self.gedacht:
            e["gedacht"] = self.gedacht         # damit ein Neustart denselben Strom ergibt
        if self.tagebuch:
            self.tagebuch.schreibe(self.nr, e)
        self._verarbeite(e)

    def _wert(self, ding, anzahl, weg=False):
        """0..1: Wie sehr nützt ihm das (weg: wie sehr fehlte es ihm)?"""
        lage = self.lage
        if weg:
            lage = {**lage, "hat:" + ding: max(0, lage.get("hat:" + ding, 0) - anzahl)}
        gebraucht = {k for w in self.modell.wissen.values() for k in w.voraus}
        satt = lage.get("hunger", 1) >= 0.8 or lage.get("hat:" + ding, 0) > 0
        hilft = not satt and any("hunger" in w.folgen for h, w in self.modell.wissen.items() if h.partition(":")[2] == ding)
        return round(eigenwert(ding, anzahl, lage, gebraucht, hilft), 3)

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
        ziel = h.startswith("gehe_zu:") and self.orte.naechster(h[8:], w0["ich"].get("dimension"), w0["ich"]["pos"])
        self.wahrnehmen(e["nach"])
        self.nr += 1
        if self.s.stillstand:
            if ziel and erg["ok"] and "nahe:" + h[8:] not in self.lage:
                self.orte.vergiss(h[8:], w0["ich"].get("dimension"), ziel)      # angekommen, aber es ist nicht da
            if any(k not in NAMEN for k in aenderung(vor, self.lage)) or self._gebiet(e["nach"]) != self._gebiet(w0):
                self.umsonst.clear()
            else:
                self.umsonst[h] = self.umsonst.get(h, 0) + 1
        if self.selbst:                         # auch Abgebrochenes: Es geht um den Zustand, nicht um die Handlung
            weg = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
            self.selbst.erlebt(vor.get("leben", 1), h.partition(":")[0], tot, weg)
        vorfall, erklaert = e.get("vorfall"), 0.0
        fremd = [x["daten"] for x in e["ereignisse"] if x["art"] == "von_person"] if self.bekannte else []
        if self.bekannte:
            self.bekannte.erlebe(w0, h, bool(erg["ok"]) and not tot, e["ereignisse"], e["nach"]["t"], self.nr)
            if h.partition(":")[0] == GEBEN:    # was dabei herauskommt, hängt an der Person, nicht an Regeln über Dinge
                return
        if vorfall and self.aufmerksamkeit:
            erklaert = self.aufmerksamkeit.lerne(vorfall, tot)
        if vorfall and vorfall["reaktion"]:     # abgebrochen ist nicht gescheitert: über die Handlung nichts lernen
            return
        delta = {k: v for k, v in aenderung(vor, self.lage).items() if not k.startswith("begriff:")}
        for x in fremd:                         # Geschenktes hat er nicht mit dieser Handlung verdient
            if x["was"] == "gabe" and (k := "hat:" + x["name"]) in delta:
                delta[k] -= x.get("anzahl", 1)
                if not delta[k]:
                    del delta[k]
        ok = bool(erg["ok"]) and not tot
        dauer = max(1, e["nach"]["t"] - w0["t"])
        schaden = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
        schlaege = sum(x.get("menge") or 0 for x in fremd if x["was"] == "schaden")
        if schlaege and not naechste(w0, h.partition(":")[2]):      # Schläge anderer sagen nichts über die Handlung
            if tot and schlaege >= schaden / 2:
                return
            schaden -= schlaege
            if delta.get("leben", 0) < 0:
                delta["leben"] = min(0, delta["leben"] + schlaege)
        verlust = 1.0 if tot else max(schaden, -delta.get("leben", 0), 0)
        if tot and self.s.ruhen:                # Wer mit 8 % Leben beim Holzhacken stirbt, hat nichts Tödliches getan
            verlust = min(1.0, max(schaden, self.TOD * vor.get("leben", 1)))
        if not tot:
            verlust = max(0, verlust - erklaert)
        if h.startswith("gehe_zu:") and ok:
            d = entfernung(w0["ich"]["pos"], e["nach"]["ich"]["pos"])
            if d > 1:
                self.tempo += 0.1 * (dauer / d - self.tempo)
        self.zuletzt_h = h
        self.zuletzt = (h, [k for k, n in delta.items() if n > 0 and k.startswith("hat:")]) if ok else None
        wo = self._gebiet(e["nach"])
        neue_gegend = wo != self._gebiet(w0)
        x = {k: v for k, v in merkmale(w0, vor, h.partition(":")[2]).items() if not k.startswith("hat:")}
        erfahrung = h, vor, delta, ok, dauer, verlust, erg.get("fehlt"), neue_gegend, x
        if self.mitschrift is not None:
            self.mitschrift.append(erfahrung)
        if self.selbst:
            self.selbst.lerne(h, self.modell.wissen.get(h), gesagt, ok, tot)
        if self.s.weltmodell:
            if self.und and erfuellt(self.modell.erwarte(h)[0], vor):
                alt = self.modell.wissen.get(h)
                alt = alt.verlust if alt else self.modell.verluste.get(h.partition(":")[0]) or (0.0,)
                self.und.lerne(h, x if "ohne" in self.s.begriffe else {**x, **{k: 1.0 for k in vor if k.startswith("hat:")}}, verlust, sum(alt) / len(alt))
            if self.uebertragen and self.s.regeln:
                self.uebertragen.erlebt(h, vor, ok, verlust)
            lerne(erfahrung, self.modell, self.neugier, self.netze, wo if neue_gegend else None)
            if self.oder and self.oder.lerne(self.modell, h):
                self.oder.ergaenze(self.lage)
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
            if self.s.heikel and self.s.bremse:
                risiko = max(risiko, self.selbst.heikel(self.lage.get("leben", 1), h.partition(":")[0]))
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
        if risiko is None and self.und and self.und.lagen and erfuellt(voraus, self.lage):
            risiko = self.und.risiko(h, merkmale(self.w, self.lage, h.partition(":")[2]), leben)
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
            elif a["art"] == "person":          # Geben entscheidet sich an der Person, siehe bekannte.py
                continue
            elif a["art"] == "ort":
                for d, x in sorted(self.orte.orte, key=str):
                    if d == dim and "nahe:" + x not in self.lage:
                        yield f"{name}:{x}"
            else:
                werte = a.get("werte") or sorted(self.bekannt[a["art"]])
                yield from (f"{name}:{x}" for x in werte)
                yield from (f"{name}:{x}" for x in sorted(self.entdeckt.get(name, set()).difference(werte)))

    def _gesperrt(self, h):
        """Hat es zuletzt nur umsonst versucht, oder sagt der Körper, dass das jetzt sicher nicht geht? ("geht" in der Wahrnehmung: {fähigkeit: [argumente]})"""
        verb, _, arg = h.partition(":")
        geht = self.w.get("geht") or {}
        if self.umsonst.get(h, 0) >= self.GENUG:
            return True
        return verb in geht and (arg or None) not in geht[verb]

    def _schonung(self, h):
        """Wen es kennt und wer ihm guttut, den greift es weniger gern an."""
        if not self.bekannte or not h.startswith("angreifen:"):
            return 1.0
        return max(1e-3, self.bekannte.schonung(naechste(self.w, h.partition(":")[2])))

    def _geben(self, plan):
        """-> (handlung, fähigkeit, argumente), wenn es gerade jemandem etwas geben mag"""
        verb = next((n for n, a in self.faehig.items() if n == GEBEN and a and a["art"] == "person"), None)
        if not self.bekannte or not verb or max(dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT:
            return None
        g = self.bekannte.geschenk(self.w, lambda ding, n: max(self._wert(ding, n, weg=True), ersatz(
            n, self.lage.get("hat:" + ding, 0) - n, plan.preis.get("hat:" + ding, UNENDLICH) if plan else 0)))
        if not g:
            return None
        wer, ding, n, reiz = g
        self.bisher, self.warum = "neugier", f"geben: {ding} an {wer} ({reiz:.2f})"
        return f"{verb}:{wer}|{ding}", verb, {self.faehig[verb]["name"]: wer, "gegenstand": ding, "anzahl": n}

    def _erwarte(self, h):
        """Wie weltmodell.erwarte, aber was der Körper jetzt als möglich meldet, braucht nichts weiter."""
        voraus, folgen, p, dauer = self.modell.erwarte(h)
        if self.modell.oeffner and voraus:
            verb, _, arg = h.partition(":")
            if arg and arg in (self.w.get("geht") or {}).get(verb, ()):
                voraus = {k: n for k, n in voraus.items() if self.lage.get(k, 0) >= n}
        return voraus, folgen, p, dauer

    def _optionen(self):
        dim, pos = self.w["ich"].get("dimension"), self.w["ich"]["pos"]
        o, jetzt = {}, ursachen(self.lage)
        for h in self._moeglich():
            voraus, folgen, p, dauer = self._erwarte(h)
            w = self.modell.wissen.get(h)
            if w and not w.gut and h not in self.modell.bedarf and self.neugier.neues(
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
            if risiko > self.VERBOTEN or self.s.geht_genau and self._gesperrt(h) and all(
                    self.lage.get(k, 0) >= n for k, n in voraus.items()):
                continue                        # zu gefährlich, oder es fehlt etwas, das nur der Körper kennt
            o[h] = (voraus, folgen, p, aufschlag(1 + dauer / 20, risiko) / self._schonung(h))
        for b, teile in self.oder.teile.items() if self.oder else ():
            for h, (voraus, folgen, p, kosten) in o.items():    # wer ein Teil besorgt, erfüllt den Begriff
                if da := [folgen[k][0] for k in teile if k in folgen]:
                    o[h] = voraus, {**folgen, b: (max(da), 1)}, p, kosten
        for d, x in self.orte.orte:             # Dinge in anderen Dimensionen: erst hinüber, dann hingehen
            if d != dim:
                for verb, a in self.faehig.items():
                    if a and a["art"] == "ort":
                        o[f"{verb}:{x}@{d}"] = ({f"in:{d}": 1}, {"nahe:" + x: (0.9, 1)}, 0.9, 30)
        return o

    def entscheide(self):
        """-> (handlung, fähigkeit, argumente)"""
        zufall = random.Random(f"{self.saat}/{self.nr}")
        if self.uebertragen:
            self.uebertragen.takt += 1
        moeglich = list(self._moeglich())
        h = None
        plan = Plan(self.lage, self._optionen(), self.s.billig_zuerst) if self.s.weltmodell else None
        if gabe := self._geben(plan):
            return gabe
        if self.uebertragen and plan:
            self.uebertragen.preis = plan.preis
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
            if self.s.stufen and art == "fernziel" and (mehr := self._gleich_genug(plan, {ziel[0]: ziel[1]}, ziel[0])):
                h, self.bisher = mehr, art
                break
            if zufall.random() < self.ZWEIFEL:
                k = self._zweifel(kette) or k
            h, self.bisher = k, art
            self.warum = f"{art}: {ziel[0]} über " + " < ".join(kette[:6])
            break
        if h is None and self.s.stufen:
            h = self._bleib_dran(plan)
            self.bisher = "neugier"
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

    def _bleib_dran(self, plan):
        """Stufen: ein angefangenes Vorhaben der Neugier zu Ende bringen, statt bei jedem Schritt neu zu wählen."""
        if not self.vorhaben or not plan:
            return None
        x, rest, menge = self.vorhaben
        hat = x.startswith("hat:")
        if rest <= 0 or hat and self.lage.get(x, 0) > menge or not hat and self.zuletzt_h == x or not hat and x not in plan.optionen:
            self.vorhaben = None
            return None
        kette = plan.schritte(x) if hat else plan.schritte_zu(x)
        if not kette or "@" in kette[-1] or self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2]):
            self.vorhaben = None
            return None
        self.vorhaben[1] -= 1
        ziel = {x: menge + 1} if hat else plan.optionen[x][0]
        if mehr := self._gleich_genug(plan, ziel, x):
            return mehr
        self.warum = f"neugier: {x} (bleibt dran) über " + " < ".join(kette[:6])
        return kette[-1]

    def _gleich_genug(self, plan, ziele, name):
        """Stufen: Reicht das eben Geholte für das ganze Vorhaben? Sonst noch einmal, solange es hier geht."""
        if not self.zuletzt:
            return None
        h, dinge = self.zuletzt
        o = plan.optionen.get(h)
        if not dinge or not o or not erfuellt(o[0], self.lage) or h.partition(":")[0] == "angreifen" and self.lage.get("leben", 1) < 0.7:
            return None
        verbraucht = {k for w in self.modell.wissen.values() for k in w.verbraucht}
        bedarf = plan.gesamt(ziele, verbraucht)
        for f in dinge:
            if self.lage.get(f, 0) < min(bedarf.get(f, 0), self.VORRAT) and plan.weg.get(f) == h:
                self.warum = f"{'fernziel' if name.startswith('besiegt:') else 'neugier'}: {name} braucht insgesamt {bedarf[f]:.0f} {f}, gleich mitnehmen"
                return h
        return None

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
        feinde = self.feinde if self.s.scheu and self.lage.get("leben", 1) < self.AUSGERUHT else ()
        mitreden = self.strom and self.s.gedankenstrom != "still" and not ernst      # Hunger und Gefahr gehen vor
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
            if arg in feinde:
                continue
            v = self.neugier.wert(h, jetzt, self.modell, fehlt)
            if nuetzlich and arg not in self.bekannt["gegenstand"] and "hat:" + arg in folgen:
                v *= 1 + self.WERKZEUG * nuetzlich(arg)
            if self.s.ueben and not fehlt:
                v += self._uebungswert(h, self._einschaetzen(h, voraus, p)[0])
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
            v *= self._schonung(h)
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
            if self.oder:
                gebraucht |= {k for b in gebraucht & self.oder.teile.keys() for k in self.oder.teile[b]}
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
            if kette and "@" not in kette[-1] and kette[-1].partition(":")[2] not in feinde:
                if self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2], v):
                    continue
                if self.s.stufen and len(kette) > 1:
                    self.vorhaben = [x, self.GEDULD, self.lage.get(x, 0)]
                self.warum = f"neugier: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                if self.s.pruefend and len(kette) > 1 and zufall.random() < self.ZWEIFEL:
                    k = self._zweifel(kette)
                    if k and not self._gesperrt(k) and self._mut(k, *self.modell.erwarte(k)[::2], v):
                        return k
                return kette[-1]
        if any(n >= self.GENUG for n in self.umsonst.values()):     # nichts anderes übrig: alles wieder zulassen
            self.umsonst.clear()
            return self._neugierig(moeglich, plan, zufall)
        return moeglich[0]
