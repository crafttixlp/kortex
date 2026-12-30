"""Hände: Bei manchen Griffen kommt es darauf an, was man dabei hält. Das lernt Kortex aus eigenen Versuchen.

Gilt nur für Fähigkeiten, deren Argument der Körper mit "haelt": true meldet, und nur, wenn er "hand" meldet.
Wissen steht dann doppelt im Weltmodell: "griff:ziel" über alle Versuche und "griff:ziel|ding" nur mit diesem Ding
in der Hand (nichts nach dem Strich = leere Hand). Mit welchem Ding was geschieht, steht nirgends: Welche Paare sich
zu probieren lohnen, schätzt es daraus, wie oft mit diesem Ding und an diesem Ziel schon etwas geschah.
"""
from .planung import UNENDLICH, aufschlag

PECH = (1.0, 0.3, 0.1)          # so viel reizt ein Paar nach 0, 1, 2 Fehlschlägen noch, danach kaum
DANACH = 0.02
HOFFNUNG = 60                    # so viele gelungene Versuche denkt er sich anfangs dazu

ANFANG = 20                     # erst nach etwa so vielen Versuchen zählt mehr, wie es mit diesem Ding oder an diesem Ziel ging


def ziel_von(h):
    """Worauf sich eine Handlung richtet, ohne das, was er dabei hält"""
    return h.partition(":")[2].partition("|")[0]


class Haende:
    def __init__(self, faehig):
        self.verben = {n for n, a in faehig.items() if a and a.get("haelt") and a["art"] in ("block", "wesen")}

    def griff(self, h, w):
        """Handlung samt dem, was er dabei hielt"""
        if h.partition(":")[0] not in self.verben or "|" in h or "hand" not in w["ich"]:
            return h
        return f"{h}|{w['ich']['hand'] or ''}"

    def ohne(self, h):
        """Was davon an den Körper geht"""
        return h.partition("|")[0] if h.partition(":")[0] in self.verben else h

    def eigen(self, h, modell):
        """Gehört die Handlung hierher (siehe reize)? Etwas bloß in die Hand zu nehmen, reizt nicht mehr, sobald er weiß, was dann geschieht."""
        verb = h.partition(":")[0]
        return verb in self.verben or "in_hand" in modell.muster_folge.get(verb, ())

    def _paare(self, modell):
        for h, w in modell.wissen.items():
            if "|" in h and h.partition(":")[0] in self.verben:
                griff, _, ding = h.partition("|")
                yield h, griff, ding, w

    def ergaenze(self, g, o):
        """Planen: Was er mit einem Ding in der Hand schon bewirkt hat, wird eine eigene Möglichkeit.

        Ohne Vorgabe, was er halten muss, gilt nur, was mit leerer Hand oder mit verschiedenen Dingen geschah."""
        mit = {}                                # griff -> {folge: Dinge, mit denen sie eintrat}
        for h, griff, ding, w in self._paare(g.modell):
            if not w.gut:
                continue
            for k in w.folgen:
                mit.setdefault(griff, {}).setdefault(k, set()).add(ding)
            if not ding or not w.folgen or g._ruht(h) or g._gesperrt(h):
                continue
            voraus, folgen, p, dauer = g.modell.erwarte(h)
            p, risiko = g._einschaetzen(h, voraus, p)
            if risiko <= g.VERBOTEN:
                o[h] = voraus, folgen, p, aufschlag(1 + dauer / 20 + g._schmerz(h), risiko) / g._schonung(griff)
        for griff, folgen in mit.items():
            if griff in o:
                voraus, alle, p, kosten = o[griff]
                o[griff] = voraus, {k: v for k, v in alle.items() if len(folgen.get(k, ())) > 1 or "" in folgen.get(k, ())}, p, kosten

    def reize(self, g, plan, zufall):
        """Ausprobieren: je Ziel, vor dem er steht, das Ding, von dem es sich am meisten verspricht -> [(wert, handlung, was noch fehlt)]"""
        zahl, je_ding, je_ziel, folgen = {}, {}, {}, {}     # (versucht, davon ist etwas geschehen)
        for h, griff, ding, w in self._paare(g.modell):
            for k in w.folgen:
                if k.startswith(("hat:", "nahe:", "in:")):
                    folgen.setdefault(griff, []).append(k)
        egal = {x for x, f in folgen.items() if len(set(f)) < len(f)}      # dasselbe mit verschiedenen Dingen: Darauf kommt es dort nicht an
        for h, griff, ding, w in self._paare(g.modell):
            verb = griff.partition(":")[0]
            if griff in egal:                   # sagt nichts über die Dinge
                continue
            for z, k in ((zahl, verb), (je_ding, (verb, ding)), (je_ziel, griff)):
                n, gut = z.get(k, (0, 0))
                z[k] = n + 1, gut + bool(w.gut)
        hand = g.w["ich"].get("hand")
        if hand is None:
            return []
        dinge = sorted(k[4:] for k in g.lage if k.startswith("hat:")) + [""] * (not hand)
        zufall.shuffle(dinge)                   # bei Gleichstand nicht immer das im Alphabet erste
        o, geht = [], g.w.get("geht") or {}
        for verb in sorted(self.verben):
            n, gut = zahl.get(verb, (0, 0))
            sonst = (gut + HOFFNUNG) / (n + HOFFNUNG)
            for ziel in sorted(g.bekannt[g.faehig[verb]["art"]]):
                griff = f"{verb}:{ziel}"
                if "nahe:" + ziel not in g.lage or verb in geht and ziel not in geht[verb]:      # Probiert wird, was da ist; eigens hingehen fand nicht mehr
                    continue
                n, gut = je_ziel.get(griff, (0, 0))
                am_ziel = (gut + ANFANG * sonst) / (n + ANFANG)
                best = None
                for ding in dinge:
                    h = f"{griff}|{ding}"
                    if g.umsonst.get(h, 0) >= g.GENUG or g._ruht(h):
                        continue
                    w = g.modell.wissen.get(h)
                    if w and w.gut:
                        v = g.neugier.wert(h, g.lage, g.modell)
                    else:
                        n, gut = je_ding.get((verb, ding), (0, 0))
                        v = min(1.0, am_ziel * (gut + ANFANG * sonst) / (n + ANFANG) / sonst)
                        v *= PECH[w.fehler] if w and w.fehler < len(PECH) else DANACH if w or griff in egal else 1.0
                    weg = 0 if ding == hand else plan.kosten({"in_hand:" + ding: 1}) if plan else UNENDLICH
                    if weg < UNENDLICH and (best is None or v / (1 + weg / 10) ** 0.5 > best[0]):
                        best = v / (1 + weg / 10) ** 0.5, h
                if best:
                    v, h = best
                    voraus, _, p, dauer = g.modell.erwarte(h)
                    noch = {k: n for k, n in {**voraus, "nahe:" + ziel: 1}.items() if g.lage.get(k, 0) < n}
                    if plan and plan.kosten(noch) == UNENDLICH:
                        continue
                    v *= g._schonung(griff)
                    if g.gegend:
                        v *= g._ortslust(griff)
                    if g.s.vorsicht and v:
                        v *= g._mut(h, voraus, p, v)
                    if v > 0:
                        o.append((v, h, noch))
        return o
