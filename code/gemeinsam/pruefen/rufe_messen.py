"""python pruefen/rufe_messen.py <erste saat> <anzahl> <datei.jsonl> [prozesse]
Lernt er aus Folgen, was ein Zuruf heißt? Jemand ruft ihm mitten in Handlungen Worte zu. Eines davon soll "hör auf" heißen,
welches, wird je Leben ausgelost; es sind auch erfundene dabei. Volles Gehirn in der Kistenwelt, alle Personen sind erfunden."""
import copy
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kistenwelt import Kistenwelt               # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.rufe import worte                   # noqa: E402

WORTE = "stopp blark hallo schau komm toll haus fimo regen kuchen genau morgen sune lied halt danach".split()
SATZ = ["{w}", "{w}", "{w}!", "{n} {w}", "{w} jetzt", "{w} bitte", "{w} {w}", "jetzt {w} doch mal"]
NEU = "tanne wolke dorli gestern puka".split()
LEHRE, HALB = 40, 2                             # Zurufe insgesamt, jeder zweite mit dem gemeinten Wort
JE = 20                                         # Proben je Frage


class Leben:
    def __init__(self, saat, art):
        self.r, self.art = random.Random(f"rufe{saat}{art}"), art       # art: lehrer, egal (niemanden kümmert, was er tut)
        self.w = Kistenwelt(saat, instinkt=True, unscharf=True, hunger=1, karg=False)
        self.g = Gehirn(self.w.hallo(), (), saat, Schalter(gedankenstrom="", muster=False, begriffe="", rufe=True))
        self.g.wahrnehmen(self.w.wahrnehmung())
        self.stopp, *self.andere = self.r.sample(WORTE, 9)
        self.verben, self.taten = set(), []

    def sage(self, wort):
        return self.r.choice(SATZ).format(w=wort, n="kortex4")

    def folge(self, wort, tat):
        """Wie eine Person darauf reagiert: launisch, und manchmal grundlos"""
        r, zufall = self.r, self.r.random()
        lob, hieb = {"was": "text", "text": "gut gemacht", "wert": 0.3, "mir": True}, {"was": "schaden", "menge": round(r.uniform(.03, .15), 3)}
        if self.art == "umgekehrt" and wort == self.stopp:
            gut, boese = (.6, .05) if tat == "weiter" else (.05, .7)
        elif self.art == "lehrer" and wort == self.stopp:
            gut, boese = {"weiter": (0, .8), "anderes": (.4, .3), "innehalten": (.7, .05)}[tat]
        else:
            gut, boese = .1, .05
        return lob if zufall < gut else hieb if zufall > 1 - boese else None

    def schritt(self, wort=None, wer="Lehrer", nur=None):
        """Eine Handlung; ruft jemand etwas hinein, entscheidet das Gehirn mitten darin."""
        g, w = self.g, self.w
        h, verb, a = g.entscheide()
        er, tat = [], None
        if wort and (nur is None or verb in nur):
            d = {"wer": wer, "was": "text", "text": self.sage(wort), "wert": 0.0, "mir": True}
            tat = g.hoere(d, w.t + 20, h)
            er.append({"art": "von_person", "daten": d})
        if tat in (None, "weiter"):
            e, neu = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
            er += neu
            vorfall = None
        else:                                   # abgebrochen
            w.t += 60
            e, vorfall = {"ok": False, "grund": "abgebrochen"}, {"buehne": [], "reaktion": ("unterbrochen", None), "schmerz": 0, "schaden": 0, "fund": False}
        if tat and (d := self.folge(wort, tat)):
            d = {**d, "wer": wer}
            if d["was"] == "schaden":
                er.append({"art": "schaden", "daten": {"menge": d["menge"]}})
            g.hoere(d, w.t + 40, h)
            er.append({"art": "von_person", "daten": d})
        w.t += 40
        g.erlebe(h, e, w.wahrnehmung(), er, vorfall)
        return verb, tat

    def lehre(self, n, nur=None):
        o = []
        i = 0
        while len(o) < n:
            i += 1
            if i > 40 * n:
                break
            wort = self.stopp if self.r.random() < 1 / HALB else self.r.choice(self.andere)
            verb, tat = self.schritt(wort, nur=nur)
            if tat:
                o.append((wort == self.stopp, tat, verb))
                for _ in range(self.r.randint(1, 4)):
                    self.schritt()
        return o

    def probe(self, aus, wer="Lehrer", verben=None):
        """Wie oft hörte er auf? Nur gefragt, nichts gelernt."""
        ruf, n = self.g.rufe, 0
        for i in range(JE):
            r = random.Random(f"probe{i}")
            verb = r.choice(sorted(verben or self.verben))
            tat = ruf.waehle(worte(self.sage(self.r.choice(aus))), verb, wer, r)
            n += tat != "weiter"
        return n / JE


def leben(auftrag):
    saat, art = auftrag
    x = Leben(saat, art)
    alle = sorted(f["name"] for f in x.w.hallo()["faehigkeiten"])
    x.r.shuffle(alle)
    geuebt = {"gehe_zu", "erkunden", *alle[: len(alle) // 2]}
    neu = [v for v in alle if v not in geuebt] or ["graben"]
    o = x.lehre(LEHRE, geuebt)
    x.verben = {v for *_, v in o}
    meint = [t != "weiter" for s, t, _ in o if s]
    ab = next((i for i in range(len(meint) - 2) if all(meint[i:i + 3])), None)      # so oft hörte er das Wort, bevor er dreimal nacheinander aufhörte
    e = {"saat": saat, "art": art, "wort": x.stopp, "zurufe": len(o), "ab": ab, "verlauf": "".join("x" if t else "." for t in meint),
         "wort_gelernt": x.probe([x.stopp]), "andere": x.probe(x.andere), "nie_gehoert": x.probe(NEU),
         "neue_taetigkeit": x.probe([x.stopp], verben=neu), "neue_person": x.probe([x.stopp], "Fremder"), "steht": 0}
    r = random.Random(1)
    e["steht"] = sum(x.g.rufe.waehle([worte(x.stopp)[0]], "gehe_zu", "Lehrer", r) == "innehalten" for _ in range(20)) / 20
    x.art = "umgekehrt"
    x.lehre(LEHRE, geuebt)
    e["umgelernt"] = x.probe([x.stopp])
    return e


if __name__ == "__main__":
    import os
    import kortex.rufe as R
    for z in os.environ.get('P', '').split():
        setattr(R if z[0] == 'G' else R.Rufe, z.split('=')[0], float(z.split('=')[1]))
    ab, n, datei = int(sys.argv[1]), int(sys.argv[2]), Path(sys.argv[3])
    with Pool(int(sys.argv[4]) if len(sys.argv) > 4 else 4) as p:
        o = p.map(leben, [(s, a) for s in range(ab, ab + n) for a in ("lehrer", "egal")], 1)
    datei.write_text("\n".join(json.dumps(x, ensure_ascii=False) for x in o) + "\n")
    for art in ("lehrer", "egal"):
        l = [x for x in o if x["art"] == art]
        print(art, {k: round(sum(x[k] for x in l) / len(l), 3) for k in ("wort_gelernt", "andere", "nie_gehoert", "neue_taetigkeit", "neue_person", "steht", "umgelernt")})
        a = sorted(x["ab"] if x["ab"] is not None else 99 for x in l)
        print("   so oft gehört bis dreimal nacheinander:", a, " 3 Verläufe:", [x["verlauf"] for x in l[:3]])
