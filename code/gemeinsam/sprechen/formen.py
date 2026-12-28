"""Neue Satzformen aus dem Gespräch lernen. Kein Sprachmodell.

Verstehen: "ohne kaffee geht bei mir gar nix" - "ich meine, ich mag kaffee" -> Form "ohne … geht bei mir gar nix" heißt: mag …
Sagen:     "Gitarre gehört zu dem, was du machst." - "sag lieber: du spielst gitarre" -> für Instrumente: "Du spielst …"

Jede Form ist eine Vermutung mit Zähler: Bestätigung stärkt, Widerspruch schwächt sie. Unter 0,5 Vertrauen wird sie nicht mehr benutzt.
Gespeichert wird als `wissen` im Tagebuch, nach einem Neustart entsteht alles wieder daraus.
"""
import json
import re

from .netz import MUNDART
from .verstehen import FUELL, NICHT, VERB
from .woerter import THEMA, weiblich

LUECKE = "…"
EINLEITUNG = re.compile(r"^\W*(?:(?:nein|nee?|quatsch|falsch|naja|na|also|ach)\W+)*(?:(?:damit )?(?:ich )?mein\w*(?: ich)?(?: damit)?(?: halt| einfach| nur)*|(?:das |des |dat )?hei(?:ß|ss)t(?: das)?|soll hei(?:ß|ss)en|sprich|anders gesagt|im ernst|einfach(?: gesagt)?|"
                        r"ich wollte sagen|das bedeutet|(?:dass?|was) ich mein\w*)\W+(?:dass? )?", re.I)
SCHWACH = re.compile(r"^\W*(?:(?:also|nein|nee?|naja|na|halt)\W+)+", re.I)
WIDERSPRUCH = re.compile(r"\b(stimmt (so |gar |doch )*nicht|(ist|war) (so )?(nicht|falsch) gemeint|so (hab|habe) ich das nicht gemeint|falsch verstanden|missverstanden|(das )?hab ich (so )?nicht gesagt|(das )?ist falsch|nicht richtig)\b|^\W*(falsch|quatsch|unsinn)\W*$", re.I)
NEIN = re.compile(r"^\W*(nein|ne+|nee|nö+)\W*$", re.I)
SAG = re.compile(r"\b(man sagt|sagt? (man|keiner|lieber|besser|einfach|doch|eher)|sag\b|(red\w*|spricht) (so )?(man|keiner)|richtig (heißt|wäre|ist)|klingt|natürlicher|besser (wäre|ist|so|:))", re.I)
SCHLECHT_GESAGT = re.compile(r"^\W*(so sagt man das nicht|das sagt man (so )?nicht|so red\w* (man|keiner)( nicht)?|klingt (komisch|falsch))\W*$", re.I)
# Womit ein Satz über eine Person nichts dazuerfindet. Verben je Beziehung, sonst nur Wörter ohne eigene Aussage.
VERBEN = {"mag": "magst liebst stehst hörst trinkst isst schaust guckst hast bist findest feierst", "mag_nicht": "magst kannst stehst hast findest hasst bist", "macht": "machst spielst gehst tust zockst treibst betreibst fährst",
          "hat": "hast", "hat_nicht": "hast", "ist": "bist arbeitest", "will": "willst möchtest träumst wünschst würdest", "wohnt": "wohnst lebst bist"}
MUSS = {"mag_nicht": r"\b(nicht|nix|nichts|kein\w*|hasst)\b", "hat_nicht": r"\b(nicht|kein\w*)\b", "will": r"\b(willst|möchtest|träumst|wünschst|würdest)\b"}
NEUTRAL = set("du dir dich also gern gerne ah aha oh ach so auf mit an in im nach zu als mal eher von aus nicht nix nichts anfangen hin spaß fan ein daheim zuhause was für total voll echt das ist deins ding dein".split())
GROSS = {"spaß": "Spaß", "fan": "Fan", "ding": "Ding"}
GESCHLECHT = re.compile(r"^(ein\w*|kein\w*|der|die|das|den|dem|dein\w+|ne|nen|n)$")
# Was zu einer Beziehung nicht passt, außer es wurde genau so beigebracht
UNPASSEND = {"mag": "familie gegenstand", "mag_nicht": "familie", "macht": "familie tier ort essen getränk beruf", "hat": "sport musikart serie ort hobby essen getränk", "ist": "familie tier ort essen getränk sport musikart serie spiel instrument gegenstand hobby",
             "will": "familie", "wohnt": "familie tier essen getränk sport musikart serie spiel instrument gegenstand hobby beruf"}
WEG = FUELL - {"nicht", "mir", "mich", "dir", "ohne", "bin", "hab", "habe", "ist", "mein", "meine", "bei", "mit", "von", "für", "nach", "an", "auf", "aus", "in", "spiel", "mach", "schau", "hör"}


# Ganz einfache Sätze, mit denen man etwas erklärt. Die erste Zeile, die passt, gilt.
EINFACH = [(b, re.compile(m, re.I)) for b, m in (
    ("mag_nicht", rf"\b(mag|liebe?|find\w*)\b.*\b{NICHT}\b|\b{NICHT}\b.*\bmag\b|\bhass\w*"),
    ("hat_nicht", r"\b(hab|habe|haben)\b.*\bkein\w*"),
    ("mag", r"\b(ich|i|wir) (\w+ )?(mag|mögen|liebe?|steh\w* auf)\b|\b(mag|liebe?) (ich|i)\b|\bich \w+ (mag|liebe)\W*$"),
    ("will", r"\b(ich|i|wir) (\w+ )?(will|wollen|möcht\w*)\b|\b(will|möcht\w*) (ich|i)\b|\bich .* (will|möchte)\W*$"),
    ("wohnt", r"\bwohn\w*\b|\bleb\w* in\b"),
    ("macht", r"\b(ich|i|wir) (\w+ )?(spiel\w*|mach\w*|geh\w*|tu\w*|fahr\w*|zock\w*|trainier\w*)\b|\bmein hobby\b"),
    ("hat", r"\b(ich|i|wir) (\w+ )?(hab|habe|haben|hob|besitz\w*)\b|\bich .* (hab|habe)\W*$"),
    ("ist", r"\b(ich|i) (\w+ )?(bin|arbeite?)\b|\bbin (ich|i)\b|\bich .* bin\W*$"))]


def worte(text):
    return [MUNDART.get(w, w) for w in re.findall(r"[\w'-]+", text.lower())]


def begleiter(ws, i):
    """Was vor dem Wort steht: 'der' (etwas Bestimmtes), 'mein', 'ein' oder '' (nichts davon)"""
    v = ws[i - 1:i] + (ws[i - 2:i - 1] if i > 1 and re.search(r"(e|en|er|es|em)$", ws[i - 1]) else [])     # auch vor "alte gitarre"
    for w in v:
        if re.match(r"(der|die|das|den|dem|des|vom|zum|zur|beim|im|am)$", w):
            return "der"
        if re.match(r"(mein|unser)\w*$", w):
            return "mein"
        if re.match(r"(ein\w*|ne|nen|nem|ner|n)$", w):
            return "ein"
    return ""


def aehnlich(a, b):
    if a == b:
        return 1.0
    n = min(len(a), len(b))
    i = next((i for i in range(n) if a[i] != b[i]), n)
    return 0.8 if i >= 4 and i >= max(len(a), len(b)) - 3 else 0.0


class Formen:
    FREMD = 0.85                     # Abzug, wenn er das neue Wort nicht einordnen kann
    AB, NAH = 0.72, 0.5             # so gut muss eine Form passen; so weit darf der Rest neben der Lücke abweichen

    def __init__(self, woerter):
        self.w = woerter
        self.v, self.s = {}, {}     # Schlüssel -> {"ok", "nein", "wer", ...}

    # --- Vertrauen -------------------------------------------------------------------

    @staticmethod
    def vertrauen(e):
        return (1 + min(e["ok"], 3)) / (2 + min(e["ok"], 3) + 2 * e["nein"])

    def gilt(self, e, wer):
        """Für den, der sie beigebracht hat, sofort, für andere erst, wenn zwei sie so sagen"""
        return self.vertrauen(e) >= 0.5 and (wer in e["wer"] or len(e["wer"]) > 1)

    # --- Speichern: ein Ereignis je Lernschritt ------------------------------------------

    def erlebe(self, thema, wert, wer):
        """Ein gespeicherter Lernschritt, neu oder beim Neustart aus dem Tagebuch"""
        d, tafel = json.loads(wert), self.v if thema == "form:verstehen" else self.s
        k = d["k"]
        if d.get("nein"):
            if k in tafel:
                tafel[k]["nein"] += 1
            return
        if thema == "form:verstehen":
            for k2, e in tafel.items():             # dieselbe Form mit anderer Bedeutung: das Neue gilt
                if k2 != k and e["form"] == d["form"]:
                    e["nein"] += 2
        else:
            for k2, e in tafel.items():
                if k2 != k and e["ort"] == d["ort"] and e["b"] == d["b"] and e["art"] == d["art"] and e["nur"] == d["nur"]:
                    e["nein"] += 1
        e = tafel.setdefault(k, {**d, "ok": 0, "nein": 0, "wer": []})
        e["ok"] += 1
        if e["nein"] and self.vertrauen(e) < 0.5:   # noch einmal ausdrücklich beigebracht
            e["nein"] = 0
        if wer not in e["wer"]:
            e["wer"].append(wer)
        for a in d.get("arten", []):
            if a not in e["arten"]:
                e["arten"].append(a)

    # --- Verstehen ---------------------------------------------------------------------

    def stelle(self, ws, x):
        """Wo steht das Wort x im Satz?"""
        for i, w in enumerate(ws):
            if w == x or len(w) > 2 and (self.w.grund(w) == self.w.grund(x) or VERB.get(w) == x or w not in self.w.haeufig and aehnlich(w, x)):
                return i
        return None

    def einfach(self, text, davor):
        """'ich mag kaffee' nach 'ohne kaffee geht gar nix' -> ('mag', 'kaffee'), sonst None. Das Wort muss in beiden vorkommen."""
        b = next((b for b, m in EINFACH if m.search(text)), None)
        ws = worte(davor)
        gleich = [w for w in worte(text) if b and w not in FUELL and w not in self.w.haeufig and not re.match(rf"{NICHT}$", w) and len(w) > 2 and self.stelle(ws, w) is not None]
        if not gleich:
            return None
        w = max(gleich, key=lambda w: (bool(self.w.kategorien(w)), text.lower().rfind(w)))
        return b, self._wort(w, b)

    def art(self, x):
        k, p, _ = self.w.vermute(x)
        return k if p >= 0.6 else ""

    def form_aus(self, satz, fakt):
        """-> Lernschritt oder None"""
        ws = worte(satz)
        i = self.stelle(ws, fakt[1])
        rest = [w for j, w in enumerate(ws) if j != i and w not in WEG]
        if i is None or sum(w == ws[i] for w in ws) > 1 or len(rest) < 2 or sum(self.gewicht(w) for w in rest) < 1.2 or fakt[0] in ("alter", "heisst", "fühlt", "ist_ein"):
            return None
        form = " ".join(w if j != i else LUECKE for j, w in enumerate(ws) if j == i or w not in WEG)
        return {"k": f"{fakt[0]}|{form}", "form": form, "b": fakt[0], "arten": [self.art(fakt[1])], "vor": begleiter(ws, i)}

    def gewicht(self, w):
        return 0.35 if w in self.w.haeufig or len(w) < 4 else 1.0

    def _reihe(self, a, b):
        """Gewicht der Wörter, die in beiden in derselben Reihenfolge stehen"""
        t = [[0.0] * (len(b) + 1) for _ in range(len(a) + 1)]
        for i, x in enumerate(a):
            for j, y in enumerate(b):
                g = aehnlich(x, y) * (self.gewicht(x) + self.gewicht(y)) / 2
                t[i + 1][j + 1] = max(t[i][j + 1], t[i + 1][j], t[i][j] + g if g else 0)
        return t[-1][-1]

    def verstehe(self, text, wer):
        """-> (fakt, schlüssel, wie gut) der am besten passenden Form oder None"""
        if text.strip().endswith("?") or not self.v:
            return None
        alle_ws = worte(text)
        orte = [i for i, w in enumerate(alle_ws) if w not in WEG]
        ws = [alle_ws[i] for i in orte]
        nicht = bool(re.search(rf"\b{NICHT}\b", " ".join(ws)))
        best = None
        for k, e in self.v.items():
            if not self.gilt(e, wer) or nicht != bool(re.search(rf"\b{NICHT}\b", e["form"])):
                continue
            f = e["form"].split()
            m = f.index(LUECKE)
            alle = sum(self.gewicht(w) for w in f if w != LUECKE)
            for i, w in enumerate(ws):
                if w in self.w.haeufig or w in FUELL or len(w) < 3 or w.isdigit():
                    continue
                neben = [(f[m + d], ws[i + d]) for d in (-1, 1) if 0 <= m + d < len(f) and 0 <= i + d < len(ws)]
                if neben and not any(aehnlich(a, b) for a, b in neben) or (m == 0) != (i == 0) and (m == len(f) - 1) != (i == len(ws) - 1):
                    continue
                g = self._reihe(f[:m], ws[:i]) + self._reihe(f[m + 1:], ws[i + 1:])
                p = 2 * g / (alle + sum(self.gewicht(x) for j, x in enumerate(ws) if j != i))
                a, vor = self.art(w), begleiter(alle_ws, orte[i])
                if vor == "der" != e.get("vor") or e["b"] == "hat" and e.get("vor") in ("mein", "ein") and not vor:
                    continue        # "der hund" ist ein bestimmter, "meine hunde" sind seine
                if e["b"] == "wohnt" and a != "ort":
                    continue
                if e["b"] == "macht" and not a and w not in VERB and not re.search(r"(en|ern|eln)$", w) and "" not in e["arten"]:
                    continue
                if not a and "" not in e["arten"]:
                    p *= self.FREMD
                if a and a not in e["arten"]:
                    if a in UNPASSEND.get(e["b"], "").split() or a.startswith("gefühl"):
                        continue
                    p *= 0.97
                if p >= self.AB and (best is None or p > best[2]):
                    best = ((e["b"], self._wort(w, e["b"])), k, p)
        return best

    def _wort(self, w, b):
        g = self.w.grund(w)
        if w.endswith("en") and g.endswith("er"):   # "putzen" ist nicht "putzer"
            return w
        return VERB.get(w) if b in ("mag", "mag_nicht", "macht") and w in VERB else self.w.tippfehler(w) or g

    # --- Sagen ---------------------------------------------------------------------------

    def _fach(self, x):
        """Kategorie und ob es wie ein Tun klingt: 'du gehst klettern', aber 'du spielst tennis'"""
        k, p, _ = self.w.vermute(weiblich(x))
        return (k if p == 1 else "?") + ("/tun" if re.search(r"(en|ern|eln)$", x) else "")

    def satz_aus(self, text, ort, fakt):
        """Aus 'sag lieber: du spielst gitarre' -> Lernschritt oder None, wenn der Satz mehr behauptet, als der Fakt hergibt"""
        t = text.rsplit(":", 1)[1] if ":" in text else SAG.split(text)[-1]
        t = re.sub(r"[„“\"»«]", "", t).strip(" .!,")
        b, x = fakt
        satz = None
        for n in range(1, len(teile := re.split(r"\s*,\s*", t)) + 1):     # so wenig wie möglich: bis das Wort und "du" vorkommen
            ws = re.findall(r"[\w'-]+", s := ", ".join(teile[:n]))
            if self.stelle([w.lower() for w in ws], x) is not None and re.search(r"\b(du|dir|dich|dein\w*)\b", s.lower()):
                satz = s
                break
        if not satz:
            return None
        ws = re.findall(r"[\w'-]+|,", satz)
        i = self.stelle([w.lower() for w in ws], x)
        rest = [w.lower() for j, w in enumerate(ws) if j != i and w != ","]
        verben = [w for w in rest if w in VERBEN.get(b, "").split()]
        fremd = [w for w in rest if w not in NEUTRAL and w not in verben and not GESCHLECHT.match(w)]
        if fremd or b in MUSS and not re.search(MUSS[b], satz.lower()) or b not in ("mag_nicht", "hat_nicht") and re.search(rf"\b{NICHT}\b", satz.lower()) or not verben and not re.search(r"\b(dein|dir|fan)\b", satz.lower()):
            return None
        nur = x if i and GESCHLECHT.match(ws[i - 1].lower()) or self._fach(x).startswith("?") else ""
        form = " ".join(LUECKE if j == i else GROSS.get(w.lower(), w.lower()) for j, w in enumerate(ws)).replace(" ,", ",")
        if nur:
            form = form.replace(LUECKE, ws[i][:1].upper() + ws[i][1:])
        art = self._fach(x)
        return {"k": f"{ort}|{b}|{art}|{nur}|{form}", "form": form, "ort": ort, "b": b, "art": art, "nur": nur}

    def sage(self, ort, fakt, wer):
        """-> (satz, schlüssel) nach einer gelernten Form oder None"""
        b, x = fakt
        o = [(bool(e["nur"]), self.vertrauen(e), n, k, e) for n, (k, e) in enumerate(self.s.items())
             if e["ort"] == ort and e["b"] == b and (e["nur"] == x or not e["nur"] and e["art"] == self._fach(x)) and self.gilt(e, wer)]
        if not o:
            return None
        *_, k, e = max(o, key=lambda z: z[:3])
        from .antworten import gross
        tun = re.search(rf"\b(gehst|kannst)\b.* {LUECKE}$", e["form"]) and e["art"].endswith("/tun")
        s = e["form"].replace(f"{LUECKE} Fan", f"{LUECKE}-Fan").replace(LUECKE, x if tun else gross(x))
        return s[:1].upper() + s[1:] + ".", k


def ohne_einleitung(text):
    """'nein, ich meine, ich mag kaffee' -> ('ich mag kaffee', wie deutlich 0..2)"""
    if m := EINLEITUNG.match(text):
        return text[m.end():].strip(), 2
    if m := SCHWACH.match(text):
        return text[m.end():].strip(), 1
    return text.strip(), 0
