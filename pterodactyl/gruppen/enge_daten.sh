# enge_daten.sh: aus der Sicherung nach h4 je fuenf Leben auf Platz 1-5 in gruppe3 und gruppe4 legen und als gruppeN/stand-enge.tar.gz sichern. Originale von Gruppe 1 bleiben unberuehrt
cd /tmp/arbeit; . ./enge_lib.sh; G=0377e8ec; A1=${1:-sicherung-daten-2026-12-28-hingehen-h4.tar.gz}
n_(){ [ $1 = 1 ] && echo leben || echo leben$1; }
liste $G /enge-stand/daten 2>/dev/null | grep -q leben && { echo "enge-stand gibt es schon"; exit 1; }
ordner $G / enge-stand; entpacke $G /enge-stand ../$A1; [ $(liste $G /enge-stand/daten | grep -c '\.db ') = 10 ] || { echo "nicht zehn Leben"; exit 1; }
for g in 3 4; do ordner $G /gruppe$g daten; ordner $G /gruppe$g/daten chat; for d in "" chat/; do liste $G /enge-stand/daten/$d > l1.txt; J1=""
 for i in 1 2 3 4 5; do q=$i; [ $g = 4 ] && q=$((i+5)); for e in .db .db-wal .db-shm; do grep -q "^$(n_ $q)$e " l1.txt && J1="$J1,{\"from\":\"enge-stand/daten/$d$(n_ $q)$e\",\"to\":\"gruppe$g/daten/$d$(n_ $i)$e\"}"; done; done
 api -X PUT -w "gruppe$g $d %{http_code}\n" -d "{\"root\":\"/\",\"files\":[${J1#,}]}" $P/files/rename; done
 liste $G /gruppe$g/daten; packe $G /gruppe$g '["daten"]' gruppe$g/stand-enge.tar.gz; done; date -u +%T
