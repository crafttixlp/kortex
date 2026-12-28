# rschritt.sh <fertiger abschnitt> <nummern fuer den naechsten>
cd /tmp/arbeit; S=/mnt/project-files/kortex/pterodactyl/server-stand/regeln; a=a$1; n=a$(($1+1))
bash regeln.sh 2026-12-28-regeln-$a $2 | grep -vE 'umbenannt.* 204$' || exit 1; mkdir -p $S/$a; cp kc_ende.log $S/$a/konsole.log; cp st2_ende.txt $S/$a/statistik.txt; echo "- $a Ende etwa 2 min davor; $n: REGELN=$2 seit $(date -u +%T), neue Leben" >> $S/ZEITEN.md
bash auszug2.sh 2026-12-28-regeln-$a $S/$a | grep -E 'db'; cut -c1-40 st2_ende.txt; grep -c raceback $S/$a/konsole.log
