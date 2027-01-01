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
DAUER = 800                         # Ticks je Raum
ARTEN = ["sand", "kies", "wasser", "lava", "wasser", "lava", "beides", "nichts", "sand", "lava"]
NICHT = "[name=!crafttixLP]"        # wer nur zuschaut, bleibt in Ruhe
ERDE = ["dirt", "coarse_dirt", "terracotta", "calcite"]       # daraus lässt sich kaum etwas herstellen, das hielt in der Probe auf


def raum(nr):
    """-> (art, Befehle), alle Orte relativ zu seinem Stand"""
    r, pruefung = random.Random(f"uebung{nr}"), nr >= LERN
    art = ARTEN[nr % len(ARTEN)]
    b, w = HALB + 1, []
    w.append(f"fill ~-{b} ~-{TIEF + 1} ~-{b} ~{b} ~{HOCH + 1} ~{b} bedrock")
    w.append(f"fill ~-{HALB} ~-{TIEF} ~-{HALB} ~{HALB} ~{HOCH} ~{HALB} {r.choice(ERDE)}")
    for _ in range(14):                                         # Flecken aus anderem Gestein, damit die Umgebung nicht alles verrät
        x, y, z = r.randint(-HALB, HALB - 2), r.randint(-TIEF, HOCH - 2), r.randint(-HALB, HALB - 2)
        w.append(f"fill ~{x} ~{y} ~{z} ~{x + r.randint(0, 2)} ~{y + r.randint(0, 2)} ~{z + r.randint(0, 2)} {r.choice(ERDE)}")
    # Höhle: beim Lernen quadratisch, beim Prüfen ein Gang
    hx, hz = (r.choice([(3, 0), (0, 3), (3, 1)])) if pruefung else (r.choice([1, 2]),) * 2
    hoch = 3 if pruefung and r.random() < .5 else 2
    w.append(f"fill ~-{hx} ~ ~-{hz} ~{hx} ~{hoch - 1} ~{hz} air")
    drin = lambda h: range(-h, h + 1)
    # je Seite die Wandspalten; dazu kommt der Abstand zur Höhle (1 = die Wand selbst)
    seiten = [[(lambda d, s=s, z=z: (s * (hx + d), z)) for z in drin(hz)] for s in (1, -1)] + [[(lambda d, s=s, x=x: (x, s * (hz + d))) for x in drin(hx)] for s in (1, -1)]
    dicht = r.choice([.35, .6])                                 # so viele Stellen der Wand haben etwas dahinter

    def taschen(stoff, wo, decke=True):
        """verdeckt: gleich hinter einem Block Wand oder Decke"""
        orte = [(*s(2), y) for i in wo for s in seiten[i] for y in range(hoch)] + ([(x, z, hoch + 1) for x in drin(hx) for z in drin(hz)] if decke else [])
        nimm = [o for o in orte if r.random() < dicht] or [r.choice(orte)]
        w.extend(f"setblock ~{x} ~{y} ~{z} {stoff}" for x, z, y in nimm)

    def becken(stoff):
        """offen zu sehen: eine Pfütze im Boden der Höhle, nie unter seinen Füßen"""
        x, z = r.choice([(x, z) for x in drin(hx) for z in drin(hz) if (x, z) != (0, 0)])
        w.append(f"fill ~{x - 1} ~-2 ~{z - 1} ~{x + 1} ~-2 ~{z + 1} {ERDE[0]}")
        w.append(f"setblock ~{x} ~-1 ~{z} {stoff}")

    def saeulen(stoff):
        """Stapel in der Wand (offen zu sehen) und über der Decke (verdeckt), darunter immer etwas Festes"""
        for s in (s for seite in seiten for s in seite):
            if r.random() < dicht:
                (x, z), y = s(1), r.randint(0, 1)
                w.append(f"setblock ~{x} ~{y - 1} ~{z} {ERDE[0]}")
                w.append(f"fill ~{x} ~{y} ~{z} ~{x} ~{y + r.randint(1, 2)} ~{z} {stoff}")
        for x in drin(hx):
            for z in drin(hz):
                if r.random() < dicht:
                    w.append(f"fill ~{x} ~{hoch + 1} ~{z} ~{x} ~{hoch + r.randint(1, 2)} ~{z} {stoff}")

    if art in ("sand", "kies"):
        saeulen({"sand": "sand", "kies": "gravel"}[art])
    elif art in ("wasser", "lava"):
        stoff = {"wasser": "water", "lava": "lava"}[art]
        taschen(stoff, range(4))
        if r.random() < .7:
            becken(stoff)
    elif art == "beides":                                       # auf verschiedenen Seiten, sonst träfen sie sich schon beim Bauen
        taschen("water", (0, 1), False)
        taschen("lava", (2, 3), False)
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
give @s dirt 24
give @s sand 3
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
