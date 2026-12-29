// Einstellungen des Spiels
window.CFG = {
  launch: null,          // Startdatum, z. B. "2027-01-11". Solange null oder in der Zukunft: Testmodus mit Testläufen
  holdMs: 2000,          // so lange halten, um den Tipp abzugeben
  km: { c: 400, e: 400, o: 400, t: 600, b: 1.5 },   // Punkte = 1000 * e^(-Abstand / km)
  server: "https://ntfy.sh/"
};
