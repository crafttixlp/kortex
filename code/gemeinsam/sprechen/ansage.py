"""Ansagen: Jemand sagt, wem etwas gehört, fragt danach, oder will, dass Kortex etwas lässt.

Hier steckt nur Satzbau: wer mit "mein" und "dein" gemeint ist und was verneint wird. Was es bedeutet, dass etwas jemandem
gehört, steht hier nicht. Das lernt das Leben im Spiel aus Folgen (kortex/besitz.py), und diese Sätze ändern daran nichts.
Im Zweifel None, dann antwortet das Gespräch wie bisher.
"""
import json
import re
from dataclasses import dataclass
from pathlib import Path

DINGE = {"gegenstand", "tier", "essen", "getränk", "instrument"}
# Was in der Wortliste des Spiels fehlt, nach Artikel. Reine Wörter, ohne Bedeutung.
ORTE = {a: set(x.split()) for a, x in {
    "die": "hütte basis base farm mine höhle werkstatt burg beute rüstung axt spitzhacke picke schaufel hacke brücke truhe kiste",
    "der": "acker garten stollen stall keller turm kram loot vorrat bogen helm tunnel baum wolf block stein diamant ofen",
    "das": "haus feld dorf gehege zimmer lager schloss grundstück gebiet zeug inventar erz eisen gold holz schwert schild portal beet pferd bett boot",
    "": "sachen vorräte steine diamanten dias dia blöcke bäume kühe schafe hühner wölfe kohle"}.items()}
AUF_S = set("jonas lukas niklas elias tobias thomas andreas matthias mathias markus julius marius hannes johannes klaus jens lars nils hans linus ines iris doris".split())
SPITZ = {"mei": "ich", "dei": "du"}
POSS = r"(?:mein|dein)(?:e[mnrs]?|s)?|mei|dei"
FUELL = r"(?:(?:doch|aber|übrigens|jetzt|echt|halt|eh|ja|nur|alles|noch|auch|wirklich|eigentlich|schon|immer|da|hier|dort|drüben|bitte|alles)\s+)*"
SEIN = r"(?:ist|is|sind|san|war|bleibt|wär|wäre)"
ZEIGT = r"(?:das|dies|des|dat|die|der|dieser?|dieses|jene[rs]?|es)"


def _r(s):
    return re.compile(s, re.I)


FREMD = _r(r"^(?:mei|dei)")
FRAGT = _r(r"\bwem\b.*\bgehör\w*|\bgehör\w*\b.*\bwem\b|\bwessen\b|\bwe[mr]\s+(?:sein\w*|ihr\w*)\s+[\w-]+\s+" + SEIN + r"\b|\bwe[mn]\s+" + SEIN + r"\b")
GEHOERT = _r(r"\bgehör(?:t|en|n|st)?\b")
# Was er lassen soll: (Art, Muster). Die Reihenfolge entscheidet.
LASSEN = [(a, _r(m)) for a, m in (
    ("ruhe", r"\blass?t? mich (?:\w+ )?in (?:ruhe|frieden)"),
    ("schlagen", r"\b(?:hör|hau|schlag|greif|töte|kämpf|schieß)e?\b.*\b(?:schlagen|hauen|anzugreifen|angreifen|mich nicht|nicht an|nicht auf mich)\b|\b(?:töte|schlag|hau)e?\b.*\b(?:nicht|kein\w*)\b|\b(?:nicht|kein\w*|aufhören)\b.*\b(?:töte\w*|schlagen|schlägst|haust|hauen)\b"),
    ("abbauen", r"\b(?:nicht|nix|nichts|kein\w*|nie|aufhören|hör\w* auf|stopp?|lass)\b.*\b(?:ab(?:zu)?bau\w*|kaputt\w*|zerstör\w*|(?:weg|zer)hacken)\b"
                r"|\b(?:bau|mach|hau|hack|zerstör|reiß)e?\b.*\b(?:nicht|nix|nichts|kein\w*)\b.*\b(?:ab|kaputt|weg|ein|zerstör\w*)\b|\bzerstöre? .*\bnicht"),
    ("nehmen", r"\b(?:finger|hände|pfoten|griffel) weg\b|\b(?:nimm|klau|stiehl|stehl|plünder|räum|fass)e?\b.*\b(?:nicht|nix|nichts|kein\w*|nie)\b"
               r"|\b(?:nicht|nichts|nix|kein\w*|nie|aufhören|hör\w* auf|stopp?|lass)\b.*\b(?:(?:raus|weg|mit)?(?:zu)?nehmen|\w*(?:klau|stehl|plünder)\w*|an(?:zu)?fassen|berühren|öffnen|auf(?:zu)?machen|ausräumen)\b"
               r"|\blass?t?\b.*\b(?:finger|hände|pfoten)\b|\blass?t?\b.*\bin (?:ruhe|frieden)\b|\blass?t?\b.*\b(?:liegen|drin|stehen|zu)\W*$"),
    ("weg", r"\b(?:geh|hau|bleib|zieh|lauf|verzieh)\b(?! (?:mit|zu)\b).*\b(?:weg|ab|raus|fern|dich)\b|\bhalt dich\b.*\b(?:fern|weg|raus)\b|^\W*(?:ab|weg|raus) mit dir\b|\bschleich di(?:ch)?\b|^\W*(?:bitte )?geh (?:\w+ )?(?:da|hier|von|aus)\b|\bverschwinde\b|^\W*(?:jetzt )?(?:weg|raus)\b(?=\W*$| (?:da|hier|von|aus|mit dir)\b)|\bkomm\b.*\bnicht\b.*\b(?:rein|nah\w*|näher)"
            r"|\b(?:geh|betritt|betrete)\b.*\bnicht\b"),
    ("das", r"\blass?t? (?:das|es|den|des)\b(?: \w+)?(?: (?:sein|bleiben))?\W*$|\bhör(?:st|t)? (?:\w+ )?(?:auf|damit)\b(?=\W*$| damit| bitte| jetzt| endlich)|\baufhören\b|\bmach das nicht\b|\b(?:das|so) (?:\w+ )?(?:darfst|sollst) du nicht\b|^\W*(?:stopp?|nicht)\W*$"),
)]
# Aufforderungen im Allgemeinen: ein Tun am Satzanfang, das verneint wird, oder "nicht ... tun" ohne jemanden, der es tut
TU = (r"(?:bau|mach|hau|hack|reiß|zerstör|nimm|klau|stiehl|räum|fass|rühr|ernte|brich|grab|spreng|fäll|kipp|schütt|füttere?|fütter|reit|leg|stell|setz|zünd|schieß|iss|friss|"
      r"trink|wirf|tritt|trampel|spring|renn|lauf|geh|komm|folg|verfolg|stör|nerv|ärger|schubs|schlag|greif|töte|öffne|schließ|benutz|verbrauch|verkauf|tausch|pflück|jag|scheuch|"
      r"drück|zieh|dreh|steh|stell|wühl|guck|schau|kletter|pack|steck|hol|tu|sei|schrei|spam|wag|trau|vergiss|verbrenn|platzier|änder|bewohn|betritt|berühr|bleib)")
SATZ = _r(rf"^\W*(?:(?:bitte|pls|hey|ey|he|du|und|also|oida|alter|kortex\w*|bot|jetzt|na|nein|stopp?)\W+)*(?:{TU}e?\b.*\b(?:nicht|nix|nichts|kein\w*|nie|niemals)\b"
          rf"|(?:nicht|nichts|nix|kein\w*|nie(?:mals)?)\b.*\b(?:an|ab|auf|aus|weg|hin|her|raus|rein|um|ein|kaputt|rum|runter|hoch|mit|zu|zer|ver|weiter|hinterher)*(?:{TU}|nehm|ess|öffn|fang|fahr|lass|brech|werf|fress|tret|klau|steh)e?n\W*(?:bitte|ok|klar)?\W*$)"
          r"|\b(?:schluss|genug) (?:mit|damit|jetzt)\b|^\W*schluss\W*$|\bes reicht\b|^\W*(?:mir )?reicht'?s\b|\bunterlass\w*\b|\bwehe\b.*\b(?:du|dir|wenn)\b|\bbleib (?:\w+ )?draußen\b|\bbleibt (?:\w+ )?(?:draußen|stehen|drin|liegen)\b"
          r"|\bwerden? (?:\w+ )?nicht \w+t\b\W*$|\bdu (?:brauchst|musst|sollst|solltest|darfst)\b.*\b(?:nicht|nichts|nix|kein\w*)\b")
DARF_NICHT = _r(r"\b(?:darfst|sollst) (?:du )?(?:\w+ )*?(?:nicht|nichts|kein\w*)\b")
ERLAUBT = _r(r"\b(?:darfst|kannst|könntest)\b(?!.*\b(?:nicht|nichts|nix|kein\w*)\b)|^\W*(?:warum|wieso|wann|wie|was|wo|hast|hab|kann|darf|soll|will|willst)\b")

# "das lass ich mir nicht nehmen", "ich hör mit dem rauchen auf": Wer von sich erzählt, bittet um nichts
VON_SICH = _r(r"\b(?:ich|wir|man|ichs|i)\b")
VERLANGT = _r(r"\bdass? du\b|\bich (?:will|mag|möchte|mein\w*|sag\w*|warne|bitte|hasse)\b.*\b(?:du|dich|dir)\b|\b(?:sonst|weil) (?:\w+ )?ich\b")
ZUSTAND = _r(r"\b(?:ist|is|sind|war|waren) (?:\w+ )?(?:kaputt|weg|ab|raus|zu|leer)\b|\bmit dem \w+ aufhören\b|\bmit (?:\w+ )?\w+ aufzuhören\b")


@dataclass
class Ansage:
    art: str                # "besitz", "wessen" oder "lassen"
    ding: str = None        # Grundform, wie man danach fragt
    wem: str = None         # "ich" (wer spricht), "du" (Kortex) oder ein Name
    satzteil: str = ""      # aus seiner Sicht: "deine Truhe", "von deiner Truhe"
    was: str = ""           # bei "lassen": was er lassen soll


class Ansagen:
    def __init__(self, woerter, ding=None):
        """ding(wort) -> wahr, wenn das Leben im Spiel ein Ding dieses Namens kennt"""
        self.w, self.im_spiel = woerter, ding
        d = json.loads(Path(__file__).with_name("woerter_spiel.json").read_text("utf-8"))["woerter"]
        self.artikel = {}
        for x in d.values():
            a, *n = x.split(",")[0].split()
            if n and a in ("der", "die", "das"):
                self.artikel[n[-1].lower()] = a
        self.artikel.update({w: a for a, ws in ORTE.items() for w in ws if a})
        self.spiel = {n.split()[-1].lower() for x in d.values() for n in x.split(",") if n.strip()} | set().union(*ORTE.values())

    def spielding(self, x):
        """Ist das Wort ein Ding des Spiels, auch gebeugt oder zusammengesetzt?"""
        return x in self.spiel or any(x.endswith(e) and x[:-len(e)] in self.spiel for e in ("n", "en", "e", "s")) or any(
            x.endswith(y) and len(x) > len(y) + 2 for y in self.spiel if len(y) > 3)

    def nenne(self, ding):
        """'die Truhe', ohne bekannten Artikel nur 'Truhe'"""
        a = self.artikel.get(ding) or {"m": "der", "w": "die", "s": "das"}.get(self.w.aus_text["art"].get(ding))
        return f"{a} {self._gross(ding)}" if a else self._gross(ding)

    def _ding(self, x):
        """-> Grundform, wenn das Wort ein Ding, Tier oder Ort ist, sonst None"""
        x = x.lower()
        if x in ("weg", "steckenpferd", "ding"):
            return None
        if x in self.spiel:
            return x
        g = self.w.grund(x)
        k = self.w.kategorien(x)
        if k:
            return g if k[0] in DINGE else None
        for e in ("n", "en", "e", "s"):
            if x.endswith(e) and x[:-len(e)] in self.spiel:
                return x[:-len(e)]
        if any(x.endswith(y) and len(x) > len(y) + 2 for y in self.spiel | {"kiste", "truhe"} if len(y) > 3):
            return x                            # Eisentruhe, Werkzeugkiste
        if (t := self.w.tippfehler(x)) and self.w.kategorien(t)[0] in DINGE:
            return t
        return x if self.im_spiel and self.im_spiel(x) else None

    def _erstes(self, worte):
        """Das Ding am Ende einer Wortgruppe ("schöne neue truhe") -> (Grundform, die Worte bis dahin) oder (None, [])"""
        for i, x in enumerate(worte[:4]):
            if d := self._ding(x):
                return d, worte[:i + 1]
            if self.w.kategorien(x) or not re.search(r"(e|en|er|es|em)$", x):       # nur Eigenschaften dürfen davor stehen
                break
        return None, []

    @staticmethod
    def _gross(x):
        return x[:1].upper() + x[1:]

    def _sicht(self, worte):
        """'meine alte truhe' -> 'deine alte Truhe'"""
        kopf = worte[0].lower()
        for a, b in (("mei", "dei"), ("dei", "mei")):
            if kopf.startswith(a):
                kopf = b + (kopf[3:] or "n")
                break
        return " ".join([kopf, *(x.lower() for x in worte[1:-1]), self._gross(worte[-1].lower())]) if len(worte) > 1 else kopf

    def _gruppe(self, t):
        """Erste Gruppe mit mein, dein oder Artikel, die ein Ding nennt -> (Ding, wem, Satzteil mit Verhältniswort)"""
        for muster in (POSS, r"d(?:ie|as|er|en|em)|diese[mnrs]?|eine?[mnr]?"):
            for m in re.finditer(rf"(?:\b(von|vom|aus|an|in|bei|auf|zu)\s+)?\b({muster})\s+((?:[\w-]+\s*)+)", t, re.I):
                d, w = self._erstes(m[3].split())
                if d:
                    return d, SPITZ.get(m[2][:3].lower()), (m[1].lower() + " " if m[1] else "") + self._sicht([m[2], *w])
        return next(((d, None, "") for x in re.findall(r"[\w-]{3,}", t) if (d := self._ding(x))), (None, None, ""))

    def deute(self, text):
        t = re.sub(r"(\w)\1{2,}", r"\1\1", text.replace("=", " ist "))
        t = " ".join(re.sub(r"[^\w\s?!,'-]", " ", t).split())
        t = re.sub(r"\b(?:nich|net|ned|nit|niht|nciht)\b", "nicht", t, flags=re.I)
        for a, b in (("g(?=hör(?:t|en|st)?\\b)", "ge"), ("jetz\\b", "jetzt"), ("ofn\\b", "ofen"), ("ma(?=\\W*$)", "mir"), ("(?:gell|gö|ne|oder)(?=\\W*$)", ""), ("verschwind\\b", "verschwinde"),
                     ("las(?= )", "lass"), ("stehn\\b", "stehen"), ("ess(?= )", "iss")):       # Mundart und Schreibweise im Spielchat
            t = re.sub(r"\b" + a, b, t, flags=re.I).strip()
        if not t or len(t.split()) > 16:
            return None
        if m := re.match(rf"^(?:(?:hey|he|ey|du|und|sag|oder|kortex) )?{SEIN}\s+(?:das|dies|die|der|des|es)\b(.*)$|^(?:hey |du )?gehör(?:t|en)\b(.*)$", t, re.I):   # "ist das deine truhe", "gehört die dir?"
            rest = m[1] or m[2] or ""
            d = self._gruppe(t)[0]
            if d and (m[2] is not None or re.search(rf"\b{POSS}\b|\bvon (?:dir|mir|euch)\b|\b(?:eur|sein|ihr)\w*\b", rest, re.I) or
                      (n := re.search(r"\bvon (?:der |dem )?([\w-]+)\W*$", rest, re.I)) and self._name(n[1])):
                return Ansage("wessen", d)
        if re.search(r"\bbesitzer\w*\b|\bwem seins\b", t, re.I) and re.search(r"\?|^\W*(?:wer|hat|wo|gibt|weiß)|\bwer\b|\bwem\b", t, re.I) and (d := self._gruppe(t)[0]):
            return Ansage("wessen", d)
        if FRAGT.search(t):
            d = self._gruppe(t)[0]
            return Ansage("wessen", d) if d or re.search(r"\b(das|die|der|es)\b", t, re.I) and GEHOERT.search(t) else None
        if a := self._lassen(t):
            return a
        return self._besitz(re.sub(r"\W*\b(?:ok|okay|klar|ja|verstanden|gut)\W*\?*\W*$", "", t)) if "?" not in re.sub(r"\b(?:ok|okay|klar|ja|verstanden|gut)\W*$", "", t) else None

    def _lassen(self, t):
        hoeflich = re.match(r"^\W*(?:kannst|könntest|würdest) du\b.*\b(?:aufhören|lassen|nicht|nichts)\b", t, re.I) and not re.search(r"\blassen mich\b|\bnicht (?:sagen|helfen)\b", t, re.I)
        if not hoeflich and re.search(r"\?", re.sub(r"\b(?:ok|okay|klar|ja|verstanden|gut)\W*$", "", t)) or not hoeflich and ERLAUBT.search(t) or VON_SICH.search(t) and not VERLANGT.search(t) or ZUSTAND.search(t):
            return None
        if re.search(r"\b(?:gar|am sack)\b", t, re.I):
            return None
        if re.search(r"\bgeh (?:\w+ )?nicht weg\b", t, re.I):
            return None
        was = next((a for a, m in LASSEN if m.search(t)), "satz" if SATZ.search(t) or DARF_NICHT.search(t) else None)
        if not was:
            return None
        d, wem, teil = self._gruppe(re.sub(r"\bhör (?:\w+ )?auf\b", "", t, flags=re.I)) if was != "ruhe" else (None, None, "")
        return Ansage("lassen", d, wem, teil, was)

    def _besitz(self, t):
        t = re.sub(r"\s*[,!]+\s*", " , ", t).strip(" ,")
        for teil in [x.strip() for x in t.split(",") if x.strip()]:
            if FREMD.match(teil) and not GEHOERT.search(teil) and re.search(r"\b(?:was|wo|wie|warum)\b", t, re.I):
                return None                     # "deine taschen, was ist drin"
            if a := self._besitz_teil(re.sub(r"^(?:(?:hey|hallo|hi|he|ey|du|ne+|nein|also|achtung|vorsicht|weil|denn|und|aber|übrigens|kortex\w*)\s+)+", "", teil, flags=re.I)):
                if a.ding or not (d := self._gruppe(t)[0]):
                    return a
                return Ansage("besitz", d, a.wem)
        return self._besitz_frei(t)

    def _besitz_frei(self, t):
        """Lockerer Satzbau: irgendwo ein Ding, und am Ende eines Teils, wessen es ist"""
        d, _, teil = self._gruppe(t)
        if not d or re.search(r"\bnicht (?:meine?s?|deine?s?|mir|dir)\b", t, re.I) and not re.search(r"\b(?:mir|meine?[rs]?)\W+nicht\b", t, re.I) or re.match(r"\W*(?:wenn|ob|falls|wer|was|wo|warum|wie|wia|wann)\b", t, re.I):
            return None
        ende = rf"(?=\s*(?:,|$)|\s+(?:und|weil|also|seit|jetzt|allein|da|hier)\b)"
        for x in t.split(" , "):
            if m := re.search(rf"\b(?:{SEIN}|also|als|bleibt)\s+(?:\w+\s+){{0,3}}?(mein|dein)(?:e[rs]?|s)?(?:\s+(?:eigene[rs]?|([\w-]+)))?{ende}", x, re.I):
                if re.search(r"\b(?:nicht|nie|so|als)\s+(?:so\s+)?(?:mein|dein)\w*(?! eigen)", m[0], re.I) and "eigen" not in m[0]:
                    continue
                if not m[2] or self._ding(m[2]) == d:
                    return Ansage("besitz", d, SPITZ[m[1][:3].lower()], teil)
            if m := re.search(rf"\bgehör(?:t|en)\s+{FUELL}(mir|dir|(?:der |dem )?[\w-]+){ende}|\b(mir|dir)\s+gehör(?:t|en)\b", x, re.I):
                n = (m[1] or m[2]).split()[-1].lower()
                if wem := {"mir": "ich", "dir": "du"}.get(n) or self._name(n):
                    return Ansage("besitz", d, wem, teil)
            if re.search(r"\bschenk\w* (?:ich )?(?:es |sie |ihn )?dir\b|\bfür dich\b.*\bbehalten\b|\bdarfst du behalten\b|\bdu (?:darfst|kannst)\b.*\bbehalten\b", t, re.I):
                return Ansage("besitz", d, "du", teil)
            if m := re.search(rf"\b{SEIN}\s+{FUELL}(?:der |dem )?([\w-]+?)(?:\s+(?:seine?[rs]?|ihre?[rs]?)|(?<=[^s])s){ende}", x, re.I):
                if re.search(r"los$", m[1] + "s") or self.w.kategorien(m[1] + "s"):
                    continue
                if (n := self._name(m[1])) and not n.endswith("e") or m and n and re.search(r"\b(?:sein|ihr)e?[rs]?\b", x, re.I):
                    if not re.match(r"ein|kein|unser|sein|ihr|eue?r|jed|all|nicht|ander|dies|gut|nix|noch|was", n):
                        return Ansage("besitz", d, n, teil)
        if (m := re.search(r"\b([\w-]+)\b.*\bis?t? (?:seine?s?|seiner|ihre?s?|ihrer)\W*$", t, re.I)) and (n := next((x for x in re.findall(r"[\w-]+", t.lower()) if x not in self.w.haeufig and self._name(x) and not self.w.kategorien(x) and re.search(rf"\b(?:hat|von) {re.escape(x)}\b", t, re.I)), None)):
            return Ansage("besitz", d, n, teil)
        return None

    def _besitz_teil(self, t):
        # "die truhe gehört mir / lisa", "mir gehört die truhe"
        if m := GEHOERT.search(t):
            if re.search(r"\b(nicht|dazu|zusammen|sich|verboten)\b", t, re.I):
                return None
            if re.match(r"\W*wer\b", t, re.I):
                return None
            d, _, teil = self._gruppe(t)
            wem = {"mir": "ich", "dir": "du"}.get((re.search(r"\b(mir|dir)\b", t, re.I) or [""])[0].lower())
            if not wem:
                x = re.match(rf"\s+{FUELL}(?:der |dem )?([\w-]+)(?:\s+(?:da|hier|allein|und nicht dir|nicht dir))?$", t[m.end():], re.I) or re.match(r"^([\w-]+)\s+$", t[:m.start()])
                wem = x and self._name(x[1])
            return Ansage("besitz", d, wem, teil) if wem and (d or re.fullmatch(rf"{ZEIGT}(?: da| hier)?", t[:m.start()].strip(), re.I)) else None
        if m := re.match(rf"^(?:{ZEIGT}\s+{FUELL}{SEIN}\s+{FUELL})?(meins|deins)$", t, re.I):
            return Ansage("besitz", None, SPITZ[m[1][:3].lower()])
        # "das ist meine (neue) truhe", "die truhe da ist meine"
        if m := re.match(rf"^(?:{ZEIGT}|hier|da|dort)\s+{FUELL}{SEIN}\s+{FUELL}({POSS})\s+([\w\s-]+)$", t, re.I):
            d, w = self._erstes(m[2].split())
            return Ansage("besitz", d, SPITZ[m[1][:3].lower()], self._sicht([m[1], *w])) if d and self._ende(m[2].split()[len(w):]) else None
        if m := re.match(rf"^(?:{ZEIGT}|alle)\s+([\w\s-]+?)\s+{SEIN}\s+{FUELL}({POSS})(?:\s+(?:da|hier|allein|ganz allein))?$", t, re.I):
            d, w = self._erstes(m[1].split())
            return Ansage("besitz", d, SPITZ[m[2][:3].lower()], self._sicht([t.split()[0], *w])) if d else None
        # "das ist lisas truhe", "das ist die truhe von lisa"
        if m := re.match(rf"^{ZEIGT}\s+{FUELL}{SEIN}\s+{FUELL}([\w-]+(?<!e)[sxz])\s+([\w-]+)$", t, re.I):
            d, n = self._ding(m[2]), self._name(m[1] if m[1].lower() in AUF_S or m[1][-1] not in "sS" else m[1][:-1])
            if d and n and not re.match(r"ein|kein|unser|sein|ihr|eue?r|jed|all", n):
                return Ansage("besitz", d, n, f"{self._gross(n)}s {self._gross(m[2].lower())}")
        if m := re.match(rf"^(?:{ZEIGT}\s+{FUELL}{SEIN}\s+{FUELL})?(?:die|der|das|den)\s+([\w\s-]+?)\s+(?:{FUELL}{SEIN}\s+)?(?:von|vom)\s+(?:der |dem )?([\w-]+)$", t, re.I):
            d, w = self._erstes(m[1].split())
            wem = {"mir": "ich", "dir": "du"}.get(m[2].lower()) or self._name(m[2])
            if d and wem:
                return Ansage("besitz", d, wem, "die " + self._gross(w[-1].lower()) if d else "")
        # nur "deine kiste", "meine truhe!!"
        if m := re.match(rf"^({POSS})\s+([\w\s-]+)$", t, re.I):
            d, w = self._erstes(m[2].split())
            if d and self._ende(m[2].split()[len(w):]):
                return Ansage("besitz", d, SPITZ[m[1][:3].lower()], self._sicht([m[1], *w]))
        return None

    @staticmethod
    def _ende(rest):
        """Danach darf nur noch Beiwerk kommen, sonst sagt der Satz etwas anderes"""
        return all(re.fullmatch(r"da|hier|dort|drüben|nicht|deine?r?|meine?r?|und|kortex|cortex|\d+|ok|klar|ja|verstanden|jetzt|haha|lol|bitte", x, re.I) for x in rest)

    def _name(self, x):
        """Ein Eigenname: kein bekanntes Wort, kein Allerweltswort"""
        x = x.lower()
        if x in self.w.haeufig or (self.w.kategorien(x) or ["band"])[0] != "band" or x in self.spiel or x == "selbst" or len(x) < 3 or FREMD.match(x) or re.match(r"(uns|euch|ihm|ihr|ihnen|allen|jedem|jemand|niemand|keinem|der|die|das|dem|den)", x):
            return None
        return x
