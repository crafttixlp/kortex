"""Antworten: aus dem, was Kortex weiß und entschieden hat, werden deutsche Sätze.

Grundsatz: Kortex behauptet nichts, was nicht stimmt. Er sagt nur, was er gehört, gelernt oder nicht verstanden hat,
und tut nicht so, als hätte er selbst etwas erlebt oder gern.
"""
import re

from .woerter import THEMA, weiblich

FRAGE = {"arbeit": ["Was machst du beruflich?", "Und was arbeitest du?"], "hobby": ["Was machst du gern in deiner Freizeit?", "Hast du ein Hobby?"],
         "essen": ["Was isst du am liebsten?", "Was ist dein Lieblingsessen?"], "musik": ["Welche Musik hörst du gern?", "Was hörst du so für Musik?"],
         "serie": ["Welche Serie oder welchen Film magst du?", "Schaust du gerade eine Serie?"], "spiel": ["Was spielst du gern?", "Hast du ein Lieblingsspiel?"],
         "tier": ["Hast du Tiere?", "Gibt es bei dir ein Haustier?"], "wohnort": ["Wo wohnst du denn?", "In welcher Gegend wohnst du?"],
         "urlaub": ["Wohin würdest du gern mal reisen?", "Hast du ein Traumreiseziel?"], "sport": ["Machst du Sport?", "Welchen Sport magst du?"],
         "morgen": ["Bist du Frühaufsteher oder Nachteule?"], "ziel": ["Hast du dir für dieses Jahr etwas vorgenommen?", "Was willst du unbedingt noch schaffen?"]}
WEITER = {"instrument": "Wie lange spielst du schon?", "musikart": "Hast du da eine Lieblingsband?", "band": "Hast du die schon mal live gesehen?",
          "tier": "Wie kam es dazu?", "essen": "Kochst du das auch selbst?", "sport": "Wie oft machst du das?", "spiel": "Spielst du allein oder mit anderen?",
          "serie": "Was gefällt dir daran?", "hobby": "Wie bist du dazu gekommen?", "beruf": "Gefällt dir das?", "ort": "Was gefällt dir dort?"}
EINE = {"instrument": "ein Instrument", "musikart": "eine Musikrichtung", "band": "eine Band", "tier": "ein Tier", "essen": "etwas zu essen", "getränk": "ein Getränk",
        "sport": "eine Sportart", "spiel": "ein Spiel", "serie": "eine Serie oder ein Film", "hobby": "ein Hobby", "beruf": "ein Beruf", "ort": "ein Ort",
        "gegenstand": "ein Gegenstand", "familie": "jemand aus der Familie"}
FRAU = {"mutter", "mama", "schwester", "tochter", "oma", "großmutter", "tante", "nichte", "cousine", "freundin", "frau", "ehefrau", "schwägerin", "enkelin", "katze", "patentante", "stieftochter", "stiefmutter", "schwiegermutter"}
VIELE = {"eltern", "geschwister", "großeltern", "schwiegereltern", "zwillinge", "kinder"}
KLEIN = {"kind", "baby", "enkelkind"}
STIL = {    # Einstieg je Stil, wenn es etwas über die Person erfahren hat
    "kurz": ["", ""], "erzaehlen": ["Danke, dass du das erzählst.", ""], "fragen": ["Interessant.", "Aha."], "witz": ["Notiert, mit extra großem Stift.", "Das kommt in mein Gedächtnis, da ist noch Platz."],
    "trost": ["Schön, dass du das erzählst.", ""], "kontra": ["Hm, gut.", "Na gut."], "schwaermen": ["Oh, schön!", "Das klingt toll!"], "aufziehen": ["Soso.", "Na sieh mal an."]}

OHNE_LEBEN = {  # Fragen nach seinem Leben, wenn er gerade nur chattet
    "geht": "Ein Gefühl wie du habe ich nicht, aber hier läuft alles. Und wie geht es dir?", "jetzt": "Gerade rede ich nur mit dir.", "vorhaben": "Ich will mehr Wörter lernen und dich besser verstehen.",
    "erlebt": "Hier im Chat erlebe ich nur unsere Gespräche.", "kann": "Ich höre zu, merke mir, was du erzählst, und frage nach Wörtern, die ich nicht kenne.",
    "kann_nicht": "Lange, verschachtelte Sätze und Ironie verstehe ich oft falsch.", "besitz": "Hier im Chat habe ich nichts bei mir.", "gelernt": "Wörter, die du mir erklärst, merke ich mir.",
    "gefahr": "Hier im Chat ist für mich nichts gefährlich.", "personen": "Was andere mir erzählen, behalte ich für mich.",
    "meinung": "Selbst gern haben kann ich so etwas nicht, ich bin ein Programm. Wie ist das bei dir?", "warum": "Den Grund weiß ich leider nicht.", "wie": "Das weiß ich leider nicht. Weißt du es?"}


def gross(w):
    return " ".join(x if x in ("von", "mit", "und", "der", "die", "das", "of", "nach", "im", "in", "bei", "am") and i else x[:1].upper() + x[1:] for i, x in enumerate(w.split()))


def dein(w, fall=""):
    """dein Hund / deine Katze. fall: "" wer, "n" wen"""
    if w in VIELE or w in FRAU:
        return f"deine {gross(w)}"
    return f"dein{'en' if fall and w not in KLEIN else ''} {gross(w)}"


def wie_gesagt(text, was, woerter):
    """'hab einen alten dackel' -> 'einen alten Dackel': so, wie die Person es gesagt hat, damit der Artikel stimmt"""
    for m in (m for mitte in (r"()", r"(\w+e[nrs]?\s+)") for m in re.finditer(rf"\b(einen|eine|ein|nen|ne|zwei|drei|vier|fünf|\d+|paar)\s+{mitte}([\w-]+)", text.lower())):
        if woerter.grund(m[3]) == woerter.grund(was):
            return f"{ {'nen': 'einen', 'ne': 'eine'}.get(m[1], m[1])} {m[2]}{gross(m[3])}"
    return None if "familie" in woerter.kategorien(was) else woerter.einen(was)


def ueber(f, text="", woerter=None):
    """Ein Fakt über die Person als Satz in Du-Form."""
    b, was = f[0], f[1]
    if b == "hat":
        so = wie_gesagt(text, was, woerter) if woerter else None
        if so:
            return f"Du hast {so}."
        return f"Du hast mir von {'deinen' if was in VIELE else 'deiner' if was in FRAU else 'deinem'} {gross(was)}{'n' if was in VIELE and was[-1] not in 'ns' else ''} erzählt." \
            if woerter and "familie" in woerter.kategorien(was) else f"Bei dir gibt es {gross(was)}."
    return {"mag": f"Du magst {gross(was)}.", "mag_nicht": f"{gross(was)} ist nichts für dich.", "macht": f"{gross(was)} gehört zu dem, was du machst.",
            "hat_nicht": "Tiere hast du keine." if was in ("tier", "haustier") else f"{gross(was)} hast du nicht.", "ist": f"Du bist {gross(was)}.", "fühlt": f"Du hast gesagt, dir geht es so: {was}.",
            "heisst": f"Du heißt {gross(was)}.", "wohnt": f"Du wohnst in {gross(was)}." if not was.startswith("bei ") else f"Du wohnst {gross(was)[0].lower() + gross(was)[1:]}.",
            "alter": f"Du bist {was} Jahre alt.", "will": f"Dein Wunsch: {gross(was)}."}.get(b, "")


def aufnehmen(f, stil, text, woerter, n):
    """Kortex zeigt, was er verstanden hat."""
    vorn = STIL.get(stil, [""])[n % 2]
    b, was = f[0], f[1]
    satz = {"heisst": f"Freut mich, {gross(was)}.", "mag": f"{gross(was)} magst du also.", "mag_nicht": f"{gross(was)} also lieber nicht.",
            "macht": f"{gross(was)} also.", "wohnt": f"{gross(was)}, das merke ich mir.", "ist": f"{gross(was)} bist du also.", "will": f"{gross(was)}, das ist ein guter Plan.",
            "alter": f"{was} Jahre, gemerkt."}.get(b)
    if b in ("hat", "hat_nicht"):
        so = wie_gesagt(text, was, woerter)
        satz = f"Du hast also {so}." if so and b == "hat" else ueber(f, text, woerter) if b == "hat_nicht" else \
            f"{dein(was)[0].upper()}{dein(was)[1:]}, das merke ich mir." if "familie" in woerter.kategorien(was) else f"{gross(was)}, das merke ich mir."
    if b in ("heisst", "alter", "hat_nicht", "mag_nicht"):
        vorn = ""
    return f"{vorn} {satz or ''}".strip()


def schlecht(fuehlt, n):
    if fuehlt:
        return [f"{fuehlt.capitalize()} zu sein ist nicht schön. Magst du erzählen, was los ist?" if not fuehlt.endswith(("weh", "schmerzen", "fieber", "schmerz")) else f"{gross(fuehlt)} ist unangenehm. Ruh dich aus, wenn du kannst.",
                f"Das tut mir leid. Seit wann bist du {fuehlt}?" if not fuehlt.endswith(("weh", "schmerzen", "fieber", "schmerz")) else "Das tut mir leid. Hoffentlich wird es bald besser."][n % 2]
    return ["Das klingt schwer. Willst du mehr davon erzählen?", "Das tut mir leid. Ich höre zu."][n % 2]


def gruss(text):
    m = re.match(r"\W*(servus|moin|hallo|hey|hi|huhu|guten (?:morgen|tag|abend)|grüß gott|griaß di|grüezi|morgen)\b", text.lower())
    return (m[1].capitalize() if " " not in m[1] else {"griaß di": "Griaß di", "grüß gott": "Grüß Gott"}.get(m[1]) or "Guten " + m[1][6:].capitalize()) if m else "Hallo"


def weiter(f, woerter):
    """Zweite Frage zum selben Thema, bevor er zum nächsten geht"""
    if f[0] in ("mag", "macht", "hat", "ist", "wohnt"):
        k = woerter.kategorien(weiblich(f[1])) or woerter.kategorien(f[1].split()[-1])
        return WEITER.get(k[0]) if k else None
    return None


def erklaere(w, woerter, gelernt):
    """'Was ist X?' -> was er darüber weiß, mit Herkunft"""
    g = woerter.grund(w)
    if g in gelernt:
        return f"{gross(g)} ist {EINE.get(gelernt[g][0], gross(gelernt[g][0]))}. Das hast du mir beigebracht."
    k, p, wie = woerter.vermute(g)
    if p >= 1:
        return f"{gross(g)} ist {EINE.get(k, 'mir bekannt')}. Mehr weiß ich darüber nicht."
    if k in EINE and p >= 0.4:
        if not wie:
            return f"{gross(g)} kenne ich nur aus Texten. Vielleicht ist es {EINE[k]}?"
        return f"{gross(g)} kenne ich nicht. Es klingt für mich wie {gross(wie)}, also vielleicht {EINE[k]}?"
    return f"{gross(g)} kenne ich nicht. Was ist das?"


__all__ = ["FRAGE", "THEMA", "aufnehmen", "erklaere", "gruss", "schlecht", "ueber", "weiter"]
