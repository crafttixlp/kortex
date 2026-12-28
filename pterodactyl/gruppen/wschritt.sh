# wschritt.sh <fertiger abschnitt 1..12>: beendet ihn und startet den naechsten nach Tabelle
cd /tmp/arbeit; S=/mnt/project-files/kortex/pterodactyl/server-stand/wissen; a=$(printf 'a%02d' $1); m=$(($1+1)); n=$(printf 'a%02d' $m)
case $m in 4|5|8|9|12) w=1,3,5;; 2|3|6|7|10|11) w=2,4;; *) echo "kein naechster"; exit 1;; esac
bash wissen.sh 2026-12-28-wissen-$a $w | grep -v 'umbenannt.* 204$'; mkdir -p $S/$a; cp kc_ende.log $S/$a/konsole.log; cp st2_ende.txt $S/$a/statistik.txt; echo "- $a Ende etwa 2 min davor; $n: GRUNDWISSEN=$w seit $(date -u +%T)" >> $S/ZEITEN.md
bash auszug2.sh 2026-12-28-wissen-$a $S/$a | grep -E 'db'; cut -c1-40 st2_ende.txt; grep -c raceback $S/$a/konsole.log; grep -E 'ACHTUNG|neues Leben' $S/$a/konsole.log
