"""Gehirn: verbindet die Bereiche. Eingabe: Wahrnehmung und Ergebnis, Ausgabe: Handlung mit Begründung."""
import random
from bisect import insort
from dataclasses import dataclass, replace

from . import ballast, ziele
from .aufmerksamkeit import REAKTION, Aufmerksamkeit
from .bekannte import ANGREIFEN, GEBEN, LASSEN, Bekannte, eigenwert, ersatz, naechste
from .besitz import Besitz
from .benennen import Benennen
from .bitten import Bitten
from .folgen import FOLGEN, Folgen
from .rufe import Rufe, worte as ruf_worte
from .bedrohung import WEITER, Bedrohung
from .beduerfnisse import NAMEN, dringlichkeit
from .gedaechtnis import Ortsgedaechtnis, Tagebuch
from .enge import Enge
from .gegend import Gegend
from .lage import aenderung, lage_aus
from .lernen import erfuellt, lerne
from .merkmale import merkmale
from .neugier import Neugier
from .tipps import REIZ, SUCHT, Tipps
from .strom import JE_ERLEBNIS, Gedankenstrom
from .planung import UNENDLICH, Plan, aufschlag, entfernung, ist_fertig
from .sicherheit import Sicherheit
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
    rezeptwahl: bool = True     # gibt es mehrere Rezepte für dasselbe, plant es mit dem, das am leichtesten geht
    werkzeugsinn: bool = True   # will zuerst haben, was wohl Neues möglich macht (Ähnliches hat schon etwas geöffnet)
    bedrohung: bool = True      # ist ein Angreifer nah, zuerst: fliehen, wehren oder weitermachen (nur wo der Körper sagt, womit)
    fernschuss: bool = True     # nach einem Treffer zählt auch ein entfernter Feind als Angreifer
    scheu: bool = False         # angeschlagen geht es nicht aus Neugier zu Feinden, wo der Körper "feind" meldet (aus: kein belegter Nutzen)
    geht_genau: bool = True     # was laut Körper jetzt nicht geht, versucht es jetzt nicht, auch wenn es schon einmal klappte
    geht_streng: bool = True    # ... auch nicht, wenn es ein Rezept kennt, aber keinen Weg zum Material
    folge_pruefen: bool = True  # was zur Art der Handlung nicht passt (Hinstellen bringt etwas ein), muss sich erst wiederholen
    geduld: bool = True         # was mehrmals hintereinander scheiterte, ruht immer länger, bis das Fehlende da ist
    hoehen: bool = True         # lernt aus Toden, welche Höhen gefährlich sind, und geht nicht aus bloßer Neugier dorthin
    heimkehr: bool = True       # merkt sich je Höhe, wie oft es von dort lebend heimkam, und geht nicht aus Neugier in eine Falle
    auftauchen: bool = False    # ... und will aus einer gefährlichen Höhe wieder heraus (aus: in der Übungswelt kein Nutzen)
    enge: bool = False          # spürt, wenn es feststeckt, und versucht dann, was es erfahrungsgemäß fortbringt (aus: sitzt seltener fest, kommt in der kargen Welt aber im Mittel weniger weit)
    muede: bool = False         # spürt Müdigkeit, wo der Körper "wach" meldet; was dagegen hilft, lernt es (aus: weniger Tode, aber weniger weit)
    sicher: float = 0           # spürt bis so viele Ticks voraus, woran es Gefahr merkt (gelernt), und will dann dorthin, wo es sicherer ist (0 = aus; Hürde bestanden mit 2400, noch aus)
    langeweile: bool = True     # was es selbst für tödlich hält, kommt erst nach allem Langweiligen
    schmerz: float = 200.0      # so viele Sekunden zählt Schaden, der nicht tötet, je ganzes Leben beim Planen und bei der Neugier (0 = gar nicht)
    heil: str = ""              # setzt für die eigene Rettung nicht das Leben aufs Spiel: "" aus, "leben" wenn es sich erholen will, "not" auch beim Essenbesorgen (aus: stirbt nicht seltener, Hürde verfehlt)
    erwachen: bool = True       # rechnet das Aufwachen nach dem Tod nicht der nächsten Handlung an
    hingehen: object = False    # findet es keinen Weg gegen Hunger oder Schwäche und ist es damit unter diesem Wert (etwa 0.35), plant es auch, was nur hier gerade nicht geht: erst hingehen oder besorgen. "immer": plant stets so (aus: Hürde verfehlt)
    faehrte: bool = False       # vergisst ein Tier nicht, bloß weil es ein Stück weitergelaufen ist (aus: nur zusammen mit hingehen gemessen)
    ballast: bool = True        # gibt bei fast vollem Besitz her, was am wenigsten nützt (nur wo der Körper "hilft: platz" meldet)
    ueben: bool = False         # übt ungefährlich, was sein Ziel verlangt und noch nicht sicher klappt (aus: mehr Tode)
    stufen: bool = False        # grob planen, gleich genug mitnehmen (aus: kein belegter Nutzen)
    muster: bool = True         # schätzt Unbekanntes nach Ähnlichem ein (nur zusammen mit begriffe belegt)
    personen: bool = True       # erkennt andere am Namen, lernt aus dem, was sie tun, und kann etwas geben (nur wo der Körper Namen meldet)
    besitz: bool = True        # lernt, wann es Ärger bringt, sich etwas zu nehmen (nur wo der Körper "nimmt_aus" meldet)
    rufe: bool = False          # lernt aus den Folgen, was ein Zuruf mitten in der Handlung heißt (nur mit personen)
    benennen: bool = False      # lernt, welche Worte zu welcher seiner Handlungen gehören, auch zu später dazugekommenen (nur mit folgen)
    folgen: bool = False        # entscheidet selbst, ob es einer Bitte folgt, je nachdem, was es mit der Person erlebt hat (nur mit personen)
    mitgefuehl: bool = True    # scheut sich, anderen anzutun, was ihm selbst wehtat (nur mit besitz)
    regeln: str = ""            # findet selbst Regeln über Eigenschaften und prüft sie, bevor es sie benutzt (nur mit uebertragen): "" aus, "an", "bewährt" dazu viele kleine Gewichte, die sich ebenso bewähren müssen
    uebertragen: str = ""       # überträgt Gelerntes nach Eigenschaften, die der Körper meldet: "" aus, "an", Vergleich: "gleich" (alle zählen gleich)
    worte: bool = False         # lernt Wörter durch Erleben, wenn der Körper meldet, was gesagt wird
    sagen: bool = False         # ... und sagt selbst etwas, wenn etwas nicht klappt; nur mit worte und wenn der Körper sprechen kann
    tipps: str = ""             # probiert aus, was ihm jemand rät: "" aus, "an", Vergleich: "blind" (glaubt alles, prüft nichts)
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
    PAUSE_AB, PAUSE_MAX = 3, 256    # so viele Fehlschläge in Folge, so viele Handlungen höchstens Pause
    ORT_AB = 2                  # so oft darf der Weg zu einem Ort scheitern, bevor ein anderer drankommt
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
                 mitschreiben=False, zwischenziele=()):
        self.s = schalter or Schalter()
        self.fernziele = [tuple(z) for z in fernziele]
        self.zwischenziele = [tuple(z) for z in zwischenziele]      # gelten nur, bis es sie einmal erreicht hat
        self.erreicht = set()
        self.letzter_plan = None
        self.saat, self.welt = saat, hallo.get("welt")
        self.mitschrift = [] if mitschreiben else None      # Erfahrungen ohne Orte, fürs Grundwissen
        self.sichten = []                       # dazu, was wann möglich war
        self.weite = hallo.get("sichtweite") or 16
        self.faehig = {}
        for f in hallo["faehigkeiten"]:
            a = (f.get("argumente") or [None])[0]
            self.faehig[f["name"]] = a
        self.arten = {n: a.get("arten") for n, a in self.faehig.items() if a}
        # Angeborenes, wenn der Körper es meldet: "hilft": ["hunger"] heißt, diese Fähigkeit ist dafür da
        self.instinkt = {f["name"]: set(f.get("hilft") or ()) for f in hallo["faehigkeiten"]}
        self.orte, self.modell, self.neugier = Ortsgedaechtnis(), Weltmodell(satt=self.s.satt, satt_genau=self.s.satt_genau, tod_zaehlt=not self.s.ruhen, zufall_pruefen=self.s.zufall_pruefen, folge_pruefen=self.s.folge_pruefen), Neugier()
        self.selbst = Selbstbild(self.s.verblassen) if self.s.selbstbild and self.s.weltmodell else None
        self.aufmerksamkeit = Aufmerksamkeit(self.s.nachsehen) if self.s.aufmerksamkeit else None
        self.strom = Gedankenstrom(saat, self.s.gedankenstrom == "zufall", self.s.gedankenstrom == "stur") if self.s.gedankenstrom else None
        self.tipps = Tipps(self.s.tipps != "blind") if self.s.tipps else None
        self.gehoert = []                       # Tipps seit der letzten Handlung, kommen mit ihr ins Tagebuch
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
                self.uebertragen = Regeln(self.s.muster, self.s.regeln != "leichtgläubig", self.s.regeln != "ohne reiz")
            self.neugier.muster = self.modell.muster = self.uebertragen
        if self.s.begriffe:
            from .begriffe import OderBegriffe, UndBegriffe
            self.oder = OderBegriffe() if self.s.begriffe in ("oder", "beide") else None
            self.und = UndBegriffe(saat) if self.s.begriffe in ("und", "beide", "und ohne hat") else None
        self.platz = ballast.verb(self.instinkt)    # womit es Platz schaffen kann
        self.hergegeben = set()                 # davon sammelt es nicht gleich wieder auf Vorrat, bis es alles verliert
        self.wehr = [v for v, h in self.instinkt.items() if "bedrohung" in h]     # womit es auf Angreifer reagieren kann
        self.zuflucht = None
        self.bedrohung = Bedrohung(self.s.fernschuss) if self.s.bedrohung and self.wehr else None
        self.gegend = Gegend(self.s.heimkehr) if self.s.hoehen else None
        self.enge = Enge() if self.s.enge else None
        self.sicherheit = Sicherheit(self.s.sicher) if self.s.sicher else None
        self.pech = {}                          # handlung -> (Fehlschläge in Folge, wann zuletzt, was da fehlte, hunger)
        self.eben_tot = False                   # war das letzte Erlebnis ein Tod?
        self.umsonst = {}                       # handlung -> wie oft sie nichts änderte, seit sich zuletzt etwas änderte
        self.entdeckt = {}                      # fähigkeit -> Argumente, die der Körper schon einmal als möglich gemeldet hat
        self.bekannte = Bekannte(saat) if self.s.personen else None
        nimmt = {f["name"]: set(f["nimmt_aus"]) for f in hallo["faehigkeiten"] if f.get("nimmt_aus")}
        self.besitz = Besitz(nimmt, saat, (lambda wer: self.bekannte.erwartet(LASSEN, wer)) if self.s.mitgefuehl else None) if self.s.besitz and self.bekannte and nimmt else None
        self.bitten = Bitten(self.besitz) if self.bekannte else None      # gilt nur, wenn ihn jemand um etwas bittet
        self.worte = None
        if self.s.worte:
            from .worte import Worte
            self.worte = Worte(self.faehig, saat, sprache=hallo.get("sprache") if self.s.sagen else None)
        self.feinde = set()                     # Arten, die der Körper als feindlich meldet
        self.besiegt, self.bekannt = {}, {"block": set(), "wesen": set(), "gegenstand": set()}
        self.rufe = Rufe() if self.bekannte and self.s.rufe else None      # lernt aus Folgen, was ein Zuruf heißt
        self.folgen = Folgen(self.bekannte) if self.bekannte and self.s.folgen else None
        self.laeuft = ""                        # die Handlung, die gerade läuft
        self.benennen = Benennen() if self.folgen and self.s.benennen else None
        self.auftrag = None                     # [wer, Handlung, wie oft noch], worum es jemand bat und was es tun will
        self.erledigt = None                    # (wer, Handlung, gelang es), bis es jemand abholt
        self.hinauf = "hinaus"
        self.kommt = None                       # [zu wem es gerade will, wie oft es das noch versucht]
        self.davor = ""                         # die Handlung davor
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
        self.w, self.lage, self._merkmale = w, lage_aus(w, self.besiegt, self.s.muede), {}
        if self.sicherheit:
            self.lage["sicher"] = self.sicherheit.gefuehl(self.lage, w["ich"]["pos"][1])
        self.erreicht.update(z[0] for z in self.zwischenziele if ist_fertig(self.lage, z))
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
        self.feinde.update(x["art"] for x in we if x.get("feind"))
        self.bekannt["gegenstand"].update(w.get("inventar") or {})
        if self.uebertragen:
            self.uebertragen.sieh(w.get("eigenschaften"))
        self.orte.sieh([(b["name"], b["pos"]) for b in bl] + [(x["art"], x["pos"]) for x in we],
                       w["ich"]["pos"], w["ich"].get("dimension"), w["t"], self.weite, self.bekannt["wesen"] if self.s.faehrte else ())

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
            self.tagebuch.schreibe(self.nr, e)
        self._verarbeite(e)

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

    def _verarbeite(self, e):
        if self.strom and self.gedacht < e.get("gedacht", 0):       # Neustart: Zwischengedanken nachholen
            if self.w is None:
                self.wahrnehmen(e["vor"])
            while self.gedacht < e["gedacht"]:
                self.denke()
        self.gedacht = 0
        if self.tipps:                          # Neustart: damals Gehörtes gilt wieder, im Leben selbst ist es schon bekannt
            for x in e.get("tipps") or ():
                self.tipps.nimm(x, self.nr)
        self.gehoert = []
        if self.w is None or self.w["t"] != e["vor"]["t"]:
            self.wahrnehmen(e["vor"])
        verb = e["handlung"].partition(":")[0]
        if self.faehig and verb not in self.faehig and not (self.worte and self.worte.sprechen and verb == self.worte.sprechen.faehigkeit):      # Tagebuch aus einem neueren Körper: Das kann dieser nicht. Ganz ohne Fähigkeiten liest grundwissen.py
            self.wahrnehmen(e["nach"])
            self.nr += 1
            self.orte.nr = self.nr
            return
        vor, w0, h, erg = self.lage, self.w, e["handlung"], e["ergebnis"]
        if self.rufe:
            self.rufe.erlebe(h, e["ereignisse"], e["nach"]["t"])
        if self.benennen:
            self.benennen.erlebe(h, self.davor, e["ereignisse"], e["nach"]["t"])
        if self.bitten:
            geschont = self.bitten.geschont(w0)     # wer es schon vor dieser Handlung war
            self.bitten.erlebe(w0, h, e["ereignisse"], e["nach"], self.davor)
            if self.folgen:
                self._ueberdenke(e["ereignisse"], e["nach"]["t"])
            self.davor = h
        tot = any(x["art"] == "tod" for x in e["ereignisse"])
        erwacht, self.eben_tot = self.eben_tot and not tot, tot
        if self.s.erwachen and erwacht and e["nach"]["ich"].get("leben", 1) > w0["ich"].get("leben", 1):
            self.wahrnehmen(e["nach"])          # vorher stand noch der Zustand des Toten da: Satt und gesund machte das Aufwachen, nicht die Handlung
            self.nr += 1
            self.orte.nr = self.nr
            return
        for x in e["ereignisse"]:
            if x["art"] == "besiegt":
                a = x["daten"]["art"]
                self.besiegt[a] = self.besiegt.get(a, 0) + 1
        self.bisher = e["bisher"]
        if self.selbst:                         # was es vorher gesagt hätte, ohne das Selbstbild
            voraus, _, p, _ = self.modell.erwarte(h)
            gesagt = self._roh(h, voraus, p if erfuellt(voraus, vor) else 0.0)
        naeher = 0
        if self.gegend:
            if self.s.auftauchen and not tot:
                naeher = self.gegend.richtung(w0["ich"]) * (e["nach"]["ich"]["pos"][1] - w0["ich"]["pos"][1])
            self.gegend.lerne(w0, h, e["nach"], tot)
        if self.enge:
            eng = self.enge.drang() > 0
            self.enge.lerne(w0, h, e["nach"], tot, bool((e.get("vorfall") or {}).get("reaktion")))
            if eng and self.enge.bewegt:        # ein Stück weitergekommen ist nicht gescheitert
                naeher = max(naeher, 1)
        ziel = h.startswith("gehe_zu:") and self.orte.naechster(h[8:], w0["ich"].get("dimension"), w0["ich"]["pos"])
        if self.s.geduld and not (e.get("vorfall") or {}).get("reaktion"):      # abgebrochen ist nicht gescheitert
            self._merke_pech(h, (bool(erg["ok"]) or naeher >= 1) and not tot, vor, w0, ziel)
        if self.sicherheit:
            weh = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
            self.sicherheit.lerne(vor, w0["ich"]["pos"][1], h, max(1, e["nach"]["t"] - w0["t"]), min(1.0, weh))
            vor = {**vor, "sicher": self.sicherheit.gefuehl(vor, w0["ich"]["pos"][1])}      # was es eben lernte, ändert den Ort nicht: Nur der Ortswechsel soll zählen
        self.wahrnehmen(e["nach"])
        if self.sicherheit:
            self.sicherheit.merke(h, vor, self.lage, max(1, e["nach"]["t"] - w0["t"]), tot)
            if tot:
                self.sicherheit.schutz = set()
            self.sicherheit.gewoehne(vor["sicher"], self.lage["sicher"], self.bisher == "sicher")
        self.nr += 1
        self.orte.nr = self.nr
        if self.tipps:
            if not (e.get("vorfall") or {}).get("reaktion"):
                self.tipps.lerne(h, vor, bool(erg["ok"]), tot, self.nr, bool((x := self.modell.wissen.get(h)) and x.gut), self._zu)
            else:
                self.tipps.nr = self.nr
        if self.s.stillstand:
            if ziel and erg["ok"] and "nahe:" + h[8:] not in self.lage:
                self.orte.vergiss(h[8:], w0["ich"].get("dimension"), ziel)      # angekommen, aber es ist nicht da
            if any(k not in NAMEN for k in aenderung(vor, self.lage)) or self._gebiet(e["nach"]) != self._gebiet(w0) or self.enge and eng and self.enge.bewegt:
                self.umsonst.clear()
            else:
                self.umsonst[h] = self.umsonst.get(h, 0) + 1
        if self.selbst:                         # auch Abgebrochenes: Es geht um den Zustand, nicht um die Handlung
            weg = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
            self.selbst.erlebt(vor.get("leben", 1), h.partition(":")[0], tot, weg)
        if self.worte:
            self.worte.erlebe(w0, h, bool(erg["ok"]) and not tot, e["ereignisse"], e["nach"], sum(
                (x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden"), self.nr, self.arten, erg.get("grund"))
            if self.worte.sprechen and h.partition(":")[0] == self.worte.sprechen.faehigkeit:
                return                          # was darauf geschieht, tun andere; das merkt sich sprechen.py
        vorfall, erklaert = e.get("vorfall"), 0.0
        fremd = [x["daten"] for x in e["ereignisse"] if x["art"] == "von_person"] if self.bekannte else []
        if self.besitz:
            self.besitz.erlebe(w0, h, bool(erg["ok"]) and not tot, e["ereignisse"], e["nach"]["t"])
        if self.bekannte:
            self.bekannte.erlebe(w0, h, bool(erg["ok"]) and not tot, e["ereignisse"], e["nach"]["t"], self.nr, geschont)
            if h.partition(":")[0] == GEBEN:    # was dabei herauskommt, hängt an der Person, nicht an Regeln über Dinge
                return
        if tot:
            self.hergegeben.clear()
        if self.platz and h.partition(":")[0] == self.platz:    # Hergeben ist keine Regel über Dinge
            if erg["ok"] and "hat:" + h.partition(":")[2] not in self.lage:
                self.hergegeben.add(h.partition(":")[2])
            return
        schaden = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
        if self.bedrohung:                      # auch wenn die Handlung unterbrochen wurde
            self.bedrohung.lerne(w0, h.partition(":")[0], self._reaktionen(), vor.get("leben", 1) if tot else schaden, tot, e["nach"]["t"])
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
            if self.sicherheit and self.bedrohung and self.faehig.get(h, 1) is None:
                self.zuflucht = self._zuflucht()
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

    def _ueberdenke(self, ereignisse, t):
        """Lernt aus Bitten und ihren Folgen. Wer ihm wehtut, dem hält es ein Versprechen nur, solange es das noch will."""
        for x in ereignisse:
            if x["art"] == "von_person":
                self.folgen.erlebe(x["daten"], t)
        for wer in {x["daten"]["wer"] for x in ereignisse if x["art"] == "von_person" and x["daten"]["was"] == "schaden"}:
            for will, los in (("lass:angreifen", lambda: [self.bitten.schont.pop(k) for k, v in list(self.bitten.schont.items()) if v == wer]),
                              ("lass:nehmen", lambda: self.bitten.tabu.pop(wer, None))):
                if self.folgen.neigung(will, wer)[0] < 0:
                    los()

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

    def _getan(self, handlung, ok, vor, nach):
        """Ist erledigt, worum es jemand bat? Es sagt es ihm dann selbst."""
        wer, h, n = self.auftrag
        if handlung.partition("|")[0] not in (h, f"{h.partition(':')[0]}:{wer}"):
            return
        if ok and h == self.hinauf:             # der Körper nennt es auch dann gelungen, wenn es keine Stufe höher kam
            ok = nach["ich"]["pos"][1] - vor["ich"]["pos"][1] >= 1
        if ok or not n:
            self.auftrag, self.erledigt = None, (wer, h, ok)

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

    def _merke_pech(self, h, ok, vor, w0, ziel):
        ort = (w0["ich"].get("dimension"), h.partition(":")[2], ziel) if ziel else None
        if ok:
            self.pech.pop(h, None)
            self.orte.meide.pop(ort, None)
            return
        n = self.pech.get(h, (0,))[0] + 1
        arg = h.partition(":")[2]
        noetig = {**self.modell.erwarte(h)[0], **({"nahe:" + arg: 1, "hat:" + arg: 1} if arg else {})}
        self.pech[h] = n, self.nr, {k: m for k, m in noetig.items() if vor.get(k, 0) < m}, vor.get("hunger", 1)
        if ort:
            mal = self.orte.meide.get(ort, (0, 0))[0] + 1
            self.orte.meide[ort] = mal, self.nr + (min(2 ** (mal + 1), self.PAUSE_MAX) if mal >= self.ORT_AB else 0)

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
        return verb in geht and (arg or None) not in geht[verb]

    def _zu(self, tipp):
        """Hat er alles, was der Tipp verlangt, steht davor, und der Körper sagt trotzdem, dass es nicht geht?"""
        h = tipp["handlung"]
        return not self._tipp_fehlt(h, tipp["braucht"]) and self._gesperrt(h) and self._greifbar_oder_ding(h)

    def _greifbar_oder_ding(self, h):
        a = self.faehig.get(h.partition(":")[0])
        return not a or a["art"] == "gegenstand" or self._greifbar(h)

    def _tipp_fehlt(self, h, braucht):
        """Was fehlt noch, um es wie geraten zu versuchen? Dazu gehört, davor zu stehen."""
        verb, _, arg = h.partition(":")
        a, noch = self.faehig.get(verb), dict(braucht)
        if a and a["art"] in ("block", "wesen"):
            noch["nahe:" + arg] = 1
        return {k: n for k, n in noch.items() if self.lage.get(k, 0) < n}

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

    def _schonung(self, h):
        """Wen es kennt und wer ihm guttut, den greift es weniger gern an. Was wohl Ärger bringt, nimmt es sich weniger gern."""
        if self.besitz and self.besitz.woraus(h):
            return max(1e-3, self.besitz.schonung(self.w, h, max(dringlichkeit(self.lage).values(), default=0.0)))
        if not self.bekannte or not h.startswith("angreifen:"):
            return 1.0
        return max(1e-3, self.bekannte.schonung(naechste(self.w, h.partition(":")[2], self.bitten.geschont(self.w))))

    def _geben(self, plan):
        """-> (handlung, fähigkeit, argumente), wenn es gerade jemandem etwas geben mag"""
        verb = next((n for n, a in self.faehig.items() if n == GEBEN and a and a["art"] == "person"), None)
        if not self.bekannte or not verb or max(self.enge.drang() if self.enge else 0.0, *dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT:
            return None
        g = self.bekannte.geschenk(self.w, lambda ding, n: max(self._wert(ding, n, weg=True), ersatz(
            n, self.lage.get("hat:" + ding, 0) - n, plan.preis.get("hat:" + ding, UNENDLICH) if plan else 0)))
        if not g:
            return None
        wer, ding, n, reiz = g
        self.bisher, self.warum = "neugier", f"geben: {ding} an {wer} ({reiz:.2f})"
        return f"{verb}:{wer}|{ding}", verb, {self.faehig[verb]["name"]: wer, "gegenstand": ding, "anzahl": n}

    def _eng(self, w):
        return bool(self.platz and (w.get("geht") or {}).get(self.platz))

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

    def _reaktionen(self):
        return [*self.wehr, self.zuflucht] if self.zuflucht else self.wehr

    def _zuflucht(self):
        """-> die Fähigkeit, die ihn bisher am sichersten machte: Die erwägt er auch, wenn ein Angreifer da ist"""
        gut = [(p * m, v) for v, a in self.faehig.items() if a is None and v not in self.wehr and (w := self.modell.wissen.get(v)) and len(w.gut) >= 2
               for p, m in [w.folgen.get("sicher", (0, 0))] if p >= 0.5]
        gut = [x for x in gut if self.sicherheit.haelt_fern(x[1], self.bedrohung.arten())]     # ruhigere Gegend ist noch kein Schutz vor dem, der einem nachläuft
        return max(gut)[1] if gut else None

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

    def _erwarte(self, h):
        """Wie weltmodell.erwarte, aber was der Körper jetzt als möglich meldet, braucht nichts weiter."""
        voraus, folgen, p, dauer = self.modell.erwarte(h)
        if self.modell.oeffner and voraus:
            verb, _, arg = h.partition(":")
            if arg and arg in (self.w.get("geht") or {}).get(verb, ()):
                voraus = {k: n for k, n in voraus.items() if self.lage.get(k, 0) >= n}
        return voraus, folgen, p, dauer

    def _optionen(self, hingehen=False):
        dim, pos = self.w["ich"].get("dimension"), self.w["ich"]["pos"]
        o, jetzt = {}, ursachen(self.lage)
        hingehen = hingehen or self.s.hingehen == "immer"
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
            if hingehen and w and w.gut and self._gesperrt(h):     # es geht nur gerade nicht: Was war bei jedem Erfolg da, davor oder in der Hand?
                voraus = {**voraus, **{k: 1 for k in ("nahe:" + arg, "hat:" + arg) if arg and k in w.immer and k not in self.lage}}
            if risiko > self.VERBOTEN or self.s.geht_genau and self._gesperrt(h) and all(
                    self.lage.get(k, 0) >= n for k, n in voraus.items()):
                continue                        # zu gefährlich, oder es fehlt etwas, das nur der Körper kennt
            o[h] = (voraus, folgen, p, aufschlag(1 + dauer / 20 + self._schmerz(h), risiko) / self._schonung(h))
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
        h, verb, argumente = self._entscheide()
        self.laeuft = h
        if verb == ANGREIFEN and self.bitten and self.bitten.schont:
            argumente = {**argumente, "nicht": self.bitten.nicht()}
        if self.bitten and self.besitz and self.besitz.woraus(h) and (orte := self.bitten.nicht_orte(self.w)):
            argumente = {**argumente, "nicht_orte": orte}
        return h, verb, argumente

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
        weit = None
        eng = self.enge.drang() if self.enge else 0.0
        if self.sicherheit:
            liste = sorted(((z[0] * self.sicherheit.wach, *z[1:]) if z[1] == "sicher" else z for z in liste), key=lambda z: -z[0])
            liste = [z for z in liste if z[1] != "sicher" or z[0] >= ziele.FERNZIEL_WERT]
        for wert, art, ziel in [z for z in liste if z[1] != "fernziel"] + fern:
            if eng > wert:                      # hier weg ist dringender
                break
            if art == "fernziel" and zufall.random() < self.ABSCHWEIFEN:
                break
            kette = plan.schritte(ziel[0]) if plan else None
            if not kette and plan and art != "fernziel" and self.s.hingehen and self.s.hingehen != "immer" and self.lage.get(ziel[0], 1) < self.s.hingehen:     # kein Weg von hier: auch planen, was erst woanders geht
                weit = weit or Plan(self.lage, self._optionen(hingehen=True), self.s.billig_zuerst)
                kette = weit.schritte(ziel[0])
            if kette and (art == "leben" and self.s.heil or art == "hunger" and self.s.heil == "not"):
                kette = self._heil(plan, kette, ziel[0])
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
            self.bisher = "enge" if self.warum.startswith("enge") else "neugier"
        verb, _, arg = h.partition(":")
        a = self.faehig[verb]
        if a is None:
            return h, verb, {}
        ich = self.w["ich"]
        wert = list(self.orte.naechster(arg, ich.get("dimension"), ich["pos"])) if a["art"] == "ort" else arg
        return h, verb, {a["name"]: wert}

    def _heil(self, plan, kette, fakt):
        """Wer sich retten will, darf dabei nicht mehr riskieren, als ihm in diesem Zustand erfahrungsgemäß ohnehin droht.
        -> die Kette, wenn sie so sicher ist, sonst der beste Weg ohne die zu gefährlichen Schritte, oder None"""
        grenze = max(self.VORSICHTIG, self.selbst.todesgefahr(self.lage.get("leben", 1)) if self.selbst else 0)
        def geht(h):
            return "@" in h or self._gefahr(h) <= grenze
        if all(map(geht, kette)):
            return kette
        return Plan(self.lage, {h: x for h, x in plan.optionen.items() if geht(h)}, self.s.billig_zuerst).schritte(fakt)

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

    def _ortslust(self, h):
        verb, _, arg = h.partition(":")
        return self.gegend.lust(self.w["ich"], h, verb == "gehe_zu" and self.orte.naechster(arg, self.w["ich"].get("dimension"), self.w["ich"]["pos"]))

    def _schmerz(self, h):
        """Was kostet es, dass diese Handlung wehtut, ohne zu töten? In Sekunden, mehr, wenn wenig Leben da ist. Tödliches zählt schon als Gefahr."""
        w = self.modell.wissen.get(h) if self.s.schmerz else None
        if not w or not w.verlust:
            return 0.0
        leben = max(0.05, self.lage.get("leben", 1))
        return self.s.schmerz * sum(v for v in w.verlust if v < leben) / len(w.verlust) / leben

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
        geraten = {}                            # handlung -> Wert, wenn es ein Tipp ist
        eng, fuehrt = self.enge.drang() if self.enge else 0.0, set()     # fuehrt: was es wählt, um hier wegzukommen
        kandidaten, ziele_v = [], {}            # ziele_v: was für eine Vermutung erst besorgt wird
        ernst = max(dringlichkeit(self.lage).values()) >= ziele.FERNZIEL_WERT
        noete = [k for k, d in dringlichkeit(self.lage).items() if d >= ziele.FERNZIEL_WERT and any(
            k in v for v in self.instinkt.values()) and not (
            plan and plan.schritte(k))] if self.s.notsuche else []
        not_ = not noete and self.wagemut and ernst
        feinde = self.feinde if self.s.scheu and self.lage.get("leben", 1) < self.AUSGERUHT else ()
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
            if arg in feinde:
                continue
            if self.tipps and self.tipps.ruht(h):
                zufall.random()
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
                    if self.s.geht_streng and self._gesperrt(h):
                        zufall.random()         # sonst verschiebt der Schalter alle späteren Zufallszahlen und Vergleiche trügen
                        continue                # kein Weg dorthin, und der Körper sagt, dass es so nicht geht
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
            if arg in gesucht:
                v *= SUCHT
            v *= self._schonung(h)
            if self.gegend:
                if self.s.auftauchen and not fehlt:
                    v = max(v, self.gegend.drang(self.w["ich"], h))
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
            if eng:                             # was fortführt, reizt, alles andere immer weniger
                fort = 0.0 if fehlt or self._gesperrt(h) else eng * self.enge.hilft(h) * (self._ortslust(h) if self.gegend else 1)
                fort *= self._mut(h, voraus, p, fort) if self.s.vorsicht and fort else 1
                v *= 1 - eng
                if fort > v:
                    v, weg = fort, 0
                    fuehrt.add(h)
                    ziele_v.pop(h, None)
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
            if self.oder:
                gebraucht |= {k for b in gebraucht & self.oder.teile.keys() for k in self.oder.teile[b]}
            for f, preis in plan.preis.items():
                w = self.modell.wissen.get(plan.weg.get(f))
                if f.startswith("hat:") and w and w.gut and f[4:] not in self.hergegeben:
                    v = (self.SUCHE if noete and not self.lage.get(f) and self._unerprobt(f[4:], noete) else 1) * self.SAMMELN * self.neugier.sammelwert(f, self.lage, gebraucht) / (1 + preis / 10) ** 0.5
                    kandidaten.append(((1 - eng) * v, f, True))
        kandidaten.sort(reverse=True)
        geprueft = set()
        while kandidaten:
            v, x, mit_plan = kandidaten.pop(0)
            if v < 0 and not mit_plan and (self.pech or any(n >= self.GENUG for n in self.umsonst.values())):
                break                           # lieber Vergebliches noch einmal als etwas Tödliches
            if not mit_plan:
                self.warum = f"{'tipp' if geraten.get(x) == v else 'enge' if x in fuehrt else 'vermutung' if x in ziele_v else 'neugier'}: {x} ({v:.2f})"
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
        if self.pech or any(n >= self.GENUG for n in self.umsonst.values()):     # nichts anderes übrig: alles wieder zulassen
            self.umsonst.clear()
            self.pech.clear()
            return self._neugierig(moeglich, plan, zufall)
        return moeglich[0]
