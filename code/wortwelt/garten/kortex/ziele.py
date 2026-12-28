"""Zielwahl: Wer bestimmt gerade? Dringendstes Bedürfnis, Fernziel oder Neugier."""
from .beduerfnisse import dringlichkeit
from .planung import ist_fertig

FERNZIEL_WERT = 0.05        # so dringend wie ein Bedürfnis bei etwa 0,63
BLEIBEN = 1.3               # angefangenes Ziel bekommt Vorrang, sonst springt es hin und her


def reihenfolge(lage, fernziele, bisher, mit_beduerfnissen):
    """-> Liste (wert, art, (fakt, menge)), das Wichtigste zuerst."""
    liste = []
    if mit_beduerfnissen:
        for k, d in dringlichkeit(lage).items():
            liste.append((d * (BLEIBEN if bisher == k else 1), k, (k, min(1.0, lage.get(k, 1) + 0.25))))
    for z in fernziele:
        if not ist_fertig(lage, z):
            liste.append((FERNZIEL_WERT, "fernziel", tuple(z)))
    grenze = FERNZIEL_WERT if any(a == "fernziel" for _, a, _ in liste) else 0.02
    return sorted((x for x in liste if x[0] >= grenze), key=lambda x: -x[0])
