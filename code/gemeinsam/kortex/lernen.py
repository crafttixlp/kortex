"""Lernen: aus einer Erfahrung lernen alle Teile in derselben Reihenfolge, im eigenen Leben wie im Grundwissen.

Eine Erfahrung = (handlung, lage vorher, änderung, ok, dauer, verlust, fehlt, neue gegend?, merkmale). Sie enthält keine Orte.
"""


def erfuellt(voraus, lage):
    return all(lage.get(k, 0) >= n for k, n in voraus.items())


def ausgang(ok, delta):
    return ok, frozenset(k for k, v in delta.items() if v > 0 and k.startswith(("hat:", "in:", "besiegt:"))) if ok else None


def vorhersage(modell, h, lage):
    voraus, folgen, p, _ = modell.erwarte(h)
    return ausgang(p >= 0.5 and erfuellt(voraus, lage), {k: m for k, (pk, m) in folgen.items() if pk >= 0.5})


def lerne(erfahrung, modell, neugier, netze=None, ort=None):
    """ort: das Gebiet, falls es sich geändert hat."""
    h, vor, delta, ok, dauer, verlust, fehlt, _, x = erfahrung
    neugier.lerne(h, vorhersage(modell, h, vor), ausgang(ok, delta), ort)
    if netze and (w := modell.wissen.get(h)) and w.gut and erfuellt(w.voraus, vor):
        x = {**x, **{k: 1.0 for k in vor if k.startswith("hat:")}}
        netze.lerne(h, x, ok, verlust, w.p_ok, sum(w.verlust) / len(w.verlust))
    modell.lerne(h, vor, delta, ok, dauer, verlust, fehlt)
    if "|" in h:                                # derselbe Griff, gleich was er dabei hielt, siehe haende.py
        modell.lerne(h.partition("|")[0], vor, delta, ok, dauer, verlust, fehlt)
