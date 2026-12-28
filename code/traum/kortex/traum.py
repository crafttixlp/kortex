"""Träumen: Im Schlaf spielt Kortex Gefährliches mit dem eigenen, geprüften Wissen noch einmal durch.

1. Wiederholen: Die Netze üben mit allem, was seit dem letzten Üben dazukam. Seltenes geht dabei nicht verloren.
2. Varianten: Für jede Handlung, die schon Leben gekostet hat, wird aus echten Lagen heraus geträumt, was gewesen wäre,
   wenn er vorher ausgeruht oder etwas Bestimmtes dabeigehabt hätte.
3. Abläufe: Gezählt wird der ganze Ablauf (vorbereiten, so oft versuchen bis es klappt, Folgen des Sterbens), nicht der Einzelgriff.
Heraus kommen Vorsätze: "vor dieser Handlung mindestens so viel Leben" oder "erst mit diesem Gegenstand".

Schutz vor eingeübten Fehlern: Träume ändern nie das Weltmodell. Ein Vorsatz
muss im Traum klar besser sein (SPARSAM), und wach wird verglichen, ob er hält, was er versprach. Sonst fliegt er raus.

Fassungen (Schalter "traum"): "ganz" = alles, geträumt nur mit geprüften Netzen. "varianten" = ohne 1. "wiederholen" = nur 1.
"ruhe" = nur vom Ausruhen. "oft" = wie varianten, aber alle 100 Handlungen statt im Schlaf.
"regel" = Varianten vom Ausruhen, wo ein Netz fehlt aus den gemerkten Schäden, Vorsätze leichter gefasst. "regel oft" = dasselbe alle 100 Handlungen.
"""
from dataclasses import dataclass, field

import numpy as np

RUHE = (0.0, 0.4, 0.55, 0.7, 0.85)      # so viel Leben vorher, als Varianten
MINDESTENS = 6                          # echte Versuche, bevor von einer Handlung geträumt wird
LAGEN, RUNDEN = 120, 8                  # geträumte Abläufe je Variante, Versuche je Ablauf
SPARSAM = 0.75                          # ein Vorsatz muss die Kosten auf 3/4 senken
TOD = 600                               # Kosten eines Todes in Sekunden, dazu der Wert des Verlorenen
PROBE = 8                               # so viele echte Versuche, dann wird der Vorsatz beurteilt


@dataclass
class Vorsatz:
    voraus: dict                        # was vorher da sein soll
    schaden_ohne: float                 # geträumtes verlorenes Leben je Versuch ohne Vorsatz
    schaden_mit: float
    probe: list = field(default_factory=list)


def belegt(a, ab=3.0):
    """Gegenstände, mit denen der Schaden wirklich kleiner war, auch wenn alles andere gleich bleibt.

    Ohne diese Prüfung träumt er Aberglauben: Wer Bruchstein hat, hat oft auch ein Schwert, und dann soll der Bruchstein schützen."""
    x, y = a.x[-600:], np.array(a.y[-600:])
    n = len(y)
    zahl = {}
    for m in x:
        for k in m:
            zahl[k] = zahl.get(k, 0) + 1
    namen = [k for k, c in sorted(zahl.items()) if 6 <= c <= n - 6 or k in ("leben", "ziel_leben", "ziel_zahl", "ziel_abstand", "andere_zahl", "andere_nah")]
    if n < 2 * len(namen) or n < 40:            # zu wenig Erfahrung für so viele Fragen
        namen = [k for k in namen if not k.startswith("wesen:")]
    if n < 1.5 * len(namen):
        return []
    z = np.array([[m.get(k, 0.0) for k in namen] for m in x])
    z = np.c_[z - z.mean(0), np.ones(n)]
    q = np.linalg.pinv(z.T @ z + 0.01 * np.eye(z.shape[1]))
    b = q @ z.T @ y
    rest = ((y - z @ b) ** 2).sum() / max(1, n - len(namen))
    return [k for i, k in enumerate(namen) if k.startswith("hat:") and b[i] < -ab * (rest * q[i, i]) ** 0.5]


class Traum:
    def __init__(self, saat=0, art="ganz"):
        self.saat, self.varianten, self.wiederholen = saat, art != "wiederholen", art in ("ganz", "wiederholen")
        self.regel = art.startswith("regel")    # ohne geprüftes Netz aus den gemerkten Schäden träumen, Vorsätze leichter fassen
        self.sparsam, self.genug = (0.9, 3) if self.regel else (SPARSAM, MINDESTENS)
        self.oft = art in ("oft", "regel oft")                  # Vergleich: alle 100 Handlungen statt nur im Schlaf, ohne Wiederholen
        self.dinge = art in ("ganz", "varianten", "oft")   # sonst wird nur vom Ausruhen geträumt
        self.vorsaetze, self.gesperrt = {}, {}      # handlung -> Vorsatz, handlung -> Versuche, ab denen er wieder träumen darf
        self.naechte = self.ablaeufe = self.verworfen = 0

    def voraus(self, handlung):
        v = self.vorsaetze.get(handlung)
        return v.voraus if v else {}

    def pruefe(self, handlung, lage, verlust, versuche):
        """Wach: Hält der Vorsatz, was der Traum versprach?"""
        v = self.vorsaetze.get(handlung)
        if not v or any(lage.get(k, 0) < n for k, n in v.voraus.items()):
            return
        v.probe.append(min(1.0, verlust))
        if len(v.probe) >= PROBE:
            if sum(v.probe) / len(v.probe) > (v.schaden_ohne + v.schaden_mit) / 2 + 0.05:
                del self.vorsaetze[handlung]
                self.gesperrt[handlung] = 2 * versuche
                self.verworfen += 1
            else:
                v.probe = v.probe[-PROBE // 2:]

    def traeume(self, g):
        """g: Kortex. Ändert nur Netze (aus echter Erfahrung) und Vorsätze."""
        self.naechte += 1
        if not g.netze:
            return
        if self.wiederholen:
            for (verb, frage), a in g.netze.akten.items():
                if len(a.y) >= a.naechste / 1.3 * 1.05 and len(a.y) >= 24:
                    g.netze._wachse(verb, frage, a)
        if not self.varianten:
            return
        plan = g.traumplan()
        gebraucht = {k for w in g.modell.wissen.values() for k in w.voraus if k.startswith("hat:")}
        tod = TOD + sum(min(n, 3) * plan.preis[k] for k, n in g.lage.items() if k in gebraucht and k in plan.preis)
        rng = np.random.default_rng([self.saat, g.nr, 77])
        for h, w in sorted(g.modell.wissen.items()):
            if w.versuche < max(self.genug, self.gesperrt.get(h, 0)) or not w.gut or max(w.verlust) < 0.1:
                continue
            verb, _, arg = h.partition(":")
            schaden, klappt = (g.netze.akten.get((verb, f)) for f in ("schaden", "gelingen"))
            if not schaden or not (schaden.netz or self.regel):
                continue
            lagen = [x for x in schaden.x if x.get("arg:" + arg)][-60:]
            if len(lagen) < self.genug:
                continue
            neu = self._beste(lagen, schaden, klappt if klappt and klappt.netz else None, w, plan, tod, rng)
            alt = self.vorsaetze.get(h)
            if neu is None:
                self.vorsaetze.pop(h, None)
            elif not alt or alt.voraus != neu.voraus:
                self.vorsaetze[h] = neu

    def _beste(self, lagen, schaden, klappt, w, plan, tod, rng):
        x = [lagen[i] for i in rng.integers(len(lagen), size=LAGEN)]
        dinge = belegt(schaden) if self.dinge and schaden.netz else ()
        dinge = [None] + sorted(k for k in dinge if plan.preis.get(k, 1e9) < 1e9 or plan.lage.get(k))
        ruhepreis = plan.preis.get("leben", 1e4)
        wuerfel = rng.random((3, RUNDEN, LAGEN))
        ohne = beste = None
        for ding in dinge:
            y = [{**m, ding: 1.0} for m in x] if ding else x
            extra = plan.kosten({ding: 1}) if ding else 0
            for ruhe in RUHE:
                kosten, verlust = self._ablauf(y, ruhe, schaden, klappt, w, ruhepreis, tod, wuerfel)
                self.ablaeufe += LAGEN
                kosten += extra / 5             # ein Gegenstand hält mehrere Einsätze
                r = kosten, {**({ding: 1} if ding else {}), **({"leben": ruhe} if ruhe else {})}, verlust
                if ohne is None:
                    ohne = beste = r
                elif kosten < beste[0]:
                    beste = r
        if beste[0] > self.sparsam * ohne[0]:
            return None
        return Vorsatz(beste[1], ohne[2], beste[2])

    @staticmethod
    def _ablauf(x, ruhe, schaden, klappt, w, ruhepreis, tod, wuerfel):
        """Träumt viele Abläufe zugleich: ausruhen, versuchen, bis es klappt oder tödlich endet. -> (Kosten, Schaden je Versuch)"""
        def stelle(a):
            if a is None or not a.netz:
                return None
            z, n = a.netz._zahlen(x), a.netz.namen
            return z, n.index("leben") if "leben" in n else None

        def sage(a, zs, leben):
            z, i = zs
            if i is not None:
                z[:, i] = np.clip((leben - a.netz.mitte[i]) / a.netz.breite[i], -4, 4)
            return a.netz._vor(z)[1].mean(0)
        zs, zk = stelle(schaden), stelle(klappt)
        leben = np.array([m.get("leben", 1.0) for m in x])
        kosten, wach = np.zeros(len(x)), np.ones(len(x), bool)
        summe = zahl = 0.0
        gemerkt = np.minimum(1.0, np.array(w.verlust))
        for r in range(wuerfel.shape[1]):
            fehlt = np.maximum(0, ruhe - leben) * wach
            kosten += fehlt * ruhepreis
            leben = leben + fehlt
            if zs:
                s = np.clip(sage(schaden, zs, leben) + schaden.rest[(wuerfel[0, r] * len(schaden.rest)).astype(int)], 0, 1)
            else:
                s = gemerkt[(wuerfel[0, r] * len(gemerkt)).astype(int)]
            p = sage(klappt, zk, leben) if klappt else w.p_ok
            kosten += wach * w.dauer / 20
            summe, zahl = summe + (s * wach).sum(), zahl + wach.sum()
            tot = wach & (s >= leben)
            kosten += tot * tod
            leben = np.where(wach, leben - s, leben)
            wach = wach & ~tot & (wuerfel[1, r] >= p)
            if not wach.any():
                break
        return float((kosten + wach * tod / 4).mean()), float(summe / max(zahl, 1))
