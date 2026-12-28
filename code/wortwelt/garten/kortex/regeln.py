"""Regeln: aus vielen Fällen selbst eine kurze Erklärung finden, sie prüfen und erst dann benutzen.

Ein Fall = (Ding, was dabei war, klappte es?, tat es weh?). Vorgegeben ist nur, WIE man vergleichen kann:
eine Eigenschaft mit einer Zahl, zwei Eigenschaften miteinander (mein Bestes gegen das Ding), gleich oder ungleich, dabei oder nicht.
Welche Eigenschaften, welche Zahlen und welche Richtung gelten, findet Kortex selbst.

1. Vermuten: Was erklärt die Fälle besser als Zufall, gemessen an der Zahl der Erklärungen, die es durchprobiert hat?
2. Prüfen: Jede Vermutung sagt neue Fälle voraus. Treffer füllen ihr Konto, Fehler leeren es viel schneller.
3. Benutzen: erst ab PROBE Bits, und nur, solange sich geprüfte Regeln nicht widersprechen.
4. Verwerfen: Ein Fehler kostet meist schon das Vertrauen, unter -PROBE fliegt sie raus.
Eigene Erfahrung mit einem Ding geht vor. Wo keine geprüfte Regel gilt, bleibt es beim Übertragen nach Ähnlichkeit.
"""
import math

from .uebertragen import Uebertragen, _arg

WEH = 0.1               # ab so viel verlorenem Leben tat es weh
JE_DING = 3             # so viele verschiedene Fälle merkt es sich je Ding und Ausgang
DINGE = 60              # so viele Dinge je Fähigkeit
SCHWELLEN = 10          # so viele Grenzwerte probiert es je Eigenschaft
VERLASS = 0.95          # so oft muss eine gute Regel stimmen
MINDESTENS = 3          # aus so vielen verschiedenen Dingen muss sie stammen
AUSWAHL = 12            # so viele Vermutungen je Ausgang behält es gleichzeitig


def _zahl(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


class Fall:
    __slots__ = "ding", "hat", "ja", "nein", "menge"

    def __init__(self, ding, hat):
        self.ding, self.hat, self.ja, self.nein, self.menge = ding, hat, 0, 0, 0.0

    @property
    def y(self):
        return self.ja >= self.nein


class Regel:
    def __init__(self, teile, sagt):
        self.teile, self.sagt = teile, sagt     # teile: ((bedingung, gilt oder gilt nicht), ...)
        self.konto, self.dinge = 0.0, set()     # Beweise aus Vorhersagen; Dinge, an denen sie schon geprüft ist
        self.treffer = self.fehler = 0
        self.guete = 0.0
        self.menge = 0.0
        self.war_geprueft = False


def schluessel(teile, sagt):
    """Dieselbe Regel mit verschobenem Grenzwert bleibt dieselbe Regel."""
    return tuple(sorted((b[:3] if b[0] in ("ding>", "habe>") else b, w) for b, w in teile)), sagt


class Regeln(Uebertragen):
    PROBE = 3.0             # Bits aus richtigen Vorhersagen, bis es sich verlässt
    REST_PROBE = 1.0        # so viele Bits muss auch die stärkste Vermutung noch durch Vorhersagen verdienen
    HOECHST = 6.0           # mehr sammelt sich nicht an, damit Widerlegen schnell bleibt
    PRUEFREIZ = 1.0         # so viel mehr reizt, was zwischen Vermutungen entscheidet

    def __init__(self, namen=True, pruefen=True, reiz=True):
        super().__init__(False, namen)
        self.pruefen = pruefen              # Vergleich: leichtgläubig, benutzt jede Vermutung sofort
        self.reiz = reiz                    # sucht gezielt entscheidende Versuche
        self.faelle = {}                    # (fähigkeit, frage) -> {ding: [Fall]}
        self.pool = {}                      # (fähigkeit, frage) -> {schlüssel: Regel}
        self.verworfen = {}                 # (fähigkeit, frage) -> {schlüssel: Zahl der Fälle damals}
        self.benutzt = {}                   # fähigkeit -> was dabei schon einmal mit war
        self.gesehen = {}                   # (handlung, dabei) -> ob es laut Körper ging
        self.preis = {}                     # was etwas zu besorgen kostet, setzt das Gehirn

    # --- Bedingungen --------------------------------------------------------------

    def _gilt(self, b, ding, hat):
        """True, False oder None = nicht zu beantworten"""
        art = b[0]
        if art == "hat":
            return b[1] in hat
        if art.startswith("ding"):
            x = self.eigen.get(ding, {}).get(b[1])
            if x is None:
                return None
            return x == b[3] if art == "ding=" else _zahl(x) and x >= b[3]
        werte = [self.eigen[h][b[1]] for h in hat if b[1] in self.eigen.get(h, ())]
        if art == "habe=":
            return b[3] in werte
        if art == "habe>":
            return any(_zahl(x) and x >= b[3] for x in werte)
        x = self.eigen.get(ding, {}).get(b[2])
        if x is None:
            return None
        return x in werte if art == "paar=" else any(_zahl(w) and w >= x for w in werte)

    def _trifft(self, regel, ding, hat):
        return all(self._gilt(b, ding, hat) is w for b, w in regel.teile)

    def _bedingungen(self, faelle):
        """Alle Fragen, die man an diese Fälle stellen kann. Grenzwerte nur dort, wo sich der Ausgang ändert."""
        o, dinge, habe = [], {}, {}
        for f in faelle:
            for k, x in self.eigen.get(f.ding, {}).items():
                dinge.setdefault(k, []).append((x, f.y))
            for h in f.hat:
                for q, x in self.eigen.get(h, {}).items():
                    habe.setdefault(q, []).append((x, f.y))
        for art, tafel in (("ding", dinge), ("habe", habe)):
            for k, xs in sorted(tafel.items()):
                zahlen = sorted({p for p in xs if _zahl(p[0])})
                grenzen = sorted({(a[0] + b[0]) / 2 for a, b in zip(zahlen, zahlen[1:]) if a[1] != b[1] and a[0] < b[0]})
                if len(grenzen) > SCHWELLEN:
                    grenzen = [grenzen[i * (len(grenzen) - 1) // (SCHWELLEN - 1)] for i in range(SCHWELLEN)]
                o += [(art + ">", k, "", g) for g in grenzen]
                worte = {x for x, _ in xs if not _zahl(x)}
                o += [(art + "=", k, "", x) for x in sorted(worte, key=str)] if len(worte) > 1 or art == "habe" else []
        for q, a in sorted(habe.items()):
            for k, b in sorted(dinge.items()):
                za, zb = _zahl(a[0][0]), _zahl(b[0][0])
                if za and zb:
                    o.append(("paar>", q, k, ""))
                elif not za and not zb and {x for x, _ in a} & {x for x, _ in b}:
                    o.append(("paar=", q, k, ""))
        return o + [("hat", h, "", "") for h in sorted({h for f in faelle for h in f.hat})]

    # --- Fälle sammeln und Vermutungen prüfen --------------------------------------

    def erlebt(self, handlung, vor, ok, verlust):
        verb, _, ding = handlung.partition(":")
        hat = frozenset(k[4:] for k, n in vor.items() if k.startswith("hat:") and n)
        if not self.eigen.get(ding) or "nahe:" + ding not in vor and ding not in hat:
            return
        hat = frozenset(h for h in hat if self.eigen.get(h) and h != ding)
        for frage, y, menge in (("gelingen", ok, 1.0), ("gefahr", verlust >= WEH, verlust)):
            self._pruefe((verb, frage), ding, hat, y)
            if self._merke((verb, frage), ding, hat, y, menge):
                self._vermute((verb, frage))

    def beobachte(self, handlung, vor, geht):
        """Der Körper meldet, ob es jetzt ginge: ein Fall fürs Gelingen, ganz ohne Versuch."""
        verb, _, ding = handlung.partition(":")
        if not self.eigen.get(ding):
            return
        hat = frozenset(h for k, n in vor.items() if k.startswith("hat:") and n and (h := k[4:]) != ding and self.eigen.get(h))
        if self.gesehen.get((handlung, hat)) == geht:
            return
        self.gesehen[handlung, hat] = geht
        self._pruefe((verb, "gelingen"), ding, hat, geht)
        if self._merke((verb, "gelingen"), ding, hat, geht, 1.0):
            self._vermute((verb, "gelingen"))

    def _anteil(self, wo, sagt):
        """Wie oft träfe jemand, der immer dasselbe sagt?"""
        ys = [f.y for fs in self.faelle.get(wo, {}).values() for f in fs]
        return (sum(y == sagt for y in ys) + 1) / (len(ys) + 2)

    def _pruefe(self, wo, ding, hat, y):
        pool = self.pool.get(wo, {})
        bisher = {f.y: {(ding, "wende")} for f in self.faelle.get(wo, {}).get(ding, ())}
        for s, r in list(pool.items()):
            if ding in r.dinge and (wende := (ding, "wende")) in r.dinge | bisher.get(r.sagt, set()) or not self._trifft(r, ding, hat):
                continue
            # Jedes Ding prüft eine Regel nur einmal. Bekannte Dinge nur, wenn sie das Gegenteil von allem Bisherigen sagt.
            r.dinge.add(wende if ding in r.dinge else ding)
            p = min(0.95, max(0.05, self._anteil(wo, r.sagt)))
            if y == r.sagt:
                r.treffer += 1
                r.konto = min(self.HOECHST, r.konto + max(0.0, math.log2(VERLASS / p)))
            else:
                r.fehler += 1
                r.konto += min(-1.0, math.log2((1 - VERLASS) / (1 - p)))
            r.war_geprueft |= r.konto >= self.PROBE
            if r.konto <= -self.PROBE:
                del pool[s]
                self.verworfen.setdefault(wo, {})[s] = sum(map(len, self.faelle.get(wo, {}).values()))

    def _merke(self, wo, ding, hat, y, menge):
        """-> ob der Fall etwas Neues sagt"""
        dinge = self.faelle.setdefault(wo, {})
        self.benutzt.setdefault(wo[0], set()).update(hat)
        fs = dinge.pop(ding, [])
        dinge[ding] = fs                    # zuletzt Erlebtes ans Ende
        while len(dinge) > DINGE:
            del dinge[next(iter(dinge))]
        f = next((f for f in fs if f.hat == hat), None)
        neu = f is None
        if neu:
            f = Fall(ding, hat)
            fs.append(f)
        war = None if neu else f.y
        f.ja, f.nein = f.ja * 0.9 + y, f.nein * 0.9 + (not y)
        f.menge = menge if neu else f.menge + 0.3 * (menge - f.menge)
        gleiche = [g for g in fs if g.y == f.y]
        if len(gleiche) > JE_DING:          # Erfolg sagt am meisten mit wenig dabei, Scheitern mit viel
            weg = max(gleiche[:-1], key=lambda g: len(g.hat) if g.y == (wo[1] == "gelingen") else -len(g.hat))
            fs.remove(weg)
        return neu or war != f.y

    # --- Vermuten ------------------------------------------------------------------

    def _vermute(self, wo):
        faelle = [f for fs in self.faelle[wo].values() for f in fs]
        ja = sum(1 << i for i, f in enumerate(faelle) if f.y)
        alle = (1 << len(faelle)) - 1
        if not ja or ja == alle or len(self.faelle[wo]) < 4:
            return
        masken = {}                         # welche Fälle erfüllen sie -> gleichwertige Bedingungen
        zahl = 0
        for b in self._bedingungen(faelle):
            m = n = 0
            for i, f in enumerate(faelle):
                g = self._gilt(b, f.ding, f.hat)
                m |= (g is True) << i
                n |= (g is False) << i
            if m and n:
                zahl += 2
                masken.setdefault(m, []).append((b, True))
                masken.setdefault(n, []).append((b, False))
        if not masken:
            return
        preis = math.log2(zahl)
        je_ding, i = [], 0
        for fs in self.faelle[wo].values():
            je_ding.append((1 << len(fs)) - 1 << i)
            i += len(fs)
        for sagt, y in ((True, ja), (False, alle & ~ja)):
            p = (y.bit_count() + 1) / (len(faelle) + 2)
            bit, aus = math.log2(1 / p), math.log2(1 / (1 - p))

            def guete(m):
                n1, n = (m & y).bit_count(), m.bit_count()
                if n1 < MINDESTENS or n1 < 0.8 * n:
                    return -1.0
                q = (n1 + 0.5) / (n + 1)
                return n1 * (bit + math.log2(q)) + (n - n1) * (aus + math.log2(1 - q))
            liste, einzeln = [], sorted(masken)
            for m in einzeln:
                if (g := guete(m) - preis) > 0:
                    liste.append((g, m, None))
            noetig = max(MINDESTENS, int(2 * preis / bit) + 1)      # weniger Fälle können zwei Bedingungen nie rechtfertigen
            gross = [m for m in einzeln if (m & y).bit_count() >= noetig]
            dagegen = alle & ~y
            schon = {}
            for i, m in enumerate(gross):
                for n in gross[:i]:
                    k = m & n
                    if k == m or k == n:
                        continue
                    if k not in schon:
                        n1 = (k & y).bit_count()
                        schon[k] = guete(k) - 2 * preis if n1 >= noetig and (k & dagegen).bit_count() * 4 <= n1 else -1
                    if (g := schon[k]) > 0:
                        liste.append((g, m, n))
            liste.sort(key=lambda x: (-x[0], x[1], x[2] or 0))
            self._nimm_auf(wo, sagt, liste, masken, je_ding, faelle, y, preis)

    def _nimm_auf(self, wo, sagt, liste, masken, je_ding, faelle, y, preis):
        pool, weg = self.pool.setdefault(wo, {}), self.verworfen.setdefault(wo, {})
        gewaehlt = {}
        for g, m, n in liste:
            if len(gewaehlt) >= AUSWAHL:
                break
            k = m if n is None else m & n
            if sum(bool(k & y & d) for d in je_ding) < MINDESTENS:
                continue
            fuer = sum(bool(k & y & d) and not k & ~y & d for d in je_ding)      # je Ding zählt es nur einmal
            gegen = sum(bool(k & ~y & d) for d in je_ding)
            p = min(0.95, self._anteil(wo, sagt))
            q = (fuer + 0.5) / (fuer + gegen + 1)
            stark = fuer * math.log2(q / p) + gegen * math.log2((1 - q) / (1 - p)) - preis * (1 if n is None else 2)
            for a in masken[m][:4]:
                for b in masken[n][:4] if n is not None else (None,):
                    teile = (a,) if b is None else tuple(sorted((a, b), key=str))
                    s = schluessel(teile, sagt)
                    if s in gewaehlt or len(gewaehlt) >= AUSWAHL:
                        continue
                    if len(faelle) < 1.5 * weg.get(s, 0):   # widerlegt: erst mit deutlich mehr Erfahrung wieder
                        continue
                    r = pool.get(s)
                    if not r:               # woraus sie entstand, das prüft sie nicht
                        r = Regel(teile, sagt)
                        r.dinge.update(f.ding for f in faelle)
                        # Eine starke Vermutung braucht weniger Proben, aber nie gar keine
                        r.konto = max(0.0, min(self.PROBE - self.REST_PROBE, stark))
                    r.teile, r.guete = teile, g
                    drin = [f for i, f in enumerate(faelle) if k >> i & 1]
                    r.menge = sum(f.menge for f in drin) / len(drin)
                    gewaehlt[s] = r
        for s, r in list(pool.items()):     # was sich schon bewährt hat, bleibt, bis es widerlegt ist
            if r.sagt == sagt and s not in gewaehlt and r.konto < self.PROBE:
                del pool[s]
        pool.update(gewaehlt)

    # --- Benutzen ------------------------------------------------------------------

    def geprueft(self, wo):
        rs = list(self.pool.get(wo, {}).values())
        if not self.pruefen:
            return sorted(rs, key=lambda r: -r.guete)[:1]
        rs = [r for r in rs if r.konto >= self.PROBE]
        # Gilt schon die einfachere Regel, sagt dieselbe mit Zusatz nichts Neues
        einfach = {(b[:3], w, r.sagt) for r in rs if len(r.teile) == 1 for b, w in r.teile}
        return [r for r in rs if len(r.teile) == 1 or not any((b[:3], w, r.sagt) in einfach for b, w in r.teile)]

    def _weiss(self, wo):
        """Hat es zu dieser Frage überhaupt etwas Geprüftes?"""
        return bool(self.geprueft(wo))

    def _dabei(self, ding):
        return frozenset(h for k, n in self.lage.items() if k.startswith("hat:") and n and (h := k[4:]) != ding and self.eigen.get(h))

    def sagt(self, handlung, frage, hat=None):
        """-> die Regel, die hier gilt, oder None (keine, oder sie widersprechen sich)"""
        verb, _, ding = handlung.partition(":")
        if not self.kennt(handlung):
            return None
        hat = self._dabei(ding) if hat is None else frozenset(hat)
        rs = [r for r in self.geprueft((verb, frage)) if self._trifft(r, ding, hat)]
        if frage == "gelingen" and self.pruefen:
            # "Das geht nie" gilt nur für das, womit es das schon versucht hat. Widersprechen sich Regeln, lohnt der Versuch.
            ja = [r for r in rs if r.sagt]
            rs = ja or rs if hat <= self.benutzt.get(verb, set()) else ja
        if not rs or len({r.sagt for r in rs}) > 1:
            return None
        return max(rs, key=lambda r: (r.konto, r.guete))

    def aussicht(self, handlung, versucht, gelungen, sonst, wissen=None):
        p = super().aussicht(handlung, versucht, gelungen, sonst, wissen)
        r = wissen is not None and self.sagt(handlung, "gelingen")
        return p if not r else VERLASS if r.sagt else 1 - VERLASS

    def oeffnet(self, handlung, wissen):
        """Womit ginge es nach einer geprüften Regel, obwohl es jetzt nicht geht? -> (was fehlt, aussicht) oder None"""
        w = wissen.get(handlung)
        verb, _, ding = handlung.partition(":")
        if self.kennt(handlung) and not (w and w.gut) and self._weiss((verb, "gelingen")):
            r = self.sagt(handlung, "gelingen")
            if r and r.sagt:
                return None                 # müsste schon so gehen
            hat = self._dabei(ding)
            best = None
            for x in sorted(k[4:] for k in self.preis if k.startswith("hat:")):
                if x in hat or x == ding or not self.eigen.get(x) or best and best[0] <= self.preis["hat:" + x]:
                    continue
                if (r := self.sagt(handlung, "gelingen", hat | {x})) and r.sagt:
                    best = self.preis["hat:" + x], x
            if best and not (w and any(f.get("hat:" + best[1]) for f in w.schlecht)):
                return {"hat:" + best[1]: 1}, VERLASS
        return None

    def braucht(self, handlung, wissen):
        return self.oeffnet(handlung, wissen) or super().braucht(handlung, wissen)

    def _schutz(self, handlung, wissen):
        r = self.sagt(handlung, "gefahr")
        return r if r and not (handlung in wissen and wissen[handlung].versuche) else None

    def gefahr(self, handlung, wissen, leben, sonst):
        r = self._schutz(handlung, wissen)
        if not r:
            return super().gefahr(handlung, wissen, leben, sonst)
        return VERLASS * (r.menge >= leben) if r.sagt else 1 - VERLASS

    def verlust(self, handlung, wissen):
        r = self._schutz(handlung, wissen)
        return super().verlust(handlung, wissen) if not r else r.menge if r.sagt else 0.0

    def pruefreiz(self, handlung):
        """Ab 1: Wie gut entscheidet dieser Versuch zwischen den Vermutungen, die noch nicht geprüft sind?"""
        verb, _, ding = handlung.partition(":")
        if not self.reiz or not self.pruefen or not self.kennt(handlung):
            return 1.0
        hat = self._dabei(ding)
        offen = [r for r in self.pool.get((verb, "gelingen"), {}).values()
                 if r.konto < self.PROBE and ding not in r.dinge and self._trifft(r, ding, hat)]
        if not offen:
            return 1.0
        p = sum(r.sagt for r in offen) / len(offen)
        streit = 4 * p * (1 - p)            # sagen sie Verschiedenes, lernt es am meisten
        return 1 + self.PRUEFREIZ * (0.5 + 0.5 * streit)

    # --- Erzählen ------------------------------------------------------------------

    def erzaehle(self):
        """Die geprüften Regeln in Worten"""
        o = []
        for (verb, frage), pool in sorted(self.pool.items()):
            for r in sorted(self.geprueft((verb, frage)), key=lambda r: (-r.konto, -r.treffer)):
                dann = {("gelingen", True): "klappt es", ("gelingen", False): "klappt es nicht",
                        ("gefahr", True): "tut es weh", ("gefahr", False): "tut es nicht weh"}[frage, r.sagt]
                o.append(f"{verb}: Wenn {' und '.join(self._satz(b, w) for b, w in r.teile)}, {dann}. "
                         f"({r.treffer} von {r.treffer + r.fehler} Vorhersagen richtig)")
        return o

    @staticmethod
    def _satz(b, gilt):
        art, a, k, x = b
        x = f"{x:.2f}" if isinstance(x, float) else x
        nicht = "" if gilt else "nicht "
        return {"hat": f"ich {a} {nicht}dabeihabe", "ding=": f"{a} des Dings {nicht}{x} ist",
                "ding>": f"{a} des Dings {'mindestens' if gilt else 'unter'} {x} ist",
                "habe=": f"ich {nicht}etwas mit {a} {x} habe",
                "habe>": f"ich {'etwas' if gilt else 'nichts'} mit {a} ab {x} habe",
                "paar=": f"ich {nicht}etwas habe, dessen {a} zu {k} des Dings passt",
                "paar>": f"ich {'etwas' if gilt else 'nichts'} habe, dessen {a} mindestens so groß ist wie {k} des Dings"}[art]
