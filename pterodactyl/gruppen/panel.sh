# Hilfen; Key kommt aus der Umgebung (K), wird nie gespeichert
P=https://panel.tobybytes.at/api/client/servers/0377e8ec
M=https://panel.tobybytes.at/api/client/servers/ea28575d
A=(-sS -H "Authorization: Bearer $K" -H 'Accept: application/json'); J=(-H 'Content-Type: application/json')
state(){ curl "${A[@]}" $P/resources | grep -o '"current_state":"[a-z]*"'; }
halt(){ curl "${A[@]}" "${J[@]}" -w 'stop %{http_code}\n' -d '{"signal":"stop"}' $P/power; for i in $(seq 40); do sleep 2; state | grep -q offline && return 0; done; echo "nicht gestoppt"; return 1; }
sichere(){ N=$(curl "${A[@]}" "${J[@]}" -d '{"root":"/","files":["daten"]}' $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])") || return 1
 curl "${A[@]}" "${J[@]}" -X PUT -w "sicherung $1 %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"$N\",\"to\":\"sicherung-daten-$1.tar.gz\"}]}" $P/files/rename; }
schreibe(){ curl "${A[@]}" -H 'Content-Type: application/octet-stream' -w "$2 %{http_code}\n" --data-binary @$1 "$P/files/write?file=/$2"; }
los(){ curl "${A[@]}" "${J[@]}" -w 'start %{http_code}\n' -d '{"signal":"start"}' $P/power; date -u +%T; }
# hol <lokal> [Ordner auf dem Server, Standard daten]: grosse Protokolle ueber ein Archiv (files/contents geht nur bis etwa 4 MB)
hol(){ local d=${2:-daten} N; curl "${A[@]}" "$P/files/contents?file=/$d/konsole.log" -o $1
 if head -c 300 $1 | grep -q FileSizeTooLarge; then
  N=$(curl "${A[@]}" "${J[@]}" -d "{\"root\":\"/$d\",\"files\":[\"konsole.log\"]}" $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])")
  curl "${A[@]}" "$P/files/contents?file=/$d/$N" -o $1.tgz && tar xzOf $1.tgz konsole.log > $1; rm -f $1.tgz
  curl "${A[@]}" "${J[@]}" -d "{\"root\":\"/$d\",\"files\":[\"$N\"]}" $P/files/delete; fi; [ -s $1 ]; }
