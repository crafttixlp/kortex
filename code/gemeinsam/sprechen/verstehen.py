"""Verstehen: eine deutsche Chat-Nachricht -> was für eine Nachricht (art), Fakten über die Person, Thema.

Vier Teile arbeiten zusammen, jeder ist einzeln abschaltbar:
- Regeln lesen den Satzbau ("ich heiße X", "mag X nicht", "X ist ein Y").
- Muster (woerter.py) vermuten, was ein unbekanntes Wort ist, und gleichen Tippfehler aus.
- Das kleine Netz (netz.py) schätzt art und thema, wo die Regeln nichts Klares finden.
- Die Prüfung wirft weg, was nicht zu Bekanntem passt. Gemessen ohne belegten Nutzen, daher aus.
"""
import re
from dataclasses import dataclass, field

from .woerter import THEMA, Woerter, weiblich

FALLS_FRAGE = {"arbeit": "ist", "hobby": "macht", "sport": "macht", "essen": "mag", "musik": "mag", "serie": "mag", "spiel": "mag",
               "tier": "hat", "wohnort": "wohnt", "urlaub": "will", "ziel": "will", "morgen": "ist"}
PASST = {   # thema -> Kategorien, die dort nicht als Antwort taugen
    "tier": {"instrument", "musikart", "band", "essen", "getränk", "sport", "spiel", "serie", "hobby", "beruf", "ort", "gegenstand"},
    "essen": {"instrument", "musikart", "band", "sport", "spiel", "serie", "beruf", "ort", "gegenstand", "hobby"},
    "arbeit": {"instrument", "musikart", "band", "essen", "getränk", "sport", "spiel", "serie", "tier", "ort"},
    "wohnort": {"instrument", "musikart", "essen", "getränk", "sport", "spiel", "serie", "tier", "beruf", "hobby"},
    "musik": {"essen", "getränk", "tier", "beruf", "ort", "sport"}, "serie": {"essen", "getränk", "instrument", "beruf", "sport"},
    "spiel": {"essen", "getränk", "instrument", "beruf", "ort", "musikart"}, "sport": {"essen", "getränk", "instrument", "ort", "musikart"},
    "hobby": {"essen", "ort"}, "urlaub": {"instrument", "musikart", "essen", "spiel", "beruf"}, "morgen": set(), "ziel": set()}

ARTEN = [(a, re.compile(m, re.I)) for a, m in (
    ("beleidigung", r"\b(idiot|depp|trottel|spast|vollpfosten|arsch\w*|d[uü]mm(er|ste)?\w* (bot|kiste|ding|maschine)|bl[oö]de\w* (bot|kiste|blech\w*|ding|maschine)|"
                    r"halt (einfach )?(dein maul|die klappe|die goschn|den mund|die fresse)|verpiss|du nervst|bist (so |echt |voll |ja |total )*(dumm|bl[oö]d|peinlich|nutzlos|nervig|l[aä]stig|sch[- ]?lecht)|"
                    r"hasse dich|lappen|schei(ß|ss)\w* bot|geht dich (einen|nen|n) (dreck|schei\w+))\b"),
    ("dank", r"^\W*(\w+ ){0,3}(danke\w*|dank|thx|thanks|merci|vergelts gott|dankesch[oö]n)\b"),
    ("abschied", r"\b(tsch(ü|ue)\w*|ciao|baba|pfiat\w*|bis (dann|sp[aä]ter|morgen|bald|dem\w*|gleich)|gute nacht|gut nacht|schlaf gut|machs? gut|mach'?s gut|auf wiedersehen|muss (jetzt )?(los|weg)|bin (dann )?(raus|weg)|"
                 r"sch[oö]ne[ns]? (abend|tag|wochenende|woche) (noch|dir|w[uü]nsch)|man (liest|h[oö]rt|sieht) sich)\b"),
    ("ausweichen", r"^\W*(egal|kp|ka|kein(e)? (ahnung|plan|idee)|wei(ß|ss?) (ich )?(grad |gerade |echt |auch |ehrlich )*(nicht|nich|ned|net)|wei(ß|ss?) ich|sag ich (dir )?(nicht|lieber)|(das )?(verrat|sag) ich|geheim\w*|mal schauen|"
                   r"schwer zu sagen|kommt drauf an|frag (mich )?(was|nicht|lieber|sp[aä]ter)|is(t)? mir (egal|wurscht|wurst|gleich)|mir (egal|wurscht)|mal so mal so|geht dich)\b"),
    ("gruss", r"^\W*na du\W*$|^\W*(erstmal )?(hallo\w*|hall[oö]\w*|hi+|hey+|hei|moin\w*|servus|gr[uü](ß|ss|e(ß|ss))\w*|gria\w+|guten (morgen|tag|abend)|na (du|kortex)|huhu|tach|jo kortex|yo|grüezi|mahlzeit|n'?abend|morgen kortex)\b"),
    ("ja", r"^\W*(ja+|jo+|jap|jup|jep|joa|klar|sicher|genau|stimmt|auf jeden( fall)?|natürlich|doch|mhm|yes|yep|freilich|logisch|absolut|eh)( (klar|sicher|eh|schon|voll|doch|genau|total|gern|stimmt|so|ungef[aä]hr|natürlich|logisch|auf jeden fall|denke|glaub|ich))*\W*$"),
    ("nein", r"^\W*(ne+|nein|n[oö]+|na|nee|nope|nicht wirklich|nicht so|gar nicht|garnicht|auf keinen fall|niemals|nie|leider nicht|leider nein|eher nicht)( (nicht|gar|garnicht|danke|du|leider|eigentlich|ned|net|wirklich|echt|lass|mal|lieber|nie|so|ganz|eher))*\W*$"),
    ("frage", r"\?\s*$|^\W*(und )?(was|wie|wer|wo|wann|warum|wieso|woher|welche\w*|hast du|bist du (?!so|echt|voll|ja|dumm)|kannst du|magst du|kennst du|wei(ß|ss)t du|glaubst du|hörst du|darf ich|soll ich)\b"),
)]
UNGLUECK = re.compile(r"\b(mies|heul\w*|weine\w*|kann nicht mehr(?! vor lachen)|kann nimmer|alles schief|gestorben|verstorben|eingeschl[aä]fert|gek[uü]ndigt|schluss gemacht|verlassen|durchgefallen|zu ?viel|schei(ß|ss)\w* tag|furchtbarer tag|am ende|katastrophe|"
                      r"liebeskummer|geht'?s (mir )?(gar |echt |heute |grad |voll )*(nicht (so )?gut|schlecht|dreckig|beschissen))\b", re.I)
GLUECK = re.compile(r"\b(geschafft|bestanden|gewonnen|endlich|juhu+|yes+|zusage|bef[oö]rdert|gehaltserh[oö]hung|juhuu*|hurra|gekriegt|hat (endlich )?geklappt|verlobt|schwanger)\b", re.I)

FUELL = set("""ich mir mich wir uns du dir kortex ein eine einen einem einer eines ne nen n nem ner der die das den dem des mein meine meinen meinem
meiner unser unsere unseren am im in an auf aus bei beim zu zum zur von vom mit fürs für und oder aber auch so sehr echt voll total richtig ziemlich
eher eigentlich meistens meist hauptsächlich vor allem vorallem allem nur noch schon immer oft manchmal gern gerne grad gerade jetzt heute heut seit
halt eben einfach mal ja ne nö na also ganz viel viele alle alles jeden jede jedes ab übrigens leider wieder bin ist sind war es was da dort hier
am liebsten wirklich natürlich irgendwie derzeit aktuell momentan zurzeit klar definitiv erstmal endlich unbedingt gleich dann sonst bisschen bissl
zwei drei vier fünf sechs sieben acht neun zehn einmal zweimal dreimal paar kleine kleiner kleines großen große alte alten alter altes neue neuen
gar überhaupt sogar trotzdem ins ans aufs puh hm boah nämlich privat hin tag woche dabei mach mache gemacht sicher hab habe spiel spiele zocke hör höre schau schaue etwas sowas irgendwelche irgendwas eins gestern morgen letzte letztes abends sonntags samstags freitags donnerstags mittwochs dienstags montags""".split())
ENDE = set("""und oder aber weil wenn dass da als bis ohne außer mit bei seit von für in im am an auf aus zum zur nach beim fürs vor hinter statt wie der die das den
sondern also denn obwohl jeden jede jedes ist sind war hat haben kann muss mag bin hab habe geht gehn ich wir leider immer nur noch schon aber gern gerne
meistens manchmal oft seitdem während wegen""".split())
VERB = {"zeichne": "zeichnen", "male": "malen", "mal": "malen", "stricke": "stricken", "strick": "stricken", "häkel": "häkeln", "häkle": "häkeln", "töpfer": "töpfern", "töpfere": "töpfern",
        "nähe": "nähen", "näh": "nähen", "lese": "lesen", "les": "lesen", "koche": "kochen", "koch": "kochen", "backe": "backen", "back": "backen", "fotografier": "fotografieren",
        "fotografiere": "fotografieren", "angle": "angeln", "angel": "angeln", "schwimme": "schwimmen", "schwimm": "schwimmen", "laufe": "laufen", "lauf": "laufen", "jogge": "joggen",
        "jogg": "joggen", "wandere": "wandern", "wander": "wandern", "tanze": "tanzen", "tanz": "tanzen", "singe": "singen", "sing": "singen", "schreibe": "schreiben", "bouldere": "bouldern",
        "klettere": "klettern", "kletter": "klettern", "reite": "reiten", "reit": "reiten", "programmiere": "programmieren", "programmier": "programmieren", "kicke": "fußball", "kick": "fußball",
        "turne": "turnen", "boxe": "boxen", "segel": "segeln", "segle": "segeln", "surfe": "surfen", "bastel": "basteln", "bastle": "basteln", "gärtner": "gärtnern", "gärtnere": "gärtnern",
        "imkere": "imkern", "puzzle": "puzzeln", "puzzel": "puzzeln", "meditiere": "meditieren", "zocke": "zocken", "rudere": "rudern", "skate": "skaten", "schnitze": "schnitzen", "schnitz": "schnitzen"}
MODAL = {"spielen", "machen", "gehen", "hören", "schauen", "essen", "trinken", "haben", "sein", "werden", "fahren", "fliegen", "reisen", "sehen", "gucken", "lernen", "zocken", "kaufen", "holen"}

NICHT = r"(nicht|nich|ned|net|nie|kein\w*|nix|nichts)"
R = {k: re.compile(m, re.I) for k, m in dict(
    heisst=r"\b(?:ich hei(?:ß|ss)e?|mein name ist|nenn mich|kannst mich|(?:ich )?bin (?:\w+ )?(?:der|die))\s+(?:auch |einfach |übrigens )?([^\W\d]{2,})",
    alter=r"\b(?:bin|werd\w*)\s+(?:\w+ ){0,3}?(\d{1,2})(?!\d)(?!\s*(?:uhr|mal|x|kilo|cm|km|tage|wochen|monate|minuten))",
    erklaert=r"^(?:also |na |nein |ja |naja )*(?:(?:der|die|das|ein|eine|ne)\s+)?(?!(?:es|ich|du|er|sie|wir|dass?|der|die|mein\w*|was|heute|hier|sport|arbeit)\s)([\w-]+(?: [\w-]+)?) (?:ist|sind|is|heißt)(?: (?:so|quasi|halt|eigentlich|auch|einfach))* (?:eine?|ne|n|so ein|so ne) (?!traum|gute|tolle|schön|super|bisschen|bissl|teil)(?:[\w]+(?:e|er|es) )?([\w-]+)",
    wohnt=r"\b(?:wohn\w*|leb\w*|zuhause|daheim|gezogen)\b.*?\b(?:in|im|bei|am|auf|an der|nach|nahe)\s+(?:der |die |dem |einer |einem |nem |ner )?(.+)",
    wohnt2=r"\b(?:in|im|aus|bei) ([\w. ]+?) (?:wohn\w*|leb\w*|daheim|zuhause)",
    kommt=r"\b(?:komm\w*|bin|sind)\b(?: \w+){0,3}? aus (?:der |dem )?(.+)",
    will=r"\b(?:will(?! (?:es|das)\b)|möcht\w*|moecht\w*|würd\w* (?:so |mal |total )*gern\w*|hätt\w* (?:so |mal |total )*gern\w*|spar\w* (?:grad |gerade )?auf|wünsch\w* mir|träum\w* von|traum (?:ist|wäre|wär)|ziel (?:ist|wäre|wär)|plan\w* (?:grad |gerade )?|wollen|hab\w* vor)\b(.*)",
    hasst=r"\b(?:hass\w*|verabscheu\w*|kein\w* (?:bock|lust) (?:mehr )?auf|allergisch (?:auf|gegen))\b\s*(.+)",
    ungern=r"(.*\b(?:mag|esse?|trinke?|schaue?|höre?|find\w*|spiele?|liebe)\b.*)\b" + NICHT + r"\b(.*)",
    schlimm=r"(.+?)\s*(?:find\w* ich|ist|sind|is|geht|gehen|gehn)\s+(?:\w+ )*?(?:schlimm|furchtbar|doof|blöd|eklig|schrecklich|überbewertet|langweilig|öde|nervig|mir (?:so |voll |echt |total )*auf die nerven|gar\s?nich|gar\s?nicht|nix für mich|nichts für mich|nicht meins)\b",
    mag2=r"(.+?)\s*(?:find\w* ich|ist|sind|is|geht|gehen|gehn)\s+(?:\w+ )*?(?:super|toll|geil|cool|klasse|mega|genial|(?:voll )?süß|immer|das beste\w*|mein (?:ding|leben)|meins|großartig|spitze|(?:mein\w* )?(?:\w+ )?(?:ding|leidenschaft|leben))\b",
    liebling=r"\blieblings?[\w-]*\s*(?:ist|sind|war|is|wäre|:)\s+(.+)",
    liebt=r"\b(?:liebe?|mag|steh\w* (?:total |voll |echt )?auf|fan von|süchtig nach|schwärme für|find\w*)\b\s*(.+)",
    gern=r"(.*)\b(gern\w*|am liebsten|total gern|leidenschaftlich)\b(.*)",
    spielt=r"\b(?:spiel\w*|zock\w*|gespielt)\b\s*(.*)",
    hoert=r"\b(?:hör\w*|schau\w*|guck\w*|seh|sehe|lauf\w* bei mir|suchte?)\b\s*(.+)",
    isst=r"\b(?:esse?|trinke?)\b\s*(.+)",
    hat=r"\b(?:hab\w*|haben|besitze?|gekauft|zugelegt)\b\s*(.+)",
    als=r"\b(?:arbeit\w* (?:\w+ )*?als|job\w* (?:\w+ )*?als|lehre (?:als|zum|zur)|ausbildung (?:als|zum|zur)|azubi (?:als|zum|zur)|mach\w* (?:\w+ )*?(?:als|zum|zur))\b\s*(.+)",
    ist=r"\b(?:bin)\b\s*(.+)",
    vorn=r"^(?:also |und |aber |ja |nein |ne )*(?!ich\b|das\b|was\b|da\b|wo\b|es\b|wie\b)(.{3,40}?)\s+(liebe?|hasse?|mag|mache?|spiele?|höre?|schaue?|gucke?|esse?|trinke?|könnte?|kann) ich\b(.*)",
    reist=r"\b(?:flieg\w*|fahr\w*|reis\w*|pack\w*|geht'?s|urlaub)\b.*?\b(?:nach|für|in die|in den|auf|an die)\s+(.+)",
    geht=r"\b(?:geh\w*|mach\w*|fahr\w*|trainier\w*|betreib\w*|übe?)\b\s*(.+)",
    sammelt=r"\bsamm(?:el|le|eln)\b\s*(.+)|(.+) samm(?:el|le|eln)\b",
).items()}
FRUEH = re.compile(r"\b(früh\w*|morgenmensch|um (halb )?(fünf|sechs|sieben|5|6|7)\b.*(auf|wach|raus)|lerche)\b", re.I)
SPAET = re.compile(r"\b(nachteule|nachtmensch|abendmensch|spät\w*|langschläf\w*|ausschlaf\w*|bis mittag|morgenmuffel|nachts (wach|aktiv|fit)|vor (10|11|12|mittag)\b)", re.I)
LEUTE = r"\b(?:mein|unser)e?[rnms]?\s+([\w-]+)(?:\s+([\w-]+))?"


@dataclass
class Verstanden:
    art: str
    fakten: list = field(default_factory=list)      # (beziehung, was) oder ("ist_ein", x, y)
    thema: str | None = None
    unbekannt: list = field(default_factory=list)   # Wörter, nach denen sich das Fragen lohnt
    vermutet: dict = field(default_factory=dict)    # was -> (kategorie, sicherheit, ähnlich wie)
    verworfen: list = field(default_factory=list)   # was die Prüfung abgelehnt hat und warum


class Versteher:
    SICHER, STUETZE = 0.35, 0.3      # ab da glaubt es dem Wortfinder; so viel muss er von einer Regel halten, damit sie daneben gilt

    def __init__(self, woerter=None, netz=None, muster=True, pruefen=False, finder=None):
        self.w, self.netz, self.pruefen, self.finder = woerter or Woerter(muster), netz, pruefen, finder

    # --- Hilfen ------------------------------------------------------------------

    def _kern(self, s, mehrere=False):
        """'einen alten Dackel, der schnarcht' -> 'dackel'. Bekanntes geht vor, sonst das erste Stück ohne Füllwörter."""
        s = re.split(r"[,.;!?()]|\s-\s", s.strip(), maxsplit=1)[0]
        ws = re.findall(r"[\w'&-]+", s.lower())
        while ws and (ws[0] in FUELL or ws[0].isdigit()):
            ws.pop(0)
        stueck = []
        for i, x in enumerate(ws):
            if x in ENDE and not (x in ("of", "von", "the") or (stueck and " ".join(ws[:i + 2]) in self.w.kat)):
                break
            stueck.append(x)
        for n in range(min(4, len(ws)), 1, -1):     # mehrteilige Namen, die es kennt
            for i in range(len(ws) - n + 1):
                if " ".join(ws[i:i + n]) in self.w.kat:
                    return " ".join(ws[i:i + n])
        stueck = [x for x in stueck if x not in FUELL] or stueck
        if not stueck:
            return None
        for x in stueck:
            if self.w.kategorien(x) and not self.w.kategorien(x)[0].startswith("gefühl"):
                return self.w.grund(x)
        richtig = next((r for x in stueck if (r := self.w.tippfehler(x))), None)
        if richtig:
            return richtig
        return " ".join(stueck[:3])

    def _kerne(self, s):
        """Aufzählungen: 'wanda und bilderbuch' -> beide, wenn auch das zweite Stück kein eigener Satz ist"""
        teile = re.split(r"\s+(?:und|oder|&)\s+|,\s*", s)
        o = [self._kern(teile[0])]
        for t in teile[1:3]:
            k = self._kern(t)
            if k and len(t.split()) <= 3 and self.w.vermute(k.split()[-1])[1] >= 0.5 and not re.search(r"\b(ich|bin|ist|hab)\b", t):
                o.append(k)
        return [k for k in o if k]

    def _kategorie(self, was):
        k = self.w.vermute(was)
        return k if k[0] or " " not in was else self.w.vermute(was.split()[-1])

    # --- Regeln --------------------------------------------------------------------

    def _regeln(self, text, frage):
        """-> Fakten aus dem Satzbau"""
        f = []

        def dazu(b, was):
            for x in [was] if isinstance(was, str) else was or []:
                if x and (b, x) not in f and len(x) > 1:
                    f.append((b, x))
        roh = re.split(r"[.;!?]+\s+|,\s+(?=ich |aber |und ich |weil |hab |bin |spiel|mein |meine |der |die |das )|\s+(?:aber|weil|sondern|obwohl|und ich)\s+|\s+und (?=hab |bin |mag |spiel|will |wohn|hör|fang |trag |mein |liebe |find|fahr|steh|guck|schau|geh |mach |kann |koch|les |arbeit|zock)", text)
        for s in (x.strip(" ,.!") for x in roh if x and x.strip()):
            self._satz(s, frage, dazu)
        return f

    def _satz(self, s, frage, dazu):
        t = s.lower()
        if m := re.match(r".*\b(?:nicht|nich|kein\w*)\b.*\bmehr\b.*?,\s*(?:sondern |aber )?(.*)", t):
            s = s[m.start(1):]                      # "nicht mehr in Köln, jetzt in Wuppertal": Nur das Neue zählt
            t = s.lower()
        m = R["erklaert"].search(t)
        if m and not re.search(r"\b(mein|meine|unser)\b", t):
            dazu_erklaert = ("ist_ein", m[1].strip(), m[2])
            if dazu_erklaert[1] not in FUELL and m[2] not in FUELL and (self._kategorie(m[2])[1] >= 0.5 or self.w.oberbegriff(m[2]) in self.w.start):
                self._erklaert.append(dazu_erklaert)
                return
        for m in re.finditer(LEUTE, t):
            g = self._wer(m)
            if g and "familie" in self.w.kategorien(g):
                dazu("hat", g)
        m = re.match(r"(?:und |also |ja |ne |nein |leider |apropos )*" + LEUTE, t)
        if m and (g := self._wer(m)) and not re.match(r"\s*(und ich|ist mein|ist das)\b", t[m.end(1):]):
            dazu("hat", g)
            return                                  # der Satz handelt von jemand anderem
        if m := R["heisst"].search(s):
            name = m[1].lower()
            if "bin" not in m[0].lower() or (m[1][0].isupper() and not self.w.kategorien(name)):
                dazu("heisst", name)
        if m := R["alter"].search(t):
            dazu("alter", m[1])
        for k in ("wohnt", "wohnt2") + (() if re.search(r"\b(wohn|leb)", t) else ("kommt",)):
            if (m := R[k].search(t)) and "urlaub" not in t:
                dazu("wohnt", self._ort(m[1]))
                return
        if frage == "morgen" or re.search(r"nachteule|morgenmensch|frühaufsteher|morgenmuffel|langschläf|nachtmensch", t):
            nein = re.search(r"\b" + NICHT + r"\b", t)
            a, b = FRUEH.search(t), SPAET.search(t)
            if a or b:
                dazu("ist", "frühaufsteher" if bool(a) and not b and not nein else "nachteule")
                return
        if m := re.search(r"\b(?:kein\w*)\s+(?:\w+e[nrs]? )?([\w-]+)", t):
            was = self._kern(m[1])
            if was and re.search(r"\bhab\w*|\bhätt|besitz", t) and self._kategorie(was)[0] not in ("gefühl_schlecht",) and was not in ("zeit", "geld", "lust", "bock", "ahnung", "plan", "kraft", "idee"):
                dazu("hat_nicht", was)
                return
            if was and re.search(r"\b(mag|esse?|trinke?|schaue?|höre?)\b", t):
                dazu("mag_nicht", was)
                return
        if "beruf" not in self._fertig and (m := R["als"].search(t)) and self._beruf(m[1], dazu, als=True):
            return
        if re.search(r"\bstudier\w*\b", t) and not re.search(r"\bstudiert\b", t):
            dazu("ist", "student")
            return
        if re.search(r"\bgeh\w* (noch )?(zur|in die) schule\b", t):
            dazu("ist", "schüler")
            return
        if m := R["vorn"].search(t.rsplit(", ", 1)[-1] if t.count(",") else t):
            if ", " in t:                           # "nur yoga, joggen hass ich": der vordere Teil steht für sich
                for k in self._kerne(t.rsplit(", ", 1)[0]) if frage in ("essen", "musik", "serie", "spiel", "sport", "hobby") else ():
                    dazu(FALLS_FRAGE[frage], k)
            schlecht = m[2].startswith("hass") or re.search(r"\b" + NICHT + r"\b|ausstehen|leiden", m[3])
            k = self._tun(m[1])
            if k and not (schlecht and m[2] in ("kann", "könnt") and "nicht wirklich" in m[3]):
                dazu("mag_nicht" if schlecht else "macht" if re.match("mach|spiel", m[2]) and not re.search("gern|liebst", m[3]) else "mag", k)
                return
        if m := re.search(r"\bkein\w* fan von (.+)", t):
            dazu("mag_nicht", self._kerne(m[1]))
            return
        for k in ("hasst", "schlimm"):
            if m := R[k].search(t):
                dazu("mag_nicht", self._kerne(m[1]))
                return
        if m := R["ungern"].search(t):
            vorn = re.split(r"\b(?:mag|esse?|trinke?|schaue?|höre?|find\w*|spiele?|liebe)\b", m[1])
            dazu("mag_nicht", next((k for x in (vorn[-1], vorn[0], m[3]) if (k := self._kern(x)) and k not in FUELL), None))
            return
        if m := re.search(r"alles außer (.+)", t):
            dazu("mag_nicht", self._kerne(m[1]))
            return
        if self._gefuehl(t, dazu):
            return
        if (m := R["reist"].search(t)) and (o := next((x for x in re.findall(r"[\w-]+", m[1]) if "ort" in self.w.kategorien(x)), None)):
            dazu("will", self.w.grund(o))
            return
        if (m := R["will"].search(t)) and not re.search(r"\bwill (ich )?nicht", t):
            dazu("will", self._wunsch(m[1]))
            return
        for k in ("liebling", "mag2"):
            if m := R[k].search(t):
                dazu("mag", self._kerne(m[1]))
                return
        if m := R["gern"].search(t):
            v = next((VERB[x] for x in re.findall(r"\w+", m[1]) if x in VERB), None)
            dazu("mag", [v] if v else self._tun(m[3]) or self._tun(m[1]))
            return
        if m := R["liebt"].search(t):
            dazu("mag", self._tun(m[1]))
            return
        if m := R["sammelt"].search(t):
            k = self._kern(m[1] or m[2])
            dazu("macht", k and k + " sammeln")
            return
        if m := R["spielt"].search(t):
            vorn = t[:m.start()]
            k = self._kern(m[1]) if self._kern(m[1] or "") else self._kern(vorn)
            dazu("mag" if frage == "spiel" else "macht", k)
            return
        if m := R["hoert"].search(t):
            dazu("mag", self._kerne(m[1]))
            return
        if m := R["isst"].search(t):
            dazu("mag", self._kern(m[1]))
            return
        if (m := R["ist"].search(t)) and self._beruf(m[1], dazu, als=False):
            return
        if v := next((VERB[x] for x in re.findall(r"\w+", t) if x in VERB and (re.search(r"\bich\b", t) or t.startswith(x))), None):
            dazu("macht", v)
            return
        if (m := R["hat"].search(t)) and not re.search(r"\b(geschafft|gewonnen|bestanden|gesehen|gegessen|geträumt|verloren)\b", t):
            for k in self._kerne(m[1]):
                if " " in k and self._kategorie(k)[0] is None:      # 'altes wohnmobil geerbt': das Ding, nicht das Drumherum
                    k = next((x for x in k.split() if self._fremd(x) and not x.endswith(("es", "er", "e"))), k)
                if self._kategorie(k)[0] in ("tier", "familie", "gegenstand", "instrument") or self._fremd(k):
                    dazu("hat", k)
            return
        if m := R["geht"].search(t):
            k = self._kern(m[1])
            if k and self._kategorie(k)[0] in ("sport", "hobby"):
                dazu("macht", k)
            return

    def _inhalt(self, t):
        return any(x not in FUELL and x not in self.w.haeufig and len(x) > 3 and not self.w.tippfehler(x)
                   or self.w.kategorien(x) and x not in FUELL for x in re.findall(r"[^\W\d]+", t.lower()))

    def _fremd(self, k):
        """Ein einzelnes Wort, das es nicht kennt und das auch kein Allerweltswort ist: ein Fall zum Nachfragen"""
        return " " not in k and len(k) > 3 and self._kategorie(k)[1] < 0.6 and k not in self.w.haeufig and not k.endswith(("t", "en"))

    def _wer(self, m):
        """Verwandte oder ein Tier hinter 'mein', auch mit Eigenschaftswort dazwischen"""
        for x in filter(None, m.groups()):
            x = self.w.tippfehler(x) or x
            if set(self.w.kategorien(x)[:1]) & {"familie", "tier"}:
                return self.w.grund(x)
            if not x.endswith(("e", "er", "en")):
                return None

    def _ort(self, s):
        s = re.split(r"[,;.!?]|\b(?:aber|und|seit|mit|bei meine\w+)\b", s)[0]
        ws = [x for x in re.findall(r"[\w.-]+", s) if x not in FUELL or x == "bei"]
        for n in (3, 2, 1):
            for i in range(len(ws) - n + 1):
                if "ort" in self.w.kat.get(" ".join(ws[i:i + n]), []):
                    return " ".join(ws[i:i + n])
        r = next((r for x in ws if (r := self.w.tippfehler(x)) and "ort" in self.w.kategorien(r)), None)
        if not r and "bei" in ws[:-1]:
            return ws[ws.index("bei") + 1]
        return r or " ".join(ws[:2]) or None

    def _wunsch(self, s):
        ws = re.findall(r"[\w'-]+", re.split(r"[,;.!?]|\b(?:aber|weil|wenn)\b", s)[0])
        for x in ws:
            if "ort" in self.w.kategorien(x):
                return self.w.grund(x)
        ws = [x for x in ws if x not in FUELL and x not in ("mal", "nach", "irgendwann", "jahr", "nächstes", "dieses", "wieder", "selber", "selbst", "januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember", "sommer", "winter")]
        if len(ws) > 1 and ws[-1] in MODAL - {"lernen"}:
            ws.pop()
        return " ".join(ws[:3]) or None

    def _tun(self, s):
        """Was jemand gern hat oder tut: Verb in Grundform, sonst das Ding"""
        ws = re.findall(r"\w+", s)
        k = self._kern(s) if s.strip() else None
        if k and self._kategorie(k)[1] >= 0.5 and not (ws and ws[0] in VERB):
            return self._kerne(s)
        v = next((VERB[x] for x in ws if x in VERB), None)
        return [v] if v else [k] if k else None

    def _gefuehl(self, t, dazu):
        if not re.search(r"\b(bin|fühl\w*|geht'?s?|hab\w*|so)\b", t) and len(t.split()) > 3:
            return False
        ws = re.findall(r"\w+", t)
        if m := re.search(r"geht'?s?\b.*?\b(gut|super|mies|schlecht|beschissen|dreckig|nicht (?:so )?gut)\b", t):
            dazu("fühlt", "schlecht" if "nicht" in m[1] else m[1])
            return True
        for i, x in enumerate(ws):
            k = self.w.kat.get(x) or self.w.kat.get(self.w.tippfehler(x) or "") or []
            if k and k[0].startswith("gefühl") and x not in ("gut", "schlecht", "super", "toll"):
                if any(re.fullmatch(NICHT, y) for y in ws[max(0, i - 2):i]):
                    return True
                dazu("fühlt", x if x in self.w.kat else self.w.tippfehler(x))
                return True
        return False

    def _beruf(self, s, dazu, als):
        s = re.split(r"[,;.!?]|\b(?:aber|und|seit|bei|beim|in|im|am|mit|von)\b", s)[0]
        for x in re.findall(r"[\w-]+", s):
            if x in FUELL:
                continue
            k, p, _ = self.w.vermute(x)
            letztes = s.split()[-1:] == [x]
            if k == "beruf" and p >= 0.5 or als and (letztes or not x.endswith("e")):
                dazu("ist", self.w.tippfehler(x) or x)
                return True
            if r := self.w.tippfehler(x):
                if "beruf" in self.w.kategorien(r):
                    dazu("ist", r)
                    return True
        return False

    def _antwort(self, text, frage):
        """Knappe Antwort auf eine Frage: Das erste Stück ist die Antwort."""
        b, t = FALLS_FRAGE[frage], text.lower()
        if m := re.match(r".*\b(?:nicht|nich|kein\w*)\b.*\bmehr\b.*?,\s*(.*)", t):
            t = m[1]
        if frage == "morgen":
            return []
        if frage == "wohnort":
            k = self._ort(re.sub(r"^\W*(in|im|bei|aus|am)\s+", "", t))
            return [(b, k)] if k else []
        if frage in ("urlaub", "ziel"):
            k = self._wunsch(t)
            return [(b, k)] if k else []
        if frage == "arbeit":
            f = []
            if self._beruf(t, lambda x, y: f.append((x, y)), als=False):
                return f
            k = self._kern(t)
            return [(b, k)] if k and len(t.split()) <= 3 else []
        if re.search(r"\bkein\w*\b", t):
            return [("hat_nicht", "tier")] if frage == "tier" else []
        return [(b, k) for k in self._kerne(t)]

    def _vorschlag(self, text, thema, p):
        """Netz und Wörter zusammen: Das Netz sagt, worum es geht, und ein bekanntes Wort dazu steht im Satz."""
        if p < 0.6 or thema not in ("sport", "hobby", "musik", "essen", "serie", "spiel", "arbeit"):
            return []
        t = text.lower()
        for x in re.findall(r"[\w-]+", t):
            if any(THEMA.get(k) == thema for k in self.w.kategorien(x)) and x not in FUELL:
                if thema == "arbeit" and not re.search(r"\b(ich|bin|jetzt)\b", t):
                    return []
                b = "mag_nicht" if re.search(r"\b" + NICHT + r"\b", t) else FALLS_FRAGE[thema]
                return [(b, self.w.grund(x))]
        return []

    def _gefunden(self, text, frage, regeln):
        """Wortfinder und Regeln zusammen -> Fakten. Er findet auch in Sätzen etwas, für die es keine Regel gibt."""
        f, war, alle = [], None, self.finder.sage(text, frage, self.w)
        for x, p in alle:
            b = max((k for k in p if k), key=p.get)
            if p[b] < self.SICHER or (b == "alter") != x.isdigit():
                war = None
                continue
            if war == b and " ".join([f[-1][1], x]) in self.w.kat or war == b == "wohnt":
                f[-1][1] += " " + x
            else:
                f.append([b, x])
            war = b
        o = []
        for b, x in f:
            x = x if " " in x else VERB.get(x) if b in ("mag", "mag_nicht", "macht") and x in VERB else self.w.tippfehler(x) or (x if b == "heisst" else self.w.grund(x))
            if (b, x) not in o and x not in FUELL:
                o.append((b, x))
        if any(b == "hat_nicht" for b, _ in o) and not re.search(rf"\b({NICHT}|ohne|weder|noch nie|fehlt)\b", text.lower()):
            o = [("hat", x) if b == "hat_nicht" else (b, x) for b, x in o if b != "hat_nicht" or re.search(r"\b(hab|habe|haben)\b", text.lower())]     # ohne Verneinung hat er es
        if m := re.fullmatch(r"\W*(?:ich )?(?:hab|habe) ((?:(?:einen|eine|ein|nen|ne|n) )?\w+(?:(?:, | und )(?:(?:einen|eine|ein|nen|ne|n) )?\w+)+)\W*", text.lower()):
            dinge = [self.w.grund(x.split()[-1]) for x in re.split(r", | und ", m[1])]          # "hab hund und katze"
            if all(set(self.w.kategorien(x)[:1]) & {"tier", "gegenstand", "familie"} for x in dinge):
                return [("hat", x) for x in dinge]
        m = re.fullmatch(r"\W*(?:ich )?(?:hab|habe) (?:auch |jetzt |noch )?(?:einen|eine|ein|nen|ne|n) (\w+)\W*", text.lower())
        if m and self._fremd(m[1]):                 # "hab nen wolpertinger": Das Wort kennt er nicht, der Satzbau ist aber eindeutig
            return [("hat", m[1])]
        for r in regeln:                            # eine Regel gilt daneben, wenn er nicht klar dagegen ist
            if any(r[1] == x or r[1] in x or x in r[1] for _, x in o):
                continue
            halt = max((p.get(r[0], 0) for x, p in alle if x in r[1] or r[1] in x and len(r[1]) > 3 or self.w.grund(x) == r[1] or VERB.get(x) == r[1]), default=0)
            if halt >= self.STUETZE:
                o.append(tuple(r))
        return o

    # --- Zusammen --------------------------------------------------------------------

    def kennt(self, text):
        """Hat ihm jemand genau diesen Satz schon beschriftet? Dann gilt das vor jeder Satzform."""
        return False

    def verstehe(self, text, frage=None):
        self._erklaert, self._fertig, t = [], (), text.strip()
        art = next((a for a, m in ARTEN if m.search(t)), None)
        pa, pt = self.netz.sage(t, frage, self.w) if self.netz else ({}, {})
        netz_art = max(pa, key=pa.get, default=None)
        if art == "ausweichen" and not frage and netz_art:
            art = netz_art
        if art is None:
            fuehlt = []
            self._gefuehl(t.lower(), lambda b, x: fuehlt.append(x))
            if UNGLUECK.search(t) or fuehlt and (self.w.kategorien(fuehlt[0]) or [""])[0] == "gefühl_schlecht":
                art = "klage"
            elif GLUECK.search(t):
                art = "freude"
            if netz_art and (art is None or pa[netz_art] > 0.9):
                # Ja, Nein, Grüße usw. bestehen aus Allerweltswörtern. Steht ein fremdes oder ein Sachwort da, ist es eine Aussage.
                if netz_art not in ("ja", "nein", "ausweichen", "gruss", "dank", "abschied") or not self._inhalt(t):
                    art = netz_art
            art = art or "aussage"
        elif netz_art and art in ("ja", "nein", "gruss", "frage", "dank", "abschied") and netz_art == "aussage" and pa["aussage"] > 0.9 and len(t.split()) > 3 and "?" not in t:
            art = "aussage"
        v = Verstanden(art)
        if art in ("aussage", "klage", "freude", "abschied", "gruss"):
            f = self._regeln(t, frage)
            if art == "aussage" and frage and not self._erklaert and all(x[0] == "hat" and "familie" in self.w.kategorien(x[1]) for x in f):
                knapp = len(re.split(r"[,.;!]", t)[0].split()) <= 3
                if (knapp or not (pt and max(pt, key=pt.get) != frage and pt.get(frage, 0) < 0.15)) and not re.match(r"\W*(mein|unser)", t.lower()):
                    f = self._antwort(t, frage) + f
            if self.finder and not self._erklaert:
                f = self._gefunden(t, frage, f)
            if art == "aussage" and pt and not f and not self._erklaert:
                f = self._vorschlag(t, max(pt, key=pt.get), max(pt.values()))
            if art in ("abschied", "gruss"):
                f = [x for x in f if x[0] in ("heisst", "alter", "wohnt")]
            orte = [x for x in f if x[0] == "wohnt"]     # man wohnt nur an einem Ort, das Letzte gilt
            v.fakten = [x for x in f if x[0] != "wohnt" or x is orte[-1]] + self._erklaert
        if self.pruefen:
            self._pruefe(v, frage)
        v.thema = self._thema(v, frage, pt) if art in ("aussage", "klage", "freude") else None
        for f in v.fakten:
            if f[0] in ("mag", "mag_nicht", "macht", "hat"):
                k, p, wie = self._kategorie(f[1])
                if p < 1:
                    v.vermutet[f[1]] = (k, p, wie)
                    v.unbekannt.append(f[1])
        return v

    def _pruefe(self, v, frage):
        """Fakten haben das letzte Wort: Was Bekanntem widerspricht, wird nicht geglaubt."""
        gut = []
        for f in v.fakten:
            k, p, wie = self._kategorie(f[1])
            grund = None
            if f[0] == "ist" and p >= 0.9 and k not in ("beruf", "familie", None) and f[1] not in ("nachteule", "frühaufsteher"):
                grund = f"{f[1]} ist kein Beruf, sondern {k}"
            elif f[0] == "hat" and frage == "tier" and p >= 0.9 and k in PASST["tier"] - {"gegenstand"}:
                grund = f"{f[1]} ist kein Tier, sondern {k}"
            elif f[0] == "wohnt" and p >= 0.9 and k in PASST["wohnort"]:
                grund = f"{f[1]} ist kein Ort, sondern {k}"
            elif f[0] in ("mag", "macht", "hat") and p == 1 and k and k.startswith("gefühl"):
                grund = f"{f[1]} ist ein Gefühl"
            elif len(f[1]) < 2 or f[0] not in ("fühlt", "alter", "heisst") and all(x in FUELL or x in self.w.haeufig and not self.w.kategorien(x) for x in f[1].split()):
                grund = "leeres Wort"
            (v.verworfen.append((f, grund)) if grund else gut.append(f))
        v.fakten = gut

    NETZ_THEMA = 0.6                # so sicher muss das Netz sein, damit es beim Thema vor dem einzelnen Wort gilt

    def _thema(self, v, frage, pt):
        if pt and v.fakten and v.fakten[0][0] != "ist_ein" and max(pt.values()) >= self.NETZ_THEMA:
            return max(pt, key=pt.get) or None
        for f in v.fakten:
            if f[0] == "ist_ein":
                return None
            if f[0] in ("mag", "mag_nicht", "macht", "hat", "hat_nicht"):
                k, p, _ = self._kategorie(f[1])
                if p >= 0.5 and k in THEMA and not (k == "ort"):
                    return THEMA[k]
            if f[0] == "wohnt":
                return "wohnort"
            if f[0] == "ist":
                if f[1] in ("nachteule", "frühaufsteher"):
                    return "morgen"
                if self._kategorie(weiblich(f[1]))[0] == "beruf":
                    return "arbeit"
            if f[0] == "will" and self._kategorie(f[1])[0] == "ort":
                return "urlaub"
        if pt:
            b = max(pt, key=pt.get)
            return b or None
        return frage if frage and v.fakten else None
