// Setzt gespeichertes Design und Palette vor dem ersten Frame (kein Aufblitzen).
// Gleiche Schlüssel und Werte wie src/app/theme.ts. Als eigene Datei, weil die CSP kein Inline-Skript erlaubt.
(function () {
  try {
    var root = document.documentElement;
    var theme = localStorage.getItem('psng-theme');
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
    var palette = localStorage.getItem('psng-palette');
    var known = ['netz', 'psychedelic', 'medieval', 'arcane', 'love', 'kosmos'];
    root.setAttribute('data-palette', known.indexOf(palette) >= 0 ? palette : 'psng');
  } catch {
    // Speicher gesperrt: Standard gilt.
  }
})();
