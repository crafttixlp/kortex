"""Versuch: Macht geteiltes Wissen neue Kortexe besser?

python pruefen/schwarm.py <erste saat> <anzahl universen> <ausgabe.jsonl> [arten,...] [prüfwelten] [n je leben]

Ein Universum = eigene Rezeptmengen, darin 8 Lernwelten und getrennte Prüfwelten (unscharf). Saaten je Universum u:
u*100 (Regeln und lange Welt), +1..+8 (Lernwelten), +50.. (Prüfwelten). Jede Lernart hat gleich viele Handlungen.
Alle Kortexe einer Art und eines Universums hängen zusammen, deshalb rechnet auswerten.py mit Universen als Einheit.
"""
import json
import random
import sys
from dataclasses import asdict
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn                                           # noqa: E402
from kortex.charakter import ACHT, Charakter, mitte, veraendert     # noqa: E402
from kortex.grundwissen import Grundwissen                          # noqa: E402
from messen import FERN, MEILEN                                     # noqa: E402
from uebungswelt import Welt                                        # noqa: E402

RUNDEN = 4          # so oft wird im Schwarm ausgetauscht
PRUEF = 5000        # höchstens so viele Handlungen je Prüfleben


class Leben:
    def __init__(self, welt, regeln, saat, charakter=None, wissen=None):
        self.welt = Welt(welt, unscharf=True, regeln=regeln)
        self.g = Gehirn(self.welt.hallo(), FERN, saat, charakter=charakter, grundwissen=wissen)
        self.g.mitschrift = []
        self.g.wahrnehmen(self.welt.wahrnehmung())
        self.n = 0

    def lebe(self, schritte, bis_sieg=False):
        for _ in range(schritte):
            h, verb, a = self.g.entscheide()
            erg, ereignisse = self.welt.handle(verb, next(iter(a.values()), None))
            self.g.erlebe(h, erg, self.welt.wahrnehmung(), ereignisse)
            self.n += 1
            if MEILEN[-1] in self.welt.erreicht and self.welt.dim == "the_end":
                if bis_sieg:
                    break
                self.welt.dim, self.welt.pos = "overworld", self.welt.start     # wie das Portal nach dem Drachen
                self.g.wahrnehmen(self.welt.wahrnehmung())

    def meilen(self):
        return sum(m in self.welt.erreicht for m in MEILEN)

    def hol_mitschrift(self):
        m, self.g.mitschrift = self.g.mitschrift, []
        return m


def lerne(u, art, n):
    """-> (Grundwissen, Charakter für Neue, Zahlen aus der Lernzeit). Insgesamt immer 8*n Handlungen."""
    b, w = u * 100, Grundwissen()
    if art == "einer lang":                         # 1 Kortex, 1 Welt
        alle = [Leben(b, b, b)]
        alle[0].lebe(8 * n)
        w.lerne([alle[0].hol_mitschrift()], [alle[0].g])
        return w, Charakter(), alle
    if art == "einer nacheinander":                 # 1 Kortex zieht durch 8 Welten und behält sein Wissen
        alle = []
        for i in range(8):
            alle.append(l := Leben(b + 1 + i, b, b + 1 + i, wissen=w if i else None))
            l.lebe(n)
            w.lerne([l.hol_mitschrift()], [l.g])
        return w, Charakter(), alle
    cs = [Charakter()] * 8 if art in ("acht getrennt", "acht geteilt") else list(ACHT)
    alle = [Leben(b + 1 + i, b, b + 1 + i, cs[i]) for i in range(8)]
    if art == "acht getrennt":                      # erst am Ende zusammengelegt
        for l in alle:
            l.lebe(n)
        w.lerne([l.hol_mitschrift() for l in alle], [l.g for l in alle])
        return w, Charakter(), alle
    zufall = random.Random(f"weitergabe{u}")
    for runde in range(RUNDEN):                     # nach jeder Runde bekommen alle das gemeinsame Wissen
        vorher = [(l.meilen(), l.welt.tode) for l in alle]
        for l in alle:
            l.lebe(n // RUNDEN)
        w.lerne([l.hol_mitschrift() for l in alle], [l.g for l in alle])
        for l in alle:
            w.gib_an(l.g)
        if art == "acht weitergabe":                # die vier Besten der Runde geben ihre Einstellungen weiter
            note = [l.meilen() - m - 0.5 * (l.welt.tode - t) for l, (m, t) in zip(alle, vorher)]
            rang = sorted(range(8), key=lambda i: (-note[i], zufall.random()))
            for gut, schwach in zip(rang[:4], rang[4:]):
                alle[schwach].g.c = veraendert(alle[gut].g.c, zufall)
            beste = mitte([alle[i].g.c for i in rang[:4]])
    return w, beste if art == "acht weitergabe" else Charakter(), alle


def pruefe(u, i, wissen, charakter, fremde_regeln=False):
    s = u * 100 + 50 + i
    l = Leben(s, s if fremde_regeln else u * 100, s, charakter, wissen)
    l.g.mitschrift = None
    l.lebe(PRUEF, bis_sieg=True)
    sieg = l.n if MEILEN[-1] in l.welt.erreicht else None
    return {"welt": i, "meilen": l.meilen(), "sieg": sieg, "schritte": l.n, "tode_n": l.welt.tode, "tode": 1000 * l.welt.tode / l.n}


ARTEN = ["null", "einer lang", "einer nacheinander", "acht getrennt", "acht geteilt", "acht charaktere", "acht weitergabe"]


def aufgabe(a):
    """Eine Lernart in einem Universum: lernen, dann neue Kortexe in Prüfwelten setzen."""
    u, art, welten, n = a
    if art == "null":
        w, c, zahlen = None, Charakter(), {}
    else:
        w, c, alle = lerne(u, art, n)
        zahlen = {"lern_tode": sum(l.welt.tode for l in alle), "lern_siege": sum(MEILEN[-1] in l.welt.erreicht for l in alle),
                  "erfahrungen": w.erfahrungen}
    faelle = [(art, Charakter(), False)]
    if art == "acht weitergabe":
        faelle.append((art + " + einstellungen", c, False))
    if art in ("null", "acht geteilt"):
        faelle.append((art + " (andere regeln)", Charakter(), True))
    return [{"universum": u, "variante": name, **zahlen, **({"charakter": asdict(ch)} if ch != Charakter() else {}),
             **pruefe(u, i, w, ch, fremd)} for name, ch, fremd in faelle for i in range(welten)]


if __name__ == "__main__":
    ab, zahl = int(sys.argv[1]), int(sys.argv[2])
    arten = sys.argv[4].split(",") if len(sys.argv) > 4 and sys.argv[4] else ARTEN
    welten = int(sys.argv[5]) if len(sys.argv) > 5 else 8
    n = int(sys.argv[6]) if len(sys.argv) > 6 else 2500
    # Wird der Lauf unterbrochen, macht derselbe Befehl dort weiter.
    datei = Path(sys.argv[3])
    fertig = {(x["universum"], x["variante"]) for x in map(json.loads, datei.read_text().splitlines())} if datei.exists() else set()
    auftraege = [(u, a, welten, n) for u in range(ab // 100, ab // 100 + zahl) for a in arten if (u, a) not in fertig]
    with Pool() as p, open(datei, "a") as f:
        for r in p.imap_unordered(aufgabe, auftraege):
            f.write("".join(json.dumps(x) + "\n" for x in r))
            f.flush()
