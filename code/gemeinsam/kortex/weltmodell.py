"""Weltmodell auf Ebene der Fähigkeiten: Was braucht eine Handlung, was bewirkt sie, wie gefährlich ist sie?

Gelernt wird nur aus eigenen Versuchen. Handlung = "fähigkeit:argument", z. B. "abbauen:stone".
- Voraussetzungen: Was war bei JEDEM Erfolg da? Davon zählt, was verbraucht wurde
  oder was Fehlschläge erklärt (weil es dort fehlte).
- Folgen: Wie oft und wie stark änderte sich ein Fakt bei Erfolg?
- Übertragen: Hat "abbauen:X" bei mehreren X zu "hat:X" geführt, wird das auch für neue X erwartet.
Folgen, Gefahr und Erfolgsquote stammen aus den letzten Versuchen, damit sich das Modell anpasst.
"""
import math
from collections import deque

FENSTER = 40
KOERPER = ("leben", "hunger", "wach", "sicher")
SPUERBAR = 0.03         # kleinere Änderungen an Leben/Hunger sind nur vergangene Zeit


def ursachen(lage):
    """Nur diese Fakten kommen als Voraussetzung in Frage."""
    return {k: v for k, v in lage.items() if k not in KOERPER and not k.startswith(("besiegt:", "in_hand:"))}


class Fehlschlag(dict):
    """Ursachen, die bei einem Fehlschlag da waren; neugier.py merkt sie sich daran als Bits."""
    bits = None
    hunger = 0                  # so satt war es dabei


class Wissen:
    """Alles, was über eine einzelne Handlung bekannt ist."""

    ZUFALL = 0.1                                # ab hier gilt ein Zusammenhang als überzeugend

    haelt = ""                                  # auch für ältere gespeicherte Zustände
    SELTEN, SICHER = 0.2, 0.01                  # so selten bringt die Fähigkeit sonst etwas ein; so unwahrscheinlich muss Zufall dann sein

    def __init__(self, arg, satt=True, satt_genau=True, zufall_pruefen=True):
        self.anderswo = ()                      # was auch andere Handlungen schon eingebracht haben
        self.nebenbei = None                    # Anteil, zu dem andere Handlungen dieser Fähigkeit etwas einbringen (None = unbekannt)
        self.zufall_pruefen = zufall_pruefen
        self.gesehen = None                     # Beobachtung aus oeffner.py: wann es ging und wann nicht
        arg, _, self.haelt = arg.partition("|")   # was er dabei in der Hand hielt, siehe haende.py
        self.arg, self.satt, self.satt_genau = arg, satt, satt and satt_genau
        self.immer = None                       # bei jedem Erfolg vorhanden (kleinste Menge)
        self.gut = deque(maxlen=FENSTER)        # (lage vorher, änderung)
        self.schlecht = []                      # nur die am besten ausgestatteten Fehlschläge
        self.letzte = deque(maxlen=FENSTER)     # (ursachen, ok, hunger)
        self.verlust = deque(maxlen=FENSTER)    # verlorenes Leben je Versuch
        self.schlimmstes = 0.0
        self.dauer, self.versuche, self.fehler = 100.0, 0, 0
        self.seit = 0                           # eigene Versuche, nicht aus dem Grundwissen
        self.ernsthaft = 0                      # Versuche, bei denen da war, worauf sich die Handlung richtet
        self.hinweis = {}                       # "fehlt" vom Körper
        self.verbraucht = set()                 # Voraussetzungen, die sicher sind
        self.voraus, self.folgen, self.p_ok = {}, {}, 0.5
        self.satt_ab = 1.0                      # darüber macht die Handlung nicht mehr satt
        self.hunger_ab = 0.0                    # darunter heilt die Handlung nicht

    def lerne(self, vor, delta, ok, dauer, verlust, fehlt, vergessen=True):
        self.versuche += 1
        self.ernsthaft += not self.arg or "nahe:" + self.arg in vor or "hat:" + self.arg in vor
        self.seit += 1
        self.dauer += (dauer - self.dauer) / min(self.versuche, 10)
        self.verlust.append(verlust)
        self.schlimmstes = max(self.verlust)
        u = ursachen(vor)
        self.letzte.append((u, ok, vor.get("hunger", 1)))
        if ok:
            self.gut.append((vor, delta))
            self.immer = u if self.immer is None else {k: min(v, u[k]) for k, v in self.immer.items() if k in u}
        else:
            self.fehler += 1
            if fehlt:
                self.hinweis = {"hat:" + k: n for k, n in fehlt.items()}
            neu = Fehlschlag(u)
            if self.satt_genau:                 # ein Fehlschlag im satten Zustand ersetzt keinen im hungrigen
                neu.hunger = vor.get("hunger", 1)
            if not any(g.hunger <= neu.hunger and all(g.get(k, 0) >= v for k, v in u.items()) for g in self.schlecht):
                self.schlecht = [g for g in self.schlecht if g.hunger < neu.hunger or any(
                    u.get(k, 0) < v for k, v in g.items())][-FENSTER:] + [neu]
            zuletzt = list(self.letzte)[-12:]   # klappt trotz allem nicht mehr: Welt hat sich geändert
            if vergessen and self.gut and len(zuletzt) == 12 and self.seit >= 12 and not any(o for _, o, _ in zuletzt) and all(
                    self._sollte_gehen(x, hunger) for x, _, hunger in zuletzt):
                self.gut.clear()
                self.immer = None
        self._auswerten()

    def _sollte_gehen(self, u, hunger):
        """Satt scheitert Essen: Das sagt nichts gegen das Essen."""
        return (not self.satt or hunger <= self.satt_ab) and all(u.get(k, 0) >= n for k, n in self.voraus.items())

    def _auswerten(self):
        self.satt_ab = 1.0
        if not self.gut:
            self.voraus, self.folgen = dict(self.hinweis), {}
            self.p_ok = 0.3 / (1 + self.fehler)
            return
        n = len(self.gut)
        summe, zahl, brauch = {}, {}, {}
        for _, d in self.gut:
            for k, v in d.items():
                if k in KOERPER:
                    continue
                if v > 0:
                    summe[k] = summe.get(k, 0) + v
                    zahl[k] = zahl.get(k, 0) + 1
                elif k in self.immer and k.startswith("hat:"):
                    brauch.setdefault(k, []).append(-v)
        self.folgen = {k: (zahl[k] / n, summe[k] / zahl[k]) for k in summe if not self._nebenbei(k, zahl[k], n)}
        for b in KOERPER:                       # nur Versuche, bei denen noch etwas zu füllen war
            platz = [(vor.get("hunger", 1), d.get(b, 0)) for vor, d in self.gut if vor.get(b, 1) < 0.9]
            plus = [(h, d) for h, d in platz if d >= SPUERBAR]
            if plus:
                self.folgen[b] = (len(plus) / len(platz), sum(d for _, d in plus) / len(plus))
                if b == "hunger" and self.satt:
                    self.satt_ab = max(vor.get("hunger", 1) for vor, _ in self.gut)
                if b == "leben":
                    self.hunger_ab = min(h for h, _ in plus)
        voraus = {k: min(self.immer[k], min(v)) for k, v in brauch.items() if len(v) >= 0.8 * n}
        self.verbraucht = set(voraus)
        offen = [f for f in self.schlecht if f.hunger <= self.satt_ab and all(f.get(k, 0) >= v for k, v in voraus.items())]
        while offen:                            # welcher fehlende Fakt erklärt die meisten Fehlschläge?
            best, wert, menge = None, (), 0
            ort = any(k.startswith("nahe:") for k in voraus)
            for k, v in self.immer.items():
                if ort and k.startswith("nahe:"):
                    continue                    # man ist immer nur an einem Ort
                if self.zufall_pruefen and k.startswith("nahe:") and k[5:] != self.arg and self._zufaellig(k):
                    continue                    # stand vielleicht bloß daneben
                da = [n for f in offen if (n := f.get(k, 0)) < v]
                if not da:
                    continue
                g = max(da) + 1                 # bei Gleichstand gewinnt die einfachste Erklärung
                w = (k.partition(":")[2] == self.arg, len(da), k.startswith("hat:"), -g, k)
                if w > wert:
                    best, wert, menge = k, w, g
            if best is None:
                break
            voraus[best] = max(voraus.get(best, 0), menge)
            offen = [f for f in offen if f.get(best, 0) >= menge]
        if self.gesehen and "hunger" not in self.folgen:      # satt geht Essen nicht: Da fehlt kein Ding
            voraus.update(self.gesehen.erklaere(voraus, "nahe:" + self.arg))
        if self.haelt:                          # ohne beides hat er es nie versucht
            voraus.update({k: 1 for k in ("hat:" + self.haelt, "nahe:" + self.arg) if k in self.immer and k not in voraus})
        self.voraus = voraus
        passend = [ok for u, ok, hunger in self.letzte if ok or self._sollte_gehen(u, hunger)]
        self.p_ok = (sum(passend) + 0.5) / (len(passend) + 1)

    def _nebenbei(self, fakt, mal, n):
        """Kam das wohl nur zufällig dazu, etwa aufgehoben beim Hinstellen? Wo Zuwachs üblich ist oder das Ding neu, genügt ein Mal."""
        if self.nebenbei is None or self.nebenbei >= self.SELTEN or fakt not in self.anderswo:
            return False
        q = max(self.nebenbei, 0.02)
        return sum(math.comb(n, i) * q ** i * (1 - q) ** (n - i) for i in range(mal, n + 1)) > self.SICHER

    def _zufaellig(self, fakt):
        """Könnte der Fakt auch durch Zufall bei jedem Erfolg da gewesen sein? (Fishers exakter Test)"""
        mit = sum(fakt in u for u, _, _ in self.letzte)
        gut = sum(ok for _, ok, _ in self.letzte)
        return math.comb(mit, gut) > self.ZUFALL * math.comb(len(self.letzte), gut)

    def risiko(self, leben):
        """Anteil der Versuche, die mit dem jetzigen Leben tödlich gewesen wären."""
        if self.schlimmstes < leben:
            return 0.0
        return sum(v >= leben for v in self.verlust) / len(self.verlust)


class Weltmodell:
    GENUG_GESEHEN = 5           # so viele gelungene andere Handlungen, bis es weiß, was eine Fähigkeit sonst bringt

    def __init__(self, vergessen=True, satt=True, satt_genau=True, tod_zaehlt=True, zufall_pruefen=True, folge_pruefen=True):
        self.einstellungen = {"satt": satt, "satt_genau": satt_genau, "tod_zaehlt": tod_zaehlt, "zufall_pruefen": zufall_pruefen, "folge_pruefen": folge_pruefen}
        self.folge_pruefen = folge_pruefen      # aus: ein einziges Mal genügt immer
        self.quellen = {}                       # fakt -> Handlungen, die ihn je einbrachten
        self.zuwachs = {}                       # fähigkeit -> {handlung: (gelungen, davon mit Zuwachs)}
        self.zufall_pruefen = zufall_pruefen    # aus: hält alles für nötig, was bei jedem Erfolg daneben stand (Aberglaube)
        self.tod_zaehlt = tod_zaehlt            # aus: Wer mittendrin stirbt, weiß nicht, ob es geklappt hätte
        self.satt_genau = satt_genau            # aus: satt gescheitertes Essen erklärt es mit fehlenden Dingen (Aberglaube)
        self.muster = None                      # schätzt die Gefahr von Unbekanntem nach Ähnlichem
        self.satt = satt                        # aus: satt gescheitertes Essen zählt als Fehlschlag (nur zum Vergleich)
        self.vergessen = vergessen              # aus: für Grundwissen, wo Fehlschläge aus mehreren Leben gemischt ankommen
        self.wissen = {}                        # handlung -> Wissen
        self.oeffner = None                     # lernt aus "geht", was Handlungen möglich macht
        self.bedarf = {}                        # handlung -> {fakt: menge}, vom Körper gemeldet ("braucht")
        self.varianten = {}                     # handlung -> alle je gemeldeten Rezepte dafür, z. B. mit Eichen- oder Birkenbrettern
        self.muster_folge, self.muster_voraus = {}, {}
        self.verluste = {}                      # fähigkeit -> verlorenes Leben bei den letzten Versuchen
        self.wichtig = {}                       # fähigkeit -> Vorsilben, auf die es bisher ankam

    def lerne(self, handlung, vor, delta, ok, dauer, verlust, fehlt=None):
        verb, _, arg = handlung.partition(":")
        w = self.wissen.get(handlung)
        if w is None:
            w = self.wissen[handlung] = Wissen(arg, self.satt, self.satt_genau, self.zufall_pruefen)
        self.verluste.setdefault(verb, deque(maxlen=FENSTER)).append(verlust)
        if verlust >= vor.get("leben", 1) and not ok and not self.tod_zaehlt:
            w.versuche += 1
            w.verlust.append(verlust)
            w.schlimmstes = max(w.verlust)
            return
        if self.oeffner:
            w.gesehen = self.oeffner.fall.get(handlung)
        if self.folge_pruefen:
            z = self.zuwachs.setdefault(verb, {})
            if ok:
                n, plus = z.get(handlung, (0, 0))
                z[handlung] = n + 1, plus + any(v > 0 and k.startswith("hat:") for k, v in delta.items())
                for k, v in delta.items():
                    if v > 0 and k.startswith("hat:"):
                        self.quellen.setdefault(k, set()).add(handlung)
            w.anderswo = {k for k, q in self.quellen.items() if q - {handlung}}
            andere = [x for h, x in z.items() if h != handlung]
            n = sum(a for a, _ in andere)
            w.nebenbei = sum(b for _, b in andere) / n if n >= self.GENUG_GESEHEN else None
        w.lerne(vor, delta, ok, dauer, verlust, fehlt, self.vergessen)
        self._muster(verb)

    def melde_bedarf(self, handlung, bedarf):
        self.bedarf[handlung] = bedarf
        if bedarf not in (v := self.varianten.setdefault(handlung, [])):
            v.append(bedarf)

    def waehle_rezepte(self, plan, lage):
        """Von mehreren Rezepten für dasselbe gilt das, was nach dem letzten Plan am leichtesten zu besorgen ist."""
        for h, v in self.varianten.items():
            if len(v) > 1:                      # bei Gleichstand bleibt das bisherige
                self.bedarf[h] = min(v, key=lambda b: (plan.kosten(b, lage), b != self.bedarf.get(h)))

    def _muster(self, verb):
        """Regeln über Namen: Welche Vorsilbe passt bei dieser Fähigkeit zum Argument?"""
        ws = [w for h, w in self.wissen.items() if h.partition(":")[0] == verb and w.arg and w.gut]
        for ziel, quelle in ((self.muster_folge, "folgen"), (self.muster_voraus, "voraus")):
            z = {}
            for w in ws:
                for k in getattr(w, quelle):
                    vs, _, name = k.partition(":")
                    if name == w.arg:
                        z[vs] = z.get(vs, 0) + 1
            ziel[verb] = [vs for vs, n in sorted(z.items()) if len(ws) >= 2 and n >= 0.6 * len(ws)]
        if len(ws) >= 3:
            self.wichtig[verb] = {k.partition(":")[0] for w in ws for k in w.voraus}

    def bringt(self, verb):
        """Anteil der gelungenen Handlungen dieser Fähigkeit, die etwas einbrachten"""
        ws = [w for h, w in self.wissen.items() if h.partition(":")[0] == verb and w.gut]
        return sum(any(k.startswith("hat:") for k in w.folgen) for w in ws) / len(ws) if ws else 0.0

    def gewicht(self, verb):
        """-> (Vorsilben, auf die es ankommt, oder None = alle; zählt von den Orten nur der eigene?)"""
        wichtig = self.wichtig.get(verb)        # Werkzeug kann immer eine Rolle spielen
        return wichtig and wichtig | {"hat", "hungrig"}, "nahe" in self.muster_voraus.get(verb, ())

    def erwarte(self, handlung):
        """-> (voraussetzungen, folgen {fakt: (wahrscheinlichkeit, menge)}, p_ok, dauer)"""
        verb, _, arg = handlung.partition(":")
        arg, _, ding = arg.partition("|")
        if ding:
            voraus, *rest = self._erwarte(handlung, verb, arg)
            return {**voraus, "in_hand:" + ding: 1}, *rest
        return self._erwarte(handlung, verb, arg)

    def _erwarte(self, handlung, verb, arg):
        w = self.wissen.get(handlung)
        if w and w.gut:
            return self.bedarf.get(handlung, w.voraus), w.folgen, w.p_ok, w.dauer
        voraus = {vs + ":" + arg: 1 for vs in self.muster_voraus.get(verb, ())}
        folgen = {vs + ":" + arg: (1.0, 1) for vs in self.muster_folge.get(verb, ())}
        if handlung in self.bedarf:
            voraus = self.bedarf[handlung]
            return (voraus, folgen, w.p_ok, w.dauer) if w else (voraus, folgen, 0.3, 100.0)
        if w:
            voraus.update(w.voraus)
            return voraus, folgen, w.p_ok, w.dauer
        return voraus, folgen, 0.3, 100.0

    def risiko(self, handlung, leben):
        w = self.wissen.get(handlung)
        return w.risiko(leben) if w else 0.0

    def ahnung(self, handlung, leben):
        """Gefahr einer kaum bekannten Handlung: Wie ging es bei anderen Handlungen dieser Fähigkeit aus?"""
        w = self.wissen.get(handlung)
        n = w.versuche if w else 0
        v = self.verluste.get(handlung.partition(":")[0])
        fremd = sum(x >= leben for x in v) / len(v) if v else 0.0
        if self.muster:
            fremd = self.muster.gefahr(handlung, self.wissen, leben, fremd)
        return (n * self.risiko(handlung, leben) + 3 * fremd) / (n + 3)
