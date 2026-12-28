"""Gehirn: verbindet die Bereiche. Eingabe: Wahrnehmung und Ergebnis, Ausgabe: Handlung mit Begründung."""
import random
from dataclasses import dataclass, replace

from . import ziele
from .gedaechtnis import Ortsgedaechtnis, Tagebuch
from .lage import aenderung, lage_aus
from .lernen import erfuellt, lerne
from .merkmale import merkmale
from .neugier import Neugier
from .planung import UNENDLICH, Plan, aufschlag, entfernung
from .weltmodell import Weltmodell, ursachen


@dataclass
class Schalter:
    """Jeder Bereich einzeln abschaltbar, um zu messen, ob er etwas bringt."""
    gedaechtnis: bool = True
    beduerfnisse: bool = True
    weltmodell: bool = True
    neugier: bool = True
    planung: bool = True
    bremse: bool = True
    vorsicht: bool = True       # Neugier hält Abstand zu Gefährlichem
    satt: bool = True           # satt gescheitertes Essen spricht nicht gegen das Essen
    billig_zuerst: bool = True  # billigste Zutat zuerst holen, kein Pendeln
    netze: str = "wachsend"     # "" aus, "wachsend" nur wo Regeln versagen, "immer" überall (Vergleich)
    stufen: bool = False        # erst grob: was das ganze Vorhaben braucht; davon hier gleich genug mitnehmen
    muster: bool = False        # Unbekanntes nach Ähnlichem einschätzen
    begriffe: str = ""          # eigene Begriffe: "" aus, "oder", "und", "beide"


class Gehirn:
    ABSCHWEIFEN = 0.10          # so oft folgt es der Neugier, obwohl es einen Plan hat

    ZWEIFEL = 0.3               # so oft wird eine vermutete Voraussetzung überprüft
    VERBOTEN = 0.5              # ab dieser Todesgefahr bremst es sich ganz
    WAGNIS = 0.25               # mehr Todesgefahr nimmt die Neugier mit Vorsicht nicht in Kauf
    AUSGERUHT = 0.85            # so viel Leben braucht sie für unbekannte Gefahren
    RESERVE = 0.8               # sie rechnet dabei, als hätte sie nur so viel von ihrem Leben
    GEDULD = 12                 # so viele Schritte bleibt es höchstens an einem Vorhaben
    VORRAT = 24                 # mehr nimmt es auf Vorrat nicht mit
    SAMMELN = 0.3               # Gewicht von Sammeln gegenüber Ausprobieren

    def __init__(self, hallo, fernziele=(), saat=0, schalter=None, tagebuch=None, grundwissen=None,
                 mitschreiben=False):
        self.s = schalter or Schalter()
        self.fernziele = [tuple(z) for z in fernziele]
        self.saat, self.welt = saat, hallo.get("welt")
        self.mitschrift = [] if mitschreiben else None      # Erfahrungen ohne Orte, fürs Grundwissen
        self.weite = hallo.get("sichtweite") or 16
        self.faehig = {}
        for f in hallo["faehigkeiten"]:
            a = (f.get("argumente") or [None])[0]
            self.faehig[f["name"]] = a
        self.orte, self.modell, self.neugier = Ortsgedaechtnis(), Weltmodell(satt=self.s.satt), Neugier()
        self.netze = None
        if self.s.netze:
            try:
                from .netze import WachsendeNetze   # numpy wird nur hier gebraucht
                self.netze = WachsendeNetze(saat, immer=self.s.netze == "immer")
            except ImportError:                 # läuft auch ohne, dann wie vor den Netzen
                print("Hinweis: numpy fehlt, Kortex läuft ohne Netze.")
                self.s = replace(self.s, netze="", vorsicht=False)
        self.oder = self.und = None
        self.vorhaben = None                    # Stufen: [grobes Ziel der Neugier, übrige Schritte, Menge davon am Anfang]
        self.zuletzt_h = None
        self.zuletzt = None                     # (handlung, dabei bekommene Dinge), wenn die letzte gelang
        if self.s.muster:
            from .muster import Muster
            self.neugier.muster = self.modell.muster = Muster()
        if self.s.begriffe:
            from .begriffe import OderBegriffe, UndBegriffe
            self.oder = OderBegriffe() if self.s.begriffe in ("oder", "beide") else None
            self.und = UndBegriffe(saat) if self.s.begriffe in ("und", "beide", "und ohne hat") else None
        self.besiegt, self.bekannt = {}, {"block": set(), "wesen": set(), "gegenstand": set()}
        self.tempo = 5.0                        # Ticks je Block, wird gelernt
        self.nr, self.bisher, self.w, self.lage = 0, None, None, None
        self.warum = ""
        self.tagebuch = Tagebuch(tagebuch) if tagebuch else None
        if self.tagebuch:
            self.welt, grundwissen = self.tagebuch.beginne(self.welt, grundwissen)
        if grundwissen:
            grundwissen.gib_an(self)
        if self.tagebuch:
            for e in self.tagebuch.alle():      # dasselbe Leben geht weiter
                self._verarbeite(e)

    # --- Wahrnehmen und Lernen -------------------------------------------------

    def wahrnehmen(self, w):
        """Neue Wahrnehmung ohne abgeschlossene Handlung (z. B. nach dem Start)."""
        self._sieh(w)
        self.w, self.lage = w, lage_aus(w, self.besiegt)
        if self.oder:
            self.oder.ergaenze(self.lage)

    def _sieh(self, w):
        if not self.s.gedaechtnis:
            self.orte.leeren()
        bl, we = w.get("bloecke") or [], w.get("wesen") or []
        self.bekannt["block"].update(b["name"] for b in bl)
        self.bekannt["wesen"].update(x["art"] for x in we)
        self.bekannt["gegenstand"].update(w.get("inventar") or {})
        self.orte.sieh([(b["name"], b["pos"]) for b in bl] + [(x["art"], x["pos"]) for x in we],
                       w["ich"]["pos"], w["ich"].get("dimension"), w["t"], self.weite)

    def erlebe(self, handlung, ergebnis, danach, ereignisse=()):
        """Eine Handlung ist zu Ende: speichern, dann daraus lernen."""
        e = {"vor": self.w, "handlung": handlung, "ergebnis": ergebnis, "nach": danach,
             "ereignisse": list(ereignisse), "bisher": self.bisher}
        if self.tagebuch:
            self.tagebuch.schreibe(self.nr, e)
        self._verarbeite(e)

    def _verarbeite(self, e):
        if self.w is None or self.w["t"] != e["vor"]["t"]:
            self.wahrnehmen(e["vor"])
        vor, w0, h, erg = self.lage, self.w, e["handlung"], e["ergebnis"]
        tot = any(x["art"] == "tod" for x in e["ereignisse"])
        for x in e["ereignisse"]:
            if x["art"] == "besiegt":
                a = x["daten"]["art"]
                self.besiegt[a] = self.besiegt.get(a, 0) + 1
        self.bisher = e["bisher"]
        self.wahrnehmen(e["nach"])
        self.nr += 1
        delta = {k: v for k, v in aenderung(vor, self.lage).items() if not k.startswith("begriff:")}
        ok = bool(erg["ok"]) and not tot
        dauer = max(1, e["nach"]["t"] - w0["t"])
        schaden = sum((x.get("daten") or {}).get("menge") or 0 for x in e["ereignisse"] if x["art"] == "schaden")
        verlust = 1.0 if tot else max(schaden, -delta.get("leben", 0), 0)
        if h.startswith("gehe_zu:") and ok:
            d = entfernung(w0["ich"]["pos"], e["nach"]["ich"]["pos"])
            if d > 1:
                self.tempo += 0.1 * (dauer / d - self.tempo)
        self.zuletzt_h = h
        self.zuletzt = (h, [k for k, n in delta.items() if n > 0 and k.startswith("hat:")]) if ok else None
        wo = self._gebiet(e["nach"])
        neue_gegend = wo != self._gebiet(w0)
        x = {k: v for k, v in merkmale(w0, vor, h.partition(":")[2]).items() if not k.startswith("hat:")}
        erfahrung = h, vor, delta, ok, dauer, verlust, erg.get("fehlt"), neue_gegend, x
        if self.mitschrift is not None:
            self.mitschrift.append(erfahrung)
        if self.s.weltmodell:
            if self.und and erfuellt(self.modell.erwarte(h)[0], vor):
                alt = self.modell.wissen.get(h)
                alt = alt.verlust if alt else self.modell.verluste.get(h.partition(":")[0]) or (0.0,)
                self.und.lerne(h, x if "ohne" in self.s.begriffe else {**x, **{k: 1.0 for k in vor if k.startswith("hat:")}}, verlust, sum(alt) / len(alt))
            lerne(erfahrung, self.modell, self.neugier, self.netze, wo if neue_gegend else None)
            if self.oder and self.oder.lerne(self.modell, h):
                self.oder.ergaenze(self.lage)

    def _einschaetzen(self, h, voraus, p, leben=None):
        """-> (gelingen, todesgefahr). Wo ein Netz mitredet und die Lage passt, zählt das Netz."""
        leben, risiko = self.lage.get("leben", 1) if leben is None else leben, None
        if self.netze and erfuellt(voraus, self.lage):
            x = merkmale(self.w, self.lage, h.partition(":")[2])
            netz_p, risiko = self.netze.gelingen(h, x), self.netze.risiko(h, x, leben)
            p = p if netz_p is None else netz_p
        if risiko is None and self.und and self.und.lagen and erfuellt(voraus, self.lage):
            risiko = self.und.risiko(h, merkmale(self.w, self.lage, h.partition(":")[2]), leben)
        if not self.s.bremse:
            return p, 0
        return p, self.modell.risiko(h, leben) if risiko is None else risiko

    @staticmethod
    def _gebiet(w):
        x, _, z = w["ich"]["pos"]
        return w["ich"].get("dimension"), x // 16, z // 16

    # --- Entscheiden -----------------------------------------------------------

    def _moeglich(self):
        """Alle Handlungen, die es überhaupt kennt."""
        dim = self.w["ich"].get("dimension")
        for name, a in self.faehig.items():
            if a is None:
                yield name
            elif a["art"] == "ort":
                for d, x in sorted(self.orte.orte, key=str):
                    if d == dim and "nahe:" + x not in self.lage:
                        yield f"{name}:{x}"
            else:
                for x in a.get("werte") or sorted(self.bekannt[a["art"]]):
                    yield f"{name}:{x}"

    def _optionen(self):
        dim, pos = self.w["ich"].get("dimension"), self.w["ich"]["pos"]
        o, jetzt = {}, ursachen(self.lage)
        for h in self._moeglich():
            voraus, folgen, p, dauer = self.modell.erwarte(h)
            w = self.modell.wissen.get(h)
            if w and not w.gut and self.neugier.neues(
                    h, jetzt, self.modell, {k: n for k, n in voraus.items() if k not in jetzt}) == 0 and all(
                    self.lage.get(k, 0) >= n for k, n in voraus.items() if not k.startswith("nahe:")):
                continue                        # so schon gescheitert und nichts Neues dazugekommen
            if "hunger" in folgen and w and self.lage.get("hunger", 1) > w.satt_ab:
                continue                        # satt
            if "leben" in folgen and self.lage.get("hunger", 1) < w.hunger_ab:
                voraus = {**voraus, "hunger": w.hunger_ab}      # hungrig heilt es nicht: erst essen
            p, risiko = self._einschaetzen(h, voraus, p)
            verb, _, arg = h.partition(":")
            a = self.faehig[verb]
            if a and a["art"] == "ort":
                dauer = self.tempo * entfernung(pos, self.orte.naechster(arg, dim, pos))
                voraus, folgen = {}, {"nahe:" + arg: folgen.get("nahe:" + arg, (0.9, 1))}
            if risiko > self.VERBOTEN:
                continue
            o[h] = (voraus, folgen, p, aufschlag(1 + dauer / 20, risiko))
        for b, teile in self.oder.teile.items() if self.oder else ():
            for h, (voraus, folgen, p, kosten) in o.items():    # wer ein Teil besorgt, erfüllt den Begriff
                if da := [folgen[k][0] for k in teile if k in folgen]:
                    o[h] = voraus, {**folgen, b: (max(da), 1)}, p, kosten
        for d, x in self.orte.orte:             # Dinge in anderen Dimensionen: erst hinüber, dann hingehen
            if d != dim:
                for verb, a in self.faehig.items():
                    if a and a["art"] == "ort":
                        o[f"{verb}:{x}@{d}"] = ({f"in:{d}": 1}, {"nahe:" + x: (0.9, 1)}, 0.9, 30)
        return o

    def entscheide(self):
        """-> (handlung, fähigkeit, argumente)"""
        zufall = random.Random(f"{self.saat}/{self.nr}")
        moeglich = list(self._moeglich())
        h = None
        plan = Plan(self.lage, self._optionen(), self.s.billig_zuerst) if self.s.weltmodell else None
        liste = ziele.reihenfolge(self.lage, self.fernziele, self.bisher, self.s.beduerfnisse)
        fern = sorted((z for z in liste if z[1] == "fernziel"),
                      key=lambda z: plan.preis.get(z[2][0], UNENDLICH) if plan else 0)
        for wert, art, ziel in [z for z in liste if z[1] != "fernziel"] + fern:
            if art == "fernziel" and zufall.random() < self.ABSCHWEIFEN:
                break
            kette = plan.schritte(ziel[0]) if plan else None
            if not kette or (not self.s.planung and len(kette) > 1):
                continue
            k = kette[-1]
            if "@" in k:
                continue
            if self.s.stufen and art == "fernziel" and (mehr := self._gleich_genug(plan, {ziel[0]: ziel[1]}, ziel[0])):
                h, self.bisher = mehr, art
                break
            if zufall.random() < self.ZWEIFEL:
                k = self._zweifel(kette) or k
            h, self.bisher = k, art
            self.warum = f"{art}: {ziel[0]} über " + " < ".join(kette[:6])
            break
        if h is None and self.s.stufen:
            h = self._bleib_dran(plan)
            self.bisher = "neugier"
        if h is None:
            h = self._neugierig(moeglich, plan, zufall)
            self.bisher = "neugier"
        verb, _, arg = h.partition(":")
        a = self.faehig[verb]
        if a is None:
            return h, verb, {}
        ich = self.w["ich"]
        wert = list(self.orte.naechster(arg, ich.get("dimension"), ich["pos"])) if a["art"] == "ort" else arg
        return h, verb, {a["name"]: wert}

    def _bleib_dran(self, plan):
        """Stufen: ein angefangenes Vorhaben der Neugier zu Ende bringen, statt bei jedem Schritt neu zu wählen."""
        if not self.vorhaben or not plan:
            return None
        x, rest, menge = self.vorhaben
        hat = x.startswith("hat:")
        if rest <= 0 or hat and self.lage.get(x, 0) > menge or not hat and self.zuletzt_h == x or not hat and x not in plan.optionen:
            self.vorhaben = None
            return None
        kette = plan.schritte(x) if hat else plan.schritte_zu(x)
        if not kette or "@" in kette[-1] or self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2]):
            self.vorhaben = None
            return None
        self.vorhaben[1] -= 1
        ziel = {x: menge + 1} if hat else plan.optionen[x][0]
        if mehr := self._gleich_genug(plan, ziel, x):
            return mehr
        self.warum = f"neugier: {x} (bleibt dran) über " + " < ".join(kette[:6])
        return kette[-1]

    def _gleich_genug(self, plan, ziele, name):
        """Stufen: Reicht das eben Geholte für das ganze Vorhaben? Sonst noch einmal, solange es hier geht."""
        if not self.zuletzt:
            return None
        h, dinge = self.zuletzt
        o = plan.optionen.get(h)
        if not dinge or not o or not erfuellt(o[0], self.lage) or h.partition(":")[0] == "angreifen" and self.lage.get("leben", 1) < 0.7:
            return None
        verbraucht = {k for w in self.modell.wissen.values() for k in w.verbraucht}
        bedarf = plan.gesamt(ziele, verbraucht)
        for f in dinge:
            if self.lage.get(f, 0) < min(bedarf.get(f, 0), self.VORRAT) and plan.weg.get(f) == h:
                self.warum = f"{'fernziel' if name.startswith('besiegt:') else 'neugier'}: {name} braucht insgesamt {bedarf[f]:.0f} {f}, gleich mitnehmen"
                return h
        return None

    def _zweifel(self, kette):
        """Aberglaube prüfen: Geht es vielleicht auch ohne die vermutete Voraussetzung?"""
        jetzt = ursachen(self.lage)
        for h in kette[:-1]:
            w = self.modell.wissen.get(h)
            if w and w.gut and self.neugier.neues(h, jetzt, self.modell) >= 1 and all(
                    self.lage.get(k, 0) >= n for k, n in w.voraus.items() if k in w.verbraucht or k == "nahe:" + w.arg):
                return h
        return None

    def _mut(self, h, voraus, p):
        """1 = ungefährlich, 0 = lässt die Neugier bleiben."""
        leben = self.lage.get("leben", 1)
        w = self.modell.wissen.get(h)
        if leben < self.AUSGERUHT and (not w or w.versuche < 3):
            risiko = self.modell.ahnung(h, leben)       # Unbekanntes, das gefährlich sein kann: nur ausgeruht
        else:
            risiko = self._einschaetzen(h, voraus, p, self.RESERVE * leben)[1]
        return (1 - risiko) ** 2 if risiko <= self.WAGNIS else 0

    def _neugierig(self, moeglich, plan, zufall):
        if not self.s.neugier:
            self.warum = "zufall"
            return zufall.choice(moeglich)
        jetzt = ursachen(self.lage)
        kandidaten = []
        for h in moeglich:
            voraus, _, p, dauer = self.modell.erwarte(h)
            fehlt = {k: n for k, n in voraus.items() if self.lage.get(k, 0) < n}
            v = self.neugier.wert(h, jetzt, self.modell, fehlt)
            weg = 0
            if fehlt:                           # erst Voraussetzungen schaffen, dann ausprobieren
                weg = plan.kosten(fehlt) if plan and self.s.planung and h in plan.optionen else UNENDLICH
                if weg == UNENDLICH:
                    v, weg = 0.02 * v, 0
            v /= (1 + (dauer / 20 + weg) / 10) ** 0.5
            if self.s.vorsicht:
                v *= self._mut(h, voraus, p)
            elif risiko := self._einschaetzen(h, voraus, p)[1]:
                v *= (1 - risiko) ** 2 if risiko <= self.VERBOTEN else 0
            kandidaten.append((v + 1e-6 * zufall.random(), h, bool(weg)))
        if plan and self.s.planung:             # oder etwas besorgen, das neue Versuche möglich macht
            gebraucht = {k for w in self.modell.wissen.values() for k in w.voraus}
            if self.oder:
                gebraucht |= {k for b in gebraucht & self.oder.teile.keys() for k in self.oder.teile[b]}
            for f, preis in plan.preis.items():
                w = self.modell.wissen.get(plan.weg.get(f))
                if f.startswith("hat:") and w and w.gut:
                    v = self.SAMMELN * self.neugier.sammelwert(f, self.lage, gebraucht) / (1 + preis / 10) ** 0.5
                    kandidaten.append((v, f, True))
        for v, x, mit_plan in sorted(kandidaten, reverse=True):
            if not mit_plan:
                self.warum = f"neugier: {x} ({v:.2f})"
                return x
            kette = plan.schritte(x) if x.startswith("hat:") else plan.schritte_zu(x)
            if kette and "@" not in kette[-1]:
                if self.s.vorsicht and not self._mut(kette[-1], *self.modell.erwarte(kette[-1])[::2]):
                    continue
                if self.s.stufen and len(kette) > 1:
                    self.vorhaben = [x, self.GEDULD, self.lage.get(x, 0)]
                self.warum = f"neugier: {x} ({v:.2f}) über " + " < ".join(kette[:6])
                return kette[-1]
        return moeglich[0]
