"""Zurufe: kurze Sätze, die nur im Gespräch Sinn haben.

"und du?" gibt seine Frage zurück, "das ist interessant" ist eine Bemerkung zu dem, was er gerade sagte, "bau dich nach oben"
will, dass er etwas tut. Hier steckt nur Satzbau und eine Liste wertender Wörter, keine Bedeutung der Tätigkeiten.
Ausgeführt wird nichts. Im Zweifel None, dann antwortet das Gespräch wie bisher.
"""
import re
from dataclasses import dataclass


def _r(s):
    return re.compile(s, re.I)


# --- Frage zurück ---------------------------------------------------------------

DU = r"(?:du|dir|dich|deine?[rsnm]?|selbst|selber|kortex\w*)"
ZURUECK = _r(rf"(?:^|[\s,.!;:]+)(?:und|aber|oder|na)?\s*(?:"
             rf"(?:wie|was|wo|wohin|womit)\s+(?:(?:ist|is|sieht|schaut|siehts|schauts|ists|isses)\s*(?:es|das|s)?\s*(?:denn )?(?:mit|bei|aus bei|aus mit)?\s*)(?:dir|dich)(?:\s+(?:so|aus|denn|selbst|selber))*"
             rf"|(?:bei|mit|von|für)\s+(?:dir|dich)(?:\s+(?:so|selbst|selber))?"
             rf"|(?:und|aber|na)\s+(?:(?:was|wie|wo|wohin)\s+)?{DU}(?:\s+(?:so|denn|selbst|selber|eigentlich|auch|bot|kortex\w*|\d+|[\w-]+))?"
             rf"|(?:du|dir)\s+(?:so|auch|selbst|selber)|(?:du|dir)(?=\s*\?)|(?:sag|erzähl) du|du zuerst|gegenfrage|gleiche frage(?: an dich)?|selbe frage(?: an dich)?)\s*[?!.]*$")
GEGEN = _r(r"\b(?:gegenfrage|(?:gleiche|selbe|dieselbe) frage|frag\w* ich (?:dich )?zurück|jetzt (?:bist )?du\b|du bist dran|erzähl du(?: mal)?|(?:was|wie) (?:ist|is|sieht es|schauts|siehts)\b.*\b(?:mit|bei) dir)\b")

# --- Bemerkung -------------------------------------------------------------------

GUT = """interessant spannend cool toll super krass lustig witzig nice geil stark lässig leiwand schön faszinierend beeindruckend hammer wahnsinn genial klasse abgefahren mega
unglaublich verrückt irre heftig großartig prima süß wow boah woah lol haha hihi gut cute epic episch""".split()
SCHLECHT = """schade langweilig blöd doof traurig schlimm mies fad öd öde schrecklich furchtbar gruselig unheimlich arg hart bitter oje ohje uff puh autsch gähn eklig igitt ärgerlich mist
gemein pech naja mager""".split()
OFFEN = """komisch seltsam merkwürdig eigenartig verwirrend kompliziert unlogisch aha achso soso oha ach echt wirklich ernsthaft hm hmm mhm tja kurios schräg sonderbar
überraschend glaubwürdig unwahrscheinlich logisch verständlich klar möglich ungewöhnlich strange weird omg krank gefährlich brutal riskant anstrengend stressig viel""".split()
WERT = {**{w: "gut" for w in GUT}, **{w: "schlecht" for w in SCHLECHT}, **{w: "offen" for w in OFFEN}}
BEIWERK = set("""das ist is ja aber echt sehr so voll total ganz schön ziemlich wirklich mega ur na nicht gerade ein bisschen bissl bisserl schon irgendwie eigentlich klingt hört sich an war wäre find finde ich da dann doch oh ah ach
wow haha lol hm also jetzt mal wieder alter oida bro mann digga des dat dies recht extrem super richtig halt wohl aha und nur auch für mich etwas was wie es eh gar hätt hätte gedacht nie dachte
sowas ne n einfach kind leute hey puh uff boah der die hammer krass sache geschichte kortex sind waren schau das's zu denn oder glaub glaube kaum kann kannst sagst du nein nee ok okay aber""".split())
STAUNT = _r(r"^\W*(?:(?:ach|oh|na|haha|wow|boah)\W+)*(?:echt|wirklich|ernsthaft|im ernst|kein scherz|ach was|ach so|achso|ach komm|nicht dein ernst|was echt|sag bloß|geh bitte|na geh|na sowas|ist ja irre|ich fass(?:s)? es nicht|"
            r"das gibts (?:doch |ja )?nicht|das gibt'?s (?:doch |ja )?nicht|kaum zu glauben|(?:das )?glaub ich (?:dir |jetzt )?nicht|(?:das )?hätt\w* ich (?:jetzt )?nicht gedacht|wer hätte das gedacht|"
            r"da schau her|na servus|nicht schlecht|gar nicht (?:mal )?so (?:schlecht|gut)|na toll|auch nicht schlecht|was du alles (?:erlebst|machst|kannst|so machst)|wie das denn)\b\W*(?:\w+\W*){0,2}$")

# --- Aufforderung ----------------------------------------------------------------

# Befehlsform -> Nennform. Regelmäßige bilden sich selbst (Stamm + en).
UNREGEL = {"gib": "geben", "nimm": "nehmen", "iss": "essen", "ess": "essen", "hilf": "helfen", "wirf": "werfen", "triff": "treffen", "stirb": "sterben", "tu": "tun", "sammel": "sammeln", "sammle": "sammeln",
           "kletter": "klettern", "fütter": "füttern", "sprich": "sprechen", "brich": "brechen", "öffne": "öffnen", "handel": "handeln", "zauber": "zaubern", "wechsel": "wechseln", "lauf": "laufen",
           "buddel": "buddeln", "teleportier": "teleportieren", "reparier": "reparieren", "sei": "sein", "lass": "lassen", "ernte": "ernten", "zünde": "zünden", "arbeite": "arbeiten",
           "reite": "reiten", "verteidig": "verteidigen", "rette": "retten", "bereite": "bereiten", "plünder": "plündern", "steuer": "steuern", "vergrab": "vergraben"}
STAEMME = """bau geh komm hol bring mach such grab hack fäll schlag kämpf töte greif folg lauf spring renn schwimm tauch flieg reit fahr stell setz leg pack räum koch back brat schmelz craft stell pflanz
gieß züchte angel fisch jag schieß wehr verteidige besorg farm mine bleib steh dreh kletter steig zieh drück klopf schließ mach schenk tausch verkauf kauf teil trink schlaf leuchte beleuchte zerstör reiß bewach pass
versteck flieh hau putz füll leer trag begleit tp erkund erforsch benutz scher melk schmeiß schmeiss beschütz bewässer schieb heb roll hüpf wart zeichne verwend probier bereit fang rüst zerleg""".split()
BEFEHL = {**{s: (s if s.endswith("e") and len(s) > 4 else s + "e") + "n" for s in STAEMME}, **{"angel": "angeln", "tp": "teleportieren", "mine": "abbauen", "töte": "töten"}, **UNREGEL, "bewässer": "bewässern", "beschütz": "beschützen", "schmeiss": "schmeißen", "zeichne": "zeichnen"}
KEIN_BEFEHL = set("hab habe bin war mag lieb hass find spiel ess iss trink seh hör brauch kenn wohn arbeite arbeit lern studier heiß les lese schau guck glaub denk weiß will kann muss darf hatte hätte wär wäre ist sind was wer wie wo wenn weil ob nur mit für von bei in auf an aus zu und oder aber auch noch nicht kein hier da dort das die der den dem ein eine mein meine dein deine wir ihr er sie es ich du man alle alles viel so ja nein ne gut danke gegen über unter durch nach vor bis seit als dass dieser diese dieses jetzt heute gestern morgen immer endlich vielleicht".split())
VORSILBE = "ab an auf aus ein her hin los mit nach rein raus rauf runter rüber um vor weg weiter zu zurück zusammen hoch fest hier her dazu entgegen vorbei wieder".split()
NENNFORM = set(BEFEHL.values()) | {"abholen", "graben", "minen", "farmen", "craften"}
VORREDE = _r(r"^(?:(?:bitte|pls|plz|hey|ey|he|hallo|hi|du|und|also|ok|okay|jetzt|dann|oida|alter|los|na|so|kortex\w*|bot|schnell|mal|achtung|gut|sag|vielleicht|am besten)\b\W*)+")
REDEN = _r(r"^\W*(?:erz[aä]hl|sag|erkl[aä]r|frag|red|sprich|schreib|antwort|h[oö]r|wart|merk|lies|nenn|beschreib|verrat|rat|zähl|sing|stell dir vor|glaub|denk|vergiss|lach|grüß)\w*\b", )
# Damit will jemand etwas hören, nicht etwas getan haben
GEREDE = _r(r"\b(?:vorstell\w*|stell dich .*vor|rezept\w*|tipps?|zusammenfassung|lagebericht|bericht|info\w*|koordinaten|antwort|bescheid|like|daumen|witz\w*|reden|hau rein|mach'?s gut|mach weiter so|schlaf (?:gut|schön)|mach ruhig|pass (?:mal )?auf|komm schon|geh bitte|pass auf dich|hol dir hilfe)\b")
# "koche heute gulasch": da fehlt nur das Ich
VON_SICH = _r(r"\b(?:gern\w*|oft|meistens|immer|manchmal|selten|jede[nrs]?|täglich|abends|morgens|wochen\w*|schule|arbeit|sport|beruflich|seit|grade?|gerade|heute|morgen|halbtags|ganztags|lehre|lieber|kaum|als|bei der|beim|um halb|bin)\b")
VERNEINT = _r(r"\b(?:nicht|nichts|nix|net|ned|nie|niemals|kein\w*|aufhören)\b|\bhör auf\b|\blass (?:das|es|mich)\b")
ICH = _r(r"\b(?:ich|i|man|wir|ichs)\b")
MODAL = _r(r"^\W*(?:kannst|könntest|kanst|kannsch|würdest|magst|willst|könnts?t)\s+(?:du\s+)?(.*?)\W*$")
SOLLST = _r(r"^\W*(?:du\s+(?:sollst|solltest|musst|müsstest|könntest)|ich (?:will|möchte|hätte gern|brauch\w*),?\s*dass? du)\s+(.*?)\W*$")
BITTE = _r(r"\b(?:mir|uns|bitte|mal|mich|pls|schnell|kurz)\b")
TAUSCH = {"dich": "mich", "dir": "mir", "mich": "dich", "mir": "dir", "uns": "euch", "du": "ich"}


# Auf diese Fragen antwortet niemand mit einer Tätigkeit
OHNE_TUN = {"tier", "musik", "serie", "wohnort", "geht"}
# Eindeutig an ihn gerichtet, auch wenn er gerade etwas gefragt hat: "bau dich nach oben", "bau den stein ab", "komm her"
AN_IHN = _r(r"\W*[\w]+ (?:(?:\w+ )?(?:dich|dir|mir|uns|mich|dein\w*|bitte)|(?:zu |an |aus |in |auf )(?:dein\w*|mir|uns)|(?:mal )?(?:den|die|das|her|mit|hierher))\b(?! (?:gern|meistens))")


# "brauchst du hilfe?", "kann ich dir helfen", "willst du was zu essen"
HILFE = _r(r"\b(?:brauchst|brauchts?|benötigst|willst|wüst|magst|möchtest|bräuchtest)\b(?: du| d| kortex\w*)?(?: \w+){0,3}? (?:hilfe|hülfe|unterstützung|beistand)\b"
           r"|\b(?:brauchst|benötigst|bräuchtest)\b(?: du)?(?: \w+){0,2}? (?:was|etwas|irgendwas|irgendetwas|essen|nahrung|futter|heilung)\b"
           r"|\b(?:willst|magst|möchtest)\b(?: du)?(?: \w+){0,2}? (?:essen|was zu (?:essen|futtern)|etwas zu (?:essen|futtern)|futter)\b(?! \w)"
           r"|\b(?:soll|kann|darf|sollen|können|könnt)\b (?:ich|i|ma|wir) (?:dir|da) (?:\w+ ){0,3}?(?:helfen|hölfn|beistehen|behilflich sein|(?:was|etwas|essen|futter)(?: \w+){0,2}? (?:bringen|geben|holen|schenken|abgeben))\b"
           r"|\bwas (?:brauchst|fehlt)\b(?: du| dir)?(?: \w+)?\W*$|\b(?:ich helf|ich kann) dir (?:gern\w* )?(?:helfen\b|wenn du)|\bfehlt dir (?:was|etwas)\b|\b(?:ohne|mit) hilfe klar\b|\bkommst du (?:\w+ )?(?:klar|zurecht)\b")
# Angebote in anderer Form: "soll ich mitkommen", "ich helf dir", "willst du meine alte rüstung haben"
ANGEBOT = _r(r"^(?!\W*(?:(?:vor|mit|zu|bei|für) )?(?:was|wo|wie|wer|warum|wann|wohin|welche\w*)\b)(?:.*\b)?(?:soll|sollen|solln) (?:ich|i|ma|wir)\b(?!.*\b(?:erzähl\w*|sagen|zeigen|fragen|aufhören|erklären|gehen|warten|schreiben|still|mich|mir|eigentlich)\b)"
             r"|\b(?:kann|darf|können|könnt|könnte) (?:ich|i|ma|wir) (?:\w+ ){0,3}?(?:für dich|dich|dir|da)\b.*\b(?:tun|machen|helfen|bringen|geben|holen|beschützen|begleiten|heilen|füttern|abnehmen|schenken|bauen)\b"
             r"|\bich (?:helf\w*|hülf) (?:dir|da|gern\w*)\b|\bich (?:kann|könnt\w*) dir\b.*\bhelfen\b|\bich (?:hätt\w*|hab\w*) .*\bfür dich\b"
             r"|\b(?:willst|wüst|magst|möchtest)(?: du)? (?:dass|das) (?:ich|i|ma|wir)\b(?!.*\b(?:gehe?|weg|aufhör\w*|still)\b)|\b(?:willst|magst|möchtest)(?: du)? .*\b(?:von mir|mein\w*)\b.*\S"
             r"|\bkommst(?: du)? (?:\w+ )?(?:klar|zurecht|weiter)\b|\bschaffst(?: du)? (?:das|des|es) (?:\w+ )?allein\w*|\bbrauchst (?:du )?(?:werkzeug|material|nachschub|verstärkung|fackeln|waffen|rüstung|unterstützung)\b")
ANGEBOT_KURZ = _r(r"\bhilfe gefällig\b|\bfehlt dir (?:was|etwas|irgend\w*)\b|\bzur hand gehen\b|\bwenn (?:du willst|du magst|wennst magst) (?:\w+ )?(?:geb|bring|helf|bau|mach|hol) ich dir\b"
                  r"|\bich (?:könnt\w*|kann) dir\b.*\b(?:machen|bauen|bringen|geben|holen)\b|\blass mich dir\b.*\bhelfen\b|\breicht dein essen\b|\bbrauchst (?:du )?a hilf\b|\bich hab .*\büber\b.*\b(?:willst|magst|brauchst)\b")
FUER_SICH = _r(r"\b(?:mir|uns) (?:\w+ ){0,3}?(?:hilfe|helfen)\b|\bhilfe von dir\b|\bbrauch(?:e|en)? (?:ich|wir)\b|\b(?:ich|wir) brauch\w*\b")
HUNGER = _r(r"\b(?:hast|host|haste)(?: du)?(?: \w+){0,2}? hunger\b|\bbist (?:du )?(?:\w+ )?hungrig\b")
# Nachhaken: "ja oder nein?"
KURZ = r"(?:ja|jo|jep|jup|j|yes)"
NEE = r"(?:nein|nien|nain|ne|nee|nö|na|n|no|nicht)"
JANEIN = _r(rf"\b{KURZ}\s*(?:oder|od|oda|/|o|or|bzw)\s*(?:a |ein )?{NEE}\b|\b{NEE}\s*(?:oder|od|/)\s*{KURZ}\b|\b(?:ist|is|war|heißt|heisst|also|soll|bedeutet) (?:das |des |jetzt |nun |dann |ein |a |heißen |heissen )*(?:{KURZ}|(?!nicht){NEE})\s*(?:jetzt|nun|dann|oder)?(?: wie| was)?\W*(?:\?|$)"
            rf"|\b(?:ein(?:fach)?|klares?|nur|sag|antworte?|kurz|eindeutiges?) (?:mal |nur |ein |klares |einfach |mit |bitte )*{KURZ}\b.*\b(?:oder|nein)\b|^\W*(?:also|und|jetzt|na)?\W*(?:was (?:jetzt|nun|denn jetzt)|(?:jetzt|nun|na|komm) (?:was|sag schon)(?:\W+(?:ja|nein))?|(?:ja|also)\W*(?:was|wie) (?:jetzt|nun))\W*$"
            r"|^\W*(?:also |ja )?oder (?:nicht|doch nicht|doch)\W*$|\bdas war keine (?:richtige |klare )?antwort\b|\b(?:klare|eindeutige|richtige) antwort\b|\bbeantworte? (?:\w+ )*frage\b|\bwar das (?:jetzt )?(?:ein|a) (?:ja|nein)\b")


def nachhaken(text):
    """Will jemand nur noch Ja oder Nein hören? "hast du hunger, ja oder nein" ist dagegen selbst eine Frage"""
    t = re.sub(r"(\w)\1+(?=\b|\W)", r"\1", text)
    kurz = re.search(rf"\b(?:ist|is|war) (?:das|des) (?:jetzt |nun )?(?:ein |a )?{KURZ}\W*$|\b{KURZ}\W+(?:oder )?{NEE}\W*$|\bis des (?:jetzt )?a {KURZ}\b", t, re.I)
    if kurz:
        return len(t.split()) < 11 and not re.search(r"\b(?:hast|brauchst|willst|bist|kannst|magst) (?:du|d)\b", t, re.I)
    return bool(JANEIN.search(t)) and len(t.split()) < 9 and not JA_FRAGE.match(t) and not HILFE.search(t)


JA_FRAGE = _r(r"^\W*(?:(?:und|aber|hey|sag mal|du|kortex\w*)\W+)*(?:bist|hast|brauchst|kannst|willst|magst|möchtest|warst|gehst|machst|spielst|weißt|kennst|siehst|darfst|musst|soll|kann|darf|ist|sind|gibt|wohnst|lebst|schläfst|kommst|hörst|baust|geht|findest|hilfst)\b")


@dataclass
class Zuruf:
    art: str                # "zurueck", "bemerkung" oder "auffordern"
    rest: str = ""          # bei "zurueck": was davor noch gesagt wurde
    wert: str = ""          # bei "bemerkung": "gut", "schlecht" oder "offen"
    soll: str = ""          # bei "auffordern": aus seiner Sicht, "mich nach oben bauen", leer wenn unsicher


class Zurufe:
    def __init__(self, woerter, ding):
        """ding(wort) -> Grundform oder None, siehe ansage.Ansagen._ding"""
        self.w, self.ding = woerter, ding

    def deute(self, text, antwortet=False, davor="", thema=None):
        """antwortet: Er hat gerade etwas gefragt, also ist "holz hacken" wohl die Antwort darauf. davor: sein letzter Satz. thema: wonach er gefragt hat"""
        t = " ".join(re.sub(r"[^\w\s?!,.'-]", " ", re.sub(r"(\w)\1{2,}", r"\1", text)).split())
        for a, b in ((r"\bu(?= (?:du|dir|dei\w*|selbst|selber|bei)\b)", "und"), (r"\b(du|dir) a(?=\W*$)", r"\1 auch"), (r"\bkanst\b", "kannst"), (r"\bgehn\b", "gehen"), (r"\b(?:ned|net)\b", "nicht"), (r"\bschad\b", "schade")):
            t = re.sub(a, b, t, flags=re.I)         # Mundart und Schreibweise im Spielchat
        if not t or len(t.split()) > 25:
            return None
        return self._zurueck(t, antwortet) or self._bemerkung(t, antwortet) or self._auffordern(t, antwortet and thema not in OHNE_TUN and not AN_IHN.match(VORREDE.sub("", t))) or (None if antwortet or "?" in davor else self._echo(t, davor))

    # --- Frage zurück ------------------------------------------------------------

    def _zurueck(self, t, antwortet):
        if m := ZURUECK.search(t):
            rest = t[:m.start()].strip(" ,.!;:")
            if re.search(r"\b(?:ich|wir|er|sie|zwischen)\s*$", rest, re.I) and not re.search(r"\bauch\b", m[0], re.I) and len(rest.split()) < 3:
                return None
            if re.match(r"\W*(?:na\b|danke|dankee|thx|moin|hallo|hi|servus|nabend|hey|gleichfalls)", t, re.I) and len(t.split()) < 6 and not re.search(r"\bund\b|geht", t, re.I):
                return None                         # "na du", "danke, du auch"
            if rest and re.fullmatch(r"\s*(?:du|dir)\s+(?:so|auch|selbst|selber)\W*", m[0], re.I):
                return None                         # "was treibst du so"
            if not m[0].strip().startswith((",", ".")) and re.match(r"\W*(?:mit|von|für|bei)\s+(?:dir|dich)", m[0], re.I) and rest:     # "ich spiel gern mit dir"
                return None
            if re.search(r"\b(?:warum|wieso|wer|wann|kannst|hast|bist|willst|magst)\b", rest, re.I) and not antwortet:
                return None
            return Zuruf("zurueck", rest)
        if antwortet and (m := re.search(r"(?:^|[,.!?]\s*)(?:deins?|deine[rs]?|selber|selbst|erst du|bei dir (?:\w+ ?){1,3})\W*$", t, re.I)):
            return Zuruf("zurueck", t[:m.start()].strip(" ,.!;:"))
        if antwortet and (m := re.search(r"(?:^|[\s,.!])unddu\W*$|\berzähl (?:mal |ma )?(?:deins?|von dir)\b|\b(?:interessiert|sag|wüsst\w*|wissen|erzähl)\b.*\b(?:du|dein\w*|dir)\b|\bbei dir\b(?: \w+)?\W*$|\b(?:hast|machst|magst|warst|bist|was|wo|wie|wohin|welche\w*) (?:\w+ ){0,3}(?:du|dir|dei|dein\w*|di)\b(?: [\w-]+){0,6}\W*$|\bdu auch\b.*", t, re.I)) \
                and not re.search(r"\bweißt du\b|\bwas du (?:willst|meinst)\b", t, re.I):
            return Zuruf("zurueck", t[:m.start()].strip(" ,.!;:"))
        if antwortet and (m := GEGEN.search(t)):
            return Zuruf("zurueck", t[:m.start()].strip(" ,.!;:"))
        # Er hat gefragt, und statt nur zu antworten, fragt sie dasselbe: "was isst du denn gern?"
        if antwortet and (m := re.search(r"(?:^|[,.!]\s*|\bund\s+)((?:was|wie|wo|wohin|welche\w*|hast|machst|magst|spielst|gehst|wohnst|isst|hörst|schaust|arbeitest|bist)\b(?:\s+\w+){0,3}?\s*\b(?:du|dir|dein\w*)\b.{0,40})$", t, re.I)):
            return Zuruf("zurueck", t[:m.start()].strip(" ,.!;:"))
        return None

    # --- Bemerkung ---------------------------------------------------------------

    def _echo(self, t, davor):
        """Ohne wertendes Wort, aber es greift auf, was er gerade erzählt hat: "haha ein stiefel", "die ganze nacht" """
        worte = re.findall(r"[\w']+", t.lower())
        if not davor or not worte or len(worte) > 8 or re.search(r"\b(?:ich|mir|mein\w*|wir|uns|bin|hab\w*|danke\w*|hallo|hi|tschüss?|ciao|servus|ja|nein|ne|nö|ok|okay)\b", t, re.I) and not re.search(r"\bich pack\b", t, re.I):
            return None
        if re.match(r"\W*(?:was|wer|wo|wann|warum|wieso|wozu|wie|hast|kannst|bist|magst|willst|wem|welche\w*)\b", t, re.I) and not re.match(r"\W*wie (?:geht|ist|is|kann|kommt) (?:denn |des |das |so)", t, re.I):
            return None
        selbe = {self.w.grund(x) for x in worte if len(x) > 3 and x not in self.w.haeufig} & {self.w.grund(x) for x in re.findall(r"\w{4,}", davor.lower())}
        lacht = re.search(r"\b(?:haha\w*|hihi\w*|lol|xd|rofl|hehe\w*|boah?|woah*|wow|uff|krass|echt|ernsthaft|typisch|im leben|wers glaubt|aww+|uii+|gähn|bumm|glaub ich nicht|ich pack|geht denn)\b|\b(?:so|was für) (?:ein\w* )?\w+$", t, re.I)
        return Zuruf("bemerkung", wert="offen") if selbe or lacht else None

    def _bemerkung(self, t, antwortet):
        if STAUNT.match(t):
            return Zuruf("bemerkung", wert="offen")
        worte = [x for x in re.findall(r"[\w']+", t.lower())]
        if not worte or len(worte) > 9 or re.match(r"\W*(?:mir|bin|ich bin|bist|du bist)\b", t, re.I):
            return None
        def wert(x):
            return WERT.get(x) or next((WERT[x[:-len(e)]] for e in ("es", "e", "er", "en", "s") if x.endswith(e) and x[:-len(e)] in WERT and len(x) > len(e) + 3), None)
        gefunden = [v for x in worte if (v := wert(x))]
        if not gefunden or any(not wert(x) and x not in BEIWERK for x in worte):
            return None
        if antwortet and len(worte) < 3 and worte[0] in ("gut", "super", "schlecht", "naja", "klar", "mies", "toll", "prima"):
            return None                             # Antwort auf "Wie geht es dir?" und Ähnliches
        if not re.search(r"\b(?:das|dies|klingt|hört sich|war|is|ist)\b", t, re.I) and len(worte) < 6 and all(x in BEIWERK and x not in WERT or x in ("gut", "klar", "logisch", "sicher", "wirklich", "hm", "hmm", "mhm", "schlecht", "möglich") for x in worte):
            return None
        fest = [v for v in gefunden if v != "offen"]
        v = fest[-1] if fest else "offen"
        if "nicht" in worte or "nie" in worte or "kaum" in worte:
            v = "offen"
        return Zuruf("bemerkung", wert=v)

    # --- Aufforderung --------------------------------------------------------------

    def _auffordern(self, t, antwortet):
        if VERNEINT.search(t):
            return None
        t = re.sub(r"\b(kann|will|könnte|würde)ste\b", r"\1st du", t, flags=re.I)
        if GEREDE.search(t):
            return None
        kern = VORREDE.sub("", t).strip(" ,.!?") or t.strip(" ,.!?")
        if REDEN.match(kern):
            return None
        if re.match(r"(?:bist|wirst|hast|hosd|hosdu|ist|sind|war|hab|was|wie|wo|wer|wann|warum|wieso|welche\w*)\b", kern, re.I):
            return None
        if re.match(r"\W*(?:ich|wir) brauch\w* (?:\w+ ){0,3}\w+\W*(?:bitte)?\W*$", t, re.I) and (re.search(r"\b(?:hilfe|deine hilfe)\b", t, re.I) or t.lower().startswith("wir") and any(self.ding(x) for x in t.split())):
            return Zuruf("auffordern")
        if m := MODAL.match(t):
            rest = m[1].strip(" ,.!?")
            letztes = rest.split()[-1].lower() if rest else ""
            if (BITTE.search(rest) or re.match(r"\W*(?:könntest|würdest)", t, re.I)) and not re.search(r"\b(?:erz[aä]hl|sag|erkl[aä]r|zeig|verrat|beschreib|schreib|helfen wir)\w*", rest, re.I) and self._nennform(letztes):
                return Zuruf("auffordern", soll=self._drehe(re.sub(r"\b(?:bitte|mal|pls|vielleicht|kurz|schnell)\b", "", rest, flags=re.I).split()))
            return None
        if m := SOLLST.match(t):
            rest = m[1].split()
            if rest and self._nennform(rest[-1].lower()):
                return Zuruf("auffordern", soll=self._drehe(rest))
            return Zuruf("auffordern") if t.lower().startswith("ich") else None
        if "?" in t or ICH.search(t.split(" weil ")[0].split(" damit ")[0]) and not re.search(r"\bich (?:will|brauch\w*|bin|hab\w*|warte)\b", t, re.I):
            return None
        worte = kern.split()
        if not worte:
            return None
        erstes = worte[0].lower().strip(",.!")
        if re.match(r"hilfe\b", kern, re.I):
            return Zuruf("auffordern")
        if len(worte) < 5 and self.ding(erstes) and not antwortet and (re.search(r"!\s*$", t) and len(worte) == 1 or re.search(r"\b(?:bitte|her damit|pls|her|schnell)\W*$", t, re.I)):
            return Zuruf("auffordern")
        nenn = BEFEHL.get(erstes) or (erstes.endswith("e") and BEFEHL.get(erstes[:-1])) or None
        if nenn:
            if antwortet or VON_SICH.search(kern) and not re.search(r"\b(?:dich|dir|mir|bitte)\b", kern, re.I):
                return None                         # "geh gern schwimmen": da fehlt nur das Ich
            return Zuruf("auffordern", soll=self._soll(nenn, worte[1:]))
        if not antwortet and 1 < len(worte) < 9 and 2 < len(erstes) < 10 and worte[0][-1] not in ",.!" and not re.match(r"(?:boah?|tja|adieu|apropos|dake|dank|hats|einmal|zweimal|sorry|puh|uff|wow|haha|oh|ach|hm|na|lol|omg|empf\w*|wünsch|warn|naja|oje|hey|moin|servus|auch|schon|voll|echt|sogar)", erstes) and erstes not in KEIN_BEFEHL and erstes not in self.w.haeufig and not self.ding(erstes) and not self.w.kategorien(erstes) and not re.search(r"(?:t|en|ig|isch|er|es)$", erstes) \
                and re.match(r"(?:die|das|den|dem|mir|mich|dich|dir|uns|dein\w*|mein\w*|ein\w*)$", worte[1], re.I) and not VON_SICH.search(kern):
            return Zuruf("auffordern")             # das Verb kennt er nicht, also sagt er es auch nicht nach
        letztes = worte[-1].lower().strip(",.!")
        if not antwortet and 1 < len(worte) < 7 and self._nennform(letztes) and not re.match(r"(?:ist|sind|war|hab\w*|bin|geh\w*|kann|will|muss|die|der|das|mein\w*|was|wie|wo|warum)$", erstes) \
                and not re.search(r"\b(?:gern\w*|mag|macht|will|kann|muss|war|ist|beim|zum|spaß)\b", kern, re.I) and (any(self.ding(x) for x in worte[:-1]) or re.search(r"\b(?:her|mit|hier|dort|hoch|runter|rauf|oben|unten|weiter)\w*\b", kern, re.I)):
            return Zuruf("auffordern", soll=self._drehe(worte))
        if not antwortet and re.match(rf"^(?:(?:zu|her zu|rüber zu) (?:mir|uns)|hierher|her(?: da| mit)?|mitkommen|weiter(?:gehen|bauen|graben|machen)?|rauf|runter|rein|raus|hoch|attacke|angriff|hilfe|follow(?: me)?|come|zurück(?: zu \w+)?|los gehts?)\b(?:\s+\w+){{0,3}}$", kern, re.I) and len(worte) < 5:
            return Zuruf("auffordern")
        return None

    def _nennform(self, x):
        if x in NENNFORM:
            return True
        for v in sorted(VORSILBE, key=len, reverse=True):
            if x.startswith(v) and (x[len(v):] in NENNFORM):
                return True
        return False

    def _soll(self, nenn, rest):
        """'bau', ['dich','nach','oben'] -> 'mich nach oben bauen'"""
        rest = [x for x in rest if x.lower().strip(",.!") not in ("mal", "bitte", "doch", "jetzt", "schnell", "sofort", "endlich", "pls", "ok", "kortex", "einfach")]
        if rest and rest[-1].lower().strip(",.!") in VORSILBE and rest[-1].lower().strip(",.!") not in ("hier", "wieder"):
            nenn = rest.pop().lower().strip(",.!") + nenn
        return self._drehe([*rest, nenn])

    def _drehe(self, worte):
        """Aus seiner Sicht, leer wenn der Satz dafür zu verschachtelt ist"""
        if len(worte) > 8 or any(re.fullmatch(r"ma|dei|mei|a|di|de|des|übern|aufn|ausn|n|is|bissl|mitn|unterm", x, re.I) for x in worte) or any(re.search(r"[,.!?;:]", x) for x in worte[:-1]) or any(x.lower() in ("und", "dass", "weil", "wenn", "damit", "oder", "ich", "sonst", "dann", "wo", "was", "bis", "es", "wird", "ist") for x in worte):
            return ""
        o = []
        for i, x in enumerate(worte[:-1]):
            k = x.lower()
            if k in ("nen", "ne", "nem", "ner"):
                o.append("ei" + k)
            elif k in TAUSCH:
                o.append(TAUSCH[k])
            elif m := re.fullmatch(r"(mein|dein)(e[mnrs]?)?", k):
                o.append(("dein" if m[1] == "mein" else "mein") + (m[2] or ""))
            elif self.ding(k) or i and i == len(worte) - 2 and re.fullmatch(r"(?:d(?:as|en|ie|em|er)|eine?[nmr]?|ne|nen|mein\w*|dein\w*|\d+|zum|zur|ins|im)", worte[i - 1], re.I):
                o.append(k[:1].upper() + k[1:])
            else:
                o.append(x)
        return " ".join([*o, worte[-1].lower().strip(",.!?")])
