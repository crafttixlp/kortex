"""Wahrnehmung: macht aus der Nachricht des Körpers eine Lage (Fakt -> Zahl).

Fakten: hat:<ding>, nahe:<block oder wesen>, in:<dimension>, in_hand:<ding> (nur mit haende.py), besiegt:<art>, nacht, hungrig, leben, hunger.
Das Gehirn kennt nur diese Vorsilben, keine Minecraft-Namen.
"""

NACHT_AB = 0.54


def lage_aus(w, besiegt, muede=False, hand=False):
    ich = w["ich"]
    f = {}
    for name, n in (w.get("inventar") or {}).items():
        if n:
            f["hat:" + name] = n
    for b in w.get("bloecke") or []:
        f["nahe:" + b["name"]] = 1
    for x in w.get("wesen") or []:
        f["nahe:" + x["art"]] = 1
    if hand and ich.get("hand"):
        f["in_hand:" + ich["hand"]] = 1
    if ich.get("dimension"):
        f["in:" + ich["dimension"]] = 1
    for art, n in besiegt.items():
        f["besiegt:" + art] = n
    if (w.get("tageszeit") or 0) >= NACHT_AB:
        f["nacht"] = 1
    for k in ("leben", "hunger", "wach")[:2 + muede]:       # null = unbekannt, wird nicht geraten
        if ich.get(k) is not None:
            f[k] = ich[k]
    if f.get("hunger", 1) < 0.8:
        f["hungrig"] = 1
    return f


def aenderung(vor, nach):
    """Was hat sich geändert? Fakt -> Unterschied."""
    return {k: nach.get(k, 0) - vor.get(k, 0)
            for k in vor.keys() | nach.keys() if nach.get(k, 0) != vor.get(k, 0)}
