"""Charakter: die Einstellungen, in denen sich Kortexe unterscheiden dürfen. Standard = bisheriger Kortex."""
import math
from dataclasses import asdict, dataclass, fields, replace


@dataclass(frozen=True)
class Charakter:
    abschweifen: float = 0.10   # so oft folgt er der Neugier, obwohl er einen Plan hat
    zweifel: float = 0.3        # so oft wird eine vermutete Voraussetzung überprüft
    verboten: float = 0.5       # ab dieser Todesgefahr bremst er sich ganz
    sammeln: float = 0.3        # Gewicht von Sammeln gegenüber Ausprobieren
    vorsicht: float = 1.0       # wie stark Gefahr Handlungen teuer und unattraktiv macht


GRENZEN = {"abschweifen": (0.01, 0.6), "zweifel": (0.02, 0.8), "verboten": (0.05, 0.95),
           "sammeln": (0.03, 3.0), "vorsicht": (0.1, 10.0)}

ACHT = (
    Charakter(),
    Charakter(verboten=0.2, vorsicht=3.0),                      # vorsichtig
    Charakter(abschweifen=0.3),                                 # neugierig
    Charakter(verboten=0.8, vorsicht=0.3),                      # kämpferisch
    Charakter(abschweifen=0.03, zweifel=0.1),                   # zielstrebig
    Charakter(sammeln=1.0),                                     # sammelnd
    Charakter(zweifel=0.6),                                     # zweifelnd
    Charakter(abschweifen=0.25, verboten=0.25, vorsicht=2.0),   # neugierig, aber vorsichtig
)


def veraendert(c, zufall, staerke=0.35):
    """Leicht veränderte Kopie: jede Einstellung wird mit einem zufälligen Faktor malgenommen."""
    neu = {}
    for k, v in asdict(c).items():
        a, b = GRENZEN[k]
        neu[k] = min(b, max(a, v * math.exp(zufall.gauss(0, staerke))))
    return replace(c, **neu)


def mitte(cs):
    """Geometrisches Mittel mehrerer Charaktere."""
    return Charakter(**{f.name: math.exp(sum(math.log(getattr(c, f.name)) for c in cs) / len(cs)) for f in fields(Charakter)})
