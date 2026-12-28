"""Spielt feste Gespräche und Leben durch und gibt jede Entscheidung als JSON-Zeile aus.

Am Rechner (Original aus ../gemeinsam, echtes SQLite-Tagebuch):  python pruefen/vergleich_browser.py > a
Im Browser läuft dieselbe Datei über pruefen/vergleich.mjs; beide Ausgaben müssen gleich sein.
"""
import json
import random
import sys

TEXTE = ["Hallo", "Was machst du so?", "haha 😂", "ok", "Ich arbeite als Koch in einer großen Küche", "nervst", "danke dir",
         "Mir geht es nicht gut", "Endlich geschafft!", "Pizza mit extra Käse", "Mein Hund heißt Balu und klaut Pizza",
         "keine Ahnung", "Heute habe ich lange in der Küche gestanden und mit den Kollegen über das neue Menü gestritten",
         "Magst du Hunde?", "bist du dumm", "Rockmusik", "egal", "Wie findest du Küche und Hund zusammen?"]


def gespraeche(neu):
    """neu(altes gespräch oder None, uhr) -> Gespräch, das mit demselben Tagebuch weitergeht"""
    for saat in range(6):
        r, zeit = random.Random(f"probe{saat}"), [1000.0]
        c = neu(None, lambda: zeit[0])
        for i in range(150):
            zeit[0] += r.choice([20, 90, 900, 9000, 90000])
            yield "chat", saat, i, c.schreibe(r.choice(TEXTE)), c.stand(r.choice(["", "klage", "frage"]))
            if r.random() < 0.4:
                c.bewerte(r.choice([-0.8, 0.8]))
            if i in (50, 100):          # Seite neu geladen
                c = neu(c, lambda: zeit[0])
            if i == 120:
                c.vergiss()


def welten(leben, schritte=600):
    for saat in (90001, 90002, 90003, 90004):
        g = leben(saat)
        for _ in range(schritte):
            s = g.schritt()
            yield "welt", saat, s
            if s["ziel"]:
                break


def alles(neu, leben):
    for z in [*gespraeche(neu), *welten(leben)]:
        yield json.dumps(z, ensure_ascii=False, sort_keys=True)


if __name__ == "__main__":
    import tempfile
    from pathlib import Path
    sys.modules["numpy"] = None         # im Browser gibt es kein numpy
    hier = Path(__file__).resolve().parent
    sys.path[:0] = [str(hier.parent.parent / "gemeinsam"), str(hier.parent.parent / "gemeinsam/pruefen"), str(hier.parent / "seite")]
    import seite
    from kortex import Umgang

    def neu(alt, uhr):
        pfad = alt.pfad if alt else tempfile.mktemp(".db")
        c = seite.Chat(uhr=uhr, kortex=Umgang(seite.stile.hallo(), tagebuch=pfad))
        c.pfad = pfad
        return c
    print("\n".join(alles(neu, seite.Leben)))
