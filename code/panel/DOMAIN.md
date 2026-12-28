# kortex.tobybytes.at einrichten

Dauert ein paar Handgriffe. Beides kannst du schon machen, bevor das Panel eingespielt ist; dann zeigt die Seite nur noch einen Fehler 502.

## 1. DNS bei Hetzner
Deine Domain tobybytes.at liegt bei den Hetzner-Nameservern. Dort in der DNS-Zone einen Eintrag anlegen:

- Typ: `A`
- Name: `kortex`
- Wert: `167.235.33.224`

Das ist der Rechner mit dem Kortex-Server, nicht der vom Pterodactyl-Panel.

## 2. Auf dem Rechner 167.235.33.224 (SSH, als root)
Dort läuft schon ein nginx. Für Debian oder Ubuntu:

```
apt install -y certbot python3-certbot-nginx

cat > /etc/nginx/conf.d/kortex.conf <<'ENDE'
server {
    listen 80;
    server_name kortex.tobybytes.at;
    location / {
        proxy_pass http://167.235.33.224:14684;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
ENDE

nginx -t && systemctl reload nginx
certbot --nginx -d kortex.tobybytes.at --redirect
```

certbot holt das Zertifikat, schaltet HTTPS ein und erneuert es von selbst.

## 3. Firewall
Port 80 ist schon offen, Port 443 muss es auch sein: `ufw allow 443/tcp`.
Hast du bei Hetzner zusätzlich eine Cloud-Firewall, dort 443 ebenfalls freigeben.
Port 14684 musst du nirgends freigeben. Direkt darauf zeigt das Panel nichts.

## 4. Passwort setzen (wenn das Panel läuft)
1. Im Pterodactyl-Dateimanager des Kortex-Servers `.panel/EINRICHTUNGSCODE.txt` öffnen und den Code kopieren.
2. `https://kortex.tobybytes.at` öffnen, Code eintragen und dein Passwort festlegen (mindestens 12 Zeichen).

Passwort vergessen? Im Dateimanager `.panel/zugang.json` löschen, dann gibt es dort einen neuen Code.
