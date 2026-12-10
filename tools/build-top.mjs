// Screener + Wochen-Kandidaten aus data/fund/*.json – dieselbe Rechnung wie die Aktien-Analyse-Seite (src/aktie.js), ohne Browser.
// Läuft am Ende von fetch-fund.mjs; kann auch einzeln laufen: node tools/build-top.mjs
import fs from 'node:fs';
const OUT = 'data/fund';
export function buildTop(log = []) {
  const NF = {}; globalThis.window = globalThis;
  globalThis.J = { V: {}, $: () => null, $$: () => [], esc: s => String(s ?? ''), clamp: (v, a, b) => Math.max(a, Math.min(b, v)), num: (n, d = 2) => n == null || !isFinite(n) ? '–' : (NF[d] || (NF[d] = new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }))).format(n) };
  (0, eval)(fs.readFileSync('src/aktie.js', 'utf8'));
  const { row } = globalThis.AktienAnalyse; const top = [];
  const index = JSON.parse(fs.readFileSync(`${OUT}/index.json`, 'utf8')).list || [];
  for (const [sym] of index) {
    try {
      const D = JSON.parse(fs.readFileSync(`${OUT}/${sym.replace(/[^A-Z0-9.\-]/gi, '_')}.json`, 'utf8'));
      const r = row(D, sym); if (r) top.push(r);
    } catch (e) { log.push([sym, 'score', String(e).slice(0, 80)]); }
  }
  // „Gerade interessant“: starke Zahlen UND Bewertung mind. ok – sortiert nach Gesamt- und Bewertungs-Score
  const pick = top.filter(t => t.score >= 65 && (t.bew ?? 0) >= 50).sort((a, b) => (b.score + b.bew) - (a.score + a.bew));
  fs.writeFileSync(`${OUT}/top.json`, JSON.stringify({ built: new Date().toISOString(), regel: 'Gesamt-Score ≥ 65 und Bewertungs-Score ≥ 50 (Faustregeln der Aktien-Analyse)', kandidaten: pick.slice(0, 15), alle: top.sort((a, b) => b.score - a.score) }));
  console.log('Kandidaten', pick.length, 'von', top.length);
  return log;
}
if (process.argv[1] && process.argv[1].endsWith('build-top.mjs')) buildTop();
