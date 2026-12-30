"""Erleben: Was eine Handlung brachte, geht an alle Bereiche, die daraus lernen. Teil von Gehirn (gehirn.py)."""
from .bekannte import GEBEN, naechste
from .beduerfnisse import NAMEN
from .lage import aenderung
from .lernen import erfuellt, lerne
from .merkmale import merkmale
from .strom import JE_ERLEBNIS
from .planung import entfernung


class Erleben:
    TOD = 1.5                   # so viel mal mehr als das Leben, das es noch hatte, hat ein Tod wohl gekostet
    PAUSE_AB, PAUSE_MAX = 3, 256    # so viele Fehlschläge in Folge, so viele Handlungen höchstens Pause
    ORT_AB = 2                  # so oft darf der Weg zu einem Ort scheitern, bevor ein anderer drankommt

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
        if self.gegend:
            self.gegend.lerne(w0, h, e["nach"], tot)
        ziel = h.startswith("gehe_zu:") and self.orte.naechster(h[8:], w0["ich"].get("dimension"), w0["ich"]["pos"])
        if self.s.geduld and not (e.get("vorfall") or {}).get("reaktion"):      # abgebrochen ist nicht gescheitert
            self._merke_pech(h, bool(erg["ok"]) and not tot, vor, w0, ziel)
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
            if any(k not in NAMEN for k in aenderung(vor, self.lage)) or self._gebiet(e["nach"]) != self._gebiet(w0):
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
        delta = dict(aenderung(vor, self.lage))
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
        if self.strom:
            self.strom.erlebt(self, h, vor, ok, tot, verlust)
            for _ in range(JE_ERLEBNIS):
                self.strom.denke(self)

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
