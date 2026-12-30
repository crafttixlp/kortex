#!/bin/sh
# Lokaler Minecraft-Server, nur auf diesem Rechner erreichbar. Anhalten: stop
cd "$(dirname "$0")" && exec java -Xms2G -Xmx4G -jar paper.jar nogui
