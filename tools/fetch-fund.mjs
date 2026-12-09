// Fundamentaldaten für die Aktien-Analyse (Dez 2026, v2).
// Quelle 1: Yahoo Finance Fundamentals-Zeitreihen (Jahreswerte, alle Börsen). Quelle 2 (Fallback, nur USA): SEC EDGAR companyfacts (10-K).
// Schreibt data/fund/<SYMBOL>.json + data/fund/index.json. Nur echte gemeldete Zahlen – fehlt etwas, bleibt es leer.
import fs from 'node:fs';
const OUT = 'data/fund'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', Accept: 'application/json,text/plain,*/*' };
const SEC_UA = { 'User-Agent': 'EdgeLabReplay github.com/qvw8mrjzby-arch/edge-lab-replay kursdaten-bot@users.noreply.github.com', Accept: 'application/json', 'Accept-Encoding': 'gzip, deflate' };

// Aktien-Universum: USA (große Werte aus S&P 500 / Nasdaq 100) und DAX 40. Eigene Wünsche: data/fund/wunsch.txt (ein Symbol pro Zeile).
const US = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'AVGO', 'TSLA', 'BRK-B', 'JPM', 'V', 'MA', 'LLY', 'UNH', 'JNJ', 'PG', 'XOM', 'CVX', 'HD', 'COST', 'WMT', 'NFLX', 'AMD', 'PLTR', 'ORCL', 'CRM', 'ADBE', 'INTC', 'QCOM', 'TXN', 'MU', 'AMAT', 'LRCX', 'KLAC', 'ASML', 'TSM', 'CSCO', 'IBM', 'NOW', 'INTU', 'UBER', 'ABNB', 'SHOP', 'PYPL', 'XYZ', 'COIN', 'HOOD', 'SNOW', 'CRWD', 'PANW', 'NET', 'DDOG', 'ZS', 'MDB', 'ARM', 'SMCI', 'DELL', 'ANET', 'MRVL', 'KO', 'PEP', 'MCD', 'SBUX', 'NKE', 'DIS', 'CMCSA', 'T', 'VZ', 'BAC', 'WFC', 'GS', 'MS', 'C', 'AXP', 'BLK', 'SCHW', 'PFE', 'MRK', 'ABBV', 'TMO', 'ABT', 'DHR', 'BMY', 'AMGN', 'GILD', 'ISRG', 'VRTX', 'REGN', 'NVO', 'CAT', 'DE', 'BA', 'GE', 'HON', 'LMT', 'RTX', 'UPS', 'UNP', 'MMM', 'F', 'GM', 'RIVN', 'LULU', 'CMG', 'BKNG', 'MELI', 'SPOT', 'O', 'NEE', 'DUK', 'SO', 'LIN', 'APD', 'SHW', 'MO', 'PM', 'TGT', 'LOW', 'ADP', 'ACN', 'MSTR', 'RDDT', 'APP', 'CELH', 'ENPH', 'FSLR', 'OXY', 'COP', 'SLB', 'BABA', 'PDD', 'JD', 'NIO'];
const DE = ['SAP.DE', 'SIE.DE', 'ALV.DE', 'DTE.DE', 'AIR.DE', 'MBG.DE', 'BMW.DE', 'VOW3.DE', 'P911.DE', 'PAH3.DE', 'BAS.DE', 'BAYN.DE', 'DBK.DE', 'CBK.DE', 'MUV2.DE', 'IFX.DE', 'ADS.DE', 'RHM.DE', 'DHL.DE', 'EOAN.DE', 'RWE.DE', 'HEN3.DE', 'BEI.DE', 'MRK.DE', 'FRE.DE', 'SHL.DE', 'MTX.DE', 'DTG.DE', 'ENR.DE', 'HNR1.DE', 'VNA.DE', 'CON.DE', 'HEI.DE', 'SY1.DE', 'QIA.DE', 'ZAL.DE', 'BNR.DE', 'DB1.DE', 'SRT3.DE', 'G1A.DE', 'PUM.DE', 'LHA.DE', 'HFG.DE'];
let WISH = []; try { WISH = fs.readFileSync(`${OUT}/wunsch.txt`, 'utf8').split('\n').map(l => l.replace(/#.*/, '')).map(s => s.trim().toUpperCase()).filter(s => /^[A-Z0-9.\-^=]{1,15}$/.test(s)); } catch { }
const ALL = [...new Set([...US, ...DE, ...WISH])];

// Yahoo-Felder (annual…) → kurze Namen
const F = { TotalRevenue: 'rev', GrossProfit: 'gp', OperatingIncome: 'ebit', EBITDA: 'ebitda', NetIncome: 'ni', DilutedEPS: 'eps', DilutedAverageShares: 'sh', OperatingCashFlow: 'ocf', CapitalExpenditure: 'capex', FreeCashFlow: 'fcf', ResearchAndDevelopment: 'rd', InterestExpense: 'int', TotalAssets: 'ta', StockholdersEquity: 'eq', TotalDebt: 'debt', CashCashEquivalentsAndShortTermInvestments: 'cash', CurrentAssets: 'ca', CurrentLiabilities: 'cl', CashDividendsPaid: 'div', RepurchaseOfCapitalStock: 'buy', TaxRateForCalcs: 'tax', InvestedCapital: 'ic', Goodwill: 'gw', OperatingRevenue: 'rev2', CostOfRevenue: 'cogs', BasicEPS: 'eps2', BasicAverageShares: 'sh2', OrdinarySharesNumber: 'sh3', NormalizedEBITDA: 'ebitda2', ReconciledDepreciation: 'da', TotalRevenueAsReported: 'rev3' };
async function yfund(sym) {
  const keys = Object.keys(F), years = {}; let cur = null, got = [];
  for (let part = 0; part < keys.length; part += 8) {
    const types = keys.slice(part, part + 8).map(k => 'annual' + k).join(',');
    let done = false;
    for (const host of ['query1', 'query2']) {
      if (done) break;
      for (let a = 0; a < 2 && !done; a++) {
        try {
          const r = await fetch(`https://${host}.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?type=${types}&period1=1262304000&period2=${Math.floor(Date.now() / 1000)}&merge=false`, { headers: UA });
          if (r.status === 429) { await sleep(4000); continue; }
          if (!r.ok) { log.push([sym, 'yf', r.status]); break; }
          const j = await r.json();
          for (const s of j?.timeseries?.result || []) {
            const t = s?.meta?.type?.[0]; if (!t) continue; const k = F[t.replace(/^annual/, '')]; if (!k) continue;
            const arr = s[t] || []; if (arr.length) got.push(k);
            for (const v of arr) { const val = v?.reportedValue?.raw ?? v?.reportedValue; if (!v?.asOfDate || val == null || typeof val !== 'number') continue; (years[v.asOfDate] = years[v.asOfDate] || { d: v.asOfDate })[k] = val; cur = cur || v.currencyCode; }
          }
          done = true;
        } catch (e) { log.push([sym, 'yf-err', String(e).slice(0, 80)]); await sleep(1500); }
      }
    }
    await sleep(200);
  }
  if (sym === 'AAPL') log.push(['AAPL', 'yf-typen', got.join(',')]);
  const rows = Object.values(years).sort((a, b) => a.d.localeCompare(b.d));
  for (const r of rows) { // fehlende Grundwerte aus gleichwertigen gemeldeten Posten
    r.rev ??= r.rev2 ?? r.rev3 ?? (r.gp != null && r.cogs != null ? r.gp + r.cogs : undefined);
    r.sh ??= r.sh2 ?? r.sh3; r.eps ??= r.eps2 ?? (r.ni != null && r.sh ? r.ni / r.sh : undefined);
    r.ebitda ??= r.ebitda2 ?? (r.ebit != null && r.da != null ? r.ebit + r.da : undefined);
    for (const k of ['rev2', 'rev3', 'cogs', 'eps2', 'sh2', 'sh3', 'ebitda2', 'da']) delete r[k]; for (const k in r) if (r[k] === undefined) delete r[k];
  }
  return rows.length ? { rows, cur, src: 'Yahoo Finance' } : null;
}
// Zwei Quellen nach Geschäftsjahr zusammenführen: Grundlage a, Lücken aus b
const merge = (a, b) => { if (!a) return b; if (!b) return a; const m = {}; for (const r of a.rows) m[r.d.slice(0, 7)] = { ...r }; for (const r of b.rows) { const k = Object.keys(m).find(x => Math.abs(Date.parse(x + '-01') - Date.parse(r.d.slice(0, 7) + '-01')) < 75 * 864e5); if (k) { for (const [f, v] of Object.entries(r)) if (m[k][f] == null) m[k][f] = v; } else m[r.d.slice(0, 7)] = { ...r }; } return { rows: Object.values(m).sort((x, y) => x.d.localeCompare(y.d)), cur: a.cur || b.cur, src: a.src + ' + ' + b.src, name: a.name || b.name }; };
// SEC-Fallback (USA)
let CIK = null;
async function secMap() { if (CIK) return CIK; CIK = {}; try { const r = await fetch('https://www.sec.gov/files/company_tickers.json', { headers: SEC_UA }); const tx = await r.text(); if (!tx.startsWith('{')) { log.push(['sec', 'map', r.status, tx.slice(0, 160)]); return CIK; } const j = JSON.parse(tx); for (const v of Object.values(j)) CIK[v.ticker.toUpperCase()] = String(v.cik_str).padStart(10, '0'); } catch (e) { log.push(['sec', 'map', String(e).slice(0, 80)]); } return CIK; }
const SECF = { rev: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet'], gp: ['GrossProfit'], ebit: ['OperatingIncomeLoss'], ni: ['NetIncomeLoss'], eps: ['EarningsPerShareDiluted'], sh: ['WeightedAverageNumberOfDilutedSharesOutstanding'], ocf: ['NetCashProvidedByUsedInOperatingActivities'], capex: ['PaymentsToAcquirePropertyPlantAndEquipment'], rd: ['ResearchAndDevelopmentExpense'], ta: ['Assets'], eq: ['StockholdersEquity'], cash: ['CashAndCashEquivalentsAtCarryingValue'], ca: ['AssetsCurrent'], cl: ['LiabilitiesCurrent'], div: ['PaymentsOfDividends', 'PaymentsOfDividendsCommonStock'], buy: ['PaymentsForRepurchaseOfCommonStock'], ltd: ['LongTermDebt', 'LongTermDebtNoncurrent'], da: ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization'], int: ['InterestExpense'] };
async function sec(sym) {
  const m = await secMap(); const cik = m[sym.replace('-', '.')] || m[sym]; if (!cik) return null;
  try {
    const r = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, { headers: SEC_UA }); if (!r.ok) { log.push([sym, 'sec', r.status]); return null; }
    const j = await r.json(); const g = j.facts?.['us-gaap'] || {}; const years = {}; let cur = 'USD';
    for (const [k, tags] of Object.entries(SECF)) for (const tag of tags) {
      const u = g[tag]?.units; if (!u) continue; const arr = u.USD || u['USD/shares'] || u.shares; if (!arr) continue;
      for (const v of arr) { if (v.form !== '10-K' || v.fp !== 'FY' || !v.end || (v.start && (Date.parse(v.end) - Date.parse(v.start)) < 300 * 864e5)) continue; const y = v.end; const row = (years[y] = years[y] || { d: y }); if (row[k] == null) row[k] = v.val; }
    }
    const rows = Object.values(years).filter(r => r.rev != null || r.ni != null).sort((a, b) => a.d.localeCompare(b.d)).slice(-11);
    for (const r of rows) { if (r.fcf == null && r.ocf != null && r.capex != null) r.fcf = r.ocf - r.capex; if (r.capex != null) r.capex = -Math.abs(r.capex); if (r.debt == null && r.ltd != null) r.debt = r.ltd; delete r.ltd; if (r.ebitda == null && r.ebit != null && r.da != null) r.ebitda = r.ebit + r.da; delete r.da; }
    return rows.length ? { rows, cur, src: 'SEC EDGAR (10-K)', name: j.entityName } : null;
  } catch (e) { log.push([sym, 'sec-err', String(e).slice(0, 80)]); return null; }
}
async function chart(sym) {
  for (const host of ['query1', 'query2']) {
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=10y&interval=1mo&events=div`, { headers: UA }); if (!r.ok) continue;
      const res = (await r.json())?.chart?.result?.[0]; if (!res) continue; const m = res.meta || {};
      const q = res.indicators?.quote?.[0] || {}; const px = [];
      (res.timestamp || []).forEach((t, i) => { const c = q.close?.[i]; if (c != null && isFinite(c)) px.push([t, +c.toFixed(4)]); });
      const dv = Object.values(res.events?.dividends || {}).map(d => [d.date, d.amount]).sort((a, b) => a[0] - b[0]);
      return { px, dv, price: m.regularMarketPrice, cur: m.currency, name: m.longName || m.shortName, ex: m.fullExchangeName || m.exchangeName, hi52: m.fiftyTwoWeekHigh, lo52: m.fiftyTwoWeekLow, t: m.regularMarketTime };
    } catch { }
  }
  return null;
}
const log = []; const index = [];
for (const sym of ALL) {
  const c = await chart(sym); await sleep(250);
  const yf = await yfund(sym); await sleep(300);
  // USA: SEC-10-K zuerst (lange Historie, offizielle Meldung), Yahoo füllt Lücken. Sonst nur Yahoo.
  const sc = sym.includes('.') ? null : await sec(sym); if (sc) await sleep(150);
  let f = merge(sc, yf); if (f && sc && yf && sc.cur && yf.cur && sc.cur !== yf.cur) f = yf;
  if (!c && !f) { log.push([sym, 'leer']); continue; }
  const out = { sym, name: c?.name || f?.name || sym, ex: c?.ex || null, cur: c?.cur || f?.cur || null, fcur: f?.cur || null, price: c?.price ?? null, at: c?.t ?? null, hi52: c?.hi52 ?? null, lo52: c?.lo52 ?? null, px: c?.px || [], dv: c?.dv || [], y: f?.rows || [], src: f?.src || null, built: new Date().toISOString() };
  fs.writeFileSync(`${OUT}/${sym.replace(/[^A-Z0-9.\-]/gi, '_')}.json`, JSON.stringify(out));
  index.push([sym, out.name, out.ex, out.y.length]);
  console.log(sym, out.y.length, out.src || '-');
}
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ built: new Date().toISOString(), list: index }));
fs.writeFileSync(`${OUT}/_log.json`, JSON.stringify(log));
console.log('fertig', index.length, 'Aktien,', log.length, 'Hinweise');

// Wochen-Kandidaten: dieselbe Rechnung wie die Aktien-Analyse-Seite (src/aktie.js), hier ohne Browser.
try {
  const NF = {}; globalThis.window = globalThis;
  globalThis.J = { V: {}, $: () => null, $$: () => [], esc: s => String(s ?? ''), clamp: (v, a, b) => Math.max(a, Math.min(b, v)), num: (n, d = 2) => n == null || !isFinite(n) ? '–' : (NF[d] || (NF[d] = new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }))).format(n) };
  (0, eval)(fs.readFileSync('src/aktie.js', 'utf8'));
  const { analyse, checks } = globalThis.AktienAnalyse; const top = [];
  for (const [sym, name] of index) {
    try {
      const D = JSON.parse(fs.readFileSync(`${OUT}/${sym.replace(/[^A-Z0-9.\-]/gi, '_')}.json`, 'utf8'));
      const K0 = analyse(D, { g: 0, wacc: 9, tg: 2.5 }); const g = Math.round(Math.max(0, Math.min(20, K0.revG?.v ?? K0.fcfG?.v ?? 6)));
      const K = analyse(D, { g, wacc: 9, tg: 2.5 }), S = checks(K), sc = S.filter(s => s.score != null), n = sc.reduce((a, s) => a + s.n, 0);
      if (n < 12) continue;
      const score = Math.round(sc.reduce((a, s) => a + s.score * s.n, 0) / n), bew = S.find(s => s.id === 'bewertung');
      const r = v => v == null || !isFinite(v) ? null : +v.toFixed(2);
      top.push({ sym, name, score, bew: bew?.score ?? null, cats: Object.fromEntries(S.map(s => [s.id, s.score])), pe: r(K.pe), peHist: r(K.peHist), fcfY: r(K.fcfY), mos: r(K.mos), impl: r(K.impl), revG: r(K.revG?.v), p1: r(K.p1), fromHi: r(K.fromHi), price: D.price, cur: D.cur });
    } catch (e) { log.push([sym, 'score', String(e).slice(0, 80)]); }
  }
  // „Gerade interessant“: starke Zahlen UND Bewertung mind. ok – sortiert nach Gesamt- und Bewertungs-Score
  const pick = top.filter(t => t.score >= 65 && (t.bew ?? 0) >= 50).sort((a, b) => (b.score + b.bew) - (a.score + a.bew));
  fs.writeFileSync(`${OUT}/top.json`, JSON.stringify({ built: new Date().toISOString(), regel: 'Gesamt-Score ≥ 65 und Bewertungs-Score ≥ 50 (Faustregeln der Aktien-Analyse)', kandidaten: pick.slice(0, 15), alle: top.sort((a, b) => b.score - a.score) }));
  fs.writeFileSync(`${OUT}/_log.json`, JSON.stringify(log));
  console.log('Kandidaten', pick.length, 'von', top.length);
} catch (e) { console.log('top.json fehlgeschlagen', e.message); }
