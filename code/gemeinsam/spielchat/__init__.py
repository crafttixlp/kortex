"""Spielchat: Kortex antwortet, wenn er gemeint ist, und schreibt von sich aus, wenn ihm etwas wichtig genug ist.

Kein Sprachmodell: Antworten kommen aus sprechen/, eigene Gedanken aus post/ und dem Übersetzer.
Er liest das Gehirn nur. Nichts aus dem Chat wird zu einer Handlung. Ein Fehler hier schaltet nur den Chat ab.
Wie oft etwas wirklich im Chat landet, begrenzt zusätzlich der Körper (minecraft/src/sprich.js).
"""
import os
import re
import sys
import time
from pathlib import Path

from chat.deuten import ton

HIER = Path(__file__).resolve().parent.parent
GESPRAECH = 120             # Sekunden, so lange gilt ein Gespräch als offen: Dann muss niemand seinen Namen wiederholen
REAKTION = 300              # so lange danach zählt eine Nachricht als Antwort auf seinen Gedanken
VERSUCHE = 4                # so viele Kortexe stehen höchstens bereit, wenn jemand keinen beim Namen nennt
UNTER_SICH = 2, 600         # so viele Antworten bekommt ein anderer Kortex höchstens, in so vielen Sekunden


def stamm(name):
    """Kortex, Kortex2 und Kortex10 gehören zusammen"""
    return name.rstrip("0123456789").lower()


class Spielchat:
    def __init__(self, gehirn, name, sende, tagebuch=None, uhr=time.time, sag=print):
        self.g, self.name, self.sende, self.uhr, self.sag = gehirn, name, sende, uhr, sag
        self.pfad = Path(tagebuch).parent / "chat" / Path(tagebuch).name if tagebuch else None     # nicht im Tagebuch des Lebens
        self.an, self.online = True, []
        self.plauderer = None                   # lädt erst, wenn ihn jemand anspricht: kostet rund 65 MB
        self.gespraech = {}                     # wer -> wann er ihm zuletzt antwortete
        self.nur_gedacht = set()                # mit wem das Gespräch nur durch einen eigenen Gedanken offen ist
        self.unter_sich = {}                    # anderer Kortex -> Zeiten seiner Antworten
        self.gedanke = None                     # (Art, wann) seines letzten eigenen Gedankens im Chat
        self.text = None                        # sein Wortlaut
        self.gedacht = None                     # Art des Gedankens, den der Körper gerade schreiben soll
        from post import Drang
        from post.gedanken import Beobachter
        self.drang, self.beobachter, self.satz = Drang(), Beobachter(gehirn), None

    def _aus(self, e):
        self.an = False
        self.sag(f"       Spielchat aus: {type(e).__name__}: {e}")

    def _einer_von_uns(self, wer):
        return stamm(wer) == stamm(self.name)

    # --- Zuhören ---------------------------------------------------------------

    def hoere(self, m):
        """Jede Nachricht des Körpers läuft hier vorbei, auch mitten in einer Handlung."""
        if not self.an:
            return
        try:
            if m.get("typ") == "online":
                self.online = [x for x in m.get("namen") or [] if isinstance(x, str)]
            elif m.get("typ") == "gesagt":
                self._gesagt(m)
            elif m.get("typ") == "ereignis" and m.get("art") == "von_person" and (m.get("daten") or {}).get("was") == "text":
                self._text(m["daten"])
        except Exception as e:                  # Reden ist nie wichtiger als Weiterleben
            self._aus(e)

    def _text(self, d):
        wer, text, t = d["wer"], d.get("text") or "", self.uhr()
        if self._einer_von_uns(wer):
            self.drang.geschrieben({"worueber": "chat:" + wer, "art": "chat"}, t, selbst=False)
        else:
            self._reaktion(d, t)
        wie = self._gemeint(d, t)
        if wie is None:
            return
        antwort = self._plauderer().nachricht(wer, self._ohne_namen(text))
        if not antwort:
            return
        if self._einer_von_uns(wer):
            self.unter_sich.setdefault(wer, []).append(t)
        self.sende(typ="sagen", art="antwort", an=wer, text=antwort, **wie, **({"um": d["um"]} if "um" in d else {}))

    def _gesagt(self, m):
        """Der Körper hat es wirklich geschrieben. Erst jetzt gilt das Gespräch als offen."""
        t = self.uhr()
        if m.get("art") == "gedanke":
            self.gedanke = self.gedacht, t
            for x in self._leute():             # wer darauf ohne Namen antwortet, redet mit ihm
                self.gespraech[x] = t
                self.nur_gedacht.add(x)
                if self.plauderer and self.text:
                    self.plauderer.sagte[x] = self.text
        elif m.get("an"):
            self.gespraech[m["an"]] = t
            self.nur_gedacht.discard(m["an"])

    def _leute(self):
        return [x for x in self.online if not self._einer_von_uns(x)]

    def _gemeint(self, d, t):
        """-> None: nicht für ihn. Sonst, wie er antwortet: sofort, oder nach einer Weile, falls es kein anderer tut."""
        wer, text = d["wer"], d.get("text") or ""
        if self._einer_von_uns(wer):            # nur, wenn er ihn wirklich anredet: Oft fällt sein Name bloß beim Erzählen
            hoechstens, frist = UNTER_SICH
            alt = self.unter_sich[wer] = [x for x in self.unter_sich.get(wer, []) if t - x < frist]
            return {} if re.match(rf"\W*{re.escape(self.name)}\s*[,:!]", text, re.I) and len(alt) < hoechstens else None
        if d.get("gemeint") == "ich":
            return {}
        if d.get("gemeint") != "offen":
            self.gespraech.pop(wer, None)       # er redet jetzt mit einem anderen
            return None
        if t - self.gespraech.get(wer, -GESPRAECH) < GESPRAECH:
            # Eigene Gedanken schreiben mehrere: Dann schweigt, wer langsamer ist.
            return {"warte": 1500} if wer in self.nur_gedacht else {}
        if d.get("vorn"):                       # wer am nächsten steht, antwortet zuerst
            return {"warte": 2500}
        # Alle, die mithören, kommen ohne Absprache auf dieselbe Reihenfolge. Antwortet einer, schweigen die nächsten.
        wir = sorted({x for x in self.online if self._einer_von_uns(x)} | {self.name})
        platz = (wir.index(self.name) - sum(map(ord, text))) % len(wir)
        return {"warte": 5000 + 2500 * platz} if platz < VERSUCHE else None

    def _ohne_namen(self, text):
        stamm, nr = re.fullmatch(r"(.*?)(\d*)", self.name).groups()       # auch "kortex 7" und "cortex7"
        n = re.sub(r"^[kK]", "[kc]", re.escape(stamm)) + (rf"[\s_-]?{nr}" if nr else "")
        return re.sub(rf"^\W*{n}\b[\s,:!]*|[\s,]*\b{n}(?=\W*$)", "", text, flags=re.I).strip() or "hallo"

    def _plauderer(self):
        if not self.plauderer:
            from chat import stile
            from kortex.umgang import Umgang
            from sprechen.plaudern import Plauderer
            if self.pfad:
                self.pfad.parent.mkdir(parents=True, exist_ok=True)
            self.plauderer = Plauderer(Umgang(stile.hallo(), tagebuch=self.pfad and str(self.pfad)), gehirn=self.g, ansagen=os.environ.get("ANSAGEN") == "ja",
                                       zurufe=os.environ.get("ZURUFE") == "ja")
            self.plauderer.selbst.zusammen = True
        return self.plauderer

    # --- Von sich aus ----------------------------------------------------------

    def _reaktion(self, d, t):
        """Antwortet jemand auf seinen Gedanken, lernt er, ob so etwas interessiert."""
        if not self.gedanke or t - self.gedanke[1] > REAKTION or d.get("gemeint") == "andere":
            return
        art, self.gedanke = self.gedanke[0], None
        self.drang.reaktion(art, -1 if ton(d.get("text")) < 0 else 0.6, 0.7)

    def nach(self, handlung, ok, ereignisse):
        """Nach jeder Handlung: Beschäftigt ihn etwas so, dass er es jemandem schreiben will? Nur, wenn jemand da ist."""
        if not self.an:
            return
        try:
            gedanken = self.beobachter.nach(handlung, ok, ereignisse)
            leute = self._leute()
            t = self.uhr()
            if not leute or not (k := self.drang.waehle(gedanken, t)):
                return
            text = self._satz()(k)
            self.drang.geschrieben(k, t)
            self.gedacht, self.text = k["art"], text
            self.sende(typ="sagen", art="gedanke", text=f"{leute[0]}: {text}" if len(leute) == 1 else text)
        except Exception as e:
            self._aus(e)

    def _satz(self):
        if not self.satz:
            ort = next(o for o in (HIER, HIER.parent / "uebersetzer") if (o / "woerter").is_dir())
            if str(ort) not in sys.path:
                sys.path.append(str(ort))
            from uebersetzer import Uebersetzer, Woerterbuch
            self.satz = Uebersetzer(Woerterbuch([ort / "woerter/minecraft.json"])).sage
        return self.satz
