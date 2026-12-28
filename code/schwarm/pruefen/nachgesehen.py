"""Nachgesehen nach der Messung (kein Beleg): Warum lernt einer nacheinander weniger als acht getrennte?

python pruefen/nachgesehen.py <art;art;...> <ausgabe.jsonl>   lernt neu und prüft in denselben Welten
"einer, neugier frisch": Regeln werden von Welt zu Welt mitgenommen, die Neugier fängt jedes Mal neu an.
"... gemischt": gleiche Erlebnisse eines Kortex, aber das Grundwissen lernt sie am Ende neu, reihum aus 8 Abschnitten.
"""
import json
import sys
from multiprocessing import Pool

from schwarm import Charakter, Grundwissen, Leben, lerne, pruefe
from kortex.neugier import Neugier

WICHTIG = ("angreifen:blaze", "angreifen:enderman", "herstellen:ender_eye", "benutzen:end_portal_frame", "angreifen:ender_dragon")


def frisch(u, n=2500):
    b, w = u * 100, Grundwissen()
    for i in range(8):
        l = Leben(b + 1 + i, b, b + 1 + i, wissen=w if i else None)
        l.g.neugier = Neugier()
        l.lebe(n)
        w.lerne([l.hol_mitschrift()], [l.g])
    return w


def gemischt(u, art, n=2500):
    """Wie lerne(u, art), nur wird jede Mitschrift aufgehoben und am Ende in anderer Reihenfolge gelernt."""
    b, w, teile, alle = u * 100, Grundwissen(), [], []
    if art == "einer lang":
        alle.append(l := Leben(b, b, b))
        l.lebe(8 * n)
        m = l.hol_mitschrift()
        teile = [m[i * n:(i + 1) * n] for i in range(8)]
    else:
        for i in range(8):
            alle.append(l := Leben(b + 1 + i, b, b + 1 + i, wissen=w if i else None))
            l.lebe(n)
            teile.append(l.hol_mitschrift())
            w.lerne([teile[-1]], [l.g])
    neu = Grundwissen()
    neu.lerne(teile, [l.g for l in alle])
    return neu


def aufgabe(a):
    u, art = a
    if art == "einer, neugier frisch":
        w = frisch(u)
    elif art.endswith(" gemischt"):
        w = gemischt(u, art.removesuffix(" gemischt"))
    else:
        w = lerne(u, art, 2500)[0]
    wissen = {h: len(x.gut) for h in WICHTIG if (x := w.modell.wissen.get(h))}
    prob = [pruefe(u, i, w, Charakter()) for i in range(6)] if art.startswith("einer") and art != "einer nacheinander" else [{}]
    return [{"universum": u, "variante": art, "wissen": wissen, **x} for x in prob]


if __name__ == "__main__":
    with Pool() as p, open(sys.argv[2], "w") as f:
        for r in p.imap_unordered(aufgabe, [(u, a) for a in sys.argv[1].split(";") for u in range(200, 220)]):
            f.write("".join(json.dumps(x) + "\n" for x in r))
            f.flush()
