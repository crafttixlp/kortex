"""Plaudern: verbindet Verstehen, Kern und Antworten zu einem Gespräch. Kein Sprachmodell.

Der Kern (kortex.Umgang) wählt den Stil, entscheidet, ob und wonach er fragt, erinnert sich und lernt aus Reaktionen.
Alles Gelernte steht als `wissen` im Tagebuch und entsteht nach einem Neustart wieder daraus.
"""
import json
import re
import time

from chat import deuten, stile

from . import antworten as an
from .finder import Finder
from .formen import SAG, SCHLECHT_GESAGT, WIDERSPRUCH, Formen, ohne_einleitung
from .formen import NEIN as BLOSS_NEIN
from .fragen import Frager
from .netz import Netz
from .verstehen import Versteher
from .woerter import THEMA, Woerter

LAGE = {"dank": "lieb", "beleidigung": "spott", "klage": "klage", "freude": "jubel", "frage": "frage"}
JA, NEIN = re.compile(r"^\W*(ja+|jap|jo|jup|genau|richtig|stimmt|klar|korrekt|jep|sicher|ja\w*)\b", re.I), re.compile(r"^\W*(ne+|nein|nö+|nee|falsch|nope|quatsch|nicht)\b", re.I)
PAUSE = 6 * 3600        # so lange still = neues Gespräch
SAGT = "fakt:"          # so heißen einzelne Fakten im Wissen des Kerns: "fakt:mag:gitarre"


class Plauderer:
    def __init__(self, kortex, uhr=time.time, versteher=None, gehirn=None, frager=None, formen=True):
        """gehirn: das Leben im Spiel, von dem er erzählen kann (wird nur gelesen)"""
        self.k, self.uhr = kortex, uhr
        self.v = versteher or Versteher(netz=Netz.lade(), finder=Finder.lade())
        self.frager, self.selbst = frager or Frager.lade(), None
        if gehirn is not None:
            from .selbst import Selbst
            self.selbst = Selbst(gehirn)
        self.w = self.v.w
        self.formen = Formen(self.w) if formen else None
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
                elif e["typ"] == "anlass":
                    self.zuletzt[e["anlass"]["wer"]] = e["anlass"].get("t", 0)
                    self.n += 1

    # --- Wissen ------------------------------------------------------------------

    def _wort(self, wort, kategorie, wer):
        self.gelernt[wort] = [self.w.lerne(wort, kategorie), wer]

    def fakten(self, wer):
        """-> [(beziehung, was, text dazu)], Neues zuletzt"""
        return [(*t[len(SAGT):].split(":", 1), v) for (x, t), v in self.k.nachfragen.wissen.items() if x == wer and t.startswith(SAGT) and v]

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
        jetzt, self.gedanken = self.uhr(), []
        pause = jetzt - self.zuletzt[wer] if wer in self.zuletzt else None
        self.zuletzt[wer] = jetzt
        gefragt = self.pending[1] if self.pending and self.pending[0] == "thema" else None
        davor, self.davor[wer] = self.davor.get(wer), None
        if self.formen and davor and (antwort := self._lerne_form(wer, text, davor)):
            return antwort
        v = self.v.verstehe(text, gefragt)
        passt = self.formen.verstehe(text, wer) if self.formen and v.art != "beleidigung" else None
        if passt:
            v.art, v.fakten, v.unbekannt = "aussage", [passt[0]], []
            v.thema = THEMA.get((self.w.kategorien(passt[0][1]) or [None])[0], v.thema)
            self.gedanken.append(f"Satzform · {passt[1].split('|')[1]} · heißt · {passt[0][0]} · passt {passt[2]:.2f}")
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
        darf = not fremd and lage not in stile.OHNE_NACHFRAGE and v.art not in ("abschied", "frage") and (nebenbei or v.art) != "frage"
        a = self.k.empfange({"typ": "anlass", "id": nr, "t": jetzt, "wer": wer, "kreis": [wer], "lage": lage, "text": text,
                             "erlaubt": stile.erlaubt(lage), "fragen": darf, "gemeint": "ich"})
        self.offen, self.letzte = {"id": nr, "wer": wer, "t": jetzt, "a": a}, a
        war, self.pending = self.pending, None
        self.nachgefragt = bool(war) and war[0] == "weiter"
        antwort = self._sage(wer, text, v, a, nebenbei, fremd, pause, gefragt)
        self.gedanken.append(f"Kortex · wählt · {a['wahl']} · erwartet {a['erwartet']:+.2f}")
        jetzt_war["frage"] = "?" in antwort
        return " ".join(antwort.split())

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

    def _sage(self, wer, text, v, a, nebenbei, fremd, pause, gefragt=None):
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
            return self._auskunft(wer, text, name)
        if v.art in ("aussage", "freude", "klage") and not v.fakten and not gefragt and self.frager.netz:
            absicht, p = self.frager.absicht(text, self.w)
            if p > 0.6 and absicht != "anderes":        # eine Frage, der man es nicht ansieht: "tutorial für eisenschwert"
                return self._auskunft(wer, text, name)
        if v.art == "beleidigung":
            return ["Das war nicht nett. Was hat dich geärgert?", "Autsch. Habe ich etwas falsch verstanden?"][n % 2]
        if v.art == "abschied":
            return f"Bis bald{', ' + name if name else ''}!"
        if v.art == "klage":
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
        satz = self._formuliere(wer, "aufnehmen", f, an.aufnehmen(f, a["wahl"], text, self.w, n))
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
            s = [self._formuliere(wer, "ueber", (b, x), an.ueber((b, x), q, self.w)) for b, x, q in [f for f in fs if passt(f[0])][-5:]]
            return " ".join(s) or "Darüber weiß ich noch nichts."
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
