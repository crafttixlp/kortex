# Stammtisch
- `assets/engine.js`: Verhalten, Prompts, Anbieter. `assets/ui.js` + `index.html`: Oberfläche. `mind.js`: Gedanken, Gefühle, Nacht. `hirn.js`: lernendes Gehirn, `netz.js`: Netz aus freeTheNpcs. `src/`: Android (Benachrichtigungen, Hintergrund, Key-Speicher).
- Bauen (Ubuntu/Debian): `apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk`, dann `./build.sh`.
- `stammtisch.jks` aufheben und nicht weitergeben: Updates lassen sich nur mit demselben Schlüssel installieren. Vor jedem Update `versionCode` im Manifest erhöhen.
