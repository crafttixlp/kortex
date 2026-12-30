# s34.sh: Testserver 3 und 4 einrichten (Le hat am 28.12. 22:58 UTC zugestimmt): stoppen, Whitelist wie Server 2, online-mode=false, gleicher Startwert, starten
cd /tmp/arbeit; . ./panel.sh; B=https://panel.tobybytes.at/api/client/servers
z(){ curl "${A[@]}" $B/$1/resources | grep -o '"current_state":"[a-z]*"' | cut -d'"' -f4; }
pw(){ curl "${A[@]}" "${J[@]}" -d "{\"signal\":\"$2\"}" -w "$1 $2 %{http_code}\n" $B/$1/power; }
sch(){ curl "${A[@]}" -H 'Content-Type: application/octet-stream' -w "$1 $3 %{http_code}\n" --data-binary @$2 "$B/$1/files/write?file=/$3"; curl "${A[@]}" "$B/$1/files/contents?file=/$3" | cmp - $2 || exit 1; }
curl "${A[@]}" "$B/5460c53c/files/contents?file=/whitelist.json" -o s34/wl.json; python3 -I -c "import json;d=json.load(open('/tmp/arbeit/s34/wl.json'));print(len(d),[x['name'] for x in d])" || exit 1
for x in a4182227:25896:3 c604966f:25897:4; do IFS=: read s p n <<< $x
 pw $s stop; for i in $(seq 40); do sleep 2; [ "$(z $s)" = offline ] && break; done; [ "$(z $s)" = offline ] || exit 1
 curl "${A[@]}" "$B/$s/files/contents?file=/server.properties" | sed -E "s/^online-mode=.*/online-mode=false/;s/^white-list=.*/white-list=true/;s/^enforce-whitelist=.*/enforce-whitelist=true/;s/^level-seed=.*/level-seed=-8800894131399591482/;s/^motd=.*/motd=Kortex Test $n/;s/^enable-rcon=.*/enable-rcon=false/;s/^enable-query=.*/enable-query=false/" > s34/$s.neu
 sch $s s34/wl.json whitelist.json; sch $s s34/$s.neu server.properties; echo "ops: $(curl "${A[@]}" "$B/$s/files/contents?file=/ops.json" | tr -d '\n')"
 pw $s start; done
for s in a4182227 c604966f; do for i in $(seq 40); do sleep 2; [ "$(z $s)" = running ] && break; done; sleep 5; echo "== $s $(z $s)"; curl "${A[@]}" "$B/$s/files/contents?file=/logs/latest.log" | grep -E 'Done \(|OFFLINE|Starting Minecraft server on' | cut -c1-130; curl "${A[@]}" "$B/$s/files/contents?file=/server.properties" | grep -E '^(online-mode|white-list|enforce-whitelist|server-port|enable-rcon|enable-query|level-seed)='; done
