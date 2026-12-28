"""Wie weit trägt ein gelerntes Wort? python pruefen/wachsen.py <items.json von minecraft-data>
Zählt, wie viele echte Minecraft-Gegenstände vor und nach 20 gesagten Wörtern übersetzbar sind."""
import json
import random
import sys
from pathlib import Path

hier = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(hier))
from uebersetzer import Woerterbuch     # noqa: E402

namen = [x["name"] for x in json.loads(Path(sys.argv[1]).read_text()) if x["name"] != "air"]
w = Woerterbuch([hier / "woerter/minecraft.json"])
LEHRE = """oak_planks=die Eichenbretter;birch_planks=die Birkenbretter;spruce_planks=die Fichtenbretter;jungle_planks=die Tropenbretter
cherry_planks=die Kirschbretter;acacia_planks=die Akazienbretter;mangrove_planks=die Mangrovenbretter;stairs=die Treppe, Treppen;slab=die Stufe, Stufen;door=die Tür, Türen
trapdoor=die Falltür, Falltüren;fence=der Zaun, Zäune;fence_gate=das Zauntor, Zauntore;button=der Knopf, Knöpfe;boat=das Boot, Boote
sign=das Schild, Schilder;leaves=das Laub;sapling=der Setzling, Setzlinge;wall=die Mauer, Mauern;pressure_plate=die Druckplatte, Druckplatten""".replace("\n", ";").split(";")


def geht():
    return {n for n in namen if w.wort(n, False).herkunft != "fehlt"}


vor = geht()
print(f"{len(namen)} Gegenstände, vorher übersetzbar: {len(vor)}")
for z in LEHRE:
    n, t = z.split("=")
    assert w.lerne_wort(n, t) is None, z
nach = geht()
gesagt = {z.split("=")[0] for z in LEHRE}
print(f"nach {len(LEHRE)} gesagten Wörtern: {len(nach)}, davon selbst erschlossen neu: {len(nach - vor - gesagt)}")
for n in random.Random(1).sample(sorted(nach - vor - gesagt), 25):
    print("  ", n, "=", w.wort(n).als_text())
