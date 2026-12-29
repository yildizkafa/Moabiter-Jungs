// Einstellungen des Spiels
window.CFG = {
  launch: "2026-12-29",          // Startdatum, z. B. "2027-01-11". Solange null oder in der Zukunft: Testmodus mit Testläufen
  fest: { D20816: [132, 1042, 540, 340] },   // Starttag: für alle dieselben vier Fragen, auch ohne Netz
  holdMs: 2000,          // so lange halten, um den Tipp abzugeben
  km: { be: 6, de: 250, sonst: 1500 },   // Anteil der Höchstpunkte = e^(-(Abstand zum Rand / km)^0,7), innerhalb der Fläche alles
  server: "https://mantledb.sh/v2/"
};
