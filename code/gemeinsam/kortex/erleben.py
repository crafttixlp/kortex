"""Erleben: Was eine Handlung brachte, geht an alle Bereiche, die daraus lernen. Teil von Gehirn (gehirn.py)."""
from .bekannte import GEBEN, naechste
from .beduerfnisse import NAMEN
from .haende import ziel_von
from .lage import aenderung
from .lernen import erfuellt, lerne
from .merkmale import merkmale
from .strom import JE_ERLEBNIS
from .planung import entfernung


class Erlebnis:
    """Eine Handlung mit dem Davor und Danach, für die Schritte von _verarbeite."""
    __slots__ = ("e", "h", "hk", "verb", "arg", "ergebnis", "ereignisse", "w0", "vor", "nach", "tot", "ok", "dauer", "schaden", "reaktion",
                 "geschont", "gesagt", "ziel")

    def __init__(self, e, w0, vor):
        self.e, self.w0, self.vor, self.nach = e, w0, vor, e["nach"]
        self.h = self.hk = e["handlung"]        # hk: dazu, was er dabei hielt, siehe haende.py
        self.ergebnis, self.ereignisse = e["ergebnis"], e["ereignisse"]
        self.verb, _, self.arg = self.h.partition(":")
        self.tot = any(x["art"] == "tod" for x in self.ereignisse)
        self.ok = bool(self.ergebnis["ok"]) and not self.tot
        self.dauer = max(1, self.nach["t"] - w0["t"])
        self.schaden = sum((x.get("daten") or {}).get("menge") or 0 for x in self.ereignisse if x["art"] == "schaden")
        self.reaktion = (e.get("vorfall") or {}).get("reaktion")    # abgebrochen, um auf Plötzliches zu reagieren
        self.geschont = self.gesagt = self.ziel = None


class Erleben:
    TOD = 1.5                   # so viel mal mehr als das Leben, das es noch hatte, hat ein Tod wohl gekostet
    PAUSE_AB, PAUSE_MAX = 3, 256    # so viele Fehlschläge in Folge, so viele Handlungen höchstens Pause
    ORT_AB = 2                  # so oft darf der Weg zu einem Ort scheitern, bevor ein anderer drankommt

    def _verarbeite(self, e):
        self._hole_nach(e)
        if self._unbekannt(e["handlung"].partition(":")[0]):
            self._weiter(e["nach"])
            return
        x = Erlebnis(e, self.w, self.lage)
        if self.haende:
            x.hk = self.haende.griff(x.h, x.w0)
        self._hoere_zu(x)
        if self._aufgewacht(x):
            self._weiter(x.nach)
            return
        self._merke_davor(x)
        self._weiter(x.nach)
        self._merke_danach(x)
        if not self._verteile(x):
            return
        delta, verlust = self._rechne_zu(x)
        if delta is not None:
            self._lerne_regeln(x, delta, verlust)

    def _hole_nach(self, e):
        """Nach einem Neustart: was damals zwischen den Handlungen geschah."""
        if self.strom and self.gedacht < e.get("gedacht", 0):       # Zwischengedanken
            if self.w is None:
                self.wahrnehmen(e["vor"])
            while self.gedacht < e["gedacht"]:
                self.denke()
        self.gedacht = 0
        if self.tipps:                          # damals Gehörtes gilt wieder, im Leben selbst ist es schon bekannt
            for x in e.get("tipps") or ():
                self.tipps.nimm(x, self.nr)
        self.gehoert = []
        if self.w is None or self.w["t"] != e["vor"]["t"]:
            self.wahrnehmen(e["vor"])

    def _unbekannt(self, verb):
        """Tagebuch aus einem neueren Körper: Das kann dieser nicht. Ganz ohne Fähigkeiten liest grundwissen.py"""
        return self.faehig and verb not in self.faehig and not (self.worte and self.worte.sprechen and verb == self.worte.sprechen.faehigkeit)

    def _weiter(self, nach):
        """Die Handlung ist vorbei: Jetzt gilt, was es danach wahrnimmt."""
        self.wahrnehmen(nach)
        self.nr += 1
        self.orte.nr = self.nr

    def _hoere_zu(self, x):
        """Was andere währenddessen sagten und taten."""
        if self.rufe:
            self.rufe.erlebe(x.h, x.ereignisse, x.nach["t"])
        if self.benennen:
            self.benennen.erlebe(x.h, self.davor, x.ereignisse, x.nach["t"])
        if self.bitten:
            x.geschont = self.bitten.geschont(x.w0)     # wer es schon vor dieser Handlung war
            self.bitten.erlebe(x.w0, x.h, x.ereignisse, x.nach, self.davor)
            if self.folgen:
                self._ueberdenke(x.ereignisse, x.nach["t"])
            self.davor = x.h

    def _aufgewacht(self, x):
        """Vorher stand noch der Zustand des Toten da: Satt und gesund machte das Aufwachen, nicht die Handlung."""
        erwacht, self.eben_tot = self.eben_tot and not x.tot, x.tot
        return self.s.erwachen and erwacht and x.nach["ich"].get("leben", 1) > x.w0["ich"].get("leben", 1)

    def _merke_davor(self, x):
        """Alles, was noch die Lage vor der Handlung braucht."""
        for y in x.ereignisse:
            if y["art"] == "besiegt":
                a = y["daten"]["art"]
                self.besiegt[a] = self.besiegt.get(a, 0) + 1
        self.bisher = x.e["bisher"]
        if self.selbst:                         # was es vorher gesagt hätte, ohne das Selbstbild
            voraus, _, p, _ = self.modell.erwarte(x.hk)
            x.gesagt = self._roh(x.hk, voraus, p if erfuellt(voraus, x.vor) else 0.0)
        ich = x.w0["ich"]
        if self.gegend:
            self.gegend.lerne(x.w0, x.h, x.nach, x.tot)
        x.ziel = x.verb == "gehe_zu" and self.orte.naechster(x.arg, ich.get("dimension"), ich["pos"])
        if self.s.geduld and not x.reaktion:    # abgebrochen ist nicht gescheitert
            for h in {x.h: 1, x.hk: 1}:         # auch der Griff an sich: Sonst plant er ihn ewig weiter, egal wie oft er scheitert
                self._merke_pech(h, x.ok, x.vor, x.w0, x.ziel)
        if self.sicherheit:
            self.sicherheit.lerne(x.vor, ich["pos"][1], x.h, x.dauer, min(1.0, x.schaden))
            x.vor = {**x.vor, "sicher": self.sicherheit.gefuehl(x.vor, ich["pos"][1])}      # was es eben lernte, ändert den Ort nicht: Nur der Ortswechsel soll zählen

    def _merke_danach(self, x):
        """Alles, was die neue Lage braucht und auch für abgebrochene Handlungen gilt."""
        if self.sicherheit:
            self.sicherheit.merke(x.h, x.vor, self.lage, x.dauer, x.tot)
            if x.tot:
                self.sicherheit.schutz = set()
            self.sicherheit.gewoehne(x.vor["sicher"], self.lage["sicher"], self.bisher == "sicher")
        if self.tipps:
            if not x.reaktion:
                w = self.modell.wissen.get(x.h)
                self.tipps.lerne(x.h, x.vor, bool(x.ergebnis["ok"]), x.tot, self.nr, bool(w and w.gut), self._zu)
            else:
                self.tipps.nr = self.nr
        if self.s.stillstand:
            if x.ziel and x.ergebnis["ok"] and "nahe:" + x.arg not in self.lage:
                self.orte.vergiss(x.arg, x.w0["ich"].get("dimension"), x.ziel)      # angekommen, aber es ist nicht da
            if any(k not in NAMEN and not k.startswith("in_hand:") for k in aenderung(x.vor, self.lage)) or self._gebiet(x.nach) != self._gebiet(x.w0):
                self.umsonst.clear()
            else:
                for h in {x.h: 1, x.hk: 1}:
                    self.umsonst[h] = self.umsonst.get(h, 0) + 1
        if self.selbst:                         # auch Abgebrochenes: Es geht um den Zustand, nicht um die Handlung
            self.selbst.erlebt(x.vor.get("leben", 1), x.verb, x.tot, x.schaden)

    def _verteile(self, x):
        """Gibt das Erlebnis den Bereichen für Worte, Personen und Gefahr. -> False, wenn es über die Handlung selbst nichts lehrt"""
        if self.worte:
            self.worte.erlebe(x.w0, x.h, x.ok, x.ereignisse, x.nach, x.schaden, self.nr, self.arten, x.ergebnis.get("grund"))
            if self.worte.sprechen and x.verb == self.worte.sprechen.faehigkeit:
                return False                    # was darauf geschieht, tun andere; das merkt sich sprechen.py
        if self.besitz:
            self.besitz.erlebe(x.w0, x.h, x.ok, x.ereignisse, x.nach["t"])
        if self.bekannte:
            self.bekannte.erlebe(x.w0, x.h, x.ok, x.ereignisse, x.nach["t"], self.nr, x.geschont)
            if x.verb == GEBEN:                 # was dabei herauskommt, hängt an der Person, nicht an Regeln über Dinge
                return False
        if x.tot:
            self.hergegeben.clear()
        if self.platz and x.verb == self.platz:     # Hergeben ist keine Regel über Dinge
            if x.ergebnis["ok"] and "hat:" + x.arg not in self.lage:
                self.hergegeben.add(x.arg)
            return False
        if self.bedrohung:                      # auch wenn die Handlung unterbrochen wurde
            self.bedrohung.lerne(x.w0, x.verb, self._reaktionen(), x.vor.get("leben", 1) if x.tot else x.schaden, x.tot, x.nach["t"])
        return True

    def _rechne_zu(self, x):
        """Was davon kam durch die Handlung, was durch andere oder Plötzliches? -> (Änderungen, Verlust) oder (None, 0): nichts zu lernen"""
        vorfall, erklaert, schaden = x.e.get("vorfall"), 0.0, x.schaden
        if vorfall and self.aufmerksamkeit:
            erklaert = self.aufmerksamkeit.lerne(vorfall, x.tot)
        if x.reaktion:                          # abgebrochen ist nicht gescheitert: über die Handlung nichts lernen
            return None, 0
        fremd = [y["daten"] for y in x.ereignisse if y["art"] == "von_person"] if self.bekannte else []
        delta = dict(aenderung(x.vor, self.lage))
        for y in fremd:                         # Geschenktes hat er nicht mit dieser Handlung verdient
            if y["was"] == "gabe" and (k := "hat:" + y["name"]) in delta:
                delta[k] -= y.get("anzahl", 1)
                if not delta[k]:
                    del delta[k]
        schlaege = sum(y.get("menge") or 0 for y in fremd if y["was"] == "schaden")
        if schlaege and not naechste(x.w0, x.arg):      # Schläge anderer sagen nichts über die Handlung
            if x.tot and schlaege >= schaden / 2:
                return None, 0
            schaden -= schlaege
            if delta.get("leben", 0) < 0:
                delta["leben"] = min(0, delta["leben"] + schlaege)
        verlust = 1.0 if x.tot else max(schaden, -delta.get("leben", 0), 0)
        if x.tot and self.s.ruhen:              # Wer mit 8 % Leben beim Holzhacken stirbt, hat nichts Tödliches getan
            verlust = min(1.0, max(schaden, self.TOD * x.vor.get("leben", 1)))
        if not x.tot:
            verlust = max(0, verlust - erklaert)
        return delta, verlust

    def _lerne_regeln(self, x, delta, verlust):
        """Weltmodell, Selbstbild, Begriffe und Gedankenstrom lernen über die Handlung."""
        h, hk, vor, ok = x.h, x.hk, x.vor, x.ok
        if x.verb == "gehe_zu" and ok:
            d = entfernung(x.w0["ich"]["pos"], x.nach["ich"]["pos"])
            if d > 1:
                self.tempo += 0.1 * (x.dauer / d - self.tempo)
        wo = self._gebiet(x.nach)
        neue_gegend = wo != self._gebiet(x.w0)
        m = {k: v for k, v in merkmale(x.w0, vor, x.arg).items() if not k.startswith("hat:")}
        erfahrung = hk, vor, delta, ok, x.dauer, verlust, x.ergebnis.get("fehlt"), neue_gegend, m
        if self.mitschrift is not None:
            self.mitschrift.append(erfahrung)
        if self.selbst:
            self.selbst.lerne(hk, self.modell.wissen.get(hk), x.gesagt, ok, x.tot)
        if self.s.weltmodell:
            if self.und and erfuellt(self.modell.erwarte(hk)[0], vor):
                alt = self.modell.wissen.get(hk)
                alt = alt.verlust if alt else self.modell.verluste.get(x.verb) or (0.0,)
                self.und.lerne(hk, m if "ohne" in self.s.begriffe else {**m, **{k: 1.0 for k in vor if k.startswith("hat:")}}, verlust, sum(alt) / len(alt))
            if self.uebertragen and self.s.regeln:
                self.uebertragen.erlebt(h, vor, ok, verlust)
            lerne(erfahrung, self.modell, self.neugier, self.netze, wo if neue_gegend else None)
            if self.sicherheit and self.bedrohung and self.faehig.get(h, 1) is None:
                self.zuflucht = self._zuflucht()
        if self.strom:
            self.strom.erlebt(self, h, vor, ok, x.tot, verlust)
            for _ in range(JE_ERLEBNIS):
                self.strom.denke(self)

    def _merke_pech(self, h, ok, vor, w0, ziel):
        ort = (w0["ich"].get("dimension"), h.partition(":")[2], ziel) if ziel else None
        if ok:
            self.pech.pop(h, None)
            self.orte.meide.pop(ort, None)
            return
        n = self.pech.get(h, (0,))[0] + 1
        arg = ziel_von(h)
        noetig = {**self.modell.erwarte(h)[0], **({"nahe:" + arg: 1, "hat:" + arg: 1} if arg else {})}
        self.pech[h] = n, self.nr, {k: m for k, m in noetig.items() if vor.get(k, 0) < m}, vor.get("hunger", 1)
        if ort:
            mal = self.orte.meide.get(ort, (0, 0))[0] + 1
            self.orte.meide[ort] = mal, self.nr + (min(2 ** (mal + 1), self.PAUSE_MAX) if mal >= self.ORT_AB else 0)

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

    def _getan(self, handlung, ok, vor, nach):
        """Ist erledigt, worum es jemand bat? Es sagt es ihm dann selbst."""
        wer, h, n = self.auftrag
        if handlung.partition("|")[0] not in (h, f"{h.partition(':')[0]}:{wer}"):
            return
        if ok and h == self.hinauf:             # der Körper nennt es auch dann gelungen, wenn es keine Stufe höher kam
            ok = nach["ich"]["pos"][1] - vor["ich"]["pos"][1] >= 1
        if ok or not n:
            self.auftrag, self.erledigt = None, (wer, h, ok)
