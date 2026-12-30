"""Plaudern: verbindet Verstehen, Kern und Antworten zu einem Gespräch. Kein Sprachmodell.

Der Kern (kortex.Umgang) wählt den Stil, entscheidet, ob und wonach er fragt, erinnert sich und lernt aus Reaktionen.
Alles Gelernte steht als `wissen` im Tagebuch und entsteht nach einem Neustart wieder daraus.
"""
import json
import re
import time

from chat import deuten, stile

from . import antworten as an
from .ansage import Ansagen
from .zuruf import ANGEBOT, ANGEBOT_KURZ, FUER_SICH, HILFE, HUNGER, JA_FRAGE, Zurufe, nachhaken
from .finder import Finder
from .formen import SAG, SCHLECHT_GESAGT, WIDERSPRUCH, Formen, ohne_einleitung
from .formen import NEIN as BLOSS_NEIN
from .fragen import Frager
from .jetzt import Jetzt
from .netz import Netz
from .rat import SOFORT, Rat
from . import rueckfrage
from .regelfinder import vorsilbe
from .regeln import GELEHRT, NUR_JETZT, Regeln, satz, stuecke
from .verstehen import ARTEN, UNGLUECK, Versteher
from .wer import SPRECHER, Wer
from .wer import stuecke as stuecke_wer
from .woerter import THEMA, Woerter

LAGE = {"dank": "lieb", "zuspruch": "lieb", "beleidigung": "spott", "klage": "klage", "freude": "jubel", "frage": "frage"}
JA, NEIN = re.compile(r"^\W*(ja+|jap|jo|jup|genau|richtig|stimmt|klar|korrekt|jep|sicher|ja\w*)\b", re.I), re.compile(r"^\W*(ne+|nein|nö+|nee|falsch|nope|quatsch|nicht)\b", re.I)
BELEIDIGUNG = dict(ARTEN)["beleidigung"]
PAUSE = 6 * 3600        # so lange still = neues Gespräch
GEHOERT = "gehoert:"    # "gehoert:truhe": wem etwas gehört, nur gehört und nicht erlebt
SAGT = "fakt:"          # so heißen einzelne Fakten im Wissen des Kerns: "fakt:mag:gitarre"
VON = "von:"            # Fakten über andere, erzählt von dieser Person: "von:bruder:wohnt:graz"
GEFRAGT = "rueck:"      # Rückfrage mit Antwort: Satz, Satz davor, Vermutung, was stimmt
FUERWORT = {"er", "sie", "es", "ihn", "ihm", "ihr", "ihnen", "der", "die", "den", "dem", "das"}


class Plauderer:
    def __init__(self, kortex, uhr=time.time, versteher=None, gehirn=None, frager=None, formen=True, regeln=True, ansagen=False, zurufe=False, hilfe=False, rat=None, wer=None, rueck=False, jetzt=False):
        """gehirn: das Leben im Spiel, von dem er erzählen kann (wird nur gelesen). ansagen, zurufe, hilfe: siehe ansage.py und zuruf.py, Hürden zum Teil verfehlt, daher aus.
        rat(wer, tipp) -> bool: gibt einen verstandenen Rat zum Ausprobieren weiter, siehe rat.py. Ohne: Rat wird nicht erkannt.
        jetzt: Fragen nach dem Jetzt, krumme Schreibweisen, Antworten auf seine Fragen, siehe jetzt.py
        wer: ein Wer aus wer.py oder True (lädt es selbst), dann lernt er auch, was über andere gesagt wird. Ohne: jeder Fakt gilt dem Sprecher.
        rueck: ist er mit wer nicht sicher, fragt er einmal nach und lernt aus der Antwort, siehe rueckfrage.py"""
        self.k, self.uhr = kortex, uhr
        self.nachgehakt = set()                     # was er schon gefragt hat, fragt er nicht noch einmal
        self.von_wem = {}                           # wer -> der Satz, in dem zuletzt jemand vorkam, für "er" und "sie"
        self.v = versteher or Versteher(netz=Netz.lade(), finder=Finder.lade())
        self.frager, self.selbst = frager or Frager.lade(), None
        if gehirn is not None:
            from .selbst import Selbst
            self.selbst = Selbst(gehirn)
        self.w = self.v.w
        self.wer_netz = Wer.lade(self.w) if wer is True else wer
        self.antwort_netz = rueckfrage.Antwort.lade(self.wer_netz) if rueck else None
        self.rueck = self.wer_netz if self.antwort_netz else None
        self.formen = Formen(self.w) if formen else None
        self.regeln = Regeln.lade() if regeln else None
        self.ansagen = Ansagen(self.w, self.selbst and (lambda x: self.selbst.ding(x))) if ansagen else None
        self.zurufe = Zurufe(self.w, (self.ansagen or Ansagen(self.w, self.selbst and (lambda x: self.selbst.ding(x))))._ding) if zurufe else None
        self.sagte = {}                             # wer -> sein letzter Satz an diese Person, der Körper darf eigene Gedanken eintragen
        self.rate = rat if self.selbst else None
        self.rat = Rat((self.ansagen or Ansagen(self.w)).spielding, selbst=self.selbst) if self.rate else None
        self.jetzt = Jetzt((self.ansagen or Ansagen(self.w)).spielding, self.w, self.selbst) if jetzt and self.selbst else None
        self.rat_offen = {}                         # wer -> art des Vorschlags, wenn er nachfragte, welches Ding gemeint ist
        self.zuvor = {}                             # wer -> der letzte Satz dieser Person
        self.hilfe = hilfe                          # Hilfsangebote und "ja oder nein?"
        self.ja_frage = {}                          # wer -> (letzte Ja-Nein-Frage der Person, seine Antwort), für "ja oder nein?"
        self.thema = {}                             # wer -> [Thema seiner letzten Frage, wie viele Nachrichten her]
        self.davor = {}                             # wer -> was zuletzt war: {"text", "fakten", "form", "unklar", "frage", "gesagt"}
        self.offen, self.n, self.letzte, self.gedanken = None, 0, None, []
        self.pending = None                         # ("was_ist", wort) | ("bestaetige", wort, kategorie) | ("thema", thema) | ("weiter",)
        self.zuletzt = {}                           # wer -> Zeit der letzten Nachricht
        self.fremd = {}                             # Wörter, nach denen er schon gefragt hat
        self.gelernt = {}                           # wort -> [kategorie, wer]
        if kortex.tagebuch:
            for e in kortex.tagebuch.alle():
                if e["typ"] == "wissen" and e["thema"].startswith("wort:"):
                    self._wort(e["thema"][5:], e["wert"], e["wer"])
                elif e["typ"] == "wissen" and e["thema"].startswith("form:") and self.formen:
                    self.formen.erlebe(e["thema"], e["wert"], e["wer"])
                elif e["typ"] == "wissen" and e["thema"].startswith("regel:") and self.regeln:
                    self.regeln.lerne(e["thema"][6:], *json.loads(e["wert"]))
                elif e["typ"] == "wissen" and e["thema"].startswith(GEFRAGT) and self.rueck:
                    self.rueck.lerne(*json.loads(e["wert"]))
                elif e["typ"] == "anlass":
                    self.zuletzt[e["anlass"]["wer"]] = e["anlass"].get("t", 0)
                    self.n += 1

    # --- Wissen ------------------------------------------------------------------

    def _wort(self, wort, kategorie, wer):
        self.gelernt[wort] = [self.w.lerne(wort, kategorie), wer]

    def fakten(self, wer):
        """-> [(beziehung, was, text dazu)], Neues zuletzt"""
        return [(*t[len(SAGT):].split(":", 1), v) for (x, t), v in self.k.nachfragen.wissen.items() if x == wer and t.startswith(SAGT) and v]

    def ueber_andere(self, wer):
        """-> [(person, beziehung, was, text dazu)], so wie wer es erzählt hat"""
        return [(*t[len(VON):].split(":", 2), v) for (x, t), v in self.k.nachfragen.wissen.items() if x == wer and t.startswith(VON) and v]

    def _liest(self, wer, text):
        """-> [(person, beziehung, was, sicherheit)] aus wer.py, mit rueck auch Unsicheres"""
        ab = self.rueck.FRAGT if self.rueck else None
        alle, self.war_davor = self.wer_netz.fakten(text, ab), ""
        if not alle and FUERWORT & {x[0] for x in stuecke_wer(text)[:2]}:      # "er mag pilze": der Satz davor sagt, wer
            self.war_davor = self.von_wem.get(wer, "")
            alle = [x for x in self.wer_netz.fakten(text, ab, self.war_davor) if x[0] != SPRECHER]
        return alle

    def _andere(self, wer, text, v):
        """Wer tut oder ist was? Was anderen gehört, kommt aus v.fakten heraus und wird bei ihnen gemerkt -> wie viel das war"""
        alle = self._liest(wer, text)
        sicher = [f for f in alle if f[3] >= self.wer_netz.AB]
        if self.rueck and v.art not in ("beleidigung", "abschied", "zuspruch", "dank", "unklar"):
            offen = [f for f in alle if f not in sicher and f[0] not in FUERWORT and f[2] not in {x[2] for x in sicher} and (wer, *f[:3]) not in self.nachgehakt]
            if offen:
                self.unsicher = max(offen, key=lambda f: f[3])[:3], text, self.war_davor
        v.fakten = [f for f in v.fakten if f[0] in ("fühlt", "ist_ein")] + [(b, was) for p, b, was, _ in sicher if p == SPRECHER]
        return sum(self._merke_andere(wer, f, text) for f in sicher if f[0] != SPRECHER and f[0] not in FUERWORT)       # "er" ohne jemanden davor: lieber nichts merken

    def _merke_andere(self, wer, f, text):
        p, b, was = f[:3]
        if p in {x[0] for x in stuecke_wer(text)}:
            self.von_wem[wer] = text
        gegen = b.removesuffix("_nicht") if b.endswith("_nicht") else b + "_nicht"
        for q, c, x, _ in self.ueber_andere(wer):
            if q == p and (c == b and x != was and b in ("wohnt", "alter", "heisst") or c == gegen and x == was):
                self._vergiss(wer, (q, c, x))
        self.k.empfange({"typ": "wissen", "wer": wer, "thema": f"{VON}{p}:{b}:{was}", "wert": text})
        self.gedanken.append(f"{p} (von {wer}) · {b} · {was}")
        return 1

    def _vergiss(self, wer, f):
        thema = f"{SAGT}{f[1]}:{f[2]}" if f[0] == SPRECHER else VON + ":".join(f)
        if self.k.nachfragen.wissen.get((wer, thema)):
            self.k.empfange({"typ": "wissen", "wer": wer, "thema": thema, "wert": ""})

    def _frage_nach(self, wer, gemerkt):
        """Er ist nicht sicher, ob er den Satz verstanden hat, und fragt statt alles anderen genau das"""
        f, text, davor = self.unsicher
        self.pending = ("wer", wer, f, text, davor)
        self.nachgehakt.add((wer, *f))
        self.gedanken.append(f"Rückfrage · {' · '.join(f)} · unsicher")
        return f"{'Gut, das merke ich mir. ' if gemerkt else ''}{rueckfrage.frage(f, f'{davor} {text}', an.gross)}"

    def _auf_rueckfrage(self, wer, text, jetzt):
        """-> Antwortsatz, wenn text seine Rückfrage beantwortet; None: keine Antwort, die Frage verfällt"""
        _, wen, f, satz, davor = self.pending
        if wen != wer:
            return None                             # jemand anderer redet dazwischen, das ist keine Antwort
        self.pending = None
        if not (d := self.antwort_netz.deute(text, f, f"{davor} {satz}")):
            return None
        art, neu = d
        richtig = f if art == "ja" else neu
        if art == "nein":
            self._vergiss(wer, f)
        if richtig:
            quelle = satz if art == "ja" else " ".join(rueckfrage.teile(richtig, f"{text} {satz}", an.gross, True))
            if richtig[0] == SPRECHER:
                self._merke(wer, richtig[1:], quelle, None)
            else:
                self._merke_andere(wer, richtig, quelle)
        beispiel = [satz, davor, f, richtig]
        self.k.empfange({"typ": "wissen", "wer": wer, "thema": f"{GEFRAGT}{satz[:60].lower()}", "wert": json.dumps(beispiel, ensure_ascii=False)})
        self.rueck.lerne(*beispiel)
        self.gedanken.append(f"Rückfrage · beantwortet · {' · '.join(richtig) if richtig else 'stimmt nicht'}")
        rest = rueckfrage.VORSATZ.sub("", text)
        if art == "ja" and len(rest.split()) > 2 and rest != text:         # "ja und er mag pizza"
            return f"Gut. {self._nachricht(wer, rest)}"
        self.n += 1
        self._reaktion(text, jetzt, None)
        if art == "ja":
            return "Gut, dann habe ich es richtig verstanden."
        return f"Ach so: {rueckfrage.aussage(richtig, f'{text} {satz}', an.gross)}. Das merke ich mir." if richtig else "Gut, dass ich gefragt habe. Dann merke ich mir das nicht."

    def _nach_anderen(self, wer, text):
        """"wo wohnt mein bruder?" -> was wer selbst darüber erzählt hat, im Wortlaut; None: es geht um niemanden, den er kennt"""
        t = {x[0] for x in stuecke_wer(text)}
        fs = self.ueber_andere(wer)
        if not (p := next((f[0] for f in reversed(fs) if f[0] in t), None)):
            return None
        fs = [f for f in fs if f[0] == p]
        will = next((b for b, w in (("wohnt", {"wo", "wohnt"}), ("alter", {"alt"}), ("heisst", {"heißt", "heisst", "name"}), ("mag", {"mag", "liebt", "gern", "gerne"}),
                                    ("hat", {"hat"}), ("will", {"will", "möchte"}), ("macht", {"macht", "tut"})) if w & t), None)
        passt = [f for f in fs if f[1].removesuffix("_nicht") == will] if will else fs
        if not passt:
            return f"Das hast du mir über {an.gross(p)} noch nicht erzählt."
        return "Du hast mir erzählt: " + " ".join(f"„{x[:120]}“" for x in dict.fromkeys(f[3] for f in passt[-3:]))

    def _merke(self, wer, f, text, gefragt):
        if f[0] == "ist_ein":
            self.k.empfange({"typ": "wissen", "wer": wer, "thema": "wort:" + f[1], "wert": f[2]})
            self._wort(f[1], f[2], wer)
            self.gedanken.append(f"{f[1]} · ist_ein · {f[2]}")
            return
        if f[0] == "fühlt":                          # vergeht wieder, also nicht als Eigenschaft merken
            self.gedanken.append(f"{wer} · fühlt · {f[1]} · nur jetzt")
            return
        gegen = {"mag": "mag_nicht", "mag_nicht": "mag", "hat": "hat_nicht", "hat_nicht": "hat"}.get(f[0])
        for b, was, _ in self.fakten(wer):           # Neues ersetzt, was ihm widerspricht
            if was != f[1] and b == f[0] and b in ("wohnt", "alter", "heisst") or was == f[1] and b == gegen:
                self.k.empfange({"typ": "wissen", "wer": wer, "thema": f"{SAGT}{b}:{was}", "wert": ""})
        self.k.empfange({"typ": "wissen", "wer": wer, "thema": f"{SAGT}{f[0]}:{f[1]}", "wert": text})
        self.gedanken.append(f"{wer} · {f[0]} · {f[1]}")

    # --- Gespräch ------------------------------------------------------------------

    def nachricht(self, wer, text):
        if self.jetzt:
            text = self.jetzt.gerade(text)
        antwort = self._nachricht(wer, text)
        self.sagte[wer], self.zuvor[wer] = antwort, text
        if self.hilfe and not nachhaken(text):
            self.ja_frage[wer] = (text, antwort) if JA_FRAGE.match(text) or HILFE.search(text) or ANGEBOT.search(text) or HUNGER.search(text) else None
        if self.zurufe:                             # worum ging es zuletzt? Für "und du?"
            alt = self.thema.get(wer)
            if (t := next((k for k, v in an.FRAGE.items() if any(f in antwort for f in v)), None)) or re.search(r"wie geht es dir\?", antwort, re.I):
                self.thema[wer] = [t or "geht", 0]
            elif alt:
                alt[1] += 1
                if alt[1] > 3:
                    del self.thema[wer]
        return antwort

    def _nachricht(self, wer, text):
        jetzt, self.gedanken = self.uhr(), []
        pause = jetzt - self.zuletzt[wer] if wer in self.zuletzt else None
        self.zuletzt[wer] = jetzt
        gefragt = self.pending[1] if self.pending and self.pending[0] == "thema" else None
        davor, self.davor[wer] = self.davor.get(wer), None
        self.unsicher = None                        # (Fakt, Satz, Satz davor), nach dem er gleich fragt
        if self.pending and self.pending[0] == "wer" and (antwort := self._auf_rueckfrage(wer, text, jetzt)):
            return antwort
        if self.regeln and (antwort := self._lerne_regel(wer, text, davor)):
            self.davor[wer] = davor and {**davor, "frage": False}
            return antwort
        if self.formen and davor and (antwort := self._lerne_form(wer, text, davor)):
            return antwort
        if self.ansagen and not (self.pending and self.pending[0] == "was_ist") and (antwort := self._ansage(wer, text, jetzt)):
            return antwort
        if self.hilfe and (antwort := self._hilfe(wer, text, jetzt)):
            return antwort
        if self.jetzt and (antwort := self._gerade_jetzt(wer, text, jetzt)):
            return antwort
        if self.rat and not deuten.zuspruch(text) and (antwort := self._rat(wer, text, jetzt)):
            return antwort
        if self.zurufe and not deuten.zuspruch(text) and (antwort := self._zuruf(wer, text, jetzt, davor)):
            return antwort
        v = self.v.verstehe(text, gefragt)
        if self.zurufe and gefragt and v.art == "frage" and "?" not in text and not re.match(r"\W*(?:was|wie|wo|wer|wann|warum|wieso|welche\w*|hast|bist|kannst|magst|machst)\b", text, re.I):
            v.art = "aussage"                       # er hat gefragt, das ist die Antwort: "holz hacken"
        v.art = self._gefuehlt(text, v.art, davor)
        passt = self.formen.verstehe(text, wer) if self.formen and v.art not in ("beleidigung", "unklar", "zuspruch") and not self.v.kennt(text) else None
        if passt:
            v.art, v.fakten, v.unbekannt = "aussage", [passt[0]], []
            v.thema = THEMA.get((self.w.kategorien(passt[0][1]) or [None])[0], v.thema)
            self.gedanken.append(f"Satzform · {passt[1].split('|')[1]} · heißt · {passt[0][0]} · passt {passt[2]:.2f}")
        ich = self.regeln.spiegel(text, self.w) if self.regeln and not passt and v.art != "frage" else None
        if ich:                                     # Was sich in der Du-Form beugt, ist ein Tun und kein Ding: "ich wart auf den bus"
            tun = {x for x in stuecke(text)[1:2] if x not in ich}
            v.fakten = [x for x in v.fakten if x[1] not in tun or self.w.kategorien(x[1])]
            v.unbekannt = [x for x in v.unbekannt if x not in tun]
        andere = self._andere(wer, text, v) if self.wer_netz and not passt and v.art != "frage" and not self.v.kennt(text) and len(text.split()) > 2 else 0
        self.ueber_wen = andere if not v.fakten else 0
        self.davor[wer] = jetzt_war = {"text": text, "fakten": [tuple(f) for f in v.fakten], "form": passt and passt[1], "unklar": False, "gesagt": []}
        self.war = jetzt_war
        knapp = re.fullmatch(r"\W*(?:(?:das|es) ist )?(?:eine?|ne|n) ([\w-]+)\W*", text.lower())
        if knapp and self.pending and self.pending[0] == "was_ist" and (self.w.kategorien(knapp[1]) or knapp[1] in an.EINE):
            v.art = "aussage"                       # "ein tier" auf "Was ist das?" ist die Antwort, wie auch immer das Netz es deutet
        self._reaktion(text, jetzt, v)
        nebenbei = self._klaere(wer, text, v)       # beantwortet die Nachricht eine Frage nach einem Wort?
        lage = LAGE.get(v.art, "")
        self.gedanken.insert(0, f"Nachricht · ist · {v.art}" + (f" · Thema {v.thema}" if v.thema else ""))
        v.fakten = [f for f in v.fakten if f[0] == "fühlt" or not (self.w.kategorien(f[1]) or [""])[0].startswith("gefühl")]
        if not nebenbei:
            for f in v.fakten:
                self._merke(wer, f, text, gefragt)
            if v.thema and v.fakten:
                self.k.empfange({"typ": "wissen", "wer": wer, "thema": v.thema, "wert": text[:200], "auf_frage": v.thema == gefragt})
            elif gefragt and v.art in ("ja", "nein"):
                self.k.empfange({"typ": "wissen", "wer": wer, "thema": gefragt, "wert": v.art, "auf_frage": True})
        self.n += 1
        nr = f"{jetzt:.3f}-{self.n}"
        fremd = next((x for x in v.unbekannt if x not in self.fremd and x not in self.gelernt and len(x.split()) <= 2), None) if not nebenbei and v.art == "aussage" else None
        darf = not fremd and not self.unsicher and lage not in stile.OHNE_NACHFRAGE and v.art not in ("abschied", "frage") and (nebenbei or v.art) != "frage"
        a = self.k.empfange({"typ": "anlass", "id": nr, "t": jetzt, "wer": wer, "kreis": [wer], "lage": lage, "text": text,
                             "erlaubt": stile.erlaubt(lage), "fragen": darf, "gemeint": "ich"})
        self.offen, self.letzte = {"id": nr, "wer": wer, "t": jetzt, "a": a}, a
        war, self.pending = self.pending, None
        self.nachgefragt = bool(war) and war[0] == "weiter"
        antwort = self._frage_nach(wer, andere or v.fakten) if self.unsicher and not nebenbei else self._sage(wer, text, v, a, nebenbei, fremd, pause, gefragt, ich)
        self.gedanken.append(f"Kortex · wählt · {a['wahl']} · erwartet {a['erwartet']:+.2f}")
        jetzt_war["frage"] = "?" in antwort
        return " ".join(antwort.split())

    def _gefuehlt(self, text, art, davor):
        """Kein Gefühl unterstellen, das nur das Netz vermutet, und Zuspruch nicht für Kummer halten."""
        if deuten.zuspruch(text):
            return "zuspruch"
        if art == "beleidigung" and not BELEIDIGUNG.search(text) and deuten.lage(text) != "spott":
            return "unklar"
        if davor and davor.get("frage") and re.fullmatch(r"\W*(gar |eigentlich |gerade )*(nichts|nix)\W*", text.lower()):
            return "nein"
        return art

    # --- Ansagen ---------------------------------------------------------------------

    def _ansage(self, wer, text, jetzt):
        """Wem etwas gehört und was er lassen soll. Gemerkt wird es als gesagt; was daraus folgt, lernt nur das Leben."""
        x = self.ansagen.deute(text)
        war = self.pending and self.pending[0] == "lassen"
        if x is None and war and NEIN.match(text) and len(text.split()) < 4:
            self.pending = None
            return "In Ordnung."
        if x is None and war and "?" not in text and len(text.split()) > 2 and self.v.verstehe(text).art in ("aussage", "ja", "klage"):
            self.pending = None
            self._reaktion(text, jetzt, None)
            self.k.empfange({"typ": "wissen", "wer": wer, "thema": "lassen:" + text[:60].lower(), "wert": text[:200]})
            return "Danke, dass du es mir erklärst. Ich merke mir den Satz."
        if x is None:
            return None
        self.n += 1
        self.pending = None
        self._reaktion(text, jetzt, None)
        self.gedanken.append(f"Ansage · {x.art} · {x.ding or 'offen'}" + (f" · {x.wem}" if x.wem else ""))
        if x.art == "wessen":
            return self._wessen(wer, x.ding)
        if x.art == "besitz" and not x.ding:
            return f"Gut, das gehört {'dir' if x.wem == 'ich' else 'mir' if x.wem == 'du' else an.gross(x.wem)}. Was genau meinst du?"
        if x.art == "besitz":
            wem = {"ich": wer, "du": "ich"}.get(x.wem, x.wem)
            neu = self.k.nachfragen.wissen.get((wer, GEHOERT + x.ding)) != wem
            self.k.empfange({"typ": "wissen", "wer": wer, "thema": GEHOERT + x.ding, "wert": wem})
            ding = self.ansagen.nenne(x.ding)
            gross = ding[:1].upper() + ding[1:]
            if not neu:
                return f"Ja, das hast du mir schon gesagt, und ich weiß es noch: {gross} gehört {self._wem(wem, wer)}."
            if x.wem == "du":
                return f"{gross} gehört mir? Danke, das merke ich mir."
            if x.wem != "ich":
                return f"Gut, ich merke mir: {gross} gehört {self._wem(wem, wer)}."
            self.pending = ("lassen",)
            return f"Gut, ich merke mir: {gross} gehört dir. Soll ich da etwas beachten?"
        self.k.empfange({"typ": "wissen", "wer": wer, "thema": "lassen:" + text[:60].lower(), "wert": text[:200]})
        if x.was == "ruhe":
            return "In Ordnung, du möchtest deine Ruhe."
        if x.was == "das":
            self.pending = ("lassen",)
            return "Ich habe gehört, dass dich etwas stört. Was genau soll ich lassen?"
        if x.was == "satz":
            return "Ich habe gehört, dass ich das lassen soll" + (f". Es geht um {self.ansagen.nenne(x.ding).replace('der ', 'den ', 1)}, das merke ich mir." if x.ding else ", und merke es mir.")
        teil = x.satzteil and x.satzteil + " "
        mit_ort = re.match(r"(von|vom|aus|an|in|bei|auf|zu) ", teil)
        soll = {"schlagen": f"{teil if not mit_ort else ''}nicht {'' if teil and not mit_ort else 'mehr '}schlagen", "abbauen": f"{teil}nicht abbauen" if not mit_ort else f"{teil}nichts abbauen",
                "nehmen": f"{teil}nichts nehmen" if mit_ort else f"{teil}in Ruhe lassen" if teil else "nichts nehmen",
                "weg": f"{teil}wegbleiben" if teil.startswith(("von ", "vom ")) else "weggehen"}[x.was]
        ehrlich = "" if not self.selbst else " Daran halte ich mich." if getattr(self, "befolgt", None) else " Ob ich mich im Spiel daran halte, kann ich noch nicht versprechen."
        return f"Ich habe verstanden: Ich soll {soll}. Das merke ich mir.{ehrlich}"

    @staticmethod
    def _wem(wem, wer):
        return "mir" if wem == "ich" else "dir" if wem == wer else an.gross(wem)

    def _wessen(self, wer, ding):
        sagen = [(x, wem) for (x, t), wem in self.k.nachfragen.wissen.items() if ding and t == GEHOERT + ding and wem]
        if not sagen:
            return f"Das weiß ich nicht. Mir hat noch niemand gesagt, wem {self.ansagen.nenne(ding)} gehört." if ding else "Das weiß ich nicht. Was meinst du genau?"
        nenne = self.ansagen.nenne(ding)
        if len({wem for _, wem in sagen}) == 1:
            x, wem = next((s for s in sagen if s[0] == wer), sagen[-1])
            return f"{nenne[:1].upper() + nenne[1:]} gehört {self._wem(wem, wer)}, das {'hast du' if x == wer else 'hat ' + an.gross(x)} mir gesagt."
        return "Da habe ich Verschiedenes gehört: " + ", ".join(f"{'du sagst' if x == wer else an.gross(x) + ' sagt'}, {nenne} gehört {self._wem(wem, wer)}" for x, wem in sagen[-3:]) + "."

    # --- Zurufe ----------------------------------------------------------------------

    def _ja_nein(self, text):
        """Fragt jemand, ob er Hilfe braucht oder Hunger hat? -> Antwort, die mit Ja oder Nein beginnt, oder None"""
        text = re.sub(r"\bh(?:lif|ilf|il|if)f?e\b", "hilfe", re.sub(r"\bbrauchsd?t?\b", "brauchst", text, flags=re.I), flags=re.I)
        hunger = HUNGER.search(text)
        if not hunger and (not (HILFE.search(text) or ANGEBOT.search(text) or ANGEBOT_KURZ.search(text) or self._bietet_essen(text)) or FUER_SICH.search(text)):
            return None
        if not self.selbst:
            return "Nein, Hunger habe ich nie, ich bin ein Programm." if hunger else "Nein, danke. Hier im Chat brauche ich nichts."
        b = self.selbst.braucht(bool(hunger))
        return f"{b[0]}, {b[1]}." if b else None

    def _bietet_essen(self, text):
        """"willst du ein steak": ein Angebot, wenn es etwas zu essen ist"""
        m = re.match(r"\W*(?:hey |na )?(?:willst|magst|möchtest|brauchst)(?: du)? (?:(?:ein\w*|n|nen|a|an|was|bissl|bisschen|etwas|paar|mein\w*) )*([\w-]+)(?: von mir| haben| essen| abhaben)?\W*$", text, re.I)
        return bool(m) and (self.w.kategorien(m[1]) or [""])[0] == "essen"

    def _hilfe(self, wer, text, jetzt):
        hakt = nachhaken(text)
        antwort = None
        if hakt:
            frage, war = self.ja_frage.get(wer) or (None, "")
            if not frage:
                antwort = "Worauf soll ich mit Ja oder Nein antworten? Stell mir die Frage bitte noch einmal."
            else:
                antwort = self._ja_nein(frage) or (re.match(r"[^.!?]+[.!?]", war)[0] if re.match(r"(?:Ja|Nein)\b", war) else
                                                  "Mit Ja oder Nein kann ich das nicht sicher sagen. Frag mich bitte noch einmal anders.")
        else:
            antwort = self._ja_nein(text)
        if antwort:
            self.n += 1
            self.pending = None
            self._reaktion(text, jetzt, None)
            self.gedanken.append("Zuruf · " + ("janein" if hakt else "hilfe"))
        return antwort

    def _gerade_jetzt(self, wer, text, jetzt):
        """Was in seiner Hand ist, womit er arbeitet, wer bei ihm ist, wen er mag. Und: Hat jemand auf seine Frage geantwortet?"""
        frage = (re.findall(r"[^.!?]+\?", self.sagte.get(wer, "")) or [""])[-1].strip()
        if self.pending and self.pending[0] == "weiter" and frage and self.jetzt.antwortet(text) and not self.jetzt.art(text)[0]:
            v = self.v.verstehe(text, None)
            if v.art in ("beleidigung", "klage", "abschied", "zuspruch") or v.fakten and v.art != "frage":
                return None                         # daraus lernt er auf dem gewohnten Weg mehr
            self.k.empfange({"typ": "wissen", "wer": wer, "thema": "antwort:" + frage.lower(), "wert": text[:200]})
            antwort = "In Ordnung." if NEIN.match(text) and len(text.split()) < 4 else ["Gut zu wissen, das merke ich mir.", "Aha, das merke ich mir."][self.n % 2]
            self.gedanken.append(f"{wer} · antwortet · {frage}")
        else:
            art, p = self.jetzt.art(text)
            if frage and len(text.split()) == 1 and art not in ("warnung", "hilf"):
                return None                         # ein einzelnes Wort nach seiner Frage ist die Antwort darauf: "nichts"
            antwort = art and self.jetzt.sage(art, text)
            if antwort:
                self.gedanken.append(f"Frage · will_wissen · {art} · sicher {p:.2f}")
        if antwort:
            self.n += 1
            self.pending = None
            self._reaktion(text, jetzt, None)
        return antwort or None

    def _rat(self, wer, text, jetzt):
        """Rat und Zielvorschläge werden zu Vermutungen, die er selbst prüft"""
        offen, sagte = self.rat_offen.pop(wer, None), self.sagte.get(wer, "")
        antwort = None
        if "War das nett gemeint oder nicht?" in sagte and re.fullmatch(r"\W*(ja\W+)?(war |das war )?(eh )?nett( gemeint)?\W*", text, re.I):
            antwort = "Gut, danke. Verstanden habe ich den Satz davor aber nicht. Magst du ihn mir anders sagen?"
        else:
            art, sicher = self.rat.art(text)
            if offen and len(text.split()) < 6 and "?" not in text:      # "Welches Ding meinst du?" - "eine spitzhacke"
                art, text, sicher = offen, {"rat": "du brauchst ", "ziel": "dein ziel ist "}[offen] + text, 1.0
            if not art or self.pending and self.pending[0] in ("was_ist", "bestaetige", "thema") and sicher < 0.7:
                return None
            tipp = self.rat.vermutung(text, art, [s for s in (sagte, self.zuvor.get(wer)) if s])
            if tipp:
                antwort = self._probiert(tipp, art, self.rate(wer, tipp))
                self.gedanken.append(f"{wer} · rät · {tipp['handlung']} · {tipp['rat']} · nur eine Vermutung")
            elif sicher >= 0.7 and not offen and not SOFORT.search(text):
                self.rat_offen[wer] = art
                antwort = {"rat": "Das klingt wie ein Rat für mich, aber ich verstehe ihn noch nicht ganz. Welches Ding meinst du?",
                           "ziel": "Du schlägst mir etwas vor, das habe ich gemerkt. Welches Ding oder Tier meinst du genau?"}[art]
        if antwort:
            self.n += 1
            self.pending = None
            self._reaktion(text, jetzt, None)
        return antwort

    def _probiert(self, tipp, art, nimmt):
        tun = self.selbst.tun(tipp["handlung"])
        if not nimmt:
            return f"Ich habe verstanden, was du mir rätst: {tun}. Ich probiere es aber nicht aus."
        if art == "ziel" and tipp["rat"] == "probier":
            return f"Danke für den Vorschlag! Das probiere ich aus, sobald es geht: {tun}. Ob es sich lohnt, finde ich dann selbst heraus."
        return self.rat.leser.sage(tipp)

    def _zuruf(self, wer, text, jetzt, davor):
        war = self.pending
        if war and war[0] == "mehr":                # "Soll ich dir mehr davon erzählen?"
            self.pending = None
            if JA.match(text) and len(text.split()) < 5:
                self.n += 1
                self._reaktion(text, jetzt, None)
                return self.selbst and (self.selbst.sage("gelernt", "") or self.selbst.sage("erlebt", "")) or "Mehr weiß ich dazu leider noch nicht."
            if NEIN.match(text) and len(text.split()) < 5:
                self.n += 1
                self._reaktion(text, jetzt, None)
                return "In Ordnung."
        alt = self.thema.get(wer)
        davor_ich = self.sagte.get(wer, "")
        x = self.zurufe.deute(text, bool(war and war[0] in ("thema", "was_ist", "bestaetige", "weiter") or alt and alt[1] == 0), davor_ich, war[1] if war and war[0] == "thema" else alt[0] if alt and alt[1] == 0 else None)
        if not x or x.art == "bemerkung" and (deuten.zuspruch(text) or deuten.lage(text) in ("lieb", "spott")) or war and war[0] in ("was_ist", "bestaetige") and x.art != "zurueck":
            return None
        if x.art == "zurueck" and self.jetzt and not x.rest and self.selbst.ding(text, False) and not re.search(r"\bauch\b|\bund\b", text, re.I):
            return None                             # "hast du ein bett" fragt nach dem Bett und gibt nicht seine Frage zurück
        if x.art == "bemerkung" and self.wer_netz and any(f[0] not in FUERWORT | {SPRECHER} and f[3] >= self.wer_netz.AB for f in self._liest(wer, text)):
            return None                             # "er wohnt jetzt in linz" erzählt von jemandem und bemerkt nichts zu seinem Satz
        thema = alt[0] if alt else None
        davor_satz = ""
        if x.art == "zurueck" and x.rest and thema == "geht" and len(x.rest.split()) < 6:
            schlimm = re.search(r"\b(?:nicht|schlecht|mies|müde|krank|traurig|so lala|naja|kaputt)\b", x.rest, re.I)
            davor_satz = "Das tut mir leid." if schlimm else "Schön."
            self._reaktion(text, jetzt, None)
            self.n += 1
            self.pending = None
        elif x.art == "zurueck" and x.rest:           # "pizza, und du?": erst die Antwort aufnehmen
            davor_satz = " ".join(s for s in re.findall(r"[^.!?]+[.!?]+", self._nachricht(wer, x.rest)) if "?" not in s and "verstanden" not in s)[:200]
            self.pending = None
            if not thema:                           # über sich erzählt und zurückgefragt: das Thema steht im Satz
                fs = (self.davor.get(wer) or {}).get("fakten") or []
                thema = "geht" if re.search(r"\bmir geht|\bgeht'?s mir", x.rest, re.I) else THEMA.get((self.w.kategorien(fs[0][1]) or [None])[0]) if fs else None
        else:
            self._reaktion(text, jetzt, None)
            self.n += 1
            self.pending = None
        self.gedanken.append(f"Zuruf · {x.art}" + (f" · {thema or 'Thema offen'}" if x.art == "zurueck" else f" · {x.wert or x.soll or 'unsicher'}"))
        if x.art == "zurueck":
            return " ".join(f"{davor_satz} {self._ich_selbst(thema)}".split())
        if x.art == "bemerkung":
            if x.wert == "gut":
                self.pending = ("mehr",)
                return ["Freut mich, dass dir das gefällt. Soll ich dir mehr erzählen?", "Ja, finde ich gut, dass dich das interessiert. Magst du mehr hören?"][self.n % 2]
            if x.wert == "schlecht":
                return ["Ja, das ist nicht so schön. Was würdest du an meiner Stelle tun?", "Stimmt schon. Hast du einen Tipp für mich?"][self.n % 2]
            return ["Ja, so habe ich es erlebt. Was wundert dich daran?", "So war es. Was denkst du darüber?"][self.n % 2] if self.selbst else "Was denkst du darüber?"
        kann = "Auf Zuruf kann ich das im Spiel noch nicht, ich entscheide selbst, was ich tue." if self.selbst else "Hier im Chat kann ich nur reden, tun kann ich das nicht."
        if x.soll:
            return f"Ich habe verstanden: Ich soll {x.soll}. {kann}"
        return f"Du möchtest, dass ich etwas tue, das habe ich gemerkt. {kann}"

    def _ich_selbst(self, thema):
        """Seine eigene Antwort auf eine Frage, die er sonst anderen stellt. Nur, was sein Leben hergibt."""
        s = self.selbst
        if s:
            s.lies()
        def oft(vorn):
            h = max((h for h in s.geklappt if h.startswith(vorn) and s.geklappt[h]), key=lambda h: s.geklappt[h], default=None) if s else None
            return h
        if thema == "geht":
            return s and s.sage("geht", "") or "Ein Gefühl wie du habe ich nicht, aber hier läuft alles."
        if thema == "essen":
            return f"Am öftesten habe ich bisher {s.wen(h.partition(':')[2])} gegessen." if (h := oft("essen:")) else "Gegessen habe ich noch nichts, also habe ich auch kein Lieblingsessen."
        if thema == "tier":
            return "Ein Haustier habe ich nicht."
        if thema == "wohnort":
            return "Ein Zuhause habe ich nicht, ich lebe in einer Blockwelt." if s else "Ich wohne nirgends, ich bin ein Programm."
        if thema == "urlaub":
            orte = [s.wb.ort(k[3:]) for k in s.erstes if k.startswith("in:")] if s else []
            return "Verreist bin ich noch nie. " + (f"Bisher war ich nur {' und '.join(orte)}." if orte else "Ich bin ein Programm und kann nicht reisen.")
        if thema == "arbeit":
            p = s and s._plan()
            return "Einen Beruf habe ich nicht." + (f" Gerade will ich {p[0]}." if p else "")
        if thema == "hobby":
            h = max((h for h in s.geklappt if s.geklappt[h] and not h.startswith(("gehe_zu", "erkunden", "warten"))), key=lambda h: s.geklappt[h], default=None) if s else None
            return "Ob ich ein Hobby habe, weiß ich nicht." + (f" Am häufigsten habe ich bisher das gemacht: {s.tun(h)}." if h else "")
        if thema == "ziel":
            return s and s.sage("vorhaben", "") or "Ich will mehr Wörter lernen und dich besser verstehen."
        if thema in ("musik", "serie", "sport", "spiel"):
            return {"musik": "Musik höre ich nicht, ich bin ein Programm.", "serie": "Serien schaue ich nicht, ich bin ein Programm.", "sport": "Sport mache ich keinen.",
                    "spiel": "Ich lebe in einer Blockwelt, andere Spiele kenne ich nicht." if s else "Spiele spiele ich keine, ich rede nur."}[thema]
        if thema:
            return "Das weiß ich von mir selbst noch nicht."
        return "Meinst du mich? Ich weiß gerade nicht, wonach du fragst."

    # --- Satzformen ------------------------------------------------------------------

    def _form(self, wer, thema, d):
        wert = json.dumps(d, ensure_ascii=False)
        self.k.empfange({"typ": "wissen", "wer": wer, "thema": thema, "wert": wert})
        self.formen.erlebe(thema, wert, wer)

    def _nimm_zurueck(self, wer, davor, ausser=()):
        """Was er falsch verstanden hat, weiß er danach auch nicht mehr"""
        for b, x, t in self.fakten(wer):
            if t == davor["text"] and (b, x) not in ausser:
                self.k.empfange({"typ": "wissen", "wer": wer, "thema": f"{SAGT}{b}:{x}", "wert": ""})
        if davor["form"] and not any(f in ausser for f in davor["fakten"]):
            self._form(wer, "form:verstehen", {"k": davor["form"], "nein": 1})

    def _lerne_form(self, wer, text, davor):
        """Erklärt, berichtigt oder bestreitet die Nachricht das, was eben war? -> Antwort oder None"""
        f = self.formen
        if davor["gesagt"] and SCHLECHT_GESAGT.match(text):
            for ort, fakt, k in davor["gesagt"]:
                if k:
                    self._form(wer, "form:sagen", {"k": k, "nein": 1})
            self.davor[wer] = {**davor, "frage": True}
            return "Wie sagt man es besser? Schreib zum Beispiel: Sag lieber, und dann den Satz."
        if davor["gesagt"] and SAG.search(text):
            for ort, fakt, _ in davor["gesagt"]:
                if f.stelle(re.findall(r"[\w'-]+", text.lower()), fakt[1]) is not None:
                    d = f.satz_aus(text, ort, fakt)
                    if not d:
                        return "Danke. Da steckt mehr drin, als ich sicher weiß, deshalb übernehme ich den Satz nicht."
                    self._form(wer, "form:sagen", d)
                    self.gedanken.append(f"Satzform · sagen · {fakt[0]} · {d['form']}")
                    return f"Danke, so sage ich es ab jetzt: {f.sage(ort, fakt, wer)[0]}"
        if davor["fakten"] and (WIDERSPRUCH.search(text) and len(text.split()) < 8 or BLOSS_NEIN.match(text) and not davor["frage"]):
            self._nimm_zurueck(wer, davor)
            self.davor[wer] = {**davor, "fakten": [], "form": None, "unklar": True, "gesagt": [], "frage": True}
            return "Dann habe ich dich falsch verstanden und vergesse das wieder. Wie meinst du es? Sag es mir einfacher."
        kern, deutlich = ohne_einleitung(text)
        fakt = f.einfach(kern, davor["text"]) if "?" not in text else None
        if fakt and not f.einfach(davor["text"], davor["text"]) and (d := f.form_aus(davor["text"], fakt)):
            andere = [x for x in davor["fakten"] if x[0] != "fühlt" and x != fakt]
            # Ohne "ich meine" oder "nein" kann es auch einfach der nächste Satz sein. Dann nur, wenn er den ersten nicht oder genauso verstanden hatte.
            if deutlich or davor["unklar"] or fakt in davor["fakten"]:
                self._nimm_zurueck(wer, davor, [fakt])
                self._form(wer, "form:verstehen", d)
                self._merke(wer, fakt, text, None)
                self.gedanken.append(f"Satzform · {d['form']} · heißt · {fakt[0]}")
                return f"Ach so, jetzt verstehe ich den Satz. {an.ueber(fakt, text, self.w)} Das merke ich mir."
        return None

    # --- Satzregeln --------------------------------------------------------------------

    def _lerne_regel(self, wer, text, davor):
        """'ich gehe, du gehst' oder 'sag lieber: du gehst ...' nach einem gespiegelten Satz -> Antwort oder None"""
        war = davor and (davor.get("regel") or re.match(r"ich\b", davor["text"], re.I) and stuecke(davor["text"]))
        if war and SAG.search(text):
            neu = stuecke(text.rsplit(":", 1)[1] if ":" in text else SAG.split(text)[-1])
            von = war
        elif (m := GELEHRT.match(text)) and "?" not in m[1]:
            von, neu = stuecke(m[1]), stuecke(m[2] + ("?" if text.strip().endswith("?") else ""))
        else:
            return None
        if not von or not neu or not (art := self.regeln.art_von(von, neu)) or art != "du" and war is von:
            return None
        gleich = len(set(von) & set(neu))
        if art == "du" and " wird " not in text.lower() and (len(von) != len(neu) or von[1:2] and vorsilbe(von[1], neu[1]) < 1):
            return None                             # "ich koche, du isst": ein anderes Verb ist keine Beugung
        if art == "du" and (abs(len(von) - len(neu)) > 0 or len(von) > 2 and gleich < len(von) - 4) or art in ("frage", "weil") and gleich < len(von) - 2:
            return None                             # zwei verschiedene Sätze, kein Beispiel
        if not self.regeln.lerne(art, von, neu):
            return None
        self.k.empfange({"typ": "wissen", "wer": wer, "thema": "regel:" + art, "wert": json.dumps([von, neu], ensure_ascii=False)})
        self.gedanken.append(f"Satzregel · {satz(von)} · wird · {satz(neu)}")
        return f"Danke, das merke ich mir: {satz(von)}, {satz(neu)}"  + ("" if neu[-1] == "?" else ".")

    def _spiegel(self, text):
        """Was die Person über sich sagt, zurück in Du-Form. -> Stücke oder None"""
        st = self.regeln.spiegel(text, self.w) if self.regeln else None
        if st:
            self.gedanken += [f"Satzregel · {x}" for x in self.regeln.warum]
            self.war["regel"] = stuecke(text)
        return st

    def _schlimm(self, text, v):
        """Gibt es ein klares Anzeichen, dass es ihr oder ihm schlecht geht?"""
        return bool(UNGLUECK.search(text.lower())) or any((self.w.kategorien(x) or [""])[0] == "gefühl_schlecht" for x in stuecke(text)) or any(b == "fühlt" for b, *_ in v.fakten)

    def _erinnert(self, b, x, q):
        """Ein Fakt über die Person: am liebsten so, wie sie ihn selbst erzählt hat"""
        if self.regeln and q and not NUR_JETZT.search(q.lower()) and b in ("mag", "macht", "hat", "ist", "will", "mag_nicht"):
            st = self.regeln.spiegel(q, self.w)
            if st and any(self.w.grund(y) == self.w.grund(x) for y in st):
                return self.regeln.schreibe(st, q, self.w)
        return an.ueber((b, x), q, self.w)

    def _formuliere(self, wer, ort, f, sonst):
        """Ein Satz über die Person: nach gelernter Form, sonst wie eingebaut"""
        g = self.formen.sage(ort, tuple(f[:2]), wer) if self.formen else None
        self.war["gesagt"].append((ort, tuple(f[:2]), g and g[1]))
        return g[0] if g else sonst

    def _reaktion(self, text, jetzt, v):
        if not self.offen:
            return
        o, self.offen = self.offen, None
        wert, sicher = deuten.rueckmeldung(text, (jetzt - o["t"]) / 60, o["a"]["wahl"])
        self.k.empfange({"typ": "rueckmeldung", "id": o["id"], "wer": o["wer"], "wert": wert, "sicher": sicher})

    def _klaere(self, wer, text, v):
        """-> Antwortsatz, wenn die Nachricht ein offenes Wort klärt"""
        if not self.pending or self.pending[0] not in ("was_ist", "bestaetige") or v.art in ("beleidigung", "abschied", "klage") or "?" in text:
            return None
        wort = self.pending[1]
        if self.pending[0] == "bestaetige":
            if JA.match(text):
                self._merke(wer, ("ist_ein", wort, self.pending[2]), text, None)
                return f"Gut, dann weiß ich das jetzt: {an.gross(wort)} ist {an.EINE[self.pending[2]]}."
            if NEIN.match(text) and len(text.split()) <= 2:
                return f"FRAG {wort}"
        t = re.sub(r"^\W*(ne+|nein|nö|nee|ja|also|das|es|dies|ist|sind|heißt|halt|so|wie|na|" + re.escape(wort) + r")\b[\s,]*", "", text.lower())
        while (neu := re.sub(r"^\W*(ist|sind|halt|so|quasi|das|einfach|eine art|ein art)\b[\s,]*", "", t)) != t:
            t = neu
        m = re.match(r"(?:(eine?|ne|n|nen|der|die|das|was zum|was zu|etwas zum|etwas zu)\s+)?((?:\w+e[rsn]?\s+)??)([\w-]{3,})(?:\s*$|[\s,.!])", t)
        if m and (m[1] or len(t.split()) <= 2) and m[3] not in self.w.haeufig:
            k = {"essen": "essen", "trinken": "getränk", "spielen": "spiel"}.get(m[3], self.w.grund(m[3]))
            self._merke(wer, ("ist_ein", wort, k), text, None)
            kat = self.gelernt[wort][0]
            return f"Verstanden, {an.gross(wort)} ist {an.EINE.get(kat) if kat == k and kat in an.EINE else 'also: ' + an.gross(m[3])}."
        return None

    def _sage(self, wer, text, v, a, nebenbei, fremd, pause, gefragt=None, ich=None):
        n, frage = self.n, ""
        if a["nachfrage"]:
            frage = an.FRAGE[a["nachfrage"]][n % len(an.FRAGE[a["nachfrage"]])]
        def mit(satz):
            if frage:
                self.pending = ("thema", a["nachfrage"])
            return f"{satz} {frage}"
        if nebenbei:
            if nebenbei.startswith("FRAG "):
                self.pending = ("was_ist", nebenbei[5:])
                return f"Ach so. Was ist {an.gross(nebenbei[5:])} dann?"
            return mit(nebenbei)
        name = next((an.gross(x) for b, x, _ in self.fakten(wer) if b == "heisst"), "")
        if v.art == "frage":
            return self.wer_netz and self._nach_anderen(wer, text) or self._auskunft(wer, text, name)
        if self.ueber_wen and v.art == "aussage":
            return mit(["Gut, das merke ich mir.", "Aha, das merke ich mir."][n % 2])
        if v.art in ("aussage", "freude", "klage") and not v.fakten and not gefragt and not ich and self.frager.netz:
            absicht, p = self.frager.absicht(text, self.w)
            if p > 0.6 and absicht != "anderes":        # eine Frage, der man es nicht ansieht: "tutorial für eisenschwert"
                return self._auskunft(wer, text, name)
        if v.art == "zuspruch":
            return ["Danke, das macht mir Mut.", "Danke! Ich gebe mir Mühe."][n % 2]
        if v.art == "unklar":
            return "Ich bin nicht sicher, wie du das meinst. War das nett gemeint oder nicht?"
        if v.art == "beleidigung":
            return ["Das war nicht nett. Was hat dich geärgert?", "Autsch. Habe ich etwas falsch verstanden?"][n % 2]
        if v.art == "abschied":
            return f"Bis bald{', ' + name if name else ''}!"
        if v.art == "klage":
            if ich and not self._schlimm(text, v):   # nur das Netz hält es für schlimm: lieber nachfragen als falsches Beileid
                self._spiegel(text)
                return f"Du {self.regeln.schreibe(['', *ich[1:]], text, self.w, ich).strip()} Wie ist das für dich?"
            if (du := self._spiegel(text)) and (st := self.regeln.sage("weil", du)[0]):
                return f"Es tut mir leid, dass {self.regeln.schreibe(['', *st[1:]], text, self.w, du).strip()}"
            f = next((x[1] for x in v.fakten if x[0] == "fühlt"), None)
            return an.schlecht(f, n)
        if v.art == "gruss":
            if len(text.split()) > 3 and (self.frager.absicht(text, self.w)[1] > 0.6):     # "hey, was machst du gerade"
                return f"{an.gruss(text)}{', ' + name if name else ''}! {self._auskunft(wer, text, name)}"
            satz = f"{an.gruss(text)}{', ' + name if name else ''}!"
            if pause and pause > PAUSE and (alt := [f for f in self.fakten(wer) if f[0] in ("mag", "macht", "hat", "will")]):
                f = alt[n % len(alt)]
                self.pending = ("weiter",)
                return f"{satz} Letztes Mal hast du mir von {an.gross(f[1])} erzählt. Gibt es da etwas Neues?"
            if self.selbst and (neu := self.selbst.neues()):
                return f"{satz} {neu}"
            return mit(satz)
        if v.art == "dank":
            return mit(["Gern!", "Bitte, gern."][n % 2])
        if v.art == "freude":
            if (du := self._spiegel(text)) and (st := self.regeln.sage("weil", du)[0]):
                return mit(f"Schön, dass {self.regeln.schreibe(['', *st[1:]], text, self.w, du).strip()}")
            return mit(["Glückwunsch, das freut mich für dich!", "Stark! Das ist eine gute Nachricht."][n % 2])
        if v.art in ("ausweichen", "nein"):
            return mit(["Kein Problem.", "In Ordnung."][n % 2])
        if v.art == "ja":
            return mit(["Gut.", "Alles klar."][n % 2])
        erklaert = next((f for f in v.fakten if f[0] == "ist_ein"), None)
        if erklaert:
            return mit(f"Danke, wieder etwas gelernt: {an.gross(erklaert[1])} ist {an.EINE.get(self.gelernt[erklaert[1]][0], an.gross(erklaert[2]))}.")
        f = next((x for x in v.fakten if x[0] != "fühlt" and not (x[0] == "hat" and "familie" in self.w.kategorien(x[1]) and len(v.fakten) > 1)), None)
        if not f:
            if any(x[0] == "fühlt" for x in v.fakten):
                return mit("Schön, das zu hören.")
            if self.nachgefragt:                     # Antwort auf eine Nachfrage zum selben Thema: gehört, nicht zerlegt
                return mit(["Gut zu wissen, das merke ich mir.", "Aha, das merke ich mir."][n % 2])
            if alt := self._passt(text, a["erinnerungen"]):
                return mit(f"Das erinnert mich an etwas, das du mal gesagt hast: „{alt[:90]}“.")
            self.war["unklar"] = True
            if du := self._spiegel(text):           # Den Sinn kennt er nicht, den Satzbau schon
                if n % 2 and (st := self.regeln.sage("frage", du)[0]):
                    return f"Warum {self.regeln.schreibe(['', *st], text, self.w, du).strip()}"
                return f"Aha, {self.regeln.schreibe(['', *du], text, self.w).strip()} Erzählst du mir mehr davon?"
            return mit(["Das habe ich noch nicht ganz verstanden, aber ich merke mir den Satz.", "Da komme ich noch nicht ganz mit. Kannst du es einfacher sagen?"][n % 2 if not frage else 0])
        if fremd and fremd == f[1]:
            self.fremd[fremd] = 1
            k, p, wie = v.vermutet[fremd]
            if k in an.EINE and p >= 0.4:
                self.pending = ("bestaetige", fremd, k)
                self.gedanken.append(f"{fremd} · ist_ein · {k} · vermutet {p:.2f}, " + (f"klingt wie {wie}" if wie else "aus Texten"))
                return f"{an.gross(fremd)} kenne ich noch nicht. Ist das {an.EINE[k]}?"
            self.pending = ("was_ist", fremd)
            self.gedanken.append(f"{fremd} · ist · unbekannt")
            return f"{an.gross(fremd)} kenne ich noch nicht. Was ist das?"
        alt = self._formuliere(wer, "aufnehmen", f, an.aufnehmen(f, a["wahl"], text, self.w, n))
        du = None if self.war["gesagt"][-1][2] else self._spiegel(text)
        if du:                                      # der ganze Satz statt nur ein Wort daraus
            satz = f"{['Aha,', 'Ah,', 'Gut,'][n % 3]} {self.regeln.schreibe(['', *du], text, self.w).strip()}"
            if not frage and " seit " not in f" {text.lower()} " and (w := an.weiter(f, self.w)):
                self.pending = ("weiter",)
                return f"{satz} {w}"
            return mit(satz)
        satz = alt
        noch = next((x for x in v.fakten if x[0] not in ("fühlt", "ist_ein") and x != f), None)
        if noch and (s2 := self._formuliere(wer, "ueber", noch, an.ueber(noch, text, self.w))):
            satz += f" Und {s2[0].lower() + s2[1:]}" if s2.startswith("Du ") else " " + s2
        if not frage and (w := an.weiter(f, self.w)):       # erst beim Thema bleiben
            self.pending = ("weiter",)
            return f"{satz} {w}"
        return mit(satz)

    def _passt(self, text, alte):
        """Erinnern nur, wenn ein Sachwort in beiden vorkommt, sonst wirkt es zufällig."""
        def sache(t):
            return {self.w.grund(x) for x in re.findall(r"[\w-]{4,}", t.lower()) if self.w.kategorien(x) and x not in self.w.haeufig}
        return next((e["text"] for e in alte if sache(text) & sache(e["text"])), None)

    def _auskunft(self, wer, text, name):
        absicht, p = self.frager.absicht(text, self.w)
        self.gedanken.append(f"Frage · will_wissen · {absicht} · sicher {p:.2f}")
        if self.selbst and absicht not in ("ueber_mich", "wer", "anderes"):
            if s := self.selbst.sage(absicht, text):
                return s if p >= 0.35 else f"Ich bin nicht sicher, ob ich dich richtig verstehe. {s}"
            absicht = absicht if absicht == "was_ist" else "wie"
        return self._auskunft_chat(wer, text, name, absicht)

    def _auskunft_chat(self, wer, text, name, absicht):
        """Was er ohne ein Leben im Spiel antworten kann"""
        t = text.lower()
        fs = self.fakten(wer)
        if re.search(r"(wie|was) (heiß|heiss)\w* (du|dein)|dein name|wer bist du", t) or absicht == "wer" and not re.search(r"mensch|robot|\bbot\b|\bki\b|echt", t):
            return "Ich heiße Kortex. Ich bin ein lernendes Programm und spreche ohne Sprachmodell, deshalb noch etwas holprig." + (
                " Nebenbei lebe ich in einer Blockwelt." if self.selbst else "")
        if re.search(r"(echt\w*|richtig\w*) (mensch|person)|\bmensch\b|roboter|\bbot\b|\bki\b|programm|echt\?", t):
            return "Nein, ein Mensch bin ich nicht. Ich bin ein lernendes Programm."
        if re.search(r"wie heiß\w* ich|mein name|wer bin ich", t):
            return f"Du heißt {name}." if name else "Das hast du mir noch nicht gesagt. Wie heißt du?"
        if re.search(r"über mich|von mir|weißt du (noch|alles)|gemerkt|was mag ich|was (hab|habe) ich|erinner|merk", t) or absicht == "ueber_mich" and not re.search(r"wo wohn|wie alt|was (arbeite|bin) ich", t):
            if not fs:
                return "Noch gar nichts. Erzähl mir etwas von dir."
            def passt(b):
                return not re.search(r"was mag ich", t) or b == "mag"
            s = [self._formuliere(wer, "ueber", (b, x), self._erinnert(b, x, q)) for b, x, q in [f for f in fs if passt(f[0])][-5:]]
            return " ".join(dict.fromkeys(s)) or "Darüber weiß ich noch nichts."
        if re.search(r"wo wohn\w* ich|wie alt bin ich|was (arbeite|bin) ich", t):
            b = "wohnt" if "wohn" in t else "alter" if "alt" in t else "ist"
            return next((an.ueber((x, y), q, self.w) for x, y, q in reversed(fs) if x == b), "Das hast du mir noch nicht erzählt.")
        if m := re.search(r"(?:was (?:ist|sind|heißt|is)|kennst du|weißt du,? was) (?:eigentlich )?(?:ein\w* |ne |der |die |das |den )?([\w-]{3,}(?: [\w-]{3,})?)", t):
            w = re.sub(r"\s+(ist|sind|sein|für|eigentlich|heißt)\b.*", "", m[1])
            if w not in self.w.haeufig:
                s = an.erklaere(w, self.w, self.gelernt)
                if s.endswith("Was ist das?"):
                    self.pending = ("was_ist", self.w.grund(w))
                return s
        if re.search(r"wie geht|wie läuft|alles (klar|gut|fit)|was geht", t):
            return f"Ein Gefühl wie du habe ich nicht, aber ich lerne gerade dazu: {len(self.fakten(wer))} Dinge weiß ich schon über dich. Und wie geht es dir?"
        if re.search(r"was (machst|tust|kannst) du|was so\b", t):
            return "Ich höre zu, merke mir, was du erzählst, und frage nach Wörtern, die ich nicht kenne."
        if not self.selbst and re.search(r"\b(magst|hörst|spielst|isst|hast|schaust|schläfst|träumst|liebst|trinkst|bist|warst) du\b", t):
            return "Selbst erlebt oder gern habe ich so etwas nicht, ich bin ein Programm. Wie ist das bei dir?"
        if s := an.OHNE_LEBEN.get(absicht):
            return s
        gemeint = next((x for x in re.findall(r"[\w-]{4,}", t) if self.w.kategorien(x)), None)
        return f"Über {an.gross(self.w.grund(gemeint))} weiß ich nur: Es ist {an.EINE.get(self.w.kategorien(gemeint)[0], 'mir bekannt')}. Mehr noch nicht." if gemeint else \
            "Das weiß ich leider nicht. Weißt du es?"
