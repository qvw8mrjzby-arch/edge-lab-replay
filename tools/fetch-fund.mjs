// Fundamentaldaten für die Aktien-Analyse (Dez 2026).
// Quelle 1: Yahoo Finance Fundamentals-Zeitreihen (Jahreswerte, alle Börsen). Quelle 2 (Fallback, nur USA): SEC EDGAR companyfacts (10-K).
// Schreibt data/fund/<SYMBOL>.json + data/fund/index.json. Nur echte gemeldete Zahlen – fehlt etwas, bleibt es leer.
import fs from 'node:fs';
const OUT = 'data/fund'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', Accept: 'application/json,text/plain,*/*' };
const SEC_UA = { 'User-Agent': 'EdgeLabReplay kursdaten-bot 41898282+github-actions[bot]@users.noreply.github.com', Accept: 'application/json' };

// Aktien-Universum: USA (große Werte aus S&P 500 / Nasdaq 100) und DAX 40. Eigene Wünsche: data/fund/wunsch.txt (ein Symbol pro Zeile).
const US = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'AVGO', 'TSLA', 'BRK-B', 'JPM', 'V', 'MA', 'LLY', 'UNH', 'JNJ', 'PG', 'XOM', 'CVX', 'HD', 'COST', 'WMT', 'NFLX', 'AMD', 'PLTR', 'ORCL', 'CRM', 'ADBE', 'INTC', 'QCOM', 'TXN', 'MU', 'AMAT', 'LRCX', 'KLAC', 'ASML', 'TSM', 'CSCO', 'IBM', 'NOW', 'INTU', 'UBER', 'ABNB', 'SHOP', 'PYPL', 'XYZ', 'COIN', 'HOOD', 'SNOW', 'CRWD', 'PANW', 'NET', 'DDOG', 'ZS', 'MDB', 'ARM', 'SMCI', 'DELL', 'ANET', 'MRVL', 'KO', 'PEP', 'MCD', 'SBUX', 'NKE', 'DIS', 'CMCSA', 'T', 'VZ', 'BAC', 'WFC', 'GS', 'MS', 'C', 'AXP', 'BLK', 'SCHW', 'PFE', 'MRK', 'ABBV', 'TMO', 'ABT', 'DHR', 'BMY', 'AMGN', 'GILD', 'ISRG', 'VRTX', 'REGN', 'NVO', 'CAT', 'DE', 'BA', 'GE', 'HON', 'LMT', 'RTX', 'UPS', 'UNP', 'MMM', 'F', 'GM', 'RIVN', 'LULU', 'CMG', 'BKNG', 'MELI', 'SPOT', 'O', 'NEE', 'DUK', 'SO', 'LIN', 'APD', 'SHW', 'MO', 'PM', 'TGT', 'LOW', 'ADP', 'ACN', 'MSTR', 'RDDT', 'APP', 'CELH', 'ENPH', 'FSLR', 'OXY', 'COP', 'SLB', 'BABA', 'PDD', 'JD', 'NIO'];
const DE = ['SAP.DE', 'SIE.DE', 'ALV.DE', 'DTE.DE', 'AIR.DE', 'MBG.DE', 'BMW.DE', 'VOW3.DE', 'P911.DE', 'PAH3.DE', 'BAS.DE', 'BAYN.DE', 'DBK.DE', 'CBK.DE', 'MUV2.DE', 'IFX.DE', 'ADS.DE', 'RHM.DE', 'DHL.DE', 'EOAN.DE', 'RWE.DE', 'HEN3.DE', 'BEI.DE', 'MRK.DE', 'FRE.DE', 'SHL.DE', 'MTX.DE', 'DTG.DE', 'ENR.DE', 'HNR1.DE', 'VNA.DE', 'CON.DE', 'HEI.DE', 'SY1.DE', 'QIA.DE', 'ZAL.DE', 'BNR.DE', 'DB1.DE', 'SRT3.DE', 'G1A.DE', 'PUM.DE', 'LHA.DE', 'HFG.DE'];
let WISH = []; try { WISH = fs.readFileSync(`${OUT}/wunsch.txt`, 'utf8').split('\n').map(l => l.replace(/#.*/, '')).map(s => s.trim().toUpperCase()).filter(s => /^[A-Z0-9.\-^=]{1,15}$/.test(s)); } catch { }
const ALL = [...new Set([...US, ...DE, ...WISH])];

// Yahoo-Felder (annual…) → kurze Namen
const F = { TotalRevenue: 'rev', GrossProfit: 'gp', OperatingIncome: 'ebit', EBITDA: 'ebitda', NetIncome: 'ni', DilutedEPS: 'eps', DilutedAverageShares: 'sh', OperatingCashFlow: 'ocf', CapitalExpenditure: 'capex', FreeCashFlow: 'fcf', ResearchAndDevelopment: 'rd', InterestExpense: 'int', TotalAssets: 'ta', StockholdersEquity: 'eq', TotalDebt: 'debt', CashCashEquivalentsAndShortTermInvestments: 'cash', CurrentAssets: 'ca', CurrentLiabilities: 'cl', CashDividendsPaid: 'div', RepurchaseOfCapitalStock: 'buy', TaxRateForCalcs: 'tax', InvestedCapital: 'ic', Goodwill: 'gw' };
async function yfund(sym) {
  const types = Object.keys(F).map(k => 'annual' + k).join(',');
  for (const host of ['query1', 'query2']) {
    for (let a = 0; a < 2; a++) {
      try {
        const r = await fetch(`https://${host}.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?type=${types}&period1=1262304000&period2=${Math.floor(Date.now() / 1000)}&merge=false`, { headers: UA });
        if (r.status === 429) { await sleep(4000); continue; }
        if (!r.ok) { log.push([sym, 'yf', r.status]); break; }
        const j = await r.json(); const res = j?.timeseries?.result || [];
        const years = {}; let cur = null;
        for (const s of res) {
          const t = s?.meta?.type?.[0]; if (!t) continue; const k = F[t.replace(/^annual/, '')]; if (!k) continue;
          for (const v of s[t] || []) { if (!v?.asOfDate || v.reportedValue?.raw == null) continue; const y = v.asOfDate; (years[y] = years[y] || { d: y })[k] = v.reportedValue.raw; cur = cur || v.currencyCode; }
        }
        const rows = Object.values(years).sort((a, b) => a.d.localeCompare(b.d));
        if (rows.length) return { rows, cur, src: 'Yahoo Finance (Geschäftsberichte, Jahreswerte)' };
        break;
      } catch (e) { log.push([sym, 'yf-err', String(e).slice(0, 80)]); await sleep(1500); }
    }
  }
  return null;
}
// SEC-Fallback (USA)
let CIK = null;
async function secMap() { if (CIK) return CIK; CIK = {}; try { const r = await fetch('https://www.sec.gov/files/company_tickers.json', { headers: SEC_UA }); const j = await r.json(); for (const v of Object.values(j)) CIK[v.ticker.toUpperCase()] = String(v.cik_str).padStart(10, '0'); } catch (e) { log.push(['sec', 'map', String(e).slice(0, 80)]); } return CIK; }
const SECF = { rev: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet'], gp: ['GrossProfit'], ebit: ['OperatingIncomeLoss'], ni: ['NetIncomeLoss'], eps: ['EarningsPerShareDiluted'], sh: ['WeightedAverageNumberOfDilutedSharesOutstanding'], ocf: ['NetCashProvidedByUsedInOperatingActivities'], capex: ['PaymentsToAcquirePropertyPlantAndEquipment'], rd: ['ResearchAndDevelopmentExpense'], ta: ['Assets'], eq: ['StockholdersEquity'], cash: ['CashAndCashEquivalentsAtCarryingValue'], ca: ['AssetsCurrent'], cl: ['LiabilitiesCurrent'], div: ['PaymentsOfDividends', 'PaymentsOfDividendsCommonStock'], buy: ['PaymentsForRepurchaseOfCommonStock'], ltd: ['LongTermDebt', 'LongTermDebtNoncurrent'] };
async function sec(sym) {
  const m = await secMap(); const cik = m[sym.replace('-', '.')] || m[sym]; if (!cik) return null;
  try {
    const r = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, { headers: SEC_UA }); if (!r.ok) { log.push([sym, 'sec', r.status]); return null; }
    const j = await r.json(); const g = j.facts?.['us-gaap'] || {}; const years = {}; let cur = 'USD';
    for (const [k, tags] of Object.entries(SECF)) for (const tag of tags) {
      const u = g[tag]?.units; if (!u) continue; const arr = u.USD || u['USD/shares'] || u.shares; if (!arr) continue;
      for (const v of arr) { if (v.form !== '10-K' || v.fp !== 'FY' || !v.end || (v.start && (Date.parse(v.end) - Date.parse(v.start)) < 300 * 864e5)) continue; const y = v.end; const row = (years[y] = years[y] || { d: y }); if (row[k] == null) row[k] = v.val; }
      if (Object.values(years).some(r => r[k] != null)) break;
    }
    const rows = Object.values(years).filter(r => r.rev != null || r.ni != null).sort((a, b) => a.d.localeCompare(b.d)).slice(-12);
    for (const r of rows) { if (r.fcf == null && r.ocf != null && r.capex != null) r.fcf = r.ocf - r.capex; if (r.capex != null) r.capex = -Math.abs(r.capex); if (r.debt == null && r.ltd != null) r.debt = r.ltd; delete r.ltd; }
    return rows.length ? { rows, cur, src: 'SEC EDGAR (10-K-Berichte)', name: j.entityName } : null;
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
  let f = await yfund(sym); await sleep(350);
  if ((!f || f.rows.length < 3) && !sym.includes('.')) { const s = await sec(sym); await sleep(150); if (s && (!f || s.rows.length > f.rows.length)) f = s; }
  if (!c && !f) { log.push([sym, 'leer']); continue; }
  const out = { sym, name: c?.name || f?.name || sym, ex: c?.ex || null, cur: c?.cur || f?.cur || null, fcur: f?.cur || null, price: c?.price ?? null, at: c?.t ?? null, hi52: c?.hi52 ?? null, lo52: c?.lo52 ?? null, px: c?.px || [], dv: c?.dv || [], y: f?.rows || [], src: f?.src || null, built: new Date().toISOString() };
  fs.writeFileSync(`${OUT}/${sym.replace(/[^A-Z0-9.\-]/gi, '_')}.json`, JSON.stringify(out));
  index.push([sym, out.name, out.ex, out.y.length]);
  console.log(sym, out.y.length, out.src || '-');
}
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ built: new Date().toISOString(), list: index }));
fs.writeFileSync(`${OUT}/_log.json`, JSON.stringify(log));
console.log('fertig', index.length, 'Aktien,', log.length, 'Hinweise');
