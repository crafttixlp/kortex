"""Schreiben die Kortexe, was den Leser interessiert?   python pruefen/post_messen.py <erste saat> <leben> <leser> [datei]

Echte Leben in der Übungswelt (je 2500 Handlungen, zwischengespeichert) liefern die Gedanken, erfundene Leser den Geschmack.
Je Leser schreiben 10 zufällige Leben gleichzeitig. Die Kortexe sehen nur seine Antworten.
Wert einer Nachricht: Geschmack an der Art, wie wichtig sie war, minus Überdruss an vielen Nachrichten kurz nacheinander.
Fassungen: lernt (hören voneinander); allein (jeder für sich); fest (hören voneinander, lernen nicht aus Antworten);
uhr (feste Abstände, neuester Gedanke); zufall (würfelt). uhr und zufall schreiben so viel wie "lernt" beim selben Leser.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HIER), str(HIER / "pruefen")]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, spanne                 # noqa: E402
from post.drang import Drang                    # noqa: E402
from post.gedanken import Beobachter            # noqa: E402
from uebungswelt import Welt                    # noqa: E402

ARTEN = ("tod", "geschafft", "ratlos", "gefahr", "person")
ANTWORTET = 0.4         # so oft reagiert ein Leser
GRUPPE = 10             # Kortexe je Leser
SCHRITTE = 2500
ZWISCHEN = Path("/tmp/post_leben")


def strom(saat, schritte=SCHRITTE):
    """-> [(zeit in Sekunden, [Gedanken])] eines Lebens"""
    da = ZWISCHEN / f"{saat}-{schritte}.json"
    if da.exists():
        return json.loads(da.read_text())
    w = Welt(saat, unscharf=True)
    g = Gehirn(w.hallo(), FERN, saat, Schalter(gedankenstrom="still"))
    g.wahrnehmen(w.wahrnehmung())
    b, o = Beobachter(g), []
    for _ in range(schritte):
        h, verb, a = g.entscheide()
        erg, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, w.wahrnehmung(), er)
        k = b.nach(h, erg["ok"] and not any(x["art"] == "tod" for x in er), er)
        if k:
            o.append((w.t / 20, k))
    ZWISCHEN.mkdir(exist_ok=True)
    da.write_text(json.dumps([o, w.t / 20]))
    return o, w.t / 20


class Leser:
    def __init__(self, saat):
        self.z = random.Random(f"leser{saat}")
        self.mag = {a: self.z.uniform(-1, 1) for a in ARTEN}
        self.duldet = self.z.uniform(0.02, 0.15)    # so sehr stört jede Nachricht der letzten Stunde
        self.zeiten = []

    def liest(self, k, t):
        """-> wahrer Wert dieser Nachricht"""
        voll = sum(0.5 ** ((t - x) / 1800) for x in self.zeiten[-40:])
        self.zeiten.append(t)
        return 0.7 * self.mag[k["art"]] + 0.3 * (2 * k["wichtig"] - 1) - self.duldet * voll


def lebe(fluss, dauer, leser, art, anzahl=0):
    """fluss: [(zeit, wer, [Gedanken])] aller zehn, nach Zeit"""
    l, z = Leser(leser), random.Random(f"{art}{leser}")
    d = [Drang(lernt=art != "fest") for _ in range(GRUPPE)]
    werte, faellig = [], [dauer * (i + 0.5) / anzahl for i in range(anzahl)] if anzahl else []
    for t, wer, ks in fluss:
        if art == "zufall":
            k = z.choice(ks) if z.random() < anzahl / len(fluss) else None
        elif art == "uhr":
            k = ks[-1] if faellig and t >= faellig[0] else None
            if k:
                faellig.pop(0)
        else:
            k = d[wer].waehle(ks, t)
        if not k:
            continue
        v = l.liest(k, t)
        werte.append(v)
        gibt = z.random() < ANTWORTET and abs(v) > 0.2
        if art in ("lernt", "allein", "fest"):
            for i, x in enumerate(d):
                if i == wer or art != "allein":
                    x.geschrieben(k, t, i == wer)
                    if gibt:
                        x.reaktion(k["art"], 1 if v > 0 else -1)
    return werte


def auftrag(a):
    leser, saaten = a
    leben = [strom(s) for s in random.Random(f"gruppe{leser}").sample(saaten, GRUPPE)]
    dauer = min(x[1] for x in leben)
    fluss = sorted(((t, i, ks) for i, (o, _) in enumerate(leben) for t, ks in o if t <= dauer), key=lambda x: x[:2])
    x = {"leser": leser, "stunden": dauer / 3600, **{art: lebe(fluss, dauer, leser, art) for art in ("lernt", "allein", "fest")}}
    for art in ("uhr", "zufall"):
        x[art] = lebe(fluss, dauer, leser, art, len(x["lernt"]))
    return x


if __name__ == "__main__":
    ab, n, leser = map(int, sys.argv[1:4])
    saaten = list(range(ab, ab + n))
    with Pool() as p:
        p.map(strom, saaten, chunksize=1)
        je = p.map(auftrag, [(f"{ab}/{i}", saaten) for i in range(leser)])
    if len(sys.argv) > 4:
        Path(sys.argv[4]).write_text("\n".join(json.dumps(x) for x in je) + "\n")
    print(f"{leser} Leser, je {GRUPPE} von {n} Leben, im Mittel {sum(x['stunden'] for x in je) / leser:.1f} Stunden")
    MASSE = {"summe": sum, "schnitt": lambda w: sum(w) / max(1, len(w)), "stoert": lambda w: sum(v < -0.2 for v in w) / max(1, len(w)), "anzahl": len}
    for art in ("lernt", "allein", "fest", "uhr", "zufall"):
        print(f"{art:7s}" + " | ".join(f"{m} {sum(f(x[art]) for x in je) / leser:.2f}" for m, f in MASSE.items()))
        if art != "lernt":
            print("   lernt dagegen: " + " | ".join("{} {:+.2f} [{:+.2f}, {:+.2f}]".format(
                m, *spanne([f(x["lernt"]) - f(x[art]) for x in je], random.Random(1))) for m, f in MASSE.items()))
