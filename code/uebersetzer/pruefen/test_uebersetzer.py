"""Prüft Grammatik, Dazulernen, Neustart und dass kein Fakt verschwindet. python pruefen/test_uebersetzer.py"""
import re
import sys
import tempfile
from pathlib import Path

hier = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(hier))
from uebersetzer import Uebersetzer, Woerterbuch    # noqa: E402
from uebersetzer.woerterbuch import WEM, WEN, WER, Wort    # noqa: E402

START = [hier / "woerter/minecraft.json"]


def neu(pfad=None):
    w = Woerterbuch(START, pfad)
    return w, Uebersetzer(w)


def test_grammatik():
    w, u = neu()
    assert w.wort("zombie").sag(WEN) == "einen Zombie" and w.wort("cow").sag(WEM) == "einer Kuh"
    assert w.wort("log").sag(WEN, 3) == "3 Holz" and w.wort("planks").sag(WEN, 4) == "4 Bretter"
    assert w.wort("ender_dragon").sag(WEN) == "einen Enderdrachen" and w.wort("ender_dragon").sag(WER) == "ein Enderdrache"
    assert Wort.lies("das rohe Fleisch").sag(WEN) == "rohes Fleisch"
    assert Wort.lies("das rohe Fleisch").sag(WEN, 2) == "2 Stück rohes Fleisch"
    assert Wort.lies("der rote Apfel, rote Äpfel").sag(WEN) == "einen roten Apfel"
    assert w.wort("wheat").sag(WEN, 2.5) == "2,5 Weizen"


def test_in_der_hand():
    _, u = neu()
    assert u.tun("angreifen:cow|bucket") == u.tun("angreifen:cow") + " (einen Eimer in der Hand)"
    assert u.tun("angreifen:cow|").endswith(" (mit leerer Hand)")
    assert u.wenn({"in_hand:bucket": 1}) == "ich einen Eimer in der Hand habe"
    assert "|" not in u.tun("geben:Le|bucket") and "Hand" not in u.tun("geben:Le|bucket")


def test_gedankenstrom():
    _, u = neu()
    h, v = "herstellen:stone_pickaxe", {"hat:stick": 2, "hat:cobblestone": 3}
    for g in ({"art": "wieso", "handlung": h, "warum": True}, {"art": "erinnerung", "handlung": h, "an": "herstellen:wooden_pickaxe", "braucht": v},
              {"art": "vermutung", "handlung": h, "braucht": v}, {"art": "ratlos", "handlung": h}, {"art": "jetzt", "handlung": h},
              {"art": "einfall", "ding": "hat:stick", "menge": 9, "braucht": v, "wozu": [h]}, {"art": "einfall", "ding": "hat:stick", "spaeter": True, "wozu": []},
              {"art": "einsicht", "handlung": h, "weil": []}, {"art": "bestaetigt", "handlung": h, "braucht": v},
              {"art": "widerlegt", "handlung": h, "braucht": v}, {"art": "schreck", "handlung": h, "tod": True}):
        s = u.sage(g)
        assert "„" not in s and "nicht übersetzen" not in s, s


def test_alles_was_der_koerper_kann():
    """Kommt im Körper eine Fähigkeit dazu, fehlt hier ein Satz dafür."""
    quelle = (hier.parent / "minecraft/src/faehigkeiten.js").read_text("utf-8")
    kann = re.findall(r"^  (\w+): \[\w+, \[(.*)\], \d+\]", quelle[quelle.index("const FAEHIGKEITEN"):], re.M)
    dinge = re.findall(r"'([a-z_]+)'", quelle[quelle.index("const HERSTELLBAR"):].split("...[")[0])
    assert len(kann) > 15 and len(dinge) > 15
    _, u = neu()
    alle = [v + (":oak_log" if arg else "") for v, arg in kann] + ["herstellen:" + d for d in dinge]
    for h in alle:
        for g in ({"art": "tod", "handlung": h}, {"art": "geschafft", "handlung": h, "versuche": 3}, {"art": "ratlos", "handlung": h, "versuche": 9}):
            s = u.sage(g)
            assert "„" not in s and "nicht übersetzen" not in s, s


def test_zusammensetzen():
    w, _ = neu()
    assert w.wort("golden_axe").als_text() == "die Goldaxt, Goldäxte" and w.wort("golden_axe").herkunft == "gebaut"
    assert w.wort("sapphire_shovel").herkunft == "fehlt"           # lieber fragen als raten
    assert w.lerne_wort("sapphire_planks", "das Saphirbrett") is None
    assert w.wort("sapphire_shovel").text == "Saphirschaufel"      # der Teil "sapphire" ist jetzt bekannt
    assert not w.fehlt


def test_eigenschaftswort():
    w, _ = neu()
    assert w.lerne_wort("red_bed", "ein rotes Bett") is None
    assert w.wort("red_bed").sag(WEN) == "ein rotes Bett" and w.wort("red_bed").sag(WEM, 2) == "2 rote Betten"
    assert w.wort("red_axe").sag(WEN) == "eine rote Axt"        # Farbe auf andere Dinge übertragen


def test_lernen_und_fragen():
    w, u = neu()
    for _ in range(3):
        u.sage({"art": "lage", "fakten": {"hat:sapphire": 1, "nacht": 1}})
    assert w.fragen(1)[0][1:] == ("sapphire", "Wie heißt „sapphire“ auf Deutsch?", 3)
    assert w.lerne_wort("sapphire", "Zorpel") == "Heißt es der, die oder das Zorpel?"     # Artikel unklar
    assert w.lerne_wort("sapphire", "Das ist der Zorpel, Zorpel.") is None and not w.fragen()
    assert u.sage({"art": "lage", "fakten": {"hat:sapphire": 2}}) == "Ich habe 2 Zorpel."
    assert w.deute("Seerose")[1] == "artikel" and w.deute("die Seerose")[1] == "mehrzahl" and w.deute("die Seerose, Seerosen")[1] == ""
    assert w.lerne_wort("mystery", "eine Zauberspitzhacke") is None
    assert w.wort("mystery").als_text() == "die Zauberspitzhacke, Zauberspitzhacken"    # Mehrzahl vom bekannten Wort
    w.lerne_wort("log", "der Baumstamm, Baumstämme")            # Gesagtes schlägt Mitgeliefertes
    assert w.wort("log").sag(WEN, 2) == "2 Baumstämme"


def test_handlung_und_ort():
    w, u = neu()
    g = {"art": "erlebnis", "handlung": "melken:cow", "ok": True}
    assert u.sage(g) == "Ich habe „melken“ mit einer Kuh gemacht."
    w.lerne_handlung("melken", "{wen} melken", "habe {wen} gemolken")
    assert u.sage(g) == "Ich habe eine Kuh gemolken."
    assert "am Ort „moon“" in u.sage({"art": "lage", "fakten": {"in:moon": 1}})
    w.lerne_ort("moon", "auf dem Mond")
    assert u.sage({"art": "lage", "fakten": {"in:moon": 1}}) == "Ich bin auf dem Mond."


def test_eigene_begriffe():
    w, u = neu()
    w.merke_begriff("b7", {"nacht": 1, "nahe:zombie": 1})
    g = {"art": "regel", "handlung": "schlafen", "braucht": {"begriff:b7": 1}}
    assert u.sage(g) == "Schlafen klappt, wenn es Nacht ist und ein Zombie in der Nähe ist."
    assert w.fragen()[0][:2] == ("begriff", "b7")
    w.nenne_begriff("b7", "Gefahr")
    assert u.sage(g) == "Schlafen klappt, wenn Gefahr ist."
    w.merke_begriff("b7", {"nacht": 1})                         # Bedeutung geändert: Name gilt nicht mehr
    assert u.sage(g) == "Schlafen klappt, wenn es Nacht ist."


def test_neustart():
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "gelernt.json"
        w, u = neu(p)
        w.lerne_wort("sapphire", "der Kolben, Kolben")
        w.lerne_wort("birch_log", "das Birkenholz")
        w.wort("opal")
        w.sichere()
        w2, _ = neu(p)
        assert w2.wort("sapphire").herkunft == "gelernt" and w2.wort("birch_axe").text == "Birkenaxt"
        assert w2.fragen()[0][1] == "opal"


def test_nichts_verschwindet():
    """Jeder Fakt eines Gedankens muss im Satz vorkommen, auch unbekannte."""
    w, u = neu()
    f = {"hat:log": 3, "hat:xyz": 1, "nahe:cow": 1, "nahe:qqq": 1, "in:moon": 1, "besiegt:zombie": 2, "nacht": 1, "hungrig": 1,
         "leben": 0.4, "hunger": 0.7, "wetter:regen": 1}
    muss = ["Holz", "xyz", "Kuh", "qqq", "moon", "Zombies", "Nacht", "hungrig", "wetter:regen"]
    for g in ({"art": "lage", "fakten": f}, {"art": "regel", "handlung": "bauen:log", "braucht": f},
              {"art": "regel", "handlung": "bauen:log", "bringt": f}):
        s = u.sage(g)
        fehlt = [m for m in muss if m.replace("Zombies", "Zombie") not in s]
        assert not fehlt, (fehlt, s)
    assert "neueart" in u.sage({"art": "neueart", "x": 1})


if __name__ == "__main__":
    for n, t in list(globals().items()):
        if n.startswith("test_"):
            t()
            print("ok", n)
