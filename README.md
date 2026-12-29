# Moabiter-Jungs
Wo ist Spiel mit täglich neuen Rätseln von Welt und Berlin

## Wo war das?

Tägliches Ortsrätsel auf der Satellitenkarte, als Web-App für den Home-Bildschirm. Reine statische Seite, kein Build-Schritt.

- `config.js`: Startdatum (`launch`), Haltezeit, Punkteformel. Ohne Startdatum läuft der Testmodus.
- `puzzles.js`: Rätselpool. Nach dem Launch die Reihenfolge nicht mehr ändern.
- `app.js`, `style.css`, `index.html`: die App. `sw.js`: Offline-Start.

Einschalten: Settings > Pages > Deploy from a branch > `main` / `(root)`.
Aufruf: `https://<konto>.github.io/<repository>/?r=<rundencode>`. Der Rundencode verbindet die Mitspieler und gehört nicht in dieses Repository.

Dienste: Satellitenbilder von Esri (Ersatz: Sentinel-2 cloudless von EOX, CC BY-NC-SA 4.0), Rangliste über ntfy.sh, Karte mit Leaflet (BSD-2-Clause). Stadtkoordinaten: GeoNames (CC BY 4.0).
