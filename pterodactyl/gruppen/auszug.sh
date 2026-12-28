# auszug.sh <Sicherungsname ohne sicherung-daten- und .tar.gz> <Zielordner>: Tagebuecher aus einer Sicherung holen, ohne daten/ anzufassen
. /tmp/arbeit/panel.sh; T=sicherung-daten-$1.tar.gz; Z=$2; cd /tmp/arbeit; rm -rf tb; mkdir -p tb "$Z"
mv_(){ curl "${A[@]}" "${J[@]}" -X PUT -w "verschieben %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"$1\",\"to\":\"$2\"}]}" $P/files/rename; }
curl "${A[@]}" "${J[@]}" -d '{"root":"/","name":"auszug"}' -w 'ordner %{http_code}\n' $P/files/create-folder
mv_ $T auszug/$T; curl "${A[@]}" "${J[@]}" -d "{\"root\":\"/auszug\",\"file\":\"$T\"}" -w 'entpackt %{http_code}\n' $P/files/decompress; mv_ auszug/$T $T
eins(){ i=$1; n=leben$([ $i = 1 ] || echo $i); z=Kortex$([ $i = 1 ] || echo $i)
 N=$(curl "${A[@]}" "${J[@]}" -d "{\"root\":\"/auszug/daten\",\"files\":[\"$n.db\",\"$n.db-wal\"]}" $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])")
 mkdir -p tb/$i; curl "${A[@]}" "$P/files/contents?file=/auszug/daten/$N" -o tb/$i/x.tgz; tar xzf tb/$i/x.tgz -C tb/$i
 python3 -I - tb/$i/$n.db "$Z/$z.db" <<'E'
import sqlite3,sys,os,shutil
q,z=sys.argv[1:]; a=sqlite3.connect(q); a.execute('pragma wal_checkpoint(truncate)'); a.execute('pragma journal_mode=delete'); r=a.execute('pragma integrity_check').fetchone()[0]; a.close(); shutil.copyfile(q,z); print(os.path.basename(z),os.path.getsize(z),r)
E
}
for i in $(seq 10); do eins $i; sleep 1; done
N=$(curl "${A[@]}" "${J[@]}" -d '{"root":"/auszug/daten","files":["konsole.log"]}' $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])")
curl "${A[@]}" "$P/files/contents?file=/auszug/daten/$N" -o tb/k.tgz; tar xzf tb/k.tgz -C tb && cp tb/konsole.log "$Z/konsole.log"; ls -la "$Z/konsole.log"
curl "${A[@]}" "$P/files/list?directory=/auszug" | grep -o '"name":"[^"]*"'
