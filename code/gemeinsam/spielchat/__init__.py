"""Spielchat: Kortex antwortet, wenn er gemeint ist, und schreibt von sich aus, wenn ihm etwas wichtig genug ist.

Kein Sprachmodell: Antworten kommen aus sprechen/, eigene Gedanken aus post/ und dem Übersetzer.
Er liest das Gehirn nur. Nichts aus dem Chat wird direkt zu einer Handlung;
ein Rat (nur mit RAT=ja) ist eine Vermutung für kortex/tipps.py, die er selbst prüft. Ein Fehler hier schaltet nur den Chat ab.
Wie oft etwas wirklich im Chat landet, begrenzt zusätzlich der Körper (minecraft/src/sprich.js).
"""
import math
import os
import random
import re
import sys
import time
from pathlib import Path

from chat.deuten import NETTFRAGE, nett_gemeint, ton

from .auftrag import KEINE, verstehe
from .bitte import KOENNTE, KOMM, deute, sagt, zusage

HIER = Path(__file__).resolve().parent.parent
GESPRAECH = 120             # Sekunden, so lange gilt ein Gespräch als offen: Dann muss niemand seinen Namen wiederholen
REAKTION = 300              # so lange danach zählt eine Nachricht als Antwort auf seinen Gedanken
VERSUCHE = 4                # so viele Kortexe stehen höchstens bereit, wenn jemand keinen beim Namen nennt
BITTET = 600                # so lange wartet er, bis er denselben Kortex noch einmal bittet, ihn nicht anzugreifen
UNTER_SICH = 2, 600         # so viele Antworten bekommt ein anderer Kortex höchstens, in so vielen Sekunden


def stamm(name):
    """Kortex, Kortex2 und Kortex10 gehören zusammen"""
    return name.rstrip("0123456789").lower()


GESCHENK = re.compile(r"\bgeschenk\w*\b.*\b(?:für dich|dir|von mir)\b|\b(?:das|es|hier|war|ist)\b.*\bgeschenk\b|^\W*geschenk\W*$|\bschenk\w* (?:ich )?dir\b|^\W*(?:hier|da|bitte)\W*(?:für dich|nimm|bitte|hast du|ist (?!ein|es|nicht|kein)\w+$|(?:sind|ist) (?:ein paar )?\w+ für dich)", re.I)
TATEN = {"hinaus": "mich nach oben arbeiten", "graben": "nach unten graben", "truhe_leeren": "in die Kiste greifen", "erkunden": "mich umsehen", "fliehen": "weglaufen", "schlafen": "schlafen", "dorf_suchen": "ein Dorf suchen"}

class Spielchat:
    def __init__(self, gehirn, name, sende, tagebuch=None, uhr=time.time, sag=print):
        self.g, self.name, self.sende, self.uhr, self.sag = gehirn, name, sende, uhr, sag
        self.pfad = Path(tagebuch).parent / "chat" / Path(tagebuch).name if tagebuch else None     # nicht im Tagebuch des Lebens
        self.an, self.online = True, []
        self.plauderer = None                   # lädt erst, wenn ihn jemand anspricht: kostet rund 65 MB
        self.gespraech = {}                     # wer -> wann er ihm zuletzt antwortete
        self.nur_gedacht = set()                # mit wem das Gespräch nur durch einen eigenen Gedanken offen ist
        self.geraten = {}                       # Kennung eines Rats -> von wem, bis er ihn geprüft hat
        self.unter_sich = {}                    # anderer Kortex -> Zeiten seiner Antworten
        self.gaben = {}                         # wer -> (Ding, wann) des letzten Geschenks
        self.gefragt = {}                       # wer -> wann er ihm zuletzt sagte, dass er sein Wort nicht kennt
        self.gebeten = {}                       # anderer Kortex -> wann er ihn zuletzt bat, ihn nicht anzugreifen
        self.gedanke = None                     # (Art, wann) seines letzten eigenen Gedankens im Chat
        self.text = None                        # sein Wortlaut
        self.gedacht = None                     # Art des Gedankens, den der Körper gerade schreiben soll
        from post import Drang
        from post.gedanken import Beobachter
        self.drang, self.beobachter, self.satz = Drang(), Beobachter(gehirn), None
        self.elternteil, self.zuletzt = None, None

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
                m["daten"].pop("folgt", None)
                self._geklaert(m["daten"])
                self._bitte(m["daten"])         # hängt am Erlebnis, daran hält sich dann das Leben (kortex/bitten.py)
                self._text(m["daten"])
            elif m.get("typ") == "ereignis" and m.get("art") == "von_person" and (m.get("daten") or {}).get("was") == "gabe":
                self.gaben[m["daten"]["wer"]] = m["daten"].get("name"), self.uhr()
            elif m.get("typ") == "ereignis" and m.get("art") == "von_person" and (m.get("daten") or {}).get("was") == "schaden":
                self._wehrt_sich(m["daten"]["wer"])
        except Exception as e:                  # Reden ist nie wichtiger als Weiterleben
            self._aus(e)

    def _geklaert(self, d):
        """Hat er gefragt, ob etwas nett gemeint war, zählt die Antwort als Lob oder als Ärger."""
        d.pop("klang", None)
        wer, p = d["wer"], self.plauderer
        if d.get("gemeint") != "andere" and p and NETTFRAGE in p.sagte.get(wer, "") and self.uhr() - self.gespraech.get(wer, -GESPRAECH) < GESPRAECH:
            if w := nett_gemeint(self._ohne_namen(d.get("text") or "")):
                d["klang"], d["gemeint"] = w, "ich"

    def _bitte(self, d):
        """Bittet ihn da jemand, etwas zu lassen oder wieder zu tun? Dann steht es als d["bitte"] im Erlebnis."""
        text = d.get("text") or ""
        gilt_mir = d.get("gemeint") == "ich" or d.get("gemeint") == "offen" and d.get("nah") and not self._einer_von_uns(d["wer"])
        if os.environ.get("BITTEN") != "ja" or not gilt_mir or not KOENNTE.search(text):
            return
        if b := deute(self._ohne_namen(text), d["wer"], [x for x in self.online if x != self.name], self._plauderer().ansagen):
            if b.get("lass") != "das":
                d["bitte"] = b
            elif not getattr(self.g, "rufe", None):     # sonst findet er selbst heraus, was "stopp" heißt
                d["bitte"] = b

    def _erwaegt(self, d):
        """Er entscheidet selbst, ob er der Bitte folgt. -> was er dazu sagt, oder None"""
        g, text = self.g, self._ohne_namen(d.get("text") or "")
        gilt_mir = d.get("gemeint") == "ich" or d.get("gemeint") == "offen" and d.get("nah") and not self._einer_von_uns(d["wer"])
        if not gilt_mir:
            return None
        if antwort := self._siehst(text):
            return antwort
        if getattr(g, "folgen", None):
            b = d.get("bitte") or {}
            will = "lass:" + b["lass"] if b.get("lass") else "komm" if KOMM.search(text) else None
            if will:
                return sagt(will, *g.erwaege(d, will), b, d["wer"])
            tun = None if b else verstehe(text, g, lambda t: self._plauderer().selbst.ding(t, False))
            if not b and not tun and getattr(g, "benennen", None) and "?" not in text and not KEINE.search(text):
                tun = g.heisst(text)            # das hat er nicht von uns, sondern gelernt
            if tun:
                h, geht = tun
                ja, warum = g.erwaege(d, "tu:" + h.partition(":")[0], h, geht)
                return self._sagt_tun(h, ja, warum, d["wer"])
            if GESCHENK.search(text):
                return self._dank(d["wer"])
        if getattr(g, "rufe", None) and not d.get("bitte") and len(text.split()) < 4 and KOENNTE.search(text) and (b := deute(text, d["wer"], [], self._plauderer().ansagen)) and b.get("lass") == "das":
            t, alt = self.uhr(), self.gefragt.get(d["wer"], -BITTET)
            if g.kennt_ruf(text, d["wer"]) or t - alt < BITTET:
                return ""                       # Er zeigt es, statt darüber zu reden.
            self.gefragt[d["wer"]] = t
            return "Was das heißt, weiß ich noch nicht. Zeig es mir."
        return None

    def _siehst(self, text):
        """"siehst du ein Schaf?": Welches Ding das Wort meint, hat er selbst gelernt (kortex/sehen.py). Die Satzformen sind vorgegeben.
        -> Antwort oder None"""
        sicht = getattr(getattr(self.g, "benennen", None), "sicht", None)
        if not sicht or not self.g.w or not re.search(r"\bsiehst du\b", text, re.I):
            return None
        selbst, x = self._plauderer().selbst, sicht.welches(text)
        if not x:                               # nie gelernt: zugeben statt raten, außer die alte Antwort kennt das Ding
            if re.search(r"\bsiehst du (?:hier |da |gerade )?(?:ein|eine|einen) \w+\W*$", text, re.I) and not selbst.ding(text, False):
                return self._eines("Hm, ich weiß nicht, was das ist.", "Das Wort kenne ich noch nicht. Zeig es mir mal.", "Weiß ich nicht. Was ist das?")
            return None
        ding, w = x[0], self.g.w
        wesen = [e for e in w.get("wesen") or () if not e.get("wer")]
        da = {b["name"] for b in w.get("bloecke") or ()} | {e["art"] for e in wesen}
        name = selbst.wen(ding)
        if ding in da:
            wo = [b["pos"] for b in w.get("bloecke") or () if b["name"] == ding and b.get("pos")] + [e["pos"] for e in wesen if e["art"] == ding and e.get("pos")]
            ich = (w.get("ich") or {}).get("pos")
            nah = min((math.dist(ich, p) for p in wo), default=None) if ich else None
            ort = "" if nah is None else ", direkt neben mir" if nah <= 3 else ", ganz in der Nähe" if nah <= 10 else ", ein Stück weg"
            return self._eines(f"Ja, ich sehe {name}{ort}.", f"Ja, da ist {selbst.wb.wort(ding).sag(0, 1)}{ort}.", f"Klar, ich sehe {name}{ort}.")
        andere = [selbst.wen(d) for d in sorted(da - {ding}) if selbst.wb.wort(d).artikel][:2]
        o = [f"Nein, {name} sehe ich gerade nicht.", "Nein, gerade nicht."]
        if andere:
            o.append(f"Nein, ich sehe nur {' und '.join(andere)}.")
        return self._eines(*o)

    def _eines(self, *saetze):
        """Nicht zweimal hintereinander derselbe Satz"""
        s = random.choice([x for x in saetze if x != self.zuletzt])
        self.zuletzt = s
        return s

    def _tat(self, h, wer):
        """"hinaus" -> "mich nach oben arbeiten" """
        verb, _, ding = h.partition(":")
        x = self._plauderer().selbst
        if verb == "geben":
            return f"dir {x.wen(ding)} geben"
        return TATEN.get(verb) or x.u.tun(h)

    def _sagt_tun(self, h, ja, warum, wer):
        was = self._tat(h, wer)
        if ja:
            return f"Gut, ich will {was}."
        return {"geht nicht": f"Ich soll {was}, das habe ich verstanden. Das geht hier gerade nicht.", "gefahr": f"Ich soll {was}? Das ist mir zu gefährlich.",
                "not": "Jetzt nicht, ich muss mich erst um mich selbst kümmern."}.get(warum, f"Nein, ich will jetzt nicht {was}." + (" Du hast mir wehgetan." if warum == "wer" else ""))

    def _dank(self, wer):
        name, wann = self.gaben.get(wer, (None, -BITTET))
        if self.uhr() - wann > BITTET:
            return "Danke! Bei mir ist aber noch nichts angekommen."
        return f"Danke für das Geschenk! Ich habe {self._plauderer().selbst.wen(name)} von dir bekommen."

    def _wehrt_sich(self, wer):
        """Ein anderer Kortex schlägt ihn: Er bittet ihn im Chat, das zu lassen. Fest vorgegeben, nicht gelernt."""
        t = self.uhr()
        if os.environ.get("BITTEN") == "ja" and self._einer_von_uns(wer) and t - self.gebeten.get(wer, -BITTET) >= BITTET:
            self.gebeten[wer] = t
            self.sende(typ="sagen", art="antwort", an=wer, text=f"{wer}, greif mich bitte nicht an.")

    def _text(self, d):
        wer, text, t = d["wer"], d.get("text") or "", self.uhr()
        if self._einer_von_uns(wer):
            self.drang.geschrieben({"worueber": "chat:" + wer, "art": "chat"}, t, selbst=False)
        else:
            self._reaktion(d, t)
        eigen = self._erwaegt(d)                # auch wenn ein anderer antwortet: Entscheiden muss jeder selbst
        wie = self._gemeint(d, t)
        if wie is None:
            return
        p = self._plauderer()
        p.befolgt = d.get("bitte")
        if d.get("klang"):                      # die Antwort auf seine Frage, dahinter steckt nichts Neues
            p.pending = None
            eigen = "Dann freut es mich." if d["klang"] > 0 else "Schade, dann war es nicht nett gemeint. Was hat dich geärgert?"
        antwort = None if d.get("klang") else p.nachricht(wer, self._ohne_namen(text))
        if eigen is not None:
            antwort = eigen
            p.sagte[wer] = eigen                # gesagt hat er das, nicht den Vorschlag des Plauderers
        elif (d.get("bitte") or {}).get("darf"):
            antwort = "Gut, dann darf ich das wieder."
        elif antwort and d.get("bitte") and d["bitte"]["lass"] != "das" and "Daran halte" not in antwort:
            antwort = zusage(d["bitte"], wer)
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

    def _rate(self, wer, tipp):
        """Ein Rat aus dem Chat ist eine Vermutung für kortex/tipps.py, kein Befehl. Von anderen Kortexen nimmt er so keinen an."""
        if self._einer_von_uns(wer) or not getattr(self.g, "tipps", None):
            return False
        nr = f"chat:{wer}:{self.uhr():.1f}"
        if not self.g.rate({**tipp, "nr": nr}):
            return False
        self.geraten[nr] = wer
        return True

    def _rat_geprueft(self):
        """Wer ihm etwas riet, erfährt, was daraus wurde."""
        for nr, wer in list(self.geraten.items()):
            x = self.g.tipps.alle.get(nr)
            if x and x["stand"] == "offen":
                continue
            del self.geraten[nr]
            if x and x["stand"] in ("geholfen", "widerlegt") and wer in self.online:
                self.sende(typ="sagen", art="antwort", an=wer, text=self.plauderer.rat.leser.sage(x, x["stand"]))

    def _plauderer(self):
        if not self.plauderer:
            from chat import stile
            from kortex.umgang import Umgang
            from sprechen.plaudern import Plauderer
            if self.pfad:
                self.pfad.parent.mkdir(parents=True, exist_ok=True)
            verstehen = os.environ.get("VERSTEHEN") == "ja"
            self.plauderer = Plauderer(Umgang(stile.hallo(), tagebuch=self.pfad and str(self.pfad)), gehirn=self.g, ansagen=os.environ.get("ANSAGEN") == "ja",
                                       zurufe=os.environ.get("ZURUFE") == "ja", hilfe=os.environ.get("HILFE") == "ja", jetzt=os.environ.get("JETZT") == "ja",
                                       wer=verstehen or None, rueck=verstehen, rat=self._rate if os.environ.get("RAT") == "ja" else None)
            self.plauderer.selbst.zusammen = True
        return self.plauderer

    # --- Von sich aus ----------------------------------------------------------

    def _reaktion(self, d, t):
        """Antwortet jemand auf seinen Gedanken, lernt er, ob so etwas interessiert."""
        if not self.gedanke or t - self.gedanke[1] > REAKTION or d.get("gemeint") == "andere":
            return
        art, self.gedanke = self.gedanke[0], None
        self.drang.reaktion(art, -1 if ton(d.get("text")) < 0 else 0.6, 0.7)

    def eltern(self, handlung, ok, sicht=None):
        """Was das Elternteil zu dieser Handlung sagt, als Ereignisse fürs Gehirn (nur mit ELTERN=ja)."""
        if not self.an or os.environ.get("ELTERN") != "ja" or not getattr(self.g, "benennen", None):
            return []
        try:
            if not self.elternteil:
                self._satz()                    # setzt den Pfad zum Wörterbuch
                from .elternteil import Elternteil
                self.elternteil = Elternteil(self.satz.__self__.w)
            return self.elternteil.sage(handlung, ok) + (self.elternteil.zeige(sicht) if sicht else [])
        except Exception as e:
            self._aus(e)
            return []

    def nach(self, handlung, ok, ereignisse):
        """Nach jeder Handlung: Beschäftigt ihn etwas so, dass er es jemandem schreiben will? Nur, wenn jemand da ist."""
        if not self.an:
            return
        try:
            if x := getattr(self.g, "erledigt", None):
                self.g.erledigt = None
                self.sende(typ="sagen", art="antwort", an=x[0], text="Fertig." if x[2] else "Ich habe es versucht, aber es hat nicht geklappt.")
            if self.geraten:
                self._rat_geprueft()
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
