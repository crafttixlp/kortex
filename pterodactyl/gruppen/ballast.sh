# ballast.sh start|fuellen|ende: Ballast-Pruefung auf Server 3 (gruppe3), Plan in code/eisen/ballast/HUERDEN.md
cd /tmp/arbeit; . ./enge_lib.sh; G=0377e8ec; S=/mnt/project-files/kortex/pterodactyl/server-stand/ballast; mkdir -p $S
mc(){ api -d "{\"command\":\"$1\"}" -w '%{http_code} ' $B/$S3/command; sleep 0.4; }
case $1 in
start) [ "$(z $S3)" = offline ] || exit 1; liste $G /gruppe3 o | grep -q '^daten ' && exit 1
 for w in world world_nether world_the_end; do um $S3 $w alt-enge-a4-$w; done; entpacke $S3 / stand-enge.tar.gz; entpacke $G /gruppe3 stand-enge.tar.gz
 curl "${A[@]}" "$P/files/contents?file=/gruppe3/einstellungen.txt" | sed -E 's/^ENGE=.*/ENGE=/;s/^BALLAST=.*/BALLAST=1,2,3,4,5/' > eb.txt; grep -E '^(ENGE|BALLAST)=' eb.txt; schreibe eb.txt gruppe3/einstellungen.txt; pw $S3 start; warte $S3 running || exit 1; sleep 10; bef "start 3"; echo "Start $(date -u +%T), R15, Server 3, BALLAST=1,2,3,4,5, Kopien von Kortex bis Kortex5 aus Gruppe 1" > $S/ZEITEN.md;;
fuellen) for k in Kortex Kortex2 Kortex3 Kortex4 Kortex5; do for i in "dirt 1280" "oak_button 320" "birch_slab 320" "wooden_hoe 3" "wooden_pickaxe 1" "stone_pickaxe 1" "crafting_table 1" "cobblestone 8"; do mc "give $k $i"; done; done; echo; echo "Gefüllt $(date -u +%T)" >> $S/ZEITEN.md; curl "${A[@]}" "$B/$S3/files/contents?file=/logs/latest.log" | grep -c 'Gave ';;
ende) n=$(zahl 3); bef "stop 3"; steht 3 $n || exit 1; echo "Ende $(date -u +%T)" >> $S/ZEITEN.md; hol k_ende.log gruppe3/daten; cp k_ende.log $S/konsole.log; bash gteile.sh 3 1,2,3,4,5 $S || exit 1; um $G gruppe3/daten gruppe3-daten-ballast; pw $S3 stop; grep -c Traceback $S/konsole.log;;
esac
