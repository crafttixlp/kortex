"""Mehrere Kortexe in derselben Übungswelt. python pruefen/gruppenwelt.py <erste saat> <anzahl> <tage> <datei.jsonl>
Verglichen wird je Welt eine Gruppe, die einander erkennt und geben kann (mit), mit einer, die das nicht kann (ohne),
und einer, die einander erkennt, aber nicht geben kann (erkennt)."""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN, MEILEN, spanne         # noqa: E402
from scheu_messen import Feindwelt              # noqa: E402

ZAHL = 5
FASSUNGEN = "ohne", "erkennt", "mit"


class Teilwelt(Feindwelt):
    """Ein Kortex in der gemeinsamen Welt. Orte und Vorräte teilen sich alle."""
    def __init__(self, saat, nr, runde, **k):
        super().__init__(saat, **k)
        self.name, self.runde, self.post = f"K{nr}", runde, []
        self.r = random.Random(f"{saat}/{nr}")
        if runde:
            self.orte, self.vorrat = runde[0].orte, runde[0].vorrat
        runde.append(self)
        self.gegner["player"] = (0, "log", 0)
        self.gaben, self.schlaege = [], []

    def _hier_auch(self):
        return [x for x in self.runde if x is not self and (x.dim, x.pos) == (self.dim, self.pos)]

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"].append({"name": "geben", "argumente": [{"name": "person", "art": "person"}]})
        return h

    def wahrnehmung(self):
        w = super().wahrnehmung()
        x, y, z = self.pos
        w["wesen"] += [{"id": k.name, "art": "player", "wer": k.name, "pos": [x + 2 + i, y, z], "leben": k.leben}
                       for i, k in enumerate(self._hier_auch())]
        return w

    def handle(self, faehigkeit, arg=None):
        # Was andere inzwischen taten, erlebt er bei dieser Handlung.
        post, self.post = self.post, []
        for x in post:
            if x["art"] == "von_person" and x["daten"]["was"] == "gabe":
                self._gib(x["daten"]["name"], x["daten"]["anzahl"])
            elif x["art"] == "schaden":
                self.leben -= x["daten"]["menge"]
        e, er = super().handle(faehigkeit, arg)
        return e, post + er

    def _geben(self, a):
        n, ding, zahl = a["person"], a["gegenstand"], a["anzahl"]
        z = next((k for k in self._hier_auch() if k.name == n), None)
        if not z or self.inv.get(ding, 0) < zahl:
            return False, 40
        self._gib(ding, -zahl)
        z.post.append({"art": "von_person", "daten": {"wer": self.name, "was": "gabe", "name": ding, "anzahl": zahl}})
        self.gaben.append((self.t, n))
        return True, 60

    def _angreifen(self, art):
        if art != "player":
            return super()._angreifen(art)
        da = self._hier_auch()
        if not da:
            return False, 20
        waffe = 3 if "diamond_sword" in self.inv else 2 if "iron_sword" in self.inv else 1 if "stone_sword" in self.inv else 0
        m = round(self.r.uniform(0.1, 0.3) * (1 + 0.5 * waffe) * da[0]._schutz(), 3)
        da[0].post += [{"art": "schaden", "daten": {"menge": m}}, {"art": "von_person", "daten": {"wer": self.name, "was": "schaden", "menge": m}}]
        self.schlaege.append((self.t, da[0].name))
        return m >= da[0].leben, 200


def leben(auftrag):
    name, saat, tage = auftrag
    runde = []
    for i in range(ZAHL):
        Teilwelt(saat, i, runde, instinkt=True, unscharf=True, hunger=1, karg=False)
    koepfe = {}
    for i, w in enumerate(runde):
        hallo = w.hallo()
        if name == "erkennt":
            hallo["faehigkeiten"] = [f for f in hallo["faehigkeiten"] if f["name"] != "geben"]
        koepfe[w.name] = Gehirn(hallo, FERN, saat * 10 + i, Schalter(gedankenstrom="", muster=False, begriffe="", personen=name != "ohne"))
        koepfe[w.name].wahrnehmen(w.wahrnehmung())
    ende, treffen, n = 24000 * tage, 0, 0
    while (w := min(runde, key=lambda w: w.t)).t < ende:
        g = koepfe[w.name]
        g.wahrnehmen(w.wahrnehmung())           # andere kamen oder gingen inzwischen
        h, verb, a = g.entscheide()
        n, treffen = n + 1, treffen + bool(w._hier_auch())
        e, er = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
        if w.dim == "the_end" and "besiegt:ender_dragon" in w.erreicht:
            w.dim, w.pos = "overworld", w.start
    halb = ende / 2
    paare = {}
    for w in runde:
        for _, z in w.gaben:
            paare[f"{w.name}>{z}"] = paare.get(f"{w.name}>{z}", 0) + 1
    return {"fassung": name, "saat": saat, "treffen": 100 * treffen / n,
            "meilen": sum(sum(m in w.erreicht for m in MEILEN) for w in runde) / ZAHL, "tode": sum(w.tode for w in runde) / ZAHL / tage,
            "gaben_frueh": sum(t < halb for w in runde for t, _ in w.gaben), "gaben_spaet": sum(t >= halb for w in runde for t, _ in w.gaben),
            "schlaege": sum(len(w.schlaege) for w in runde), "schlaege_spaet": sum(t >= halb for w in runde for t, _ in w.schlaege), "paare": paare}


if __name__ == "__main__":
    ab, n, tage = map(int, sys.argv[1:4])
    saaten, r = range(ab, ab + n), {}
    with Pool() as p, open(sys.argv[4], "a") as f:
        for x in p.imap(leben, [(v, s, tage) for s in saaten for v in FASSUNGEN], chunksize=1):
            f.write(json.dumps(x) + "\n")
            f.flush()
            r[x["fassung"], x["saat"]] = x
    print(f"{ZAHL} Kortexe je Welt, Saaten {ab}-{ab + n - 1}, {tage} Tage")
    masse = "treffen", "meilen", "tode", "gaben_frueh", "gaben_spaet", "schlaege", "schlaege_spaet"
    for v in FASSUNGEN:
        print(f"{v:6s}" + "  ".join(f"{m} {sum(r[v, s][m] for s in saaten) / n:.2f}" for m in masse))
    for a in FASSUNGEN[:2]:
        for m in masse[:3] + masse[5:]:
            print(f"  mit minus {a}, {m}: %+.2f [%+.2f, %+.2f]" % spanne([r["mit", s][m] - r[a, s][m] for s in saaten], random.Random(1)))
    print("  Gaben spät minus früh: %+.2f [%+.2f, %+.2f]" % spanne([r["mit", s]["gaben_spaet"] - r["mit", s]["gaben_frueh"] for s in saaten], random.Random(1)))
