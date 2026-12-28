# Einbauen ins Paket (für den Thread, der packt)

1. `panel/` (ohne `__pycache__`) neben `start.py` ins Paket legen.
2. In `pterodactyl/`: `patch start.py < ../code/panel/start.patch` (Stand 27.12. 19:39).
3. In `einstellungen.txt` ergänzen:
   ```
   # nein = Live-Panel aus
   PANEL=
   PANEL_PORT=14684
   ```
4. Freiwillig, aber damit wird es wirklich live: `koerper-live.js` als `minecraft/src/live.js` kopieren und in `koerper.js`
   - oben: `const live = require('./live')`
   - vor `function verbinde ()`: `const schreibeLive = o.liveOrdner ? live(o.liveOrdner, o.name) : () => {}`
   - im `takt` nach `sende(w)`: `schreibeLive(w)`
   - in `start.js` bei den Optionen: `liveOrdner: require('path').join(__dirname, '..', 'daten', 'live')`
   - für echte Todesursachen, neben `bot.on('death', tod)`:
     ```js
     bot.on('messagestr', (text, art) => {
       if (art === 'system' && text.startsWith(bot.username + ' ') && !/^\S+ (joined|left|has (made|completed|reached)) /.test(text)) console.log(`       Todesmeldung: ${text}`)
     })
     ```

Beim Einspielen: vorher sichern, `daten/` und `.panel/` bleiben. Den Inhalt von `.panel/` nicht lesen oder kopieren.
Danach muss in der Konsole `[panel] Live-Panel läuft auf Port 14684.` stehen.
Steht dort `Direkter Zugriff von … abgelehnt`, obwohl der Nutzer über die Domain kommt: diese Adresse bei `PANEL_PROXY=` eintragen.
