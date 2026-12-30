# k4holen.sh <Ordnername in mitspielen/>: Kortex4 und Protokoll von Gruppe 1 holen, ohne anzuhalten (geht, solange das Archiv unter 4 MB ist)
cd /tmp/arbeit; . ./enge_lib.sh; Z=/mnt/project-files/kortex/pterodactyl/server-stand/mitspielen/$1; mkdir -p $Z; hol $Z/konsole.log daten; n=sicherung-kortex4-$1.tar.gz
packe 0377e8ec /daten '["leben4.db","leben4.db-wal","leben4.db-shm"]' $n; rm -rf ms; mkdir ms; curl "${A[@]}" "$P/files/contents?file=/$n" -o ms/x.tgz; tar xzf ms/x.tgz -C ms || exit 1
python3 -I - $Z <<'P'
import sqlite3,sys,shutil
p='/tmp/arbeit/ms/leben4.db';a=sqlite3.connect(p);a.execute('pragma wal_checkpoint(truncate)');a.execute('pragma journal_mode=delete')
print(a.execute('pragma integrity_check').fetchone()[0],a.execute('select max(nr) from erlebnis').fetchone()[0]);a.close();shutil.copyfile(p,sys.argv[1]+'/Kortex4.db')
P
date -u +%T; ls -l $Z
