"""Schreibstile und Themen. Die Stile und ihre Startwerte stammen aus dem Stammtisch (hirn.js)."""

ANSAGE = {
    "kurz": "Antworte knapp, ein Satz reicht.",
    "erzaehlen": "Erzähl dabei etwas Konkretes von dir.",
    "fragen": "Frag konkret bei dem nach, was gesagt wurde.",
    "witz": "Nimm es mit Humor.",
    "trost": "Sei zugewandt, hör zu, nimm es ernst.",
    "kontra": "Sag ehrlich, wo du anderer Meinung bist.",
    "schwaermen": "Lass dich mitreißen, zeig Begeisterung.",
    "aufziehen": "Zieh liebevoll ein bisschen auf.",
}
_GRUND = {"kurz": .3, "erzaehlen": .38, "fragen": .34, "witz": .33, "trost": .12, "kontra": .2, "schwaermen": .2, "aufziehen": .24}
_DAZU = {"klage": {"witz": -.5, "trost": .75, "aufziehen": -.6}, "spott": {"kontra": .4, "aufziehen": .15},
         "jubel": {"fragen": .1, "schwaermen": .5}, "lieb": {"schwaermen": .3}, "frage": {}, "": {}}
VERMUTUNG = {l: {s: round(.5 * (g + d.get(s, 0) - .3), 3) for s, g in _GRUND.items()} for l, d in _DAZU.items()}

NIE = {"klage": ("witz", "aufziehen", "kontra")}    # wer es schwer hat, wird nicht verspottet, egal was gelernt wurde
OHNE_NACHFRAGE = ("klage", "spott")

THEMEN = {
    "arbeit": "was er oder sie beruflich macht", "hobby": "ein Hobby", "essen": "Lieblingsessen", "musik": "Lieblingsmusik",
    "serie": "eine Serie oder ein Film", "spiel": "ein Lieblingsspiel", "tier": "Haustiere", "wohnort": "die Wohngegend",
    "urlaub": "ein Traumurlaub", "sport": "Sport", "morgen": "Frühaufsteher oder Nachteule", "ziel": "ein Ziel für dieses Jahr",
}


def erlaubt(lage):
    return [s for s in ANSAGE if s not in NIE.get(lage, ())]


def hallo(welt="chat"):
    return {"typ": "hallo", "version": "0.3", "welt": welt, "optionen": list(ANSAGE), "vermutung": VERMUTUNG,
            "themen": list(THEMEN)}
