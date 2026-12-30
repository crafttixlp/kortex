"""Was Kortex erlebt, was der Lehrer dazu sagt, und ein Zuhörer, der Deutsch kann.

Die fünf Lagen und Dinge gibt es so auf dem Server. Wie oft nebenbei Hunger ist oder ein Feind da steht, kommt aus
gemeinsam/ergebnisse/2026-12-30-serverprofil-einstellen.json. Es sind nachgestellte Erlebnisse, keine aus einem echten Tagebuch."""
import json
import random
from pathlib import Path

HIER = Path(__file__).resolve().parent
PAARE = {"angriff": ["zombie", "skelett", "creeper", "spinne", "ertrunkener", "enderman", "hexe"],
         "tod": ["zombie", "skelett", "creeper", "spinne", "ertrunkener", "lava", "sturz", "ertrinken"],
         "hunger": ["brot", "fleisch", "apfel", "nichts"],
         "fund": ["diamant", "eisen", "kohle", "gold", "baum", "hoehle", "dorf", "truhe", "wasser", "lava"],
         "brauche": ["holz", "stein", "eisen", "essen", "spitzhacke", "fackel", "bett", "schwert", "kohle"]}
NIE = [("angriff", "spinne"), ("tod", "creeper"), ("hunger", "apfel"), ("fund", "kohle"), ("fund", "lava"), ("brauche", "eisen")]
# In diesen Verbindungen hört er nie einen Satz. "apfel" hört er damit gar nie: Für dieses Ding kann er kein Wort kennen.
LAGEN = list(PAARE)
DINGE = sorted({d for v in PAARE.values() for d in v})
UMGEBUNG = ["nacht", "regen", "kuh", "schaf", "spieler", "blume", "werkbank", "schmerz"]
NEBENBEI = {"hunger": 0.36, "angriff": 0.21}
WORT = {"hoehle": "höhle", "ertrinken": "wasser", "nichts": "nichts"}


class Welt:
    """Für jede Saat heißen die Zeichen anders, damit nirgends ein deutsches Wort durchrutscht."""
    def __init__(self, saat, gegenstand=4):
        self.zufall, self.neben = random.Random(saat), gegenstand
        z = LAGEN + DINGE + UMGEBUNG
        nummern = random.Random(saat + 1).sample(range(1000, 10000), len(z))
        self.zeichen = dict(zip(z, nummern))
        self.lagen, self.dinge = [self.zeichen[x] for x in LAGEN], [self.zeichen[x] for x in DINGE]
        self.name = {v: k for k, v in self.zeichen.items()}

    def erlebt(self, lage, ding):
        """Was er gerade wahrnimmt: worum es geht und was sonst noch da ist, ohne Kennzeichnung, was davon wichtig ist."""
        e = {lage, ding}
        e |= {x for x, p in NEBENBEI.items() if self.zufall.random() < p}
        e |= set(self.zufall.sample([d for d in DINGE if d not in ("sturz", "ertrinken", "nichts")] + UMGEBUNG, self.zufall.randint(1, self.neben)))
        r = [self.zeichen[x] for x in e]
        self.zufall.shuffle(r)
        return r


def lade(datei):
    return [json.loads(z) for z in open(datei) if z.strip()]


def lehrer_saetze():
    return lade(HIER / "saetze" / "lehrer.jsonl")


def muster_saetze():
    m = json.load(open(HIER / "muster.json"))
    return [{"lage": l, "ding": d, "satz": s.format(ding=WORT.get(d, d))} for l in PAARE for d in PAARE[l] if (l, d) not in NIE for s in m[l]]


# Der Zuhörer versteht Deutsch. Er gibt Kortex nur "verstanden" oder "nicht verstanden", nie das richtige Wort.
VERSTEHT = {
    "angriff": "angreif greift angriff achtung vorsicht pass lauf renn flieh weg kämpf wehr schlag hinter hilfe",
    "tod": "tot tod gestorben stirb getötet töte umgebracht erwischt erledigt",
    "hunger": "hung iss ess magen futter satt knurr",
    "fund": "gefunden entdeck find schau guck sieh fund",
    "brauche": "brauch fehl hol besorg such nötig",
    "zombie": "zombi", "skelett": "skelet", "creeper": "creeper", "spinne": "spinn", "ertrunkener": "ertrunkene", "enderman": "enderman endermen", "hexe": "hexe",
    "lava": "lava", "sturz": "sturz stürz gefallen runter hoch tief fall", "ertrinken": "ertrunken ertrink wasser luft tauch", "brot": "brot", "fleisch": "fleisch steak",
    "apfel": "apfel äpfel", "nichts": "nichts leer kein", "diamant": "diamant dia", "eisen": "eisen", "kohle": "kohle", "gold": "gold", "baum": "baum bäum",
    "hoehle": "höhle", "dorf": "dorf dörf", "truhe": "truhe kiste", "wasser": "wasser see fluss meer", "holz": "holz", "stein": "stein",
    "essen": "essen nahrung futter", "spitzhacke": "hacke", "fackel": "fackel", "bett": "bett", "schwert": "schwert"}


def verstanden(name, wort):
    if wort is None:
        return False
    if name == "eisen" and "spitzhacke" in wort or name == "stein" and "hacke" in wort:
        return False
    if name in ("nichts", "wasser", "stein") and wort in ("steine", "wassers"):
        return True
    return any(s in wort if len(s) > 3 else wort.startswith(s) for s in VERSTEHT[name].split())
