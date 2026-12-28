"""Deuten: Was ist das für eine Nachricht (lage), und wie kam die Antwort davor an (rueckmeldung)?

Vorläufig nach Stichwörtern, wie im Stammtisch. Neu ist `sicher`: Mehrdeutiges wie "haha" zählt weniger als ein klares Danke.
"""
import re


def _r(s):
    return re.compile(s, re.I)


MUSTER = [
    ("lieb", _r(r"\b(danke\w*|dank dir|thx|merci|hab dich lieb|mag dich|liebe dich|gut gemacht|stolz auf dich|vermiss\w* dich|"
                r"bist (so |echt |voll )*(lieb|toll|super|cool|lustig|s[uü](ß|ss)))\b|❤️|😘")),
    ("spott", _r(r"\b(nervst|halt (die klappe|den mund)|bist (so )?(dumm|bl[oö]d|peinlich|l[aä]stig)|idiot\w*|lass mich in ruhe)\b")),
    ("klage", _r(r"\b(mir geht'?s? (es )?(nicht|schlecht|mies)|bin (so |voll |echt )*(traurig|fertig|m[uü]de|krank|gestresst|einsam)|"
                 r"kann nicht mehr)\b")),
    ("jubel", _r(r"\b(geschafft|bestanden|gewonnen|endlich|juhu+)\b")),
    ("frage", _r(r"\?\s*$|^(was|wie|wer|wo|wann|warum|hast|bist|kannst|magst)\b")),
]
# So klingt jemand, der sich gerade gestört fühlt. Worum es geht, sagt der Ton nicht.
ABWEHR = _r(r"\b((?<!ich )geh (da |jetzt |endlich )*weg|weg (da|von)|finger weg|h[oö]r auf|lass (das|es)( sein| liegen| stehen| in ruhe)?(?=\s*([.!]|$))|lass (die|den|das|mein\w*) .*in ruhe|gib (das|es|die|den|mir) .*(zur[uü]ck|wieder)|nicht anfassen)\b|\bweg da\b")
ZUSPRUCH = _r(r"\b(halt\w* durch|durchhalten|(du|ihr) (schaffst|packst|schafft|packt) (das|es)|weiter so|nur mut|gib nicht auf|nicht aufgeben|(am|auf dem|aufm) richtigen weg|"
              r"(sehr |echt |richtig |voll )?gut gemacht|(das )?(machst|hast) du (das )?(echt |sehr |richtig |voll )*(gut|super|toll|klasse)( gemacht)?|du machst das (echt |sehr |richtig |voll )*(gut|super|toll|klasse)|"
              r"ich glaub\w* an dich|(bin )?stolz auf dich|viel (glück|erfolg))\b")
ZWEIFEL = _r(r"\b(nicht|nie|kein\w*|kaum|ned|net)\b|\?")


def zuspruch(text):
    """Macht ihm da jemand Mut oder lobt ihn? Verneintes und Fragen zählen nicht."""
    m = ZUSPRUCH.search(text or "")
    return bool(m) and not ZWEIFEL.search(text.replace(m[0], ""))


LAGEN = [n for n, _ in MUSTER] + [""]
LACHEN = _r(r"haha|hehe|lol|😂|🤣|😅")
KNAPP = _r(r"^(ok|k|aha|mhm|egal|passt)\.?$")
AUSWEICHEN = _r(r"egal|geheim|sag ich nicht|wei(ß|ss) nicht|keine ahnung|geht dich|\?\s*$")


def lage(text):
    return next((n for n, m in MUSTER if m.search(text or "")), "")


def ton(text):
    """-1..1: Klingt ein einzelner Satz freundlich oder böse? Für Welten, in denen Reden nur nebenbei vorkommt."""
    if ABWEHR.search(text or ""):
        return -0.3
    if zuspruch(text):
        return 0.3
    return {"lieb": 0.4, "spott": -0.5}.get(lage(text), 0.0)


def rueckmeldung(text, minuten, stil=""):
    """-> (wert -1..1, sicher 0..1). text None: es kam nichts zurück."""
    if text is None:
        return -0.1, 0.5
    text = text.strip()
    wert = 0.22 if minuten < 5 else 0.1 if minuten < 60 else -0.1 if minuten > 720 else 0
    wert += 0.12 if len(text) > 70 else -0.06 if len(text) < 4 else 0
    art, sicher = lage(text), 0.7
    if LACHEN.search(text):
        wert, sicher = wert + (0.4 if stil in ("witz", "aufziehen") else 0.2), 0.5
    if art in ("lieb", "spott", "jubel"):
        wert, sicher = wert + {"lieb": 0.4, "spott": -0.7, "jubel": 0.15}[art], 1.0
    if KNAPP.match(text):
        wert -= 0.12
    return max(-1.0, min(1.0, wert)), sicher


def antwort_auf(text):
    """Beantwortet der Text eine Nachfrage? -> Antworttext oder None"""
    t = (text or "").strip()
    return None if len(t) < 3 or KNAPP.match(t) or AUSWEICHEN.search(t) or lage(t) in ("spott", "klage") else t[:200]


def gemeint(text, ich, andere=()):
    """An wen geht die Nachricht? -> "ich", "andere" oder "offen" """
    t = (text or "").lower()
    if re.search(rf"\b{re.escape(ich.lower())}\b", t):
        return "ich"
    return "andere" if any(re.search(rf"\b{re.escape(a.lower())}\b", t) for a in andere) else "offen"
