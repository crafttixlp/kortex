"""Merkmale: die Lage als Zahlen für kleine Netze. Kennt nur Vorsilben, keine Minecraft-Namen."""
import math


def merkmale(w, lage, arg=""):
    """w: Wahrnehmung, arg: worauf sich die Handlung richtet. -> {name: zahl, grob 0..1}"""
    pos = w["ich"]["pos"]
    m = {"leben": lage.get("leben", 1), "hunger": lage.get("hunger", 1), "nacht": lage.get("nacht", 0)}
    ziel, andere, je_art = [], [], {}
    for x in w.get("wesen") or []:
        e = (math.dist(x["pos"], pos), x.get("leben") if x.get("leben") is not None else 1)
        if x["art"] == arg:
            ziel.append(e)
        else:
            andere.append(e)
            je_art[x["art"]] = je_art.get(x["art"], 0) + 1
    if ziel:
        abstand, leben = min(ziel)
        m.update(ziel_zahl=len(ziel) / 4, ziel_abstand=min(abstand, 16) / 16, ziel_leben=leben)
    m["andere_zahl"] = len(andere) / 4
    m["andere_nah"] = sum(d < 5 for d, _ in andere) / 4
    for a, n in je_art.items():
        m["wesen:" + a] = n / 4
    for k, n in lage.items():
        if k.startswith("hat:"):
            m[k] = 1.0
    return m
