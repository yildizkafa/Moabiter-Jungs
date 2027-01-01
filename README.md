# Moabiter-Jungs
Wo ist Spiel mit täglich neuen Rätseln von Welt und Berlin

## Allesterwinski

Vier Fragen am Tag: Orte auf der Satellitenkarte und Reihenfolgen, als Web-App für den Home-Bildschirm. Reine statische Seite, kein Build-Schritt.

- `config.js`: Startdatum (`launch`), Haltezeit, Punkteformel. Ohne Startdatum läuft der Testmodus.
- `puzzles.js`: Rätselpool. Neue Rätsel nur ans Ende setzen, die Position ist die Kennung.
- `bonus.js`: Bonusfragen über die Mitspieler. Neue nur ans Ende setzen.
- `wiki.js`: Wikipedia-Artikel je Rätsel, falls er anders heißt als der Kurzname.
- `areas.js`: Umrisse für volle Punkte (Natural Earth, gemeinfrei).
- `app.js`, `style.css`, `index.html`: die App. `sw.js`: Offline-Start.

Einschalten: Settings > Pages > Deploy from a branch > `main` / `(root)`.
Aufruf: `https://<konto>.github.io/<repository>/?r=<rundencode>`. Der Rundencode verbindet die Mitspieler und gehört nicht in dieses Repository.

Dienste: Satellitenbilder von Esri (Ersatz: Sentinel-2 cloudless von EOX, CC BY-NC-SA 4.0), Rangliste über MantleDB (mantledb.sh), Karte mit Leaflet (BSD-2-Clause). Stadtkoordinaten: GeoNames (CC BY 4.0).
