# teile.sh <Nummern, 99 = altes Leben Kortex auf Server 2 (wird Kortex99.db)> <Zielordner>: Gruppe 1 muss stehen. start.py kurz gegen teile.py tauschen, Teile holen, start.py zurueck. Danach steht Gruppe 1 wieder
cd /tmp/arbeit; . ./panel.sh; mkdir -p $2 th; rm -f th/*
bef(){ curl "${A[@]}" "${J[@]}" -d "{\"command\":\"$1\"}" -w "$1 %{http_code}\n" $P/command; }
zahl(){ curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c 'Gruppe 1 steht'; }
curl "${A[@]}" "$P/files/contents?file=/start.py" -o start_echt.py; cmp start_echt.py start4.py || { echo "start.py unerwartet"; exit 1; }
sed "s/@NR@/$1/" teile.py > teile_nr.py; schreibe teile_nr.py start.py; n=$(zahl); bef "start 1"
for i in $(seq 60); do sleep 3; curl "${A[@]}" "$P/files/contents?file=/teile/fertig.txt" -o th/liste; grep -qE '^[0-9]+\.[0-9]+$' th/liste && break; done
bef "stop 1"; for i in $(seq 20); do sleep 2; [ $(zahl) -gt $n ] && break; done
schreibe start_echt.py start.py; curl "${A[@]}" "$P/files/contents?file=/start.py" | cmp - start4.py && echo "start.py zurueck" || exit 1
[ $(zahl) -gt $n ] || { echo "Gruppe 1 steht nicht"; exit 1; }
curl "${A[@]}" "$P/files/contents?file=/teile/ports.txt"; for t in $(grep -E '^[0-9]+\.[0-9]+$' th/liste); do curl "${A[@]}" "$P/files/contents?file=/teile/$t" -o th/$t; done
for i in ${1//,/ }; do z=$2/Kortex$([ $i = 1 ] || echo $i).db; cat th/$i.?? | gunzip > th/x.db && cp th/x.db $z && python3 -I -c "
import sqlite3,sys;a=sqlite3.connect('/tmp/arbeit/th/x.db');print(sys.argv[1],a.execute('pragma integrity_check').fetchone()[0],a.execute('select max(nr) from erlebnis').fetchone()[0])" $z; done
