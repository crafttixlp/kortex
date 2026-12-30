"""python bauen.py <zielordner>    Übungsplatz als Datenpaket für Minecraft 1.21.1 (Plan: LIESMICH.md)

Jeder Raum ist ein Klotz aus Stein und Erde in einer Hülle aus Grundgestein, mit einer Höhle in der Mitte. Darin stecken
Sand, Kies, Wasser oder Lava, teils offen zu sehen, teils verdeckt. Das Paket baut jedem Kortex reihum neue Räume und setzt ihn hinein.
Räume 0 bis LERN-1 sind zum Lernen. Mit "/function uebung:pruefen" kommen nur noch die übrigen, mit anderem Aufbau.
"""
import json
import random
import sys
from pathlib import Path

HALB, TIEF, HOCH = 7, 4, 6          # innen: x und z von -7 bis 7, y von -4 bis 6; er steht bei 0, 0, 0
LERN, PRUEF = 60, 30
DAUER = 1200                        # Ticks je Raum
ARTEN = ["sand", "kies", "wasser", "lava", "wasser", "lava", "beides", "nichts", "sand", "lava"]
NICHT = "[name=!crafttixLP]"        # wer nur zuschaut, bleibt in Ruhe
SEITEN = [(1, 0), (-1, 0), (0, 1), (0, -1)]


def raum(nr):
    """-> (art, Befehle), alle Orte relativ zu seinem Stand"""
    r, pruefung = random.Random(f"uebung{nr}"), nr >= LERN
    art = ARTEN[nr % len(ARTEN)]
    b, w = HALB + 1, []
    w.append(f"fill ~-{b} ~-{TIEF + 1} ~-{b} ~{b} ~{HOCH + 1} ~{b} bedrock")
    w.append(f"fill ~-{HALB} ~-{TIEF} ~-{HALB} ~{HALB} ~{HOCH} ~{HALB} {r.choice(['stone', 'dirt'])}")
    for _ in range(14):                                         # Flecken aus anderem Gestein, damit die Umgebung nicht alles verrät
        x, y, z = r.randint(-HALB, HALB - 2), r.randint(-TIEF, HOCH - 2), r.randint(-HALB, HALB - 2)
        w.append(f"fill ~{x} ~{y} ~{z} ~{x + r.randint(0, 2)} ~{y + r.randint(0, 2)} ~{z + r.randint(0, 2)} {r.choice(['stone', 'dirt', 'andesite', 'oak_log'])}")
    # Höhle: beim Lernen quadratisch, beim Prüfen ein Gang
    hx, hz = (r.choice([(3, 0), (0, 3), (3, 1)])) if pruefung else (r.choice([1, 2]),) * 2
    hoch = 3 if pruefung and r.random() < .5 else 2
    w.append(f"fill ~-{hx} ~ ~-{hz} ~{hx} ~{hoch - 1} ~{hz} air")
    belegt = set()

    def frei(x, y, z):
        """Weit genug weg von der Höhle und von anderem, sonst liefe es schon beim Bauen aus"""
        if any(abs(x - a) + abs(y - c) + abs(z - d) < 3 for a, c, d in belegt) or abs(x) > HALB - 1 or abs(z) > HALB - 1:
            return False
        belegt.add((x, y, z))
        return True

    def taschen(stoff, anzahl):
        """verdeckt: hinter genau einem oder zwei Blöcken Wand, neben oder über der Höhle"""
        for _ in range(anzahl * 6):
            if anzahl <= 0:
                break
            weg = r.choice([1, 1, 2])
            if r.random() < .3:
                x, y, z = r.randint(-hx, hx), hoch + weg, r.randint(-hz, hz)
            else:
                sx, sz = r.choice(SEITEN)
                x = sx * (hx + 1 + weg) if sx else r.randint(-hx, hx)
                z = sz * (hz + 1 + weg) if sz else r.randint(-hz, hz)
                y = r.randint(0, 1)
            if frei(x, y, z):
                w.append(f"setblock ~{x} ~{y} ~{z} {stoff}")
                anzahl -= 1

    def becken(stoff):
        """offen zu sehen: eine Pfütze im Boden der Höhle"""
        for _ in range(8):
            x, z = r.randint(-hx, hx), r.randint(-hz, hz)
            if (x, z) != (0, 0) and frei(x, -1, z):
                w.append(f"fill ~{x - 1} ~-2 ~{z - 1} ~{x + 1} ~-2 ~{z + 1} stone")
                w.append(f"setblock ~{x} ~-1 ~{z} {stoff}")
                return

    def saeulen(stoff):
        """Stapel in der Wand (offen zu sehen) und über der Decke (verdeckt)"""
        for _ in range(r.randint(3, 5)):
            h = r.randint(2, 3)
            if r.random() < .5:
                sx, sz = r.choice(SEITEN)
                x, z = sx * (hx + 1) if sx else r.randint(-hx, hx), sz * (hz + 1) if sz else r.randint(-hz, hz)
                y = r.randint(0, 1)
            else:
                x, y, z = r.randint(-hx, hx), hoch + 1, r.randint(-hz, hz)
            w.append(f"setblock ~{x} ~{y - 1} ~{z} stone")
            w.append(f"fill ~{x} ~{y} ~{z} ~{x} ~{min(HOCH, y + h - 1)} ~{z} {stoff}")

    if art in ("sand", "kies"):
        saeulen({"sand": "sand", "kies": "gravel"}[art])
    elif art in ("wasser", "lava"):
        stoff = {"wasser": "water", "lava": "lava"}[art]
        taschen(stoff, r.randint(4, 6))
        if r.random() < .6:
            becken(stoff)
    elif art == "beides":
        taschen("water", 3)
        taschen("lava", 3)
        becken(r.choice(["water", "lava"]))
    w.append("fill ~ ~ ~ ~ ~1 ~ air")
    return art, w


def paket():
    """-> {pfad: inhalt}"""
    f = {
        "laden": f"""scoreboard objectives add uebung dummy
scoreboard objectives add ue_zeit dummy
scoreboard objectives add ue_bahn dummy
scoreboard objectives add ue_ort dummy
scoreboard objectives add ue_tot deathCount
execute unless score #phase uebung matches 1.. run scoreboard players set #phase uebung 1
execute unless score #bahnen uebung matches 0.. run scoreboard players set #bahnen uebung 0
scoreboard players set #zwei uebung 2
scoreboard players set #weit uebung 256
scoreboard players set #nah uebung 64
difficulty peaceful
gamerule doMobSpawning false
gamerule doDaylightCycle false
gamerule doWeatherCycle false
gamerule doFireTick false
gamerule randomTickSpeed 0
gamerule doImmediateRespawn true
gamerule spawnRadius 0
gamerule keepInventory true
gamerule announceAdvancements false
time set noon""",
        "tick": f"""scoreboard players add @a{NICHT} ue_zeit 1
execute as @a{NICHT} unless score @s ue_bahn matches 1.. run function uebung:neu
execute as @e[type=player,name=!crafttixLP,scores={{ue_tot=1..}}] run function uebung:weiter
execute as @e[type=player,name=!crafttixLP,scores={{ue_zeit={DAUER}..}}] run function uebung:weiter""",
        # Eigene Bahn mit zwei Bauplätzen; die Welt dort muss erst geladen werden, deshalb kommt der erste Raum nach 5 Sekunden
        "neu": f"""scoreboard players add #bahnen uebung 1
scoreboard players operation @s ue_bahn = #bahnen uebung
scoreboard players set @s ue_ort 0
scoreboard players set @s ue_zeit {DAUER - 100}
gamemode survival @s
function uebung:ort
function uebung:laden_ort with storage uebung:w
scoreboard players set @s ue_ort 1
function uebung:ort
function uebung:laden_ort with storage uebung:w""",
        "ort": """scoreboard players operation #x uebung = @s ue_bahn
scoreboard players operation #x uebung *= #weit uebung
scoreboard players operation #z uebung = @s ue_ort
scoreboard players operation #z uebung *= #nah uebung
execute store result storage uebung:w x int 1 run scoreboard players get #x uebung
execute store result storage uebung:w z int 1 run scoreboard players get #z uebung""",
        "laden_ort": "$execute positioned $(x) 100 $(z) run forceload add ~-16 ~-16 ~16 ~16",
        "weiter": f"""scoreboard players set @s ue_tot 0
scoreboard players set @s ue_zeit 0
scoreboard players add @s ue_ort 1
scoreboard players operation @s ue_ort %= #zwei uebung
function uebung:ort
execute if score #phase uebung matches 1 store result storage uebung:w n int 1 run random value 0..{LERN - 1}
execute if score #phase uebung matches 2 store result storage uebung:w n int 1 run random value {LERN}..{LERN + PRUEF - 1}
function uebung:baue with storage uebung:w
clear @s
give @s iron_shovel
give @s iron_pickaxe
give @s dirt 16
give @s cobblestone 16
give @s sand 8
effect give @s instant_health 1 5 true""",
        "baue": f"""$execute positioned $(x) 100 $(z) run kill @e[type=!player,distance=..20]
$execute positioned $(x) 100 $(z) run function uebung:raum/$(n)
$execute positioned $(x) 100 $(z) run tp @s ~ ~ ~""",
        "pruefen": "scoreboard players set #phase uebung 2",
        "lernen": "scoreboard players set #phase uebung 1",
    }
    for nr in range(LERN + PRUEF):
        f[f"raum/{nr}"] = "\n".join(raum(nr)[1])
    aus = {f"data/uebung/function/{k}.mcfunction": v + "\n" for k, v in f.items()}
    aus["pack.mcmeta"] = json.dumps({"pack": {"pack_format": 48, "description": "Uebungsplatz fuer Kortex"}})
    for wann, was in (("load", "laden"), ("tick", "tick")):
        aus[f"data/minecraft/tags/function/{wann}.json"] = json.dumps({"values": [f"uebung:{was}"]})
    return aus


if __name__ == "__main__":
    for pfad, inhalt in paket().items():
        z = Path(sys.argv[1]) / pfad
        z.parent.mkdir(parents=True, exist_ok=True)
        z.write_text(inhalt)
    print(len(paket()), "Dateien")
