"""Umgang: Kortex gegenüber jemandem, der reagiert. Gegenstück zu gehirn.py für Welten, in denen es nicht um Dinge geht.

Der Körper meldet einen Anlass, Kortex wählt, wie es darauf eingeht, und lernt aus der Rückmeldung.
Was die Möglichkeiten, Lagen und Themen bedeuten, weiß nur der Körper. Nachrichten: siehe ../SCHNITTSTELLE-UMGANG.md
"""
import random
from dataclasses import dataclass

from .erinnerung import Erinnerung
from .gedaechtnis import Tagebuch
from .melden import Melden
from .nachfragen import Nachfragen
from .probe import Probe
from .wahl import Wahl


@dataclass
class Schalter:
    """Jeder Bereich einzeln abschaltbar, um zu messen, ob er etwas bringt."""
    lernen: bool = True         # aus Rückmeldungen lernen
    neugier: bool = False       # Unsicheres eigens ausprobieren: gemessen ohne belegten Nutzen, daher aus
    nachfragen: bool = True
    erinnerung: bool = True
    regeln: bool = True
    melden: bool = True         # selbst entscheiden, wann es sich in einer Runde meldet
    melden_neugier: bool = False # beim Einstellen schlechter, daher aus


class Umgang:
    FRISCH = 12                 # so viele Texte gelten noch als laufendes Gespräch
    WARTEN = 50                 # so viele offene Anlässe merkt es sich höchstens

    def __init__(self, hallo, saat=0, schalter=None, tagebuch=None):
        self.hallo, self.saat, self.s = hallo, saat, schalter or Schalter()
        self.tagebuch = Tagebuch(tagebuch) if tagebuch else None
        if self.tagebuch:
            welt, _ = self.tagebuch.beginne(hallo.get("welt"), None)
            if welt != hallo.get("welt"):
                raise ValueError(f"Tagebuch aus {welt!r} passt nicht zu {hallo.get('welt')!r}")
        self._von_vorn()

    def _von_vorn(self):
        """Zustand = Tagebuch: alles Gelernte entsteht aus den Erlebnissen."""
        self.wahl = Wahl(self.hallo["optionen"], self.hallo.get("vermutung"), self.s.neugier)
        self.stoert = Wahl(["fragen", "lassen"], {"": {"fragen": -0.05}}, False)
        self.nachfragen = Nachfragen(self.hallo.get("themen") or [])
        self.melden = Melden(self.s.melden_neugier)
        self.erinnerung = Erinnerung()
        self.regeln, self.probe, self.verworfen = [], None, []
        self.offen, self.zuletzt = {}, {}
        self.nr = 0
        if self.tagebuch:
            for e in self.tagebuch.alle():
                self._verarbeite(e)

    # --- Nachrichten vom Körper --------------------------------------------------

    def empfange(self, m):
        """Eine Nachricht des Körpers. Auf einen Anlass folgt eine Antwort, sonst None."""
        typ = m.get("typ")
        if typ == "anlass":
            a = self._entscheide(m)
            merken = {k: v for k, v in a.items() if k not in ("erinnerungen", "wissen")}   # steht schon anderswo
            self._erlebe({"typ": typ, "anlass": m, "antwort": merken})
            return a
        if typ == "vergiss":
            self.vergiss(m["wer"])
        elif typ in ("rueckmeldung", "wissen", "text", "regel"):
            self._erlebe(m)
        return None                             # Unbekanntes ignorieren, wie in der Schnittstelle vereinbart

    def _erlebe(self, e):
        if self.tagebuch:
            self.tagebuch.schreibe(self.nr, e)
        self._verarbeite(e)

    def vergiss(self, wer):
        """Löscht wirklich alles, woran diese Person beteiligt war, auch aus dem Tagebuch."""
        if not self.tagebuch:
            raise ValueError("Vergessen geht nur mit Tagebuch")
        weg = {e["anlass"]["id"] for e in self.tagebuch.alle() if e["typ"] == "anlass" and wer in _kreis(e["anlass"])}
        self.tagebuch.loesche(lambda e: wer in _kreis(e.get("anlass") or e) or e.get("id") in weg)
        self._von_vorn()

    # --- Entscheiden -------------------------------------------------------------

    def _entscheide(self, m):
        zufall = random.Random(f"{self.saat}/{self.nr}")
        wer, lage = m["wer"], m.get("lage") or ""
        rede, grund = True, ""
        if m.get("runde") and self.s.melden:
            rede, grund = self.melden.entscheide(m["runde"], lage, m.get("gemeint") or "offen", zufall)
        if not rede:
            return {"typ": "antwort", "id": m["id"], "wahl": None, "nachfrage": None, "probe": None, "warum": grund}
        o, erwartet = self.wahl.waehle(lage, wer, self.zuletzt.get(wer, ()), zufall, m.get("erlaubt"))
        thema, warum = None, f"{o} bei {wer} in {lage or 'normaler Lage'}: erwartet {erwartet:+.2f}"
        if self.s.nachfragen and m.get("fragen", True):
            stoert = self.stoert.schaetze("lassen", lage, wer)[0] - self.stoert.schaetze("fragen", lage, wer)[0]
            thema = self.nachfragen.waehle(wer, stoert, zufall)
            if thema:
                warum += f"; neugierig auf {thema}"
        mit = bool(self.probe) and self.s.regeln and zufall.random() < 0.5
        gruppe = _kreis(m) != {wer}             # Wissen über jemanden nicht vor anderen ausbreiten
        return {"typ": "antwort", "id": m["id"], "wahl": o, "erwartet": round(erwartet, 3), "nachfrage": thema,
                "wissen": {} if gruppe else {t: w for (x, t), w in self.nachfragen.wissen.items() if x == wer},
                "erinnerungen": [{"wer": w, "text": t} for _, w, t in self.erinnerung.suche(
                    m.get("text"), _kreis(m), vor=self.nr - self.FRISCH)] if self.s.erinnerung else [],
                "regeln": (self.regeln + ([self.probe.regel] if mit else [])) if self.s.regeln else [],
                "probe": mit if self.probe and self.s.regeln else None, "warum": warum + grund}

    # --- Lernen ------------------------------------------------------------------

    def _verarbeite(self, e):
        getattr(self, "_" + e["typ"])(e)
        self.nr += 1

    def _anlass(self, e):
        m, a = e["anlass"], e["antwort"]
        wer = m["wer"]
        vorher = self.zuletzt.get(wer, [])
        self.offen[m["id"]] = {"wer": wer, "lage": m.get("lage") or "", "wieder": a["wahl"] in vorher, "a": a}
        if m.get("runde"):
            self.offen[m["id"]]["melden"] = self.melden.anlass(m["runde"], m.get("lage") or "", m.get("gemeint") or "offen",
                                                               a["wahl"] is not None)
        if len(self.offen) > self.WARTEN:
            del self.offen[next(iter(self.offen))]
        if a["wahl"] is not None:
            self.zuletzt[wer] = (vorher + [a["wahl"]])[-2:]
            self.nachfragen.anlass(wer, a["nachfrage"])
        self._text({"wer": wer, "kreis": m.get("kreis"), "text": m.get("text")})

    def _rueckmeldung(self, e):
        o = self.offen.pop(e["id"], None)
        if o is None or not self.s.lernen:
            return
        a, wert, sicher = o["a"], max(-1.0, min(1.0, e["wert"])), e.get("sicher", 1.0)
        if "melden" in o:
            self.melden.lerne(o["melden"], a["wahl"] is not None, wert, sicher)
        if a["wahl"] is None:
            return
        rest = wert - self.wahl.schaetze(a["wahl"], o["lage"], o["wer"], o["wieder"])[0]
        self.wahl.lerne(a["wahl"], o["lage"], o["wer"], o["wieder"], wert, sicher)
        self.stoert.lerne("fragen" if a["nachfrage"] else "lassen", o["lage"], o["wer"], False, rest, sicher)
        if self.probe and a["probe"] is not None:
            self.probe.lerne(a["probe"], rest)
            u = self.probe.urteil()
            if u is not None:
                (self.regeln if u else self.verworfen).append(self.probe.regel)
                self.probe = None

    def _wissen(self, e):
        self.nachfragen.gelernt(e["wer"], e["thema"], e["wert"], e.get("auf_frage", False))

    def _text(self, e):
        if e.get("text"):
            self.erinnerung.merke(self.nr, e["wer"], _kreis(e), e["text"])

    def _regel(self, e):
        """Vorschlag für eine Regel. Es läuft immer nur eine Probe, damit der Vergleich sauber bleibt."""
        if self.probe is None and e["regel"] not in self.regeln + self.verworfen:
            self.probe = Probe(e["regel"])


def _kreis(m):
    return set(m.get("kreis") or ()) | ({m["wer"]} if m.get("wer") else set())
