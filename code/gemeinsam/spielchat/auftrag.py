"""Auftrag: Worum bittet ihn da jemand, in dem, was er schon kann? "bau dich nach oben mit der erde" -> hinaus

Hier steht nur, was die Worte heißen. Ob er es tut, entscheidet er selbst (kortex/folgen.py).
Jede Zeile gilt für eine Fähigkeit des Körpers, nicht für einen Satz. Kennt der Körper sie nicht, gibt es die Bitte nicht.
"""
import re


def _r(s):
    return re.compile(s, re.I)


VOR = _r(r"^\W*(?:(?:bitte|oder|dann|jetzt|und|also|ok|okay|hey|na|so|los|komm(?! (?:hoch|rauf|raus|her|zu|nach|da|an))|mal|schnell|nein|ja)\b\W*)+(?=\w)")
FORM = _r(r"^(?:(?:kannst|könntest|würdest|magst|willst) du (?:bitte |mal |dich |dir )*|du (?:kannst|sollst|solltest|musst|könntest) |versuch\w*(?: mal)? )")
# Keine Bitte an ihn, jetzt etwas zu tun
KEINE = _r(r"\b(?:nicht|nich|nie|kein\w*|nix|ned|warum|wieso|wer|wann|wenn|hast|hat|habe?|ich|wir|er|gern|immer|gestern|morgen|später|nacher|nachher)\b|^\W*(?:was|wie|wo|womit|woher|welche\w*|bist|ist|war|machst|baust|gräbst|gehst)\b")
OBEN = r"(?:nach oben|hoch\w*|rauf\w*|hinauf\w*|raus\w*|hinaus\w*|heraus\w*|ans? (?:licht|oberfläche)|an die oberfläche|ins freie)"
BAU = r"(?:bau\w*|graben?|buddel\w*|kletter\w*|geh\w*|komm\w*|stapel\w*|türm\w*|raus\w*|hoch\w*)"
KISTE = r"(?:kisten?|truhen?|fass|fässer)"
#         Fähigkeit, was der Satz enthalten muss, welches Ding gemeint ist: None keines, sonst woher es kommt
ZEILEN = [
    ("hinaus", rf"^{BAU}\b.*\b{OBEN}\b|\b(?:raus|hoch|rauf)(?:bauen|graben|klettern|gehen|kommen|buddeln)\b|^(?:bau|mach)\w*\b.*\b(?:treppen?|turm|säule|leiter)\b(?!.*\b(?:hin|craft\w*)\b)", None),
    ("graben", r"^(?:grab|buddel)\w*\b.*\b(?:nach unten|runter|tiefer|hinunter)\b|^(?:grab|buddel)\w*(?: bitte| mal| dich)*$", None),
    ("truhe_fuellen", rf"^(?:leg|pack|tu|gib|räum|füll)\w*\b.*\b(?:in|an) .*{KISTE}|\bin .*{KISTE} (?:legen|packen|tun|räumen)\b", "besitz"),
    ("truhe_leeren", rf"^(?:leer|öffne|plünder|nimm|hol|schau)\w*\b.*\b{KISTE}|\b{KISTE} (?:leeren|öffnen|ausräumen|plündern)\b", None),
    ("schlafen", r"^(?:schlaf\w*|geh\w* (?:ins bett|schlafen)|leg dich (?:hin|schlafen|ins bett))\b", None),
    ("fliehen", r"^(?:flieh\w*|renn\w* weg|lauf\w* weg|versteck\w* dich|bring dich in sicherheit)\b|\bfliehen\b", None),
    ("dorf_suchen", r"\b(?:such\w*|find\w*)\b.*\bdorf\b", None),
    ("erkunden", r"^(?:erkund\w*|erforsch\w*|schau dich .*\bum|sieh dich .*\bum|geh\w* .*\b(?:erkunden|umschauen))\b", None),
    ("wegwerfen", r"^(?:wirf|schmei[sß]+)\b.*\bweg\b|\bwegwerfen\b", "besitz"),
    ("geben", r"^(?:gib|schenk|wirf|reich|bring)\w*\b.*\b(?:mir|mich|her|rüber)\b|\bmir .*\b(?:geben|schenken)\b", "besitz"),
    ("ausruesten", r"^(?:nimm|halt)\w*\b.*\bin die hand\b|^(?:zieh|leg|rüst)\w*\b.*\b(?:an|aus)\b|\b(?:anziehen|ausrüsten)\b", "besitz"),
    ("essen", r"^(?:iss|ess|friss|essen)\b|\bessen$", "essbar"),
    ("angreifen", r"^(?:greife?|schlag\w*|töte?\w*|kill\w*|bekämpf\w*|kämpf\w*|hau\w*|attackier\w*|besieg\w*|erleg\w*|jag\w*)\b|\b(?:angreifen|töten|besiegen|bekämpfen)$", "wesen"),
    ("herstellen", r"^(?:craft\w*|stell\w*|mach\w*|bau\w*|bastel\w*|schmied\w*)\b(?!.*\b(?:hin|ab|auf)\b)|\b(?:craften|herstellen|basteln|schmieden|bauen)$", "herstellbar"),
    ("platzieren", r"^(?:stell|setz|platzier|bau|leg)\w*\b.*\bhin\b|^platzier\w*\b|\b(?:hinstellen|hinsetzen|platzieren|aufstellen)$", "besitz"),
    ("abbauen", r"^(?:bau\w*\b.*\bab\b|hack\w*|fäll\w*|hol\w*|sammel\w*|sammle|besorg\w*|farm\w*|mine\b|ernte\w*|zerstör\w*)|\b(?:abbauen|fällen|holen|sammeln|besorgen|ernten)$", "block"),
    ("gehe_zu", r"^(?:geh|lauf|renn)\w*\b.*\b(?:zu[mr]?|in[s]?|an)\b", "ort"),
]
ZEILEN = [(f, _r(m), a) for f, m, a in ZEILEN]


def verstehe(text, g, ding):
    """-> (Handlung, geht es sofort?) oder None. ding: Wort -> Name im Spiel oder None"""
    t = VOR.sub("", text.strip()).strip(" ,.!?")
    t, frage = FORM.sub("", t), bool(FORM.match(t))
    if not t or "?" in text and not frage or KEINE.search(t) or len(t.split()) > 10:
        return None
    w = g.w
    for verb, muster, art in ZEILEN:
        if verb not in g.faehig or not muster.search(t):
            continue
        if art is None:
            return verb, geht(w, verb)
        name = ding(re.sub(r"\bkiste", "truhe", t if art != "besitz" else re.sub(rf"\b(?:in|an) .*{KISTE}", "", t, flags=re.I), flags=re.I))
        habe, da = w.get("inventar") or {}, [b["name"] for b in w.get("bloecke") or []]
        aus = {"besitz": habe, "essbar": habe, "herstellbar": (g.faehig.get("herstellen") or {}).get("werte") or g.bekannt.get("gegenstand") or (), "wesen": [x["art"] for x in w.get("wesen") or [] if not x.get("wer")],
               "block": da, "ort": [x for _, x in g.orte.orte]}[art]
        if art == "essbar" and not name:
            aus = [x for x in habe if geht(w, verb, x)]
            return f"{verb}:{max(aus, key=lambda x: habe[x])}" if aus else verb, bool(aus)
        if not name:
            continue
        # "Holz", "Schwert": eine Sorte davon, am liebsten eine, mit der es gerade geht
        passt = [x for x in aus if x == name or x.endswith("_" + name)]
        passt.sort(key=lambda x: (not geht(w, verb, x), x != name, -habe.get(x, 0), not x.startswith("wooden"), x))
        if art == "herstellbar" and not passt or art == "wesen" and not passt and re.search(r"\b[kc]ortex", t, re.I):
            continue
        x = passt[0] if passt else name
        return f"{verb}:{x}", bool(passt) and (verb == "geben" or geht(w, verb, x))
    return None


def geht(w, verb, arg=None):
    """Was der Körper meldet, gilt; meldet er nichts, probiert er es."""
    g = w.get("geht") or {}
    return verb not in g or arg in g[verb]
