# wieder.sh: nach dem Neustart des Rechners. Alles muss aus sein. a07 frisch vorbereiten, start.py fuer vier Gruppen, Server 1 und 2 starten, dann Kortex-Server. Nichts wird geloescht, nur umbenannt
cd /tmp/arbeit; . ./panel.sh; B=https://panel.tobybytes.at/api/client/servers; T=$B/5460c53c; NA=2026-12-28-wissen-a07-abbruch
z(){ curl "${A[@]}" $B/$1/resources | grep -o '"current_state":"[a-z]*"' | cut -d'"' -f4; }
pw(){ curl "${A[@]}" "${J[@]}" -d "{\"signal\":\"$2\"}" -w "$1 $2 %{http_code}\n" $B/$1/power; }
mv2(){ curl "${A[@]}" "${J[@]}" -X PUT -w "umbenannt $2 %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"$2\",\"to\":\"$3\"}]}" $1/files/rename; }
gibt(){ curl "${A[@]}" "$1/files/list?directory=$2" | grep -q "\"name\":\"$3\""; }
for s in 0377e8ec ea28575d 5460c53c; do [ "$(z $s)" = offline ] || { echo "$s ist nicht aus: $(z $s)"; exit 1; }; done
sichere 2026-12-28-hingehen-h3-abbruch || exit 1
if ! gibt $P / gruppe2-daten-$NA; then mv2 $P gruppe2/daten gruppe2-daten-$NA; curl "${A[@]}" "${J[@]}" -d '{"root":"/gruppe2","name":"daten"}' $P/files/create-folder; fi
W=/mnt/project-files/kortex/code/wissen_versuch/grundwissen.wissen; schreibe $W gruppe2/daten/grundwissen.wissen; curl "${A[@]}" "$P/files/contents?file=/gruppe2/daten/grundwissen.wissen" | cmp - $W || exit 1
curl "${A[@]}" "$P/files/contents?file=/gruppe2/einstellungen.txt" | grep -q '^GRUNDWISSEN=2,4$' || { echo "GRUNDWISSEN falsch"; exit 1; }
curl "${A[@]}" "$P/files/contents?file=/einstellungen.txt" | grep -q '^HINGEHEN=2,5,6,7,8$' || { echo "HINGEHEN falsch"; exit 1; }
gibt $T /world alt-playerdata-$NA || for d in playerdata stats advancements; do mv2 $T world/$d world/alt-$d-$NA; done
schreibe start4.py start.py; curl "${A[@]}" "$P/files/contents?file=/start.py" | cmp - start4.py || exit 1; cp start4.py g1/start.py
pw ea28575d start; pw 5460c53c start; for i in $(seq 60); do sleep 3; [ "$(z ea28575d)$(z 5460c53c)" = runningrunning ] && break; done; [ "$(z ea28575d)$(z 5460c53c)" = runningrunning ] || { echo "Minecraft laeuft nicht"; exit 1; }
sleep 15; for s in ea28575d 5460c53c; do curl "${A[@]}" "$B/$s/files/contents?file=/logs/latest.log" | grep 'Done (' | cut -c1-90; done
pw 0377e8ec start; date -u +%T; sleep 60; curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | tail -5; curl "${A[@]}" "$P/files/contents?file=/daten/konsole.log" | grep Rechner; curl "${A[@]}" "$P/files/contents?file=/gruppe2/daten/konsole.log" | grep 'neues Leben'
