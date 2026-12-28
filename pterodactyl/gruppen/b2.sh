# b2.sh <n> <nummern>: Abschnitt n beginnen (beendet n-1). K aus Umgebung
cd /tmp/arbeit; R=/mnt/project-files/kortex/pterodactyl; S=$R/server-stand/bedrohung2; mkdir -p $S; n=$1; v=$((n-1))
bash g1ein.sh $R/naechstes-r7/kortex-pterodactyl.zip 429c3802ae45 2026-12-28-bedrohung2-vor$n PERSONEN=ja POST=ja SPIELCHAT=ja BEDROHUNG=$2 || exit 1
if [ $n = 1 ]; then cp stat_ende.txt $S/statistik-beginn1.txt; cp ka_ende.log $R/server-stand/fassung-r7/konsole-g1.log; echo "# Bedrohung, zweiter Versuch, Gruppe 1, R7 (429c3802ae45), 28.12.2026, UTC" > $S/ZEITEN.md; else cp stat_ende.txt $S/statistik-ende$v.txt; cp ka_ende.log $S/konsole-abschnitt$v.log; fi
echo "- Abschnitt $n: BEDROHUNG=$2, gestartet etwa $(date -u +%T)" >> $S/ZEITEN.md; echo "## Stand $(date -u +%T) UTC: Gruppe 1: Bedrohungs-Versuch 2, Abschnitt $n ($2), je 60 min, nichts anderes ändern." >> $R/naechstes/REIHENFOLGE.md
