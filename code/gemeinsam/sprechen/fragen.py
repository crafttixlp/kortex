"""Fragen an Kortex: Was will die Person wissen (absicht), und um welches Ding geht es?

Klare Fälle lesen Regeln, den Rest schätzt ein kleines Netz (fragen.json, gleicher Bau wie netz.py).
"""
import re
from pathlib import Path

from .netz import Netz

REGELN = [(a, re.compile(m, re.I)) for a, m in (
    ("ueber_mich", r"wie hei(ß|ss)\w* ich|mein(en)? namen?\b|wer (bin ich|ich bin)|(über|von) (mich|mir)\b.*(wei(ß|ss)|gemerkt|noch)|(wei(ß|ss)t|kennst|erinnerst) (du )?.*(über mich|von mir|an mich|mich noch)|wo wohn\w* ich|wie alt bin ich|was (mag|arbeite) ich"),
    ("wer", r"wie (hei(ß|ss)t|nennt man) (du|dich)|dein\w* namen?\b|wer (oder was )?bist du|\b(ein mensch|echter mensch|roboter|chatgpt|sprachmodell|ne ki|eine ki)\b"),
    ("gefahr", r"gefährlich|\bangst\b|fürchte|\baufpassen\b"),
    ("geht", r"wie geht'?s?( es)?( dir| ihnen)?( denn| so| heute| grad| gerade| jetzt)*\W*$|wie geht'?s? (es )?dir|wie fühlst du|hast du (hunger|schmerzen)|bist du (verletzt|satt|müde|hungrig)"),
    ("meinung", r"\blieblings\w+|\b(magst|liebst|hasst) du\b(?! (mir|uns|kurz|mal|bitte))|wie findest du|gefällt dir"),
    ("wie", r"\bwie (geht|macht|mach|baut|bau|krieg\w*|bekomm\w*|kocht|komm\w*|besiegt|stellt) (das|man|ma|i|ich|n|mir)\b"),
    ("erlebt", r"\b(hast|host|haben) (du|sie|scho\w*)\b.*\berlebt\b"),
    ("vorhaben", r"\b(plan|pläne\w*|vorhast|vor(ge)?habt?|vorhaben|vorgenommen|als n[aä]chstes)\b|geht'?s? (jetzt |dann )?weiter"),
    ("anderes", r"was (ist|macht|gibt) \d|\bwitz\b|\b(schere|stadt land)\b|wie sp[aä]t"),
    ("warum", r"^\W*(\w+ ){0,2}(warum|wieso|wiaso|weshalb|wozu)\b"),
    ("erlebt", r"\b(gestorben|überlebt|gestern|krepiert|draufgegangen)\b"),
    ("gelernt", r"\b(gelernt|dazugelernt|glernt|schlauer|gscheiter|beigebracht|herausgefunden)\b"),
    ("jetzt", r"\bwas (machst|tust|treibst) du( so| da| denn| grad\w*| jetzt| eigentlich| im moment)*\W*$|\bwo (bist|steckst) du\b|\bsiehst du\b|was tust\W*$"),
)]
ERZAEHL = re.compile(r"^\W*(\w+ ){0,3}(erz[aä]hl\w*|bericht\w*|verrat\w*|zeig|sag mal|beschreib\w*|erkl[aä]r\w*)\b", re.I)


class Frager:
    def __init__(self, netz=None, regeln=True):
        self.netz, self.regeln = netz, regeln

    @classmethod
    def lade(cls, pfad=None):
        p = Path(pfad or Path(__file__).with_name("fragen.json"))
        return cls(Netz.lade(p) if p.exists() else None)

    def absicht(self, text, woerter):
        """-> (absicht, sicherheit)"""
        t = text.strip()
        if self.regeln:
            for a, m in REGELN:
                if m.search(t):
                    return a, 1.0
        if not self.netz:
            return "anderes", 0.0
        p, _ = self.netz.sage(t, None, woerter)
        a = max(p, key=p.get)
        return a, p[a]
