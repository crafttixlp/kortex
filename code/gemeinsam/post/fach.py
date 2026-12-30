"""Postfach eines Kortex: zwei kleine Dateien, NAME.jsonl (von Kortex) und NAME.antworten.jsonl (vom Panel).
Er liest auch die Fächer der anderen im selben Ordner, damit nicht alle dasselbe schreiben.

Antworten sind Erfahrung fürs Schreiben. Mit dem Schalter tipps des Kerns liest er sie auch als Rat (tipps_lesen.py, kortex/tipps.py):
Dann sagt er zurück, was er verstanden hat, und später, ob es half. Ohne den Schalter erreichen sie weder Plan noch Handlung noch Tagebuch.
Ein Fehler hier schaltet die Post ab, Kortex läuft weiter.
"""
import json
import time
from pathlib import Path

from .drang import Drang
from .gedanken import Beobachter
from .tipps_lesen import nett

NOTBREMSE = 30          # so viele Nachrichten je Stunde sind sicher ein Programmfehler
GEANTWORTET = 0.6       # wer antwortet, den hat es wohl interessiert
LIES_HOECHSTENS = 2_000_000
TIPP_GILT = 86400       # älteren Antworten geht er nach einem Neustart nicht mehr nach


def _zeilen(pfad, ab=0):
    """-> ([Einträge], neue Stelle). Unvollständige letzte Zeile bleibt liegen."""
    try:
        with open(pfad, "rb") as f:
            f.seek(ab)
            roh = f.read(LIES_HOECHSTENS)
    except OSError:
        return [], ab
    ganz = roh[:roh.rfind(b"\n") + 1]
    o = []
    for z in ganz.splitlines():
        try:
            x = json.loads(z)
            if isinstance(x, dict):
                o.append(x)
        except ValueError:
            continue
    return o, ab + len(ganz)


class Fach:
    def __init__(self, pfad, gehirn, sage, uhr=time.time, sag=print, lernt=True, leser=None):
        """pfad: ORDNER/NAME.jsonl; im selben Ordner liegen die Fächer der anderen. sage: macht aus einem Gedanken einen Satz"""
        self.pfad, self.sage, self.uhr, self.sag, self.an = Path(pfad), sage, uhr, sag, True
        self.drang, self.art, self.id, self.zeiten = Drang(lernt), {}, 0, []
        self.leser = leser if gehirn.tipps else None     # versteht Antworten als Tipps
        self.worum, self.beantwortet, self.rat = {}, set(), []      # Nachricht -> (Art, Handlung), schon erwiderte Antworten, neue Antworten
        self.stellen = {}                       # Datei -> bis wohin gelesen
        try:
            self.pfad.parent.mkdir(parents=True, exist_ok=True)
            self._lies(auch_eigene=True)        # Neustart: alles in der alten Reihenfolge nachholen
            self.b = Beobachter(gehirn)
            if self.leser:
                gehirn.tipps.neues.clear()      # das hat er im früheren Leben schon gesagt
                self.rat = [x for x in self.rat if self.uhr() - x["t"] < TIPP_GILT]
        except Exception as e:
            self._aus(e)

    def _aus(self, e):                          # Schreiben ist nie wichtiger als Weiterleben
        self.an = False
        self.sag(f"       Post aus: {type(e).__name__}: {e}")

    def _lies(self, auch_eigene=False):
        """Was die anderen schrieben und was geantwortet wurde, in der richtigen Reihenfolge."""
        neu = []
        for p in sorted(self.pfad.parent.glob("*.jsonl")):
            antwort = p.name.endswith(".antworten.jsonl")
            if p == self.pfad and not auch_eigene:
                continue
            zeilen, self.stellen[p.name] = _zeilen(p, self.stellen.get(p.name, 0))
            wer = p.name.split(".")[0]
            neu += [(x["t"], antwort, wer, x) for x in zeilen if isinstance(x.get("t"), (int, float)) and isinstance(x.get("id"), int)]
        for t, antwort, wer, x in sorted(neu, key=lambda x: x[:3]):
            if antwort:
                self._lerne(wer, x)
                if self.leser and wer == self.pfad.stem and x.get("text"):
                    self.rat.append(x)
            elif x.get("art") == "tipp":        # eine Erwiderung stillt keinen Drang
                if wer == self.pfad.stem:
                    self.id = max(self.id, x["id"])
                    self.worum[x["id"]] = x["art"], x.get("handlung")
                    self.beantwortet.add(x.get("zu"))
            elif {"art", "worueber"} <= x.keys():
                eigen = wer == self.pfad.stem
                self.art[wer, x["id"]] = x["art"]
                self.drang.geschrieben(x, t, eigen)
                if eigen:
                    self.id = max(self.id, x["id"])
                    self.worum[x["id"]] = x["art"], x.get("handlung")
                    self.zeiten.append(t)
        while len(self.art) > 5000:
            del self.art[next(iter(self.art))]

    def _lerne(self, wer, x):
        art, wert = self.art.get((wer, x["id"])), x.get("wert")
        if art is None:
            return
        if wert in (1, -1):
            self.drang.reaktion(art, wert)
        elif x.get("text"):
            self.drang.reaktion(art, GEANTWORTET, 0.7)

    def nach(self, handlung, ok, ereignisse):
        """Nach jeder Handlung. -> Text der Nachricht oder None"""
        if not self.an:
            return None
        try:
            return self._nach(handlung, ok, ereignisse)
        except Exception as e:
            return self._aus(e)

    def _nach(self, handlung, ok, ereignisse):
        t = round(self.uhr(), 1)                # so steht es in der Datei, und nach einem Neustart gilt dasselbe
        gedanken = self.b.nach(handlung, ok, ereignisse)
        if self.leser:
            self._tipps(t)
        if not gedanken:
            return None
        self._lies()
        k = self.drang.waehle(gedanken, t)
        self.zeiten = [z for z in self.zeiten if t - z < 3600]
        if not k or len(self.zeiten) >= NOTBREMSE:
            return None
        text = self._schreibe(t, {**k, "wichtig": round(k["wichtig"], 3), "text": self.sage(k)})
        self.art[self.pfad.stem, self.id] = k["art"]
        self.zeiten.append(t)
        self.drang.geschrieben(k, t)
        return text

    def _schreibe(self, t, was):
        self.id += 1
        x = {"id": self.id, "t": round(t, 1), "nr": self.b.g.nr, **was}
        with open(self.pfad, "a", encoding="utf-8") as f:
            f.write(json.dumps(x, ensure_ascii=False) + "\n")
        self.worum[self.id] = x["art"], x.get("handlung")
        while len(self.worum) > 5000:
            del self.worum[next(iter(self.worum))]
        return x["text"]

    # --- Tipps -------------------------------------------------------------------

    def _tipps(self, t):
        """Neue Antworten als Rat verstehen, und sagen, was aus früherem Rat wurde. Eine Erwiderung kommt immer, ohne Drang."""
        try:
            neu = self.pfad.with_name(self.pfad.stem + ".antworten.jsonl").stat().st_size > self.stellen.get(self.pfad.stem + ".antworten.jsonl", 0)
        except OSError:
            neu = False
        if neu:
            self._lies()
        rat, self.rat = self.rat, []
        for x in rat:
            self._erwidere(x, t)
        neues = self.b.g.tipps.neues
        while neues:
            self._antworte(t, neues.popleft(), None)

    def _erwidere(self, x, t):
        art, handlung = self.worum.get(x["id"], (None, None))
        if art is None:
            return
        zu, g = f"{x['id']}/{x['t']}", self.b.g
        tipp = self.leser.lies(x["text"], handlung, g)
        if not tipp:
            if art == "ratlos" or art == "tipp" and not nett(x["text"]):    # auf "super!" muss er nichts erwidern
                self._antworte(t, {"handlung": handlung or "", "rat": ""}, zu, "unklar")
            return
        genommen = g.rate({**tipp, "nr": zu}) or zu in g.tipps.alle
        self._antworte(t, tipp, zu, "gehoert" if genommen else "geben" if tipp["handlung"].startswith("geben") else "kann_nicht")

    def _antworte(self, t, tipp, zu, stand=None):
        if zu in self.beantwortet and zu is not None:
            return
        self.beantwortet.add(zu)
        text = self._schreibe(t, {"art": "tipp", "worueber": "tipp:" + tipp["handlung"], "wichtig": 0, "handlung": tipp["handlung"],
                                  "stand": stand or tipp["stand"], "zu": zu, "text": self.leser.sage(tipp, stand or tipp["stand"])})
        self.sag(f"       erwidert: {text}")
