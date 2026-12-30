"""Gehirn: verbindet die Bereiche. Eingabe: Wahrnehmung und Ergebnis, Ausgabe: Handlung mit Begründung."""
import random
from dataclasses import asdict, replace

from . import ballast
from .aufmerksamkeit import REAKTION, Aufmerksamkeit
from .bekannte import ANGREIFEN, GEBEN, LASSEN, Bekannte, eigenwert, naechste
from .besitz import Besitz
from .benennen import Benennen
from .bitten import Bitten
from .folgen import FOLGEN, Folgen
from .rufe import Rufe, worte as ruf_worte
from .bedrohung import Bedrohung
from .beduerfnisse import dringlichkeit
from .gedaechtnis import Ortsgedaechtnis, Tagebuch
from .gegend import Gegend
from .lage import lage_aus
from .lernen import erfuellt
from .merkmale import merkmale
from .haende import Haende, ziel_von
from .neugier import Neugier
from .tipps import Tipps
from .strom import Gedankenstrom
from .planung import aufschlag, entfernung, ist_fertig
from .sicherheit import Sicherheit
from .selbstbild import NEU, Selbstbild, kenntnis
from .weltmodell import Weltmodell, ursachen
from .auswahl import Auswahl
from .erkunden import Erkunden
from .erleben import Erleben
from .zwischenstand import KERN, PAKET, Zwischenstand
from .schalter import Schalter     # auch für gespeicherte Zustände: Sie suchen ihn hier


class Gehirn(Erleben, Auswahl, Erkunden):
    VERBOTEN = 0.5              # ab dieser Todesgefahr bremst es sich ganz
    haende = zwischenstand = None   # auch für Zustände, die vor diesen Bereichen gespeichert wurden
    GENUG = 8                   # so oft darf eine Handlung nacheinander nichts ändern

    def __init__(self, hallo, fernziele=(), saat=0, schalter=None, tagebuch=None, grundwissen=None,
                 mitschreiben=False, zwischenziele=(), zwischenstand=False, einstellungen=None):
        """zwischenstand: neben dem Tagebuch Dateien anlegen, mit denen der nächste Start schneller geht (siehe zwischenstand.py)
        einstellungen: was außerhalb der Schalter eingestellt ist, nur fürs Tagebuch"""
        self.s = schalter or Schalter()
        self.fernziele = [tuple(z) for z in fernziele]
        self.zwischenziele = [tuple(z) for z in zwischenziele]      # gelten nur, bis es sie einmal erreicht hat
        self.erreicht = set()
        self.letzter_plan = None
        self.saat, self.welt = saat, hallo.get("welt")
        self.mitschrift = [] if mitschreiben else None      # Erfahrungen ohne Orte, fürs Grundwissen
        self.sichten = []                       # dazu, was wann möglich war
        self._lies_koerper(hallo)
        self._baue_denken(saat, set(hallo.get("reaktionen") or ()))
        self._baue_schaetzer(saat)
        self._baue_schutz()
        self._baue_umgang(hallo, saat)
        self.besiegt, self.bekannt = {}, {"block": set(), "wesen": set(), "gegenstand": set()}
        self.pech = {}                          # handlung -> (Fehlschläge in Folge, wann zuletzt, was da fehlte, hunger)
        self.eben_tot = False                   # war das letzte Erlebnis ein Tod?
        self.umsonst = {}                       # handlung -> wie oft sie nichts änderte, seit sich zuletzt etwas änderte
        self.entdeckt = {}                      # fähigkeit -> Argumente, die der Körper schon einmal als möglich gemeldet hat
        self.laeuft = ""                        # die Handlung, die gerade läuft
        self.hinauf = "hinaus"
        self.davor = ""                         # die Handlung davor
        self.tempo = 5.0                        # Ticks je Block, wird gelernt
        self.nr, self.bisher, self.w, self.lage = 0, None, None, None
        self.warum, self._merkmale = "", {}
        self.zwischenstand = None
        self._erinnere(tagebuch, grundwissen, zwischenstand and {
            "hallo": hallo, "saat": saat, "fernziele": self.fernziele, "zwischenziele": self.zwischenziele, "mitschreiben": mitschreiben})
        if self.tagebuch:
            self.tagebuch.starte({"kern": KERN, "paket": PAKET, "welt": self.welt, "saat": saat, "fernziele": self.fernziele,
                                  "zwischenziele": self.zwischenziele, "schalter": asdict(self.s), "einstellungen": einstellungen or {}})

    # --- Aufbau ----------------------------------------------------------------

    def _lies_koerper(self, hallo):
        """Was kann der Körper, und wofür ist es da?"""
        self.weite = hallo.get("sichtweite") or 16
        self.faehig = {}
        for f in hallo["faehigkeiten"]:
            a = (f.get("argumente") or [None])[0]
            self.faehig[f["name"]] = a
        self.haende = Haende(self.faehig) if self.s.hand else None
        self.arten = {n: a.get("arten") for n, a in self.faehig.items() if a}
        # Angeborenes, wenn der Körper es meldet: "hilft": ["hunger"] heißt, diese Fähigkeit ist dafür da
        self.instinkt = {f["name"]: set(f.get("hilft") or ()) for f in hallo["faehigkeiten"]}

    def _baue_denken(self, saat, reaktionen):
        """Weltmodell, Neugier, Selbstbild, Aufmerksamkeit und Gedankenstrom."""
        self.orte, self.modell, self.neugier = Ortsgedaechtnis(), Weltmodell(satt=self.s.satt, satt_genau=self.s.satt_genau, tod_zaehlt=not self.s.ruhen, zufall_pruefen=self.s.zufall_pruefen, folge_pruefen=self.s.folge_pruefen), Neugier()
        self.selbst = Selbstbild(self.s.verblassen) if self.s.selbstbild and self.s.weltmodell else None
        self.aufmerksamkeit = Aufmerksamkeit() if self.s.aufmerksamkeit else None
        self.strom = Gedankenstrom(saat) if self.s.gedankenstrom else None
        self.tipps = Tipps(self.s.tipps != "blind") if self.s.tipps else None
        self.gehoert = []                       # Tipps seit der letzten Handlung, kommen mit ihr ins Tagebuch
        self.gedacht = 0                        # Gedanken seit der letzten Handlung, zusätzlich zu den üblichen
        wach = bool(self.aufmerksamkeit) and set(REAKTION.values()) <= reaktionen
        # Beides zusammen kam gemessen weniger weit als Aufmerksamkeit allein. Dann lernt das Selbstbild nur mit.
        self.wagemut = self.s.wagemut is True or self.s.wagemut == "allein" and not wach
        self.berichtigt = bool(self.selbst) and not (wach and self.s.wagemut == "allein")

    def _baue_schaetzer(self, saat):
        """Was Unbekanntes einschätzt: Netze, Ähnliches, Regeln über Eigenschaften, Begriffe."""
        self.netze = None
        if self.s.netze:
            try:
                from .netze import WachsendeNetze   # numpy wird nur hier gebraucht
                self.netze = WachsendeNetze(saat, immer=self.s.netze == "immer")
            except ImportError:                 # läuft auch ohne, dann wie vor den Netzen
                print("Hinweis: numpy fehlt, Kortex läuft ohne Netze.")
                self.s = replace(self.s, netze="", vorsicht=False)
        self.und = None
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
                self.uebertragen = Regeln(self.s.muster, self.s.regeln != "leichtgläubig", self.s.regeln != "ohne reiz")
            self.neugier.muster = self.modell.muster = self.uebertragen
        if self.s.begriffe:
            from .begriffe import UndBegriffe
            self.und = UndBegriffe(saat) if self.s.begriffe in ("und", "und ohne hat") else None

    def _baue_schutz(self):
        """Platz im Gepäck, Angreifer, gefährliche Höhen, Sicherheit."""
        self.platz = ballast.verb(self.instinkt)    # womit es Platz schaffen kann
        self.hergegeben = set()                 # davon sammelt es nicht gleich wieder auf Vorrat, bis es alles verliert
        self.wehr = [v for v, h in self.instinkt.items() if "bedrohung" in h]     # womit es auf Angreifer reagieren kann
        self.zuflucht = None
        self.bedrohung = Bedrohung(self.s.fernschuss) if self.s.bedrohung and self.wehr else None
        self.gegend = Gegend(self.s.heimkehr) if self.s.hoehen else None
        self.sicherheit = Sicherheit(self.s.sicher) if self.s.sicher else None

    def _baue_umgang(self, hallo, saat):
        """Personen, Besitz, Bitten, Worte und Zurufe."""
        self.bekannte = Bekannte(saat) if self.s.personen else None
        nimmt = {f["name"]: set(f["nimmt_aus"]) for f in hallo["faehigkeiten"] if f.get("nimmt_aus")}
        self.besitz = Besitz(nimmt, saat) if self.s.besitz and self.bekannte and nimmt else None
        self._binde()
        self.bitten = Bitten(self.besitz) if self.bekannte else None      # gilt nur, wenn ihn jemand um etwas bittet
        self.worte = None
        if self.s.worte:
            from .worte import Worte
            self.worte = Worte(self.faehig, saat, sprache=hallo.get("sprache") if self.s.sagen else None)
        self.rufe = Rufe() if self.bekannte and self.s.rufe else None      # lernt aus Folgen, was ein Zuruf heißt
        self.folgen = Folgen(self.bekannte) if self.bekannte and self.s.folgen else None
        self.benennen = Benennen() if self.folgen and self.s.benennen else None
        self.auftrag = None                     # [wer, Handlung, wie oft noch], worum es jemand bat und was es tun will
        self.erledigt = None                    # (wer, Handlung, gelang es), bis es jemand abholt
        self.kommt = None                       # [zu wem es gerade will, wie oft es das noch versucht]

    def _binde(self):
        """Verbindungen zwischen den Bereichen, die sich nicht speichern lassen"""
        if self.besitz:
            self.besitz.moegen = self._moegen if self.s.mitgefuehl else None

    def _moegen(self, wer):
        return self.bekannte.erwartet(LASSEN, wer)

    def _erinnere(self, tagebuch, grundwissen, umstaende):
        """Grundwissen aus früheren Leben übernehmen, dann das eigene Tagebuch nachspielen, wenn möglich ab einem Zwischenstand."""
        self.tagebuch = Tagebuch(tagebuch) if tagebuch else None
        stand = Zwischenstand(self.tagebuch, umstaende, self.s) if self.tagebuch and umstaende else None
        if not (stand and stand.lade(self, print)):
            self._beginne(grundwissen)
        ab = self.nr
        if self.tagebuch:
            for e in self.tagebuch.alle(ab):    # dasselbe Leben geht weiter
                self._verarbeite(e)
        if stand:
            if stand.nr:
                print(f"Zwischenstand: {ab} Handlungen geladen, {self.nr - ab} nachgespielt", flush=True)
            stand.beginne(self)
            self.zwischenstand = stand

    def _beginne(self, grundwissen):
        if self.tagebuch:
            self.welt, grundwissen = self.tagebuch.beginne(self.welt, grundwissen)
        if grundwissen:
            grundwissen.gib_an(self)
        if self.s.oeffner and not self.modell.oeffner:
            from .oeffner import Oeffner
            self.modell.oeffner = Oeffner()
            if self.uebertragen:                # gib_an ersetzt Modell und Neugier
                self.neugier.muster = self.modell.muster = self.uebertragen

    def beende(self):
        """Zum Schluss: Der nächste Start soll nichts nachspielen müssen."""
        if self.zwischenstand:
            self.tagebuch.db.rollback()         # vielleicht mitten im Schreiben unterbrochen
            self.zwischenstand.sichere()

    # --- Wahrnehmen und Lernen -------------------------------------------------

    def wahrnehmen(self, w):
        """Neue Wahrnehmung ohne abgeschlossene Handlung (z. B. nach dem Start)."""
        self._sieh(w)
        self.w, self.lage, self._merkmale = w, lage_aus(w, self.besiegt, self.s.muede, bool(self.haende)), {}
        if self.sicherheit:
            self.lage["sicher"] = self.sicherheit.gefuehl(self.lage, w["ich"]["pos"][1])
        self.erreicht.update(z[0] for z in self.zwischenziele if ist_fertig(self.lage, z))
        if self.uebertragen:
            self.uebertragen.lage = self.lage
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
                    self.modell.melde_bedarf(f"{verb}:{x}", {**{"hat:" + k: n for k, n in (b.get("hat") or {}).items()},
                                                             **{"nahe:" + k: 1 for k in b.get("nahe") or ()}})

    def _sieh(self, w):
        if not self.s.gedaechtnis:
            self.orte.leeren()
        bl, we = w.get("bloecke") or [], w.get("wesen") or []
        self.bekannt["block"].update(b["name"] for b in bl)
        self.bekannt["wesen"].update(x["art"] for x in we)
        for verb, args in (w.get("geht") or {}).items():
            if verb in self.faehig and self.faehig[verb] and self.faehig[verb]["art"] != "ort":
                self.entdeckt.setdefault(verb, set()).update(x for x in args if x)
        self.bekannt["gegenstand"].update(w.get("inventar") or {})
        if self.uebertragen:
            self.uebertragen.sieh(w.get("eigenschaften"))
        self.orte.sieh([(b["name"], b["pos"]) for b in bl] + [(x["art"], x["pos"]) for x in we],
                       w["ich"]["pos"], w["ich"].get("dimension"), w["t"], self.weite)

    def erlebe(self, handlung, ergebnis, danach, ereignisse=(), vorfall=None):
        """Eine Handlung ist zu Ende: speichern, dann daraus lernen.
        vorfall: was unterwegs plötzlich geschah (siehe aufmerksamkeit.py)"""
        if self.bekannte:                       # was eine Gabe jetzt wert ist, gehört zum Erlebnis
            ereignisse = [{**x, "daten": {**x["daten"], "wert": max(self.GESTE, self._wert(x["daten"]["name"], x["daten"].get("anzahl", 1)))}}
                          if x["art"] == "von_person" and x["daten"]["was"] == "gabe" else x for x in ereignisse]
        e = {"vor": self.w, "handlung": handlung, "ergebnis": ergebnis, "nach": danach,
             "ereignisse": list(ereignisse), "bisher": self.bisher}
        if vorfall:
            e["vorfall"] = vorfall
        if self.auftrag:
            self._getan(handlung, bool(ergebnis["ok"]) and not any(x["art"] == "tod" for x in ereignisse), self.w, danach)
        if self.gedacht:
            e["gedacht"] = self.gedacht         # damit ein Neustart denselben Strom ergibt
        if self.gehoert:
            e["tipps"] = self.gehoert           # das Tagebuch hält fest, was von anderen kam
        if self.tagebuch:
            text = self.tagebuch.schreibe(self.nr, e)
        self._verarbeite(e)
        if self.zwischenstand:
            self.zwischenstand.folge(text)

    def rate(self, tipp):
        """Jemand gibt ihm einen Tipp (siehe tipps.py). -> True, wenn er ihn ausprobieren will"""
        if not self.tipps or tipp["handlung"].partition(":")[0] not in self.faehig or tipp["handlung"].partition(":")[0] == GEBEN:
            return False                        # wem er etwas gibt, lernt er nur aus eigener Erfahrung
        if not self.tipps.nimm(tipp, self.nr):
            return False
        self.gehoert.append(tipp)
        return True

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
            arg = ziel_von(h)
            x = self._merkmale.get(arg)
            if x is None:
                x = self._merkmale[arg] = merkmale(self.w, self.lage, arg)
            netz_p, risiko = self.netze.gelingen(h, x), self.netze.risiko(h, x, leben)
            p = p if netz_p is None else netz_p
        if risiko is None and self.und and self.und.lagen and erfuellt(voraus, self.lage):
            risiko = self.und.risiko(h, merkmale(self.w, self.lage, ziel_von(h)), leben)
        if not self.s.bremse:
            return p, 0
        return p, self.modell.risiko(h, leben) if risiko is None else risiko

    @staticmethod
    def _gebiet(w):
        x, _, z = w["ich"]["pos"]
        return w["ich"].get("dimension"), x // 16, z // 16

    # --- Entscheiden -----------------------------------------------------------

    def _moeglich(self):
        """Alle Handlungen, die es überhaupt kennt, ohne die, um deren Unterlassen es jemand bat."""
        return (h for h in self._alle() if not self._verwehrt(h))

    GESTE = 0.15                # so viel zählt jedes Geschenk, auch wenn es das Ding gerade nicht braucht

    def erwaege(self, daten, will, handlung=None, geht=True):
        """Jemand bittet es um etwas. Es entscheidet sofort und hält das in den Daten fest. -> (folgt es, warum)
        handlung: was es dafür selbst tun müsste, geht: ob das jetzt überhaupt möglich ist"""
        wer, not_ = daten["wer"], max(dringlichkeit(self.lage).values(), default=0.0)
        daten["will"] = will
        if handlung:
            daten["tut"] = handlung
            if not geht:
                return False, "geht nicht"      # auch das ist kein Nein
            voraus, _, p, _ = self._erwarte(handlung)
            if self._einschaetzen(handlung, voraus, p)[1] > self.VERBOTEN:
                return False, "gefahr"
            if self.bisher not in ("leben", "hunger", "bedrohung"):
                not_ = 0.0                      # es kümmert sich gerade nicht um seine Not: Dann hält die Bitte es auch nicht davon ab
        elif will == "komm" and not self._wo(wer):
            return False, "fort"                # nicht zu sehen: Das ist kein Nein, daraus lernt es nichts
        ja = self.folgen.entscheide(will, wer, not_, random.Random(f"{self.saat}/{self.nr}/{wer}/{will}")) == FOLGEN
        daten["folgt"] = ja
        if ja and handlung:
            self.auftrag, self.kommt = [wer, handlung, 3], None
        elif ja and will == "komm":
            self.kommt, self.auftrag = [wer, 3], None
        return ja, "" if ja else "not" if (handlung or will == "komm") and not_ >= self.folgen.NOT else "wer" if self.folgen.mag(wer) < 0 else "lust"

    def _wo(self, wer):
        return next((x for x in self.w.get("wesen") or [] if x.get("wer") == wer), None)

    def heisst(self, text):
        """Welche seiner Handlungen meinen diese Worte nach allem, was es gelernt hat? -> (Handlung, geht es sofort?) oder None"""
        def dinge(verb):
            a = self.faehig[verb]
            if a["art"] == "ort":
                return {x for _, x in self.orte.orte}
            return set(a.get("werte") or self.bekannt.get(a["art"], ())) - {x["art"] for x in self.w.get("wesen") or [] if x.get("wer")}
        x = self.benennen.verstehe(text, {v: bool(a) for v, a in self.faehig.items() if not a or a["art"] != "person"}, dinge)
        if not x or x[0].partition(":")[0] == self.laeuft.partition(":")[0]:
            return None                         # das tut es gerade, da gibt es nichts zu bitten
        h = x[0]
        if self.faehig[h.partition(":")[0]] and ":" not in h:       # kein Ding herausgehört: eines, mit dem es gerade geht
            h = next((f"{h}:{d}" for d in sorted(dinge(h)) if d in ((self.w.get("geht") or {}).get(h) or ())), None)
        return h and (h, not self._gesperrt(h))

    def kennt_ruf(self, text, wer):
        """Heißt das für ihn schon "aufhören"? """
        m = self.rufe.schaetze(ruf_worte(text), "", wer)[0]
        return bool(max(m[1:]) - m[0] > self.rufe.MUEHE)

    def hoere(self, daten, t, handlung):
        """Mitten in der Handlung kam etwas von einer Person. -> was es darauf tut, siehe rufe.py"""
        if self.rufe:
            return self.rufe.mittendrin(daten, t, handlung, random.Random(f"{self.saat}/{self.nr}/{self.rufe.schon}"))

    def _verwehrt(self, h):
        if self.rufe and self.rufe.verwehrt(h, self.w["t"]):
            return True
        if not self.bitten or not (self.bitten.schont or self.bitten.tabu):
            return False
        verb, _, arg = h.partition(":")
        a, ich = self.faehig.get(verb), self.w["ich"]
        return self.bitten.verwehrt(self.w, h, self.orte.naechster(arg, ich.get("dimension"), ich["pos"]) if a and a["art"] == "ort" else None)

    def _alle(self):
        dim = self.w["ich"].get("dimension")
        for name, a in self.faehig.items():
            if name == self.platz:              # nie aus Neugier, siehe ballast.py
                continue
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

    def _ruht(self, h):
        """Scheiterte es zuletzt immer wieder und hat sich nichts Passendes geändert?"""
        n, wann, fehlte, hunger = self.pech.get(h, (0, 0, {}, 1))
        if n < self.PAUSE_AB or self.nr - wann > min(2 ** n, self.PAUSE_MAX):
            return False
        return not any(self.lage.get(k, 0) >= m for k, m in fehlte.items()) and self.lage.get("hunger", 1) > hunger - 0.15

    def _gesperrt(self, h):
        """Hat es zuletzt nur umsonst versucht, oder sagt der Körper, dass das jetzt sicher nicht geht? ("geht" in der Wahrnehmung: {fähigkeit: [argumente]})"""
        verb, _, arg = h.partition(":")
        geht = self.w.get("geht") or {}
        if self.umsonst.get(h, 0) >= self.GENUG or self._verwehrt(h):
            return True
        if self.haende and verb in self.haende.verben:      # "geht" nennt nur, was hier in Reichweite ist
            arg = ziel_von(h)
            return verb in geht and "nahe:" + arg in self.lage and arg not in geht[verb]
        return verb in geht and (arg or None) not in geht[verb]

    def _zu(self, tipp):
        """Hat er alles, was der Tipp verlangt, steht davor, und der Körper sagt trotzdem, dass es nicht geht?"""
        h = tipp["handlung"]
        return not self._tipp_fehlt(h, tipp["braucht"]) and self._gesperrt(h) and self._greifbar_oder_ding(h)

    def _greifbar_oder_ding(self, h):
        a = self.faehig.get(h.partition(":")[0])
        return not a or a["art"] == "gegenstand" or self._greifbar(h)

    def _schonung(self, h):
        """Wen es kennt und wer ihm guttut, den greift es weniger gern an. Was wohl Ärger bringt, nimmt es sich weniger gern."""
        if self.besitz and self.besitz.woraus(h):
            return max(1e-3, self.besitz.schonung(self.w, h, max(dringlichkeit(self.lage).values(), default=0.0)))
        if not self.bekannte or not h.startswith("angreifen:"):
            return 1.0
        return max(1e-3, self.bekannte.schonung(naechste(self.w, h.partition(":")[2], self.bitten.geschont(self.w))))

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
            if self._ruht(h):
                continue
            p, risiko = self._einschaetzen(h, voraus, p)
            verb, _, arg = h.partition(":")
            a = self.faehig[verb]
            if a and a["art"] == "ort":
                dauer = self.tempo * entfernung(pos, self.orte.naechster(arg, dim, pos))
                voraus, folgen = {}, {"nahe:" + arg: folgen.get("nahe:" + arg, (0.9, 1))}
            if risiko > self.VERBOTEN or self.s.geht_genau and self._gesperrt(h) and all(
                    self.lage.get(k, 0) >= n for k, n in voraus.items()):
                continue                        # zu gefährlich, oder es fehlt etwas, das nur der Körper kennt
            o[h] = (voraus, folgen, p, aufschlag(1 + dauer / 20 + self._schmerz(h), risiko) / self._schonung(h))
        if self.haende:
            self.haende.ergaenze(self, o)
        for d, x in self.orte.orte:             # Dinge in anderen Dimensionen: erst hinüber, dann hingehen
            if d != dim:
                for verb, a in self.faehig.items():
                    if a and a["art"] == "ort":
                        o[f"{verb}:{x}@{d}"] = ({f"in:{d}": 1}, {"nahe:" + x: (0.9, 1)}, 0.9, 30)
        return o

    def entscheide(self):
        """-> (handlung, fähigkeit, argumente)"""
        h, verb, argumente = self._entscheide()
        self.laeuft = h
        if verb == ANGREIFEN and self.bitten and self.bitten.schont:
            argumente = {**argumente, "nicht": self.bitten.nicht()}
        if self.bitten and self.besitz and self.besitz.woraus(h) and (orte := self.bitten.nicht_orte(self.w)):
            argumente = {**argumente, "nicht_orte": orte}
        return h, verb, argumente

    def _schmerz(self, h):
        """Was kostet es, dass diese Handlung wehtut, ohne zu töten? In Sekunden, mehr, wenn wenig Leben da ist. Tödliches zählt schon als Gefahr."""
        w = self.modell.wissen.get(h) if self.s.schmerz else None
        if not w or not w.verlust:
            return 0.0
        leben = max(0.05, self.lage.get("leben", 1))
        return self.s.schmerz * sum(v for v in w.verlust if v < leben) / len(w.verlust) / leben
