# eteile.sh <Gruppen z. B. "3 4"> <Nr Abschnitte z. B. "1 2 3 4">: Tagebuecher des ENGE-Versuchs in Teilen holen (g3a1p2 = Gruppe 3, Abschnitt 1, Platz 2). Gruppe 1 muss stehen und steht danach wieder
cd /tmp/arbeit; . ./enge_lib.sh; S=/mnt/project-files/kortex/pterodactyl/server-stand/enge; NR=""
for g in $1; do for a in $2; do for p in 1 2 3 4 5; do NR="$NR,g${g}a${a}p$p"; done; done; done; NR=${NR#,}
curl "${A[@]}" "$P/files/contents?file=/start.py" | cmp - start4.py || exit 1
sed "s/@NR@/$NR/" teile.py > teile_nr.py; schreibe teile_nr.py start.py; n=$(zahl 1); bef "start 1"; rm -rf th; mkdir th
for i in $(seq 100); do sleep 4; curl "${A[@]}" "$P/files/contents?file=/teile/fertig.txt" -o th/liste; grep -qE "^g[0-9]a[0-9]p5\.[0-9]+$" th/liste && break; done
bef "stop 1"; steht 1 $n; schreibe start4.py start.py; curl "${A[@]}" "$P/files/contents?file=/start.py" | cmp - start4.py && echo "start.py zurueck" || exit 1; steht 1 $n || exit 1
for t in $(grep '^g' th/liste); do curl "${A[@]}" "$P/files/contents?file=/teile/$t" -o th/$t; done
for i in ${NR//,/ }; do z=$S/a${i:3:1}-server${i:1:1}/Kortex$([ ${i:5:1} = 1 ] || echo ${i:5:1}).db; cat th/$i.?? | gunzip > th/x.db && cp th/x.db $z && python3 -I -c "
import sqlite3,sys;a=sqlite3.connect('/tmp/arbeit/th/x.db');print(sys.argv[1][-22:],a.execute('pragma integrity_check').fetchone()[0],a.execute('select max(nr) from erlebnis').fetchone()[0])" $z; rm -f th/$i.*; done
