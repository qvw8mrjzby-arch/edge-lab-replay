// Holt die Commitments of Traders (CFTC, wöchentlich, Stand Dienstag, veröffentlicht Freitag 15:30 ET)
// über die offene SODA-API publicreporting.cftc.gov und schreibt data/cot.json.
// Finanz-Futures (Nasdaq, S&P, Dow, Euro, 10J-Anleihe, VIX): „Traders in Financial Futures – Futures Only“ (gpe5-46if)
//   → Leveraged Funds (Hedgefonds/CTAs), Asset Manager (Fonds), Dealer (Banken)
// Rohstoffe (Gold, Öl): „Disaggregated – Futures Only“ (72hh-3qpy) → Managed Money, Producer/Merchant, Swap Dealer
// Spaltennamen werden per Muster gesucht (robust gegen kleine Namensänderungen). Kein Fehler, wenn die API ausfällt: alte Datei bleibt.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'data', 'cot.json');
const BASE = 'https://publicreporting.cftc.gov/resource/';
const M = [
  { id: 'NQ', name: 'Nasdaq 100 (E-mini)', code: '209742', ds: 'gpe5-46if', kind: 'tff', rel: 'NAS100' },
  { id: 'ES', name: 'S&P 500 (E-mini)', code: '13874A', ds: 'gpe5-46if', kind: 'tff', rel: 'US500' },
  { id: 'YM', name: 'Dow Jones (mini $5)', code: '124603', ds: 'gpe5-46if', kind: 'tff', rel: 'US30' },
  { id: 'ZN', name: 'US-Anleihe 10 J.', code: '043602', ds: 'gpe5-46if', kind: 'tff' },
  { id: '6E', name: 'Euro FX', code: '099741', ds: 'gpe5-46if', kind: 'tff' },
  { id: 'VX', name: 'VIX-Futures', code: '1170E1', ds: 'gpe5-46if', kind: 'tff' },
  { id: 'GC', name: 'Gold (COMEX)', code: '088691', ds: '72hh-3qpy', kind: 'dis', rel: 'XAUUSD' },
  { id: 'CL', name: 'Rohöl WTI (NYMEX)', code: '067651', ds: '72hh-3qpy', kind: 'dis' }
];
const GROUPS = {
  tff: [['lev', 'Hedgefonds & CTAs', /^lev_money_positions_(long|short)(_all)?$/], ['am', 'Asset Manager', /^asset_mgr_positions_(long|short)(_all)?$/], ['dealer', 'Banken / Dealer', /^dealer_positions_(long|short)(_all)?$/], ['small', 'Kleine Trader', /^nonrept_positions_(long|short)(_all)?$/]],
  dis: [['mm', 'Managed Money (Fonds)', /^m_money_positions_(long|short)(_all)?$/], ['prod', 'Produzenten & Händler', /^prod_merc_positions_(long|short)(_all)?$/], ['swap', 'Swap Dealer', /^swap_?_?positions_(long|short)(_all)?$/], ['small', 'Kleine Trader', /^nonrept_positions_(long|short)(_all)?$/]]
};
const num = (v) => { const x = +String(v ?? '').replace(/,/g, ''); return Number.isFinite(x) ? x : null; };

let old = null; try { if (existsSync(OUT)) old = JSON.parse(readFileSync(OUT, 'utf8')); } catch { }
const out = { updated: new Date().toISOString(), source: 'CFTC Commitments of Traders (publicreporting.cftc.gov), Futures only', groups: Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, g.map(([id, name]) => ({ id, name }))])), markets: [] };
for (const m of M) {
  const url = BASE + m.ds + '.json?' + new URLSearchParams({ cftc_contract_market_code: m.code, $order: 'report_date_as_yyyy_mm_dd DESC', $limit: '170' });
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'edge-lab-replay (GitHub Action)' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rows = await r.json(); if (!Array.isArray(rows) || !rows.length) throw new Error('leer');
    const keys = Object.keys(rows[0]);
    const find = (rx, side) => keys.find((k) => rx.test(k) && k.includes('_' + side));
    const cols = GROUPS[m.kind].map(([id, , rx]) => [id, find(rx, 'long'), find(rx, 'short')]);
    const oiKey = keys.find((k) => /^open_interest(_all)?$/.test(k));
    const dKey = keys.find((k) => /^report_date_as_yyyy_mm_dd/.test(k));
    if (!dKey || cols.some(([, l, s]) => !l || !s)) throw new Error('Spalten nicht gefunden: ' + keys.filter((k) => /position|interest|date/.test(k)).join(' '));
    const series = rows.map((x) => ({ d: String(x[dKey]).slice(0, 10), oi: num(x[oiKey]), g: Object.fromEntries(cols.map(([id, l, s]) => [id, [num(x[l]), num(x[s])]])) }))
      .filter((x) => x.d && Object.values(x.g).every(([a, b]) => a != null && b != null)).reverse();
    const name = rows[0].market_and_exchange_names || m.name;
    out.markets.push({ id: m.id, name: m.name, cftc: name, code: m.code, kind: m.kind, rel: m.rel || null, rows: series });
    console.log('COT', m.id, series.length, 'Wochen, letzter Stand', series[series.length - 1]?.d);
  } catch (e) {
    console.log('COT', m.id, 'Fehler:', e.message);
    const prev = old?.markets?.find((x) => x.id === m.id); if (prev) out.markets.push(prev);
  }
  await new Promise((r) => setTimeout(r, 400));
}
if (out.markets.length) writeFileSync(OUT, JSON.stringify(out));
else console.log('Keine COT-Daten – alte Datei bleibt.');
