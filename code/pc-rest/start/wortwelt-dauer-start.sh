#!/bin/bash
# startet die vier Läufe oder setzt sie fort
cd "/home/thepepelex/Dokumente/AI Folder/Kortex/wortwelt-dauer/heim/pruefen"
for s in 176020 176021 176022 176023; do
  PYTHONHASHSEED=0 setsid nohup taskset -c 16-27 nice -n 15 "/home/thepepelex/Dokumente/AI Folder/Kortex/.pypy/pypy-3.11.17-linux-x86_64-gnu/bin/pypy3" -u dauer.py $s ../../lauf >> ../../$s.log 2>&1 < /dev/null &
done
