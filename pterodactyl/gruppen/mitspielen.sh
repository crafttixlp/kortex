# mitspielen.sh <vorher|nachher>: Tagebuecher Kortex3/8 + Protokoll holen, ohne Gruppe 1 anzuhalten
cd /tmp/arbeit; . ./panel.sh; w=$1; Z=/mnt/project-files/kortex/pterodactyl/server-stand/mitspielen/$w; mkdir -p $Z
for t in "leben3.db" "leben4.db" "leben8.db" "konsole.log"; do
 L=$(curl "${A[@]}" "$P/files/list?directory=/daten" | python3 -c "
import json,sys
t=sys.argv[1];print(json.dumps([f['attributes']['name'] for f in json.load(sys.stdin)['data'] if f['attributes']['name'] in (t,t+'-wal',t+'-shm')]))" $t)
 N=$(curl "${A[@]}" "${J[@]}" -d "{\"root\":\"/daten\",\"files\":$L}" $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])")
 n="sicherung-mitspielen-$w-$t.tar.gz"
 curl "${A[@]}" "${J[@]}" -X PUT -d "{\"root\":\"/\",\"files\":[{\"from\":\"daten/$N\",\"to\":\"$n\"}]}" -w "$n umbenannt %{http_code}\n" $P/files/rename
 rm -rf ms; mkdir ms; curl "${A[@]}" "$P/files/contents?file=/$n" -o ms/x.tgz; ls -la ms/x.tgz | awk '{print $5}'
 tar xzf ms/x.tgz -C ms || { head -c 200 ms/x.tgz; continue; }
 case $t in *.db) python3 -I - ms/$t $Z/Kortex$(echo $t | tr -dc 0-9).db <<'P'
import sqlite3,sys,shutil
a=sqlite3.connect(sys.argv[1]);a.execute('pragma wal_checkpoint(truncate)');a.execute('pragma journal_mode=delete')
print(a.execute('pragma integrity_check').fetchone()[0]);a.close();shutil.copyfile(sys.argv[1],sys.argv[2])
P
 ;; *) cp ms/$t $Z/;; esac
done; echo "$w: $(date -u +%T) UTC" >> $Z/../ZEITEN.md; ls -la $Z
