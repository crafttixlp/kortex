"""Tipps lesen: macht aus einer freien Antwort einen einfachen Tipp für kortex/tipps.py. Kein Sprachmodell, nur Satzmuster und Wörterbuch.

Was es nicht sicher versteht, sagt es, statt zu raten: Ein falsch verstandener Tipp ist schlechter als keiner.
"""
import re
from difflib import get_close_matches

ZAHL = {"ein": 1, "eine": 1, "einen": 1, "einem": 1, "einer": 1, "zwei": 2, "drei": 3, "vier": 4, "fünf": 5, "sechs": 6, "sieben": 7,
        "acht": 8, "neun": 9, "zehn": 10, "elf": 11, "zwölf": 12}
# Reihenfolge zählt: Das Erste, was passt, gilt.
WEITER = re.compile(r"\b(gib (nicht|niemals|bloß nicht) auf|nicht aufgeben|hör (bloß )?nicht auf|weiter ?(so|machen|versuchen|probieren)|(versuch|probier|mach)\w*( es| das)? (\w+ )?weiter|"
                    r"(probier|versuch)\w*('s| es| das)? (\w+ )?(noch ?mal|nochmals|einfach|weiter|öfter)|bleib dran|noch ?mal (probieren|versuchen))\b")
KEIN = re.compile(r"\b(kein\w*|weder)\b")
OHNE = re.compile(r"\b(?:ohne)\b(.*)")
SPAETER = re.compile(r"\b(später|noch nicht|nicht jetzt|jetzt nicht|warte|abwarten|ein andermal|andermal|morgen|wart|nachher|nach dem)\b")
LASS = re.compile(r"\b(lass|lasse|hör (\w+ )?auf|(mach|tu)\w* (\w+ )?(nichts|nix)|vergiss|gib auf|aufhören|sein lassen|bleiben lassen|bringt (doch )?(nichts|nix)|unmöglich|sinnlos|zwecklos|"
                  r"(geht|klappt|funktioniert) (\w+ )?(nicht|nie|gar nicht|einfach nicht|niemals)|kann man (\w+ )?(nicht|nie)|kannst du (\w+ )*?(nicht|nie)|nicht möglich|"
                  r"du kannst (\w+ )*?(nicht|nie)|(mach|tu|greif|versuch|probier)\w* (das|es|ihn|sie|den|die) (\w+ )?(nicht|nie)\b)")
BRAUCHT = re.compile(r"\b(brauch\w*|fehl\w*|benötig\w*|musst (\w+ )*?(haben|dabeihaben|besorgen|holen|herstellen|bauen|craften|machen)|zuerst|erst|vorher|hol|besorg|nimm|bau|"
                     r"craft\w*|stell|mach|mit|benutz\w*|verwende|steh\w*|dabei|dabeihaben|musst (\w+ )*haben|hol\w*|besser)\b")
NAEHER = re.compile(r"\b(näher (ran|heran|hin|dran)|geh (ran|hin|näher)|zu weit weg)\b")
IN_DER_NAEHE = re.compile(r"\b(neben|bei|beim|vor|am|an|nahe|in der nähe|stell dich)\b[\w\s]*$")
VERBEN = {                      # Stämme, wie ein Mensch es sagt -> Fähigkeit des Körpers
    "angreifen": r"greif\w*|angreif\w*|töte?\w*|kämpf\w*|schlag\w*|hau|haue|hauen|bekämpf\w*|jag\w*", "abbauen": r"abbau\w*|bau\w* (\w+ )*ab|hack\w*|fäll\w*|grab\w* (\w+ )+ab|abgrab\w*",
    "herstellen": r"herstell\w*|stell\w* (\w+ )*her|craft\w*|bau\w*|bastel\w*|mach\w*", "essen": r"iss|ess\w*|futter\w*",
    "gehe_zu": r"geh|gehe|gehen|lauf\w*|such\w*|finde\w*", "schmelzen": r"schmelz\w*|schmilz", "platzieren": r"platzier\w*|hinstell\w*|stell\w* (\w+ )*hin|setz\w*|leg\w* (\w+ )*hin",
    "benutzen": r"benutz\w*|verwend\w*|öffne\w*", "ausruesten": r"anleg\w*|zieh\w* (\w+ )*an|ausrüst\w*", "angeln": r"angel|angeln|fisch\w*",
    "schlafen": r"schlaf\w*", "erkunden": r"erkund\w*|umseh\w*|schau\w* dich um", "warten": r"warte\w*", "geben": r"gib\w*|geb\w*|schenk\w*"}
OHNE_DING = "angeln", "schlafen", "erkunden", "warten"


KURZ = ((r"\bne\b", "eine"), (r"\bnen\b", "einen"), (r"\bnem\b", "einem"), (r"\bner\b", "einer"), (r"\bn\b", "ein"), (r"\b(geht|klappt|wird|bringt|versuch|probier|lass|mach|hat|gibt)'?s\b", r"\1 es"))
NETT = re.compile(r"\b(danke\w*|super|toll|cool|gut|prima|klasse|ok|okay|weiter so|perfekt|nice|haha\w*|lol|bitte|gern\w*|kein problem)\b|[👍😂❤🎉]", re.I)


def nett(text):
    """Nur Freundliches oder Knappes, das keine Erwiderung braucht?"""
    return bool(NETT.search(text)) and len(text.split()) <= 6


class Leser:
    def __init__(self, uebersetzer, namen=()):
        """namen: was es in dieser Welt an Dingen gibt, vom Einfachen zum Besonderen"""
        self.u, self.w, self.namen = uebersetzer, uebersetzer.w, list(namen)
        self.formen, self.stand = {}, None

    def _woerter(self, g):
        """Alles, was er kennt, unter allen Formen, in denen man es sagen kann -> {text: [namen]}"""
        kennt = {x for s in (*g.bekannt.values(), *g.entdeckt.values()) for x in s}
        worte = {**self.w.start["woerter"], **self.w.neu["woerter"]}
        if self.stand == (len(kennt), len(worte)):
            return self.formen
        self.stand, self.formen = (len(kennt), len(worte)), {}
        echt = dict.fromkeys([*self.namen, *sorted(kennt)])
        art = {}                                # Oberbegriffe wie Schwert: jedes, das so endet
        for n in echt:
            for i in range(1, n.count("_") + 1):
                art.setdefault("_".join(n.split("_")[i:]), []).append(n)
        for n in [*echt, *sorted(worte.keys() - echt.keys())]:
            wort = self.w.wort(n, zaehle=False)
            kern = {n, n.replace("_", " ")}
            if wort.herkunft != "fehlt":
                kern |= {wort.text, wort.mehrzahl, wort.gebeugt, wort.mehrzahl and wort.mehrzahl + "n", wort.text + "s", wort.sag(1), wort.sag(2)}
                kern |= {re.sub(r"^(ein|eine|einem|einen|einer) ", "", x) for x in kern if x}
            for x in kern:
                if x:
                    f = self.formen.setdefault(x.lower(), [])
                    f += [y for y in ([n] if n in echt or n not in art else art[n]) if y not in f]
        return self.formen

    def _dinge(self, text, g):
        """-> [(anfang, ende, [namen], menge)] der Reihe nach, das Längste zuerst, auch mit kleinen Tippfehlern"""
        formen = self._woerter(g)
        teile = [(m.group(), m.start(), m.end()) for m in re.finditer(r"[\wäöüß]+", text)]
        o, i = [], 0
        while i < len(teile):
            for n in range(min(4, len(teile) - i), 0, -1):
                s = " ".join(t for t, _, _ in teile[i:i + n])
                namen = formen.get(s)
                if not namen and n == 1:
                    namen = self._ungefaehr(s, formen)
                if namen:
                    zahl = teile[i - 1][0] if i else ""
                    o.append((teile[i][1], teile[i + n - 1][2], namen, int(zahl) if zahl.isdigit() else ZAHL.get(zahl, 1)))
                    i += n
                    break
            else:
                i += 1
        return o

    def _ungefaehr(self, s, formen):
        if len(s) < 4 or s in ZAHL:
            return None
        ende = [f for f in formen if len(s) >= 5 and f.endswith(s) and " " not in f]       # Spitzhacke: irgendeine davon
        if ende:
            return [n for f in sorted(ende, key=len) for n in formen[f]]
        nah = get_close_matches(s, [f for f in formen if abs(len(f) - len(s)) < 3], 1, 0.86) if len(s) >= 6 else ()
        return formen[nah[0]] if nah else None

    @staticmethod
    def _eins(namen, g, zu=()):
        """Mehrere Dinge heißen so: was er kennt, geht vor, sonst das Einfachste."""
        kennt = [n for n in namen if n in zu] or [n for n in namen if "hat:" + n in g.lage] or [
            n for n in namen if any(n in s for s in g.bekannt.values())] or [n for n in namen if any(n in s for s in g.entdeckt.values())]
        return (kennt or namen)[0]

    def _tun(self, text, dinge, g):
        """-> eine Handlung, die im Satz vorkommt, oder None"""
        for verb, stamm in VERBEN.items():
            m = re.search(rf"\b({stamm})\b", text)
            if not m or verb not in g.faehig and verb != "geben":
                continue
            if g.faehig.get(verb) is None and verb != "geben" or verb in OHNE_DING:
                return verb
            if dinge:
                return f"{verb}:{self._eins(dinge[0][2], g)}"
        return None

    def lies(self, text, handlung, g):
        """handlung: worüber er geschrieben hatte, oder None. -> {"handlung", "rat", "braucht"} oder None (nicht verstanden)"""
        t = " ".join(text.lower().split())
        for kurz, lang in KURZ:
            t = re.sub(kurz, lang, t)
        t = re.sub(r"\b(\w*(?:hacke|schwert|axt|schaufel)) aus (holz|stein|eisen|gold|diamant)\b", r"\2\1", t)
        t = re.sub(r"[,;]? (sonst|mit \w+) (geht|klappt|wird)( das| es)? (\w+ )?(nicht|nix|nichts)\b.*", "", t) if BRAUCHT.search(t.split(",")[0]) else t
        dinge = self._dinge(t, g)
        eigen = (handlung or "").partition(":")[2]
        andere = [d for d in dinge if eigen not in d[2]]
        if "?" in t:
            return None                         # eine Rückfrage ist kein Rat
        if WEITER.search(t) and not re.search(r"\bspäter\b", t):
            return handlung and {"handlung": handlung, "rat": "probier", "braucht": {}}
        ohne = OHNE.search(t)
        if handlung and ohne and (x := [d for d in andere if d[0] >= ohne.start()]):
            return self._braucht(handlung, x, t, g) if re.search(r"\b(nicht|nie|nix|kein\w*|unmöglich)\b", t) else None
        if ohne:                                # ohne etwas, das er nicht kennt
            return None
        if handlung and andere and re.search(r"\bkein\w* (\w+ )+(hast|dabei|hattest)\b", t):
            return self._braucht(handlung, andere, t, g)
        if KEIN.search(t):
            return None
        if SPAETER.search(t):
            return handlung and {"handlung": handlung, "rat": "spaeter", "braucht": {}}
        if handlung and re.search(r"\b(brauch\w*|fehl\w*|benötig\w*|nur mit)\b", t) and andere and not re.search(r"\bnicht\b", t):
            return self._braucht(handlung, andere, t, g)
        if LASS.search(t):
            if andere and (h := self._tun(t, andere, g)):
                return {"handlung": h, "rat": "lass", "braucht": {}}
            return handlung and not andere and {"handlung": handlung, "rat": "lass", "braucht": {}} or None
        if re.search(r"\b(nicht|nie|niemals|nichts|nix)\b", t):
            return None
        if handlung and NAEHER.search(t) and eigen:
            return {"handlung": handlung, "rat": "braucht", "braucht": {"nahe:" + eigen: 1}}
        h = self._tun(t, dinge, g)
        if h and h.partition(":")[0] == "geben":
            return {"handlung": h, "rat": "probier", "braucht": {}}
        if h and re.search(r"\b(stattdessen|lieber|statt|anstatt)\b", t):
            return {"handlung": h, "rat": "probier", "braucht": {}}
        if handlung and andere and BRAUCHT.search(t):
            return self._braucht(handlung, andere, t, g)
        return {"handlung": h, "rat": "probier", "braucht": {}} if h else None

    def _braucht(self, handlung, dinge, t, g):
        b = {}
        for a, _, namen, n in dinge:
            nahe = IN_DER_NAEHE.search(t[:a]) or re.match(r"[\wäöüß\s]{0,12}in der nähe", t[_:])
            b[("nahe:" if nahe else "hat:") + self._eins(namen, g)] = 1 if nahe else n
        return {"handlung": handlung, "rat": "braucht", "braucht": b}

    # --- Zurücksagen, was er verstanden hat ------------------------------------------

    def sage(self, tipp, stand="gehoert"):
        tun = self.u.tun(tipp["handlung"]) if not tipp["handlung"].startswith("geben") else "etwas verschenken"
        if stand == "unklar":
            return ("Danke für deine Antwort. Ich verstehe sie leider noch nicht. Einfache Tipps verstehe ich, "
                    "zum Beispiel „lass das“, „versuch es später“ oder „du brauchst zuerst eine Leiter“.")
        if stand == "geben":
            return "Ich habe verstanden, dass ich etwas verschenken soll. Wem ich etwas gebe, finde ich aber lieber selbst heraus."
        if stand == "kann_nicht":
            return f"Ich habe verstanden: {tun}. Das kann ich aber nicht ausprobieren."
        if stand == "gehoert":
            if tipp["rat"] == "lass":
                return f"Danke für den Tipp! Ich lasse es erst einmal bleiben: {tun}. Ab und zu prüfe ich, ob es doch geht."
            if tipp["rat"] == "spaeter":
                return f"Danke für den Tipp! Ich versuche es später noch einmal: {tun}."
            if tipp["rat"] == "braucht":
                return f"Danke für den Tipp! Ich probiere aus, ob es so klappt: {tun}. Dafür {self._bedarf(tipp)}."
            return f"Danke für den Tipp! Das probiere ich aus: {tun}."
        dazu = f" Dafür {self._bedarf(tipp, True)}." if tipp["rat"] == "braucht" else ""
        return {"geholfen": f"Dein Tipp hat geholfen! Es hat geklappt: {tun}.{dazu}",
                "widerlegt": f"Ich habe deinen Tipp geprüft, aber er stimmt für mich nicht: {tun}." + (
                    " Das ging doch." if tipp["rat"] == "lass" else dazu if tipp["versuche"] or tipp.get("zu") else " Das ging auch ohne.") + " Ich vergesse ihn wieder.",
                "verfallen": f"Deinen Tipp konnte ich nie richtig ausprobieren: {tun}. Ich lasse ihn jetzt los."}[stand]

    def _bedarf(self, tipp, war=False):
        nahe = [k[5:] for k in tipp["braucht"] if k.startswith("nahe:")]
        hat = [self.w.wort(k[4:]).sag(2, n) for k, n in tipp["braucht"].items() if k.startswith("hat:")]
        liste = lambda xs: xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " und " + xs[-1]        # noqa: E731
        o = []
        if hat:
            o.append(("hatte ich " if war else "besorge ich mir ") + liste(hat))
        if nahe:
            o.append(("war ich nah bei " if war else "gehe ich nah heran an ") + liste([self.w.wort(x).sag(1 if war else 2) for x in nahe]))
        return " und ".join(o)
