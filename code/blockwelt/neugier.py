"""Neugier: waehlt, welchen Block das Wesen als Naechstes untersucht. Nur Standardbibliothek.

Schnittstelle:
    n = Neugier("neu_lernbar")
    n.beobachte(art, zustand, ergebnis)          # nach jeder Benutzung eines Blocks
    i = n.waehle([(art, weg), ...], neugebiet=d) # Index des Ziels, "neugebiet" oder None
"art" ist der sichtbare Blockname, "weg" die Schritte dorthin, "d" die Schritte zum naechsten unbekannten Gebiet.
"""
import random

VERFAHREN = ("zufall", "fehler", "uneinig", "fortschritt", "neu_lernbar", "neu_lernbar_probe")
# Auf Abstimm-Welten gewaehlt (versuch.py abstimmen).
STANDARD = {v: dict(weg=8.0, gebiet=0.5, rate=0.1, vertrauen=4.0) for v in VERFAHREN}


class _Art:
    def __init__(self):
        self.neu = 1.0                      # Anteil neuer Lagen (gleitend)
        self.treffer, self.wieder = 1.0, 1.0  # beim Wiedersehen richtig / Wiedersehen gesamt
        self.n = 0
        self.fehler = self.uneinig = self.fortschritt = 1.0
        self.schnell = self.langsam = 1.0


class Neugier:
    def __init__(self, verfahren="neu_lernbar_probe", seed=0, **werte):
        assert verfahren in VERFAHREN
        self.v = verfahren
        self.p = {**STANDARD[verfahren], **werte}
        self.zufall = random.Random(seed)
        self.arten = {}
        self.tafeln = [{}, {}, {}]          # (art, zustand) -> {ergebnis: anzahl}; 1 und 2 nur fuer "uneinig"
        self.ergebnisse = set()

    def _art(self, art):
        a = self.arten.get(art)
        if a is None:
            a = self.arten[art] = _Art()
        return a

    def vorhersage(self, art, zustand):
        t = self.tafeln[0].get((art, zustand))
        return max(t, key=t.get) if t else None

    def beobachte(self, art, zustand, ergebnis):
        a, r, key = self._art(art), self.p["rate"], (art, zustand)
        self.ergebnisse.add(ergebnis)
        t = self.tafeln[0].get(key)
        neu = t is None
        richtig = not neu and max(t, key=t.get) == ergebnis
        a.n += 1
        a.neu += r * (neu - a.neu)
        if not neu:
            a.treffer += richtig
            a.wieder += 1
        f = 0.0 if richtig else 1.0
        a.fehler += r * (f - a.fehler)
        a.schnell += r * (f - a.schnell)
        a.langsam += r / 5 * (f - a.langsam)
        a.fortschritt += r * (abs(a.langsam - a.schnell) - a.fortschritt)
        if self.v == "uneinig":
            stimmen = [max(x, key=x.get) if (x := tf.get(key)) else None for tf in self.tafeln]
            einig = None not in stimmen and len(set(stimmen)) == 1
            a.uneinig += r * ((0.0 if einig else 1.0) - a.uneinig)
        for i, tf in enumerate(self.tafeln):
            if i == 0 or (self.v == "uneinig" and self.zufall.random() < 0.5):
                d = tf.setdefault(key, {})
                d[ergebnis] = d.get(ergebnis, 0) + 1

    def wert(self, art):
        """Wie lohnend ist diese Blockart (0..1)? Unbekannte Arten: 1."""
        a = self.arten.get(art)
        if a is None:
            return 1.0
        if self.v == "fehler":
            return a.fehler
        if self.v == "uneinig":
            return a.uneinig
        if self.v == "fortschritt":
            return a.fortschritt
        zufallsniveau = 1.0 / max(2, len(self.ergebnisse))
        q = max(0.0, (a.treffer / a.wieder - zufallsniveau) / (1 - zufallsniveau))
        w = a.neu * q * q
        if self.v == "neu_lernbar_probe":
            # Wer nie etwas wiedersieht, kann nicht zeigen, dass er lernbar ist: Vertrauen sinkt.
            ohne = a.n - (a.wieder - 1)          # Erstbegegnungen
            zu_viel = max(0.0, ohne - 8 * (a.wieder - 1))
            w *= self.p["vertrauen"] ** 2 / (self.p["vertrauen"] ** 2 + (zu_viel / 8) ** 2)
        return w

    def waehle(self, kandidaten, neugebiet=None):
        """kandidaten: [(art, weg)]. Gibt Index, "neugebiet" oder None zurueck."""
        z = self.zufall
        if self.v == "zufall" or z.random() < 0.02:
            alle = list(range(len(kandidaten)))
            if neugebiet is not None and (not alle or z.random() < self.p["gebiet"]):
                return "neugebiet"
            return z.choice(alle) if alle else None
        bestes, beste_zahl, werte = None, -1.0, {}
        for i, (art, weg) in enumerate(kandidaten):
            w = werte.get(art)
            if w is None:
                w = werte[art] = self.wert(art)
            s = (w + 1e-4) / (1 + weg / self.p["weg"]) * (1 + 1e-3 * z.random())
            if s > beste_zahl:
                bestes, beste_zahl = i, s
        if neugebiet is not None and (self.p["gebiet"] + 1e-4) / (1 + neugebiet / self.p["weg"]) > beste_zahl:
            return "neugebiet"
        return bestes
