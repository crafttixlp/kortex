"""Öffner: lernt durch bloßes Zusehen, was eine Handlung möglich macht.

Der Körper meldet in "geht", was gerade möglich ist. Wechselt eine Handlung von unmöglich zu möglich,
liegt es an dem, was dazukam (Werkzeug, Werkbank in der Nähe). So lernt es Voraussetzungen, ohne zu scheitern.
"""
from itertools import zip_longest

FENSTER = 40


class Beobachtung:
    """Fälle, in denen dieselbe Handlung möglich war oder nicht."""

    def __init__(self):
        self.offen = {}             # fakt -> wie oft da, als es ging
        self.auf = 0                # Zahl der Fälle, in denen es ging
        self.zu = []                # Fälle, in denen es nicht ging
        self.wechsel = {}           # fakt -> wie oft er beim Umschlagen dazukam oder wegfiel
        self.zuletzt = None         # (geht?, fakten, war da?)

    def sieh(self, fakten, geht):
        """-> ob sich etwas Neues ergab"""
        alt = self.zuletzt
        self.zuletzt = geht, fakten
        if alt and alt[0] == geht and alt[1].keys() == fakten.keys() and (geht or all(alt[1][k] >= n for k, n in fakten.items())):
            return False
        if alt and alt[0] != geht:
            mit, ohne = (fakten, alt[1]) if geht else (alt[1], fakten)
            for k, n in mit.items():
                if n > ohne.get(k, 0):
                    self.wechsel[k] = self.wechsel.get(k, 0) + 1
        if geht:
            self.auf += 1
            for k in fakten:
                self.offen[k] = self.offen.get(k, 0) + 1
        else:
            self.zu = self.zu[1 - FENSTER:] + [fakten]
        return True

    def erklaere(self, voraus, eigenes):
        """Was fehlte noch, wenn alles Bekannte da war und es trotzdem nicht ging? -> {fakt: 1}"""
        dazu = {}
        rest = [f for f in self.zu if all(f.get(k, 0) >= n for k, n in voraus.items())]
        while rest and self.auf:
            best, wert = None, (0,)
            for k, n in self.offen.items():
                fehlte = sum(k not in f for f in rest)
                # Wer es wirklich öffnet, ist fast immer da, wenn es geht, und fast nie, wenn nicht.
                w = fehlte / len(rest) * n / self.auf, self.wechsel.get(k, 0), k
                if k != eigenes and k not in voraus and fehlte and w > wert:
                    best, wert = k, w
            if best is None or wert[0] < 0.3:
                break
            dazu[best] = 1
            rest = [f for f in rest if best in f]
        return dazu


def aus_sichten(sichten, ausser=()):
    """Aus einem fertigen Leben: sichten = Liste (geht, fakten) der Reihe nach. -> {handlung: Beobachtung}

    Ein Tagebuch sagt nicht, ob eine Fähigkeit etwas in der Nähe oder etwas im Besitz verlangt. Das zeigt sich hier:
    Was immer in der Nähe (im Besitz) war, wenn es ging, zählt auch nur dann als verschlossen, wenn es da ist."""
    arten = {}
    for geht, fakten in sichten:
        for verb, args in geht.items():
            for x in args:
                if x:
                    a = arten.setdefault(verb, {"nahe:", "hat:"})
                    a -= {v for v in a if v + x not in fakten}
    fall, bekannt = {}, {}
    for geht, fakten in sichten:
        for verb, args in geht.items():
            if verb in ausser:
                continue
            da = set(args)
            for x in bekannt.setdefault(verb, {}) | {x: 1 for x in args if x}:
                bekannt[verb][x] = 1
                if all(v + x in fakten for v in arten.get(verb, ())):
                    fall.setdefault(f"{verb}:{x}", Beobachtung()).sieh(fakten, x in da)
    return fall


def lege_zusammen(leben):
    """Beobachtungen aus mehreren Leben zu einer je Handlung"""
    alle = {}
    for h in sorted({h for fall in leben for h in fall}):
        faelle, b = [fall[h] for fall in leben if h in fall], Beobachtung()
        b.auf = sum(f.auf for f in faelle)
        for name in "offen", "wechsel":
            z = getattr(b, name)
            for f in faelle:
                for k, n in getattr(f, name).items():
                    z[k] = z.get(k, 0) + n
        reihum = [f for runde in zip_longest(*(reversed(f.zu) for f in faelle)) for f in runde if f is not None]
        b.zu = reihum[:FENSTER][::-1]           # aus jedem Leben die neuesten
        alle[h] = b
    return alle


class Oeffner:
    def __init__(self, fall=None):
        self.fall = fall or {}      # handlung -> Beobachtung

    def sieh(self, w, lage, entdeckt, faehig, modell, ausser=()):
        """Eine neue Wahrnehmung: Welche bekannten Handlungen gehen jetzt, welche nicht?

        ausser: Fähigkeiten gegen eine Not. Ob sie gehen, liegt am Körper (satt), nicht an fehlenden Dingen."""
        fakten = None
        for verb, args in (w.get("geht") or {}).items():
            a = faehig.get(verb)
            if verb in ausser or not a or a["art"] not in ("block", "gegenstand"):
                continue
            geht = set(args)
            if fakten is None:
                fakten = {k: n for k, n in lage.items() if k.startswith(("hat:", "nahe:"))}
            for x in entdeckt.get(verb, ()):
                if (a["art"] == "block" and "nahe:" + x not in lage) or (a["art"] == "gegenstand" and not a.get("werte") and "hat:" + x not in lage):
                    continue        # ist gar nicht da: sagt nichts über das Übrige
                h = f"{verb}:{x}"
                b = self.fall.get(h)
                if b is None:
                    b = self.fall[h] = Beobachtung()
                if b.sieh(fakten, x in geht) and (wissen := modell.wissen.get(h)) and wissen.gut:
                    wissen._auswerten()

    def nuetzlich(self, modell, besitz):
        """-> f(ding): 0..1, wie wahrscheinlich ein nie gehabtes Ding etwas Neues möglich macht.

        Geschlossen aus dem Namen: Haben schon andere Dinge mit demselben letzten Wort etwas geöffnet?"""
        oeffnen = {k[4:] for w in modell.wissen.values() if w.gut for k in w.voraus if k.startswith("hat:") and k not in w.verbraucht}
        arten = {}
        for d in besitz:
            a = arten.setdefault(d.rpartition("_")[2], [0, 0])
            a[0] += d in oeffnen
            a[1] += 1

        def wert(ding):
            auf, alle = arten.get(ding.rpartition("_")[2], (0, 0))
            return auf / (alle + 1)
        return wert
