"""Sprechen: etwas sagen, um etwas zu bekommen. Kein Satz und kein Satzmuster ist vorgegeben.

Klappt etwas nicht, was es tun wollte, kann es etwas sagen. Ob das hilft und was man dafür verlangen muss, lernt es aus dem, was danach geschieht.
Antwortet nie jemand, lässt es das Reden bald sein.
Den Satz baut es aus gehörten Wörtern: So, dass es selbst ihn richtig verstünde, und in einer Folge, wie es sie von anderen kennt.
"""
import math
import random

from .worte import ICH, TU

ANFANG, ENDE = "<", ">"


class Sprechen:
    BREITE, LAENGE = 14, 8
    WOHLKLANG = 0.12        # so viel zählt, ob es klingt wie bei anderen, gegenüber der Verständlichkeit
    MUEHE = 0.10            # jedes Wort kostet etwas
    FRISCH = 0.96           # so viel zählt früher Erlebtes noch nach jedem Mal
    SATT = 4.0              # deutlicher als so muss ein Teil des Satzes nicht werden
    GELAEUFIG = 4           # selbst sagt es nur, was es öfter gehört hat
    DINGLICH = 4.0          # passt ein Wort so gut auf ein Aussehen, ist es wohl ein Wort für ein Ding
    UNGENAU = 4.0           # so viel schlechter als üblich darf ein Wort passen
    KLAR = 4.0              # so wichtig ist ihm, richtig verstanden zu werden
    OFFEN = 0.6             # so viel ist es wert, wenn nur nicht klar wird, dass es das selbst haben will
    TROTZDEM = 0.05         # so oft versucht es trotzdem noch einmal, wenn Reden nie half
    REIF = 0.5              # vorher muss es selbst jede zweite Bitte verstehen: erst verstehen, dann reden
    VERMUTET = 0.5          # so viele eigene Male wiegt, was bei anderen Wünschen half
    WIRKT = 1.0             # so viel zählt, ob andere bei diesem Wort bisher das Verlangte taten
    LUST = 1.0              # so viel Zuversicht hat es anfangs, dass Reden hilft

    def __init__(self, worte, faehigkeit):
        self.w, self.faehigkeit = worte, faehigkeit
        self.wunsch = None              # (fähigkeit, ding, grund), was eben nicht klappte
        self.probe = None               # (wunsch, verlangte fähigkeit): eben geredet, gleich ausprobieren
        self.danach = {}                # wort -> {nächstes wort: anzahl}, wenn andere um etwas bitten
        self.zahl = {}                  # wort -> wie oft gehört
        self.hilft = {}                 # ((gewünschte fähigkeit, warum es nicht ging), was der andere tat) -> [erfolge, versuche]
        self.wirkt = {}                 # (wort, verlangte fähigkeit) -> [so oft taten sie es, so oft gesagt]
        self.lohnt = [4 * self.LUST, 8.0]   # half das Reden? [erfolge, versuche]
        self.verlauf = []               # je Gelegenheit: hat es geredet?
        self.spricht = True
        self._nah = {}

    # --- Lernen -------------------------------------------------------------------

    def hoere(self, worte, art):
        if art != "bitte" or not worte:
            return
        self._nah.clear()
        for a, b in zip([ANFANG, *worte], [*worte, ENDE]):
            d = self.danach.setdefault(a, {})
            d[b] = d.get(b, 0) + 1
            self.zahl[b] = self.zahl.get(b, 0) + 1

    def erlebe(self, vor, h, ok, ereignisse, nach, grund=None):
        verb, _, arg = h.partition(":")
        def tat_jemand(ding):
            return [t[0] for e in ereignisse if e["art"] == "gehoert" and (t := e["daten"].get("gesehen")) and t[1] == ding]

        if self.probe:                  # Hat das Reden geholfen? Das zeigt sich, wenn es jetzt klappt
            (v, ding, warum), getan, geredet = self.probe
            self.probe = None
            self._merke((v, warum), getan, h == f"{v}:{ding}" and ok, geredet)
        if verb == self.faehigkeit and self.wunsch:         # Aus den eigenen Worten lernt es keine Bedeutungen: Sonst bestätigt es sich seine Irrtümer
            v, ding, warum = self.wunsch
            verlangt, _, worte = arg.partition("|")
            folge = [e["daten"]["gesehen"][0] for e in ereignisse if e["art"] == "gehoert" and e["daten"].get("gesehen")]
            for w in dict.fromkeys(worte.split()) if any(e["art"] == "gehoert" for e in ereignisse) else ():      # Schweigen sagt nichts über die Worte
                s = self.wirkt.setdefault((w, verlangt), [0, 0])
                s[0] += verlangt in folge
                s[1] += 1
            getan = tat_jemand(ding)
            if not getan:
                self._merke((v, warum), None, False)         # niemand tat etwas damit
            elif ding in (nach.get("inventar") or {}) and v in self.w.nehmen:
                self._merke((v, warum), getan[0], True)      # wollte es haben und hat es
            else:
                self.probe = self.wunsch, getan[0], True
        # Was sich auf etwas in der Hand bezieht, scheitert meist an der leeren Hand, nicht am Ding
        self.wunsch = (verb, arg, grund) if arg and not ok and verb in self.w.faehig and not self.w.faehig[verb].get("haelt") and not self.w.bitte else None
        if self.wunsch and (getan := tat_jemand(arg)):      # ungefragt geholfen: Was half da?
            if arg in (nach.get("inventar") or {}) and verb in self.w.nehmen:
                self._merke((verb, grund), getan[0], True, False)
            else:
                self.probe = self.wunsch, getan[0], False
            self.wunsch = None

    def _merke(self, v, getan, erfolg, geredet=True):
        """getan: was der andere daraufhin mit dem Ding tat, ganz gleich, was verlangt war"""
        for i, x in enumerate((erfolg, 1) if geredet else ()):         # Reden überhaupt: Früheres zählt immer weniger, da konnte es noch kaum reden
            self.lohnt[i] = self.lohnt[i] * self.FRISCH + x
        if getan:
            s = self.hilft.setdefault((v, getan), [0, 0])
            s[0] += erfolg
            s[1] += 1

    def nochmal(self):
        """Nach dem Reden gleich noch einmal versuchen -> handlung oder None"""
        return ":".join(self.probe[0][:2]) if self.probe else None

    def aussicht(self, v, u):
        """Wie oft half es bei diesem Wunsch v, wenn jemand das tat? Ohne Erfahrung damit: wie bei anderen Wünschen, erst denen, die am Gleichen scheiterten"""
        ja, n = self.hilft.get((v, u), (0, 0))
        gleich = [s for (a, b), s in self.hilft.items() if b == u and a[1] == v[1]]
        andere = gleich or [s for (_, b), s in self.hilft.items() if b == u]
        sonst = (sum(s[0] for s in andere) + 0.5) / (sum(s[1] for s in andere) + 1) * (1.0 if gleich else 0.5)
        return ja + self.VERMUTET * sonst, n - ja + self.VERMUTET * (1 - sonst)

    # --- Sprechen -----------------------------------------------------------------

    def will(self, w, arten, nr):
        """-> (verlangte fähigkeit, Worte) oder None"""
        if not self.wunsch or not self.spricht or self.wunsch[1] not in self.w.eigen:
            return None
        gelobt = self.w.gelobt[-40:]
        if self.w.sucht and sum(gelobt) < 40 * self.REIF:
            return None
        v, ding, warum = self.wunsch
        r = random.Random(f"{self.w.saat}/{nr}/reden")
        lose = {}
        for u in sorted(self.w.faehig):     # was verlangen? Bewährtes, manchmal anderes
            ja, nein = self.aussicht((v, warum), u)
            lose[u] = r.betavariate(ja, nein) if self.w.sucht else ja / (ja + nein)
        u = max(sorted(lose), key=lose.get)
        redet = not self.w.sucht or r.random() < max(self.TROTZDEM, min(1.0, 3 * self.lohnt[0] / self.lohnt[1]))
        self.verlauf.append(redet)
        if not redet:
            return None
        satz = self.satz(u, ding, w, arten)
        return (u, satz) if satz else None

    def _aehnlich(self, a):
        """Worte, auf die Ähnliches folgt wie auf a: {wort: ähnlichkeit}"""
        if a not in self._nah:
            da = self.danach.get(a, {})
            la = math.sqrt(sum(n * n for n in da.values())) or 1
            aus = {}
            for b, db in self.danach.items():
                gemeinsam = sum(n * db[x] for x, n in da.items() if x in db)
                if gemeinsam and b != a:
                    s = gemeinsam / la / math.sqrt(sum(n * n for n in db.values()))
                    if s > 0.2:
                        aus[b] = s
            self._nah[a] = dict(sorted(aus.items(), key=lambda x: (-x[1], x[0]))[:8])
        return self._nah[a]

    def _klang(self, a, b):
        """log, wie üblich b nach a ist; auch nie so Gehörtes, wenn es nach ähnlichen Worten üblich ist"""
        da = self.danach.get(a, {})
        p = da.get(b, 0) / (sum(da.values()) + 1)
        nah = self._aehnlich(a)
        q = sum(s * self.danach[x].get(b, 0) / sum(self.danach[x].values()) for x, s in nah.items()) / (sum(nah.values()) or 1)
        return math.log(0.6 * p + 0.38 * q + 0.02 * self.zahl.get(b, 0) / (sum(self.zahl.values()) or 1) + 1e-6)

    def satz(self, u, ding, w, arten):
        """Etwas sagen, das bedeutet: tu das (u) damit (ding), für mich"""
        W = self.w
        ziele, dinge = W.moegliche(w, arten)
        ziele = {v: [*z, ICH] if W.faehig[v].get("haelt") else z for v, z in ziele.items()}
        if ding not in (dinge if W.faehig[u].get("haelt") else ziele[u]):
            return None
        alle = sorted({d for z in ziele.values() for d in z} | set(dinge))
        grund = W._grund()
        xs = [W._aussehen(d, ICH) for d in alle]
        ix, ii = alle.index(ding), alle.index(ICH)
        ding_p, passt, teile, falsch = {}, {}, {}, {}

        def fehl(satz):
            return sum(falsch[x] for x in satz)

        ntat, g = W.taten.get(u, 0), sum(W.taten.values())
        for wort in self.zahl:
            if wort == ENDE or self.zahl[wort] < self.GELAEUFIG:
                continue
            p = W._passt(wort, xs, grund)
            t = W.tat.get(wort, {})
            pu = (ntat + 1) / (g + len(W.faehig))
            von_tat = math.log((t.get(u, 0) + W.RUHIG * pu) / (sum(t.values()) + W.RUHIG) / pu)
            von_ding = p[ix] - math.log(sum(math.exp(x) for x in p) / len(p))
            von_mir = p[ii] - math.log(sum(math.exp(x) for x in p) / len(p)) if W.faehig[u].get("haelt") else 0.0
            teile[wort] = [max(-3.0, x) for x in (von_ding, von_mir, von_tat)]
            b = W.bild.get(wort)
            ganz = W._passt(wort, [{k: x / n for k, x in b[1].items() if (n := W._oft(b, k))}], grund)[0] if b else 0.0      # so gut passt es auf das, was es sonst meint
            if ganz > self.DINGLICH:
                von_tat = min(0.0, von_tat)     # ein Wort für ein Ding sagt nichts über das Tun
            falsch[wort] = min(0.0, max(p[ix] - ganz, p[ii] - ganz + self.UNGENAU if W.faehig[u].get("haelt") else -99.0) + self.UNGENAU if ganz > self.DINGLICH else von_tat + self.UNGENAU)   # nichts sagen, was auf nichts davon passt
            ja, n = self.wirkt.get((wort, u), (0, 0))
            if ganz <= self.DINGLICH or p[ix] < ganz - self.UNGENAU:    # Worte für dieses Ding können nichts dafür, wenn jemand das Falsche tut
                falsch[wort] += self.WIRKT * math.log((ja + 1) / (n + 1))
            ding_p[wort], passt[wort] = p[ix], p
        def beste(wert, n):
            return sorted(wert, key=lambda x: (-wert[x], x))[:n]
        vorrat = sorted({*beste(ding_p, 12), *beste({x: t[2] for x, t in teile.items()}, 8), *beste({x: t[1] for x, t in teile.items()}, 4),
                         *beste({x: self.zahl[x] for x in teile}, 14)})
        strahl, fertig = [(0.0, 0.0, (), [0.0] * len(alle), 0.0, 0.0)], []
        for _ in range(self.LAENGE):
            neu = []
            for _, kl, satz, bild, tat, mir in strahl:
                a = satz[-1] if satz else ANFANG
                for b in vorrat:
                    if b in satz:
                        continue
                    k, t = kl + self._klang(a, b), teile[b]
                    neu_bild = [x + y for x, y in zip(bild, passt[b])] if ding_p[b] > 0.5 and falsch[b] > -2 else bild
                    hoch = max(neu_bild)
                    klar = neu_bild[ix] - hoch - math.log(sum(math.exp(x - hoch) for x in neu_bild))        # wie klar ist, welches Ding?
                    f = fehl(satz) + falsch[b]
                    neu.append((self.KLAR * klar + min(self.SATT, tat + t[2]) + min(self.SATT, mir + max(0.0, t[1])) + f + self.WOHLKLANG * k - self.MUEHE * (len(satz) + 1),
                                k, (*satz, b), neu_bild, tat + t[2], mir + max(0.0, t[1])))
            strahl = sorted(neu, key=lambda x: (-x[0], x[2]))[:self.BREITE]
            fertig += [(s + self.WOHLKLANG * self._klang(satz[-1], ENDE), kl + self._klang(satz[-1], ENDE), satz) for s, kl, satz, *_ in strahl[:6]]
        bestes = None
        for _, kl, satz in sorted(fertig, reverse=True)[:12]:       # Würde ich das selbst richtig verstehen?
            o = W._bewerte(list(satz), ICH, ziele, dinge, alle)
            hoch = max(o.values())
            richtig = sum(math.exp(s - hoch) * (1.0 if m[2] in (None, ICH) else self.OFFEN) for m, s in o.items() if m[0] == u and m[1] == ding and m[3] == TU)
            s = self.KLAR * math.log(richtig / sum(math.exp(s - hoch) for s in o.values()) + 1e-9) + sum(falsch[x] for x in satz) + self.WOHLKLANG * kl - self.MUEHE * len(satz)
            if bestes is None or s > bestes[0]:
                bestes = s, satz
        return list(bestes[1]) if bestes else None
