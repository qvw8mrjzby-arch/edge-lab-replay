/* Tradeify-Simulator: Select Eval → Funded (Daily oder Flex) → Payouts, im Bar-Replay gehandelt.
   Zahlen: help.tradeify.co (Select Evaluation, Payout Policies, Pricing Reference), gelesen am 29.12.2026.
   Annahmen (stehen auch auf der Seite): Flat zum Tagesende (letzte Kerze, spätestens 16:59 New York); Verlustgrenze und Tageslimit werden auf 1-Minuten-Kerzen geprüft. */
'use strict';
const TF = {
  STAND: '29.12.2026', SPLIT: 90, CONS: 40, MINDAYS: 3, MINPAY: 250,
  SIZES: {
    25000: { price: 109, reset: 75, target: 1500, dd: 1000, evalMax: 1, start: 1, scale: [[1500, 2]], daily: { dd: 1000, dll: 500, buffer: 1100, cap: 600 }, flex: { dd: 1000, win: 100, cap: 1250 } },
    50000: { price: 174, reset: 119, target: 3000, dd: 2000, evalMax: 4, start: 2, scale: [[1500, 3], [2000, 4]], daily: { dd: 2000, dll: 1000, buffer: 2100, cap: 1250 }, flex: { dd: 2000, win: 150, cap: 2500 } },
    100000: { price: 265, reset: 169, target: 6000, dd: 3000, evalMax: 8, start: 3, scale: [[1500, 4], [2000, 5], [3000, 8]], daily: { dd: 2500, dll: 1250, buffer: 2600, cap: 1750 }, flex: { dd: 3000, win: 200, cap: 3500 } },
    150000: { price: 369, reset: 239, target: 9000, dd: 4500, evalMax: 12, start: 3, scale: [[1500, 4], [2000, 5], [3000, 8], [4500, 12]], daily: { dd: 3500, dll: 1750, buffer: 3600, cap: 2500 }, flex: { dd: 4500, win: 250, cap: 4500 } }
  },
  /* Codes verschwinden nach Ablauf von selbst (31.12. 23:59 New York) */
  CODES: [
    { code: 'DEC', off: 30, until: Date.UTC(2027, 0, 1, 4, 59), sure: true, note: 'Öffentliche Aktion von Tradeify laut mehreren Vergleichsseiten. Nicht für Resets.' },
    { code: 'ETFPROMO', off: 35, until: Date.UTC(2027, 0, 1, 4, 59), sure: false, note: 'Affiliate-Code; die Quellen widersprechen sich, ob die 35 % noch laufen. Erst prüfen, ob der Preis wirklich sinkt.' }
  ],
  codes(now) { return this.CODES.filter((c) => (now == null ? Date.now() : now) < c.until); },
  price(size, off) { return +(this.SIZES[size].price * (1 - (off || 0) / 100)).toFixed(2); },
  /* NAS100 → NQ/MNQ usw. */
  CONTRACTS: { NAS100: ['NQ', 20, 0.25], NQ: ['NQ', 20, 0.25], US500: ['ES', 50, 0.25], US30: ['YM', 5, 1], XAUUSD: ['GC', 100, 0.1] },
  contract(key, micro) { const c = this.CONTRACTS[key]; return c ? { name: (micro ? 'M' : '') + c[0], pv: micro ? c[1] / 10 : c[1], tick: c[2], unit: micro ? 0.1 : 1 } : null; },

  create(size, price, phase, plan) { return { id: 'tf' + Date.now() + Math.floor(Math.random() * 1000), size: +size, phase: phase || 'eval', plan: plan || null, price: price || 0, created: Date.now(), trades: [], payouts: [], dead: null }; },

  /* Stand eines Kontos. openKey = laufender Handelstag (noch nicht abgerechnet). */
  state(a, openKey) {
    const S = this.SIZES[a.size], funded = a.phase === 'funded', P = funded ? S[a.plan] : null;
    const ddSize = funded ? P.dd : S.dd;
    const st = { bal: a.size, floor: a.size - ddSize, locked: false, high: a.size, days: [], dead: a.dead || null, passed: false, maxMini: funded ? S.start : S.evalMax, dayPnl: 0, dayKey: null, winDays: 0, since: 0, paid: 0, best: 0, profit: 0 };
    const days = [];
    a.trades.forEach((t, i) => { let d = days[days.length - 1]; if (!d || d.k !== t.k) days.push(d = { k: t.k, list: [] }); d.list.push([t, i]); });
    const pay = (i) => { for (const p of a.payouts) if (p.n === i) { st.bal -= p.amount; st.paid += p.amount; st.since = 0; st.winDays = 0; } };
    for (const d of days) {
      let pnl = 0;
      for (const [t, i] of d.list) {
        pay(i); st.bal += t.pnl; pnl += t.pnl; st.since += t.pnl;
        if (!st.dead && st.bal <= st.floor + 1e-9) st.dead = 'Maximaler Verlust erreicht';
      }
      const open = d.k === openKey;
      st.days.push({ k: d.k, pnl, n: d.list.length, open });
      if (open) { st.dayPnl = pnl; st.dayKey = d.k; continue; }
      /* Tagesabschluss: Trailing, Einrasten, Skalierung, Gewinntage, Eval-Prüfung */
      st.high = Math.max(st.high, st.bal);
      if (st.high >= a.size + ddSize + 100) st.locked = true;
      st.floor = st.locked ? a.size + 100 : Math.max(st.floor, st.high - ddSize);
      if (funded) for (const [at, n] of S.scale) if (st.bal - a.size >= at) st.maxMini = Math.max(st.maxMini, n);
      if (funded && a.plan === 'flex' && pnl >= P.win) st.winDays++;
      if (!funded && !st.dead) {
        const profit = st.bal - a.size, best = Math.max(0, ...st.days.map((x) => x.pnl));
        if (profit >= S.target && st.days.length >= this.MINDAYS && best <= profit * this.CONS / 100 + 1e-9) { st.passed = true; break; }
      }
    }
    pay(a.trades.length);
    st.profit = st.bal - a.size;
    st.best = Math.max(0, ...st.days.map((x) => x.pnl));
    st.bestPct = st.profit > 0 ? st.best / st.profit * 100 : null;
    return st;
  },
  /* Microscalping (nur Funded): >50 % der Trades und >50 % des Gewinns aus Haltedauern über 10 s */
  scalpOk(a) {
    const t = a.trades; if (!t.length) return true;
    const long = t.filter((x) => x.dur > 10), win = (l) => l.reduce((s, x) => s + Math.max(0, x.pnl), 0), all = win(t);
    return long.length * 2 > t.length && (!all || win(long) * 2 > all);
  },
  /* Was darf jetzt ausgezahlt werden? */
  payout(a, openKey) {
    if (a.phase !== 'funded') return { ok: false, why: ['Payouts gibt es erst im Funded-Konto'] };
    const st = this.state(a, openKey), S = this.SIZES[a.size], P = S[a.plan], why = [];
    let amount = 0;
    if (st.dead) why.push('Konto ist gerissen');
    if (st.dayKey) why.push('Erst den laufenden Handelstag beenden');
    if (st.since <= 0) why.push('Seit dem letzten Payout muss netto ein Gewinn stehen');
    if (!this.scalpOk(a)) why.push('10-Sekunden-Regel verletzt (Microscalping)');
    if (a.plan === 'daily') {
      amount = Math.min(P.cap, st.profit - P.buffer, 2 * st.since);
      if (amount < this.MINPAY) why.push('Konto braucht mindestens ' + (a.size + P.buffer + this.MINPAY) + ' $ (Puffer ' + P.buffer + ' $ + 250 $)');
    } else {
      amount = Math.min(P.cap, st.profit / 2);
      if (st.winDays < 5) why.push(st.winDays + ' von 5 Gewinntagen (je mind. ' + P.win + ' $)');
      if (amount < this.MINPAY) why.push('Mindestauszahlung 250 $ noch nicht erreicht');
    }
    amount = Math.max(0, Math.floor(amount));
    return { ok: !why.length, why, amount, net: Math.floor(amount * this.SPLIT / 100) };
  },

  /* ---------- Anbindung ans Replay ---------- */
  get db() { const s = App.settings; s.tf = s.tf || { accounts: [], active: null, micro: true }; return s.tf; },
  acc(id) { return this.db.accounts.find((a) => a.id === id) || null; },
  live() { return typeof App !== 'undefined' && App.replay.active && App.replay.konto ? this.acc(App.replay.konto) : null; },
  dayKey(t) { return App.replay.id + '|' + Core.sessionStart(t, App.sess); },
  openKey(a) {
    if (App.replay.active) return App.replay.konto === a.id ? this.dayKey(App.nowT()) : null;
    /* unterbrochene Session (Seite neu geladen): ihr letzter Tag ist noch nicht vorbei */
    const r = App.pendingResume && App.pendingResume(), last = a.trades[a.trades.length - 1];
    return r && r.replay.konto === a.id && last && last.k.startsWith(r.replay.id + '|') ? last.k : null;
  },
  now(a) { return this.state(a, this.openKey(a)); },
  save() { App.saveSettings(); },
  /* Beim Start eines Replays: Kontraktwerte des Kontos setzen */
  attach() {
    this.detach();
    const a = this.acc(this.db.active); if (!a) return;
    const st = this.state(a, null);
    if (st.dead || st.passed) return;
    const c = this.contract(App.instKey === 'ARCHIV' ? (App.dsSrc && App.dsSrc.id) || App.symbol : App.instKey, this.db.micro);
    if (!c) { App.toast('Tradeify-Konto: nur NAS100, US500, US30 oder Gold. Diese Session läuft ohne Konto.', 'warn'); return; }
    this.prev = { pv: App.pv, tick: App.tick, qtyStep: App.qtyStep };
    Object.assign(App, { pv: c.pv, tick: c.tick, qtyStep: 1 });
    App.replay.konto = a.id; App.replay.contract = c;
  },
  detach() { if (this.prev) { Object.assign(App, this.prev); this.prev = null; } App.replay.konto = null; App.replay.contract = null; },
  /* Kosten je Kontrakt und Seite: Micro = ein Zehntel deiner Futures-Gebühr */
  cfg(cfg) { if (App.replay.contract && App.replay.contract.unit < 1) cfg.feeFix = cfg.feeFix / 10; return cfg; },
  nyMinute(t) { const p = Core.localParts(t, 'America/New_York'); return p.h * 60 + p.mi; },
  closedHours(t) { const m = this.nyMinute(t); return m >= 16 * 60 + 59 && m < 18 * 60; },
  /* Letzte Kerze des Handelstags? Die Archiv-Daten enden schon gegen 16:14 New York, deshalb zählt der Zeitstempel der nächsten Kerze. */
  dayEnd() { const n = App.base[App.cursor + 1]; return !!n && Core.sessionStart(n.t, App.sess) !== Core.sessionStart(App.base[App.cursor].t, App.sess); },
  /* Größe nach Risiko auf die noch freien Kontrakte begrenzen */
  cap(qty) {
    const a = this.live(); if (!a) return qty;
    const max = Math.round(this.now(a).maxMini / App.replay.contract.unit), free = max - App.engine.open().concat(App.engine.pending()).reduce((s, o) => s + (o.qtyOpen != null ? o.qtyOpen : o.qty), 0);
    return free > 0 ? Math.min(qty, free) : qty;
  },
  /* Order wird wie bei der echten Firma abgelehnt */
  check(side, qty) {
    const a = this.live(); if (!a) return null;
    const st = this.now(a), c = App.replay.contract, S = this.SIZES[a.size];
    if (st.dead) return 'Konto gerissen: ' + st.dead + '. Keine Orders mehr.';
    if (st.passed) return 'Eval bestanden. Starte auf der Tradeify-Seite dein Funded-Konto.';
    if (this.closedHours(App.nowT()) || this.dayEnd()) return 'Der Handelstag ist zu Ende (flat sein). Spule zum nächsten Tag.';
    if (a.phase === 'funded' && a.plan === 'daily' && (st.dayPnl <= -S.daily.dll || a.lock === this.dayKey(App.nowT()))) return 'Tageslimit von ' + S.daily.dll + ' $ erreicht. Für heute gesperrt.';
    const live = App.engine.open().concat(App.engine.pending());
    if (live.some((o) => o.side !== side)) return 'Hedging verboten: Du hast schon eine Position oder Order in die andere Richtung.';
    const used = live.reduce((s, o) => s + (o.qtyOpen != null ? o.qtyOpen : o.qty), 0), max = Math.round(st.maxMini / c.unit);
    if (used + qty > max) return 'Kontrakt-Limit: maximal ' + max + ' ' + c.name + ' (offen: ' + used + ').';
    return null;
  },
  record(o) {
    const a = this.live(); if (!a) return;
    a.trades.push({ k: this.dayKey(o.exitT), pnl: +o.pnl.toFixed(2), dur: o.exitT - o.entryT, t: o.exitT, c: App.replay.contract.name, q: o.qtyInit || o.qty });
    this.save();
  },
  /* Nach jeder Kerze: Verlustgrenze (auch mit offenem Verlust), Tageslimit, Tagesschluss */
  onBar(bar) {
    const a = this.live(); if (!a) return false;
    const open = App.engine.open(), day = Core.sessionStart(bar.t, App.sess);
    /* auch ohne 16:59-Kerze (Datenlücke) wird nie über den Handelstag gehalten */
    if (((this.closedHours(bar.t) || this.dayEnd()) && (open.length || App.engine.pending().length)) || open.some((o) => Core.sessionStart(o.entryT, App.sess) !== day)) { this.flat('Tagesschluss'); App.toast('Tagesschluss: Positionen automatisch geschlossen.', 'warn'); return true; }
    if (!open.length) return false;
    const side = open[0].side;
    let real = 0, q = 0, qe = 0, fresh = false;
    for (const o of open) {
      real += o.partials.reduce((s, p) => s + p.pnl, 0); q += o.qtyOpen; qe += o.qtyOpen * o.entryPrice;
      if (o.entryIdx === App.cursor) fresh = true;
    }
    const worst = side > 0 ? bar.l : bar.h, u = real + side * (worst * q - qe) * App.pv;
    const st = this.now(a), S = this.SIZES[a.size];
    /* Kurs, bei dem die Grenze erreicht wurde (bei einer Lücke der Eröffnungskurs) */
    const at = (limit) => { let p = (qe + side * (limit - st.bal - real) / App.pv) / q; if (!fresh) p = side > 0 ? Math.min(p, bar.o) : Math.max(p, bar.o); return p; };
    const dll = a.phase === 'funded' && a.plan === 'daily' ? st.bal - st.dayPnl - S.daily.dll : null;
    if (dll != null && dll > st.floor && st.bal + u <= dll) {
      a.lock = this.dayKey(bar.t); this.flat('Tageslimit', at(dll)); this.save();
      App.toast('Tageslimit erreicht. Positionen geschlossen, heute keine Orders mehr.', 'bad'); return true;
    }
    if (st.bal + u <= st.floor) {
      a.dead = 'Maximaler Verlust erreicht (mit offener Position)'; this.flat('Konto gerissen', at(st.floor)); this.save();
      App.toast('Konto gerissen: Die Verlustgrenze wurde berührt.', 'bad'); return true;
    }
    return false;
  },
  flat(reason, px) {
    const b = App.base[App.cursor], bar = px == null ? b : { t: b.t, c: px };
    for (const o of App.engine.open()) { App.engine.closeAtMarket(o, bar, App.cursor, reason); App.recordClosed(o); }
    for (const o of App.engine.pending()) App.engine.cancel(o);
    App.pause();
  },
  /* Anzeige im Replay (ersetzt die Prop-Box) */
  box(el) {
    const a = this.live(); if (!a) return false;
    const st = this.now(a), S = this.SIZES[a.size], c = App.replay.contract;
    let u = 0; for (const o of App.engine.open()) u += App.engine.netAt(o, App.price());
    const money = (v) => App.fmtMoney(v), room = st.bal + u - st.floor, funded = a.phase === 'funded';
    const rows = [['Kontostand', money(st.bal + u)], ['Verlust-Grenze', money(st.floor) + (st.locked ? ' (fest)' : '')], ['Puffer', money(room)], ['Kontrakte', 'max. ' + Math.round(st.maxMini / c.unit) + ' ' + c.name]];
    if (!funded) rows.push(['Bis Ziel', st.profit >= S.target ? 'erreicht' : money(S.target - st.profit)], ['Bester Tag', st.bestPct == null ? '–' : Math.round(st.bestPct) + ' % (max. 40)'], ['Handelstage', st.days.length + ' / 3']);
    else if (a.plan === 'daily') rows.push(['Heute', money(st.dayPnl + u) + ' / −' + money(S.daily.dll)], ['Payout ab', money(a.size + S.daily.buffer + 250)]);
    else rows.push(['Gewinntage', st.winDays + ' / 5 (≥ ' + money(S.flex.win) + ')']);
    const open = el.hidden ? true : el.open;
    el.hidden = false;
    el.innerHTML = '<summary><span>Tradeify ' + a.size / 1000 + 'K ' + (funded ? a.plan === 'daily' ? 'Daily' : 'Flex' : 'Eval') + '</span><b class="' + (st.dead ? 'dn' : 'up') + '">' + (st.dead ? 'gerissen' : st.passed ? 'bestanden' : 'Puffer ' + money(room)) + '</b></summary><div class="pb-body"><div class="pb-grid">' + rows.map((r) => '<span>' + r[0] + '</span><b>' + r[1] + '</b>').join('') + '</div></div>';
    el.open = open;
    return true;
  }
};

/* ---------- Seite ---------- */
if (typeof J !== 'undefined') J.V.tradeify = (el) => {
  const { $, $$ } = J.im(el);
  const esc = J.esc, usd = (v) => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  let size = +TF.db.size || 25000;
  const render = () => {
    const db = TF.db, S = TF.SIZES[size], codes = TF.codes(), best = codes.filter((c) => c.sure).sort((a, b) => b.off - a.off)[0];
    const price = best ? TF.price(size, best.off) : S.price;
    const all = db.accounts.map((a) => ({ a, st: TF.now(a) }));
    const evals = all.filter((x) => x.a.phase === 'eval'), passed = evals.filter((x) => x.st.passed).length, failed = evals.filter((x) => x.st.dead).length;
    const cost = db.accounts.reduce((s, a) => s + (a.price || 0), 0), net = db.accounts.reduce((s, a) => s + a.payouts.reduce((t, p) => t + p.net, 0), 0);
    const rules = [
      ['Gewinnziel', usd(S.target), '–', '–'], ['Max. Verlust (Tagesende)', usd(S.dd), usd(S.daily.dd), usd(S.flex.dd)], ['Tageslimit', 'keins', usd(S.daily.dll), 'keins'],
      ['Kontrakte (Mini/Micro)', S.evalMax + ' / ' + S.evalMax * 10, S.start + ' → ' + S.scale[S.scale.length - 1][1] + ' Minis', S.start + ' → ' + S.scale[S.scale.length - 1][1] + ' Minis'],
      ['Konsistenz', 'bester Tag ≤ 40 %', '–', '–'], ['Mindesttage', '3', '–', '5 Gewinntage ≥ ' + usd(S.flex.win)], ['Payout', '–', 'täglich über ' + usd(S.daily.buffer) + ' Puffer', 'alle 5 Gewinntage, 50 % vom Gewinn'],
      ['Max. je Payout', '–', usd(S.daily.cap), usd(S.flex.cap)], ['Dein Anteil', '–', '90 %', '90 %']];
    const card = ({ a, st }) => {
      const funded = a.phase === 'funded', pay = funded ? TF.payout(a, TF.openKey(a)) : null;
      const status = st.dead ? '<b class="dn">gerissen</b>' : st.passed ? '<b class="up">bestanden</b>' : db.active === a.id ? '<b>aktiv</b>' : '<span class="mut">pausiert</span>';
      return `<div class="card pf-card"><div class="pf-nm"><small>${funded ? 'Funded · ' + (a.plan === 'daily' ? 'Select Daily' : 'Select Flex') : 'Select Eval'} · ${new Date(a.created).toLocaleDateString('de-DE')}</small><b>Tradeify ${a.size / 1000}K</b><span>${status}</span></div>
        <dl class="pf-dl"><div><dt>Kontostand</dt><dd>${usd(st.bal)}</dd></div><div><dt>Verlust-Grenze</dt><dd>${usd(st.floor)}</dd></div><div><dt>Handelstage</dt><dd>${st.days.length}</dd></div>${funded ? `<div><dt>Ausgezahlt (netto)</dt><dd>${usd(a.payouts.reduce((t, p) => t + p.net, 0))}</dd></div>` : `<div><dt>Bis Ziel</dt><dd>${usd(Math.max(0, TF.SIZES[a.size].target - st.profit))}</dd></div><div><dt>Bester Tag</dt><dd>${st.bestPct == null ? '–' : Math.round(st.bestPct) + ' %'}</dd></div>`}</dl>
        ${st.dead ? `<p class="note">${esc(st.dead)}</p>` : funded ? `<p class="note">${pay.ok ? 'Payout möglich: ' + usd(pay.amount) + ' (du bekommst ' + usd(pay.net) + ')' : esc(pay.why.join(' · '))}</p>` : ''}
        <div class="row nw pf-ft">${!st.dead && !st.passed ? `<button class="btn sm pri" data-go="${a.id}">Traden</button>` : ''}${db.active === a.id && !st.dead && !st.passed ? `<button class="btn sm" data-off="1">Pausieren</button>` : ''}${st.passed && !a.next ? `<button class="btn sm pri" data-fund="${a.id}|daily">Funded Daily</button><button class="btn sm" data-fund="${a.id}|flex">Funded Flex</button>` : ''}${pay && pay.ok ? `<button class="btn sm pri" data-pay="${a.id}">Payout ${usd(pay.amount)}</button>` : ''}<div class="sp"></div><button class="btn sm ghost" data-del="${a.id}">Löschen</button></div></div>`;
    };
    el.innerHTML = `<div class="page-hd"><div><h1>Tradeify-Konten</h1><p class="mut">Kaufen (zum Üben), im Replay traden, bestehen, auszahlen. Mit den echten Regeln.</p></div><span class="chip">Stand ${TF.STAND}</span></div>
      <div class="card glass"><div class="row"><div class="seg">${Object.keys(TF.SIZES).map((s) => `<button class="${+s === size ? 'on' : ''}" data-size="${s}">${s / 1000}K</button>`).join('')}</div><div class="sp"></div><div class="seg"><button class="${db.micro ? 'on' : ''}" data-micro="1">Micros</button><button class="${db.micro ? '' : 'on'}" data-micro="0">Minis</button></div></div>
        <p style="margin:12px 0 4px"><b>Select ${size / 1000}K: ${usd(price)}</b>${best ? ` mit Code <b>${best.code}</b> (statt ${usd(S.price)})` : ''} · keine Aktivierungsgebühr · Reset ${usd(S.reset)}</p>
        ${codes.length ? codes.map((c) => `<p class="note"><b>${c.code}</b> −${c.off} % → ${usd(TF.price(size, c.off))} bis 31.12. · ${c.sure ? 'bestätigt' : '<b>unsicher</b>'} · ${esc(c.note)}</p>`).join('') : '<p class="note">Gerade ist hier kein gültiger Code hinterlegt.</p>'}
        <div class="row"><button class="btn pri" id="tfNew">${size / 1000}K-Eval starten</button><a class="btn ghost" href="https://tradeify.co/" target="_blank" rel="noopener">Zu Tradeify ↗</a></div></div>
      <div class="card"><h3>Deine Übungs-Bilanz</h3><dl class="pf-dl"><div><dt>Evals</dt><dd>${evals.length}</dd></div><div><dt>Bestanden</dt><dd>${passed}</dd></div><div><dt>Gerissen</dt><dd>${failed}</dd></div><div><dt>Quote</dt><dd>${passed + failed ? Math.round(passed / (passed + failed) * 100) + ' %' : '–'}</dd></div><div><dt>Gebühren (Übung)</dt><dd>${usd(cost)}</dd></div><div><dt>Payouts netto</dt><dd>${usd(net)}</dd></div></dl></div>
      <div class="pf-grid">${all.slice().reverse().map(card).join('') || '<p class="mut">Noch kein Konto. Starte oben deine erste Eval.</p>'}</div>
      <div class="card"><h3>Regeln ${size / 1000}K</h3><div style="overflow-x:auto"><table class="tf-t"><thead><tr><th></th><th>Eval</th><th>Funded Daily</th><th>Funded Flex</th></tr></thead><tbody>${rules.map((r) => '<tr>' + r.map((x, i) => i ? `<td>${x}</td>` : `<th>${x}</th>`).join('') + '</tr>').join('')}</tbody></table></div>
        <p class="note">Gilt für alle: Die Verlustgrenze wird am Tagesende nachgezogen, aber sofort geprüft (auch mit offenem Verlust). Sie rastet bei Start + 100 $ ein. Flat bis 16:59 New York (in deinen Archiv-Daten endet der Tag schon gegen 16:14, dort wird automatisch geschlossen). Kein Hedging. Funded: mehr als 50 % der Trades und des Gewinns aus Haltedauern über 10 Sekunden. News-Trading ist erlaubt. Jedes Replay zählt seine eigenen Handelstage; ein Ausstieg in derselben Minute wie der Einstieg gilt als unter 10 Sekunden.</p>
        <p class="note">Nicht simuliert: mindestens ein Trade pro Woche, maximal 5 Funded-Konten, Prüfung durch Tradeify beim Payout. Kurse sind NAS100/US500/US30/Gold aus deinem Archiv, nicht die echten Futures. Preise und Regeln vor einem echten Kauf auf <a href="https://help.tradeify.co/en/articles/12853921-select-evaluation-accounts" target="_blank" rel="noopener">help.tradeify.co</a> prüfen.</p></div>`;
    $$('[data-size]', el).forEach((b) => b.onclick = () => { size = db.size = +b.dataset.size; TF.save(); render(); });
    $$('[data-micro]', el).forEach((b) => b.onclick = () => { if (App.replay.active && App.replay.konto) { App.toast('Erst das laufende Replay beenden.', 'warn'); return; } db.micro = b.dataset.micro === '1'; TF.save(); render(); });
    const go = (id) => {
      if (App.replay.active) { if (App.replay.konto !== id) { App.toast('Es läuft schon ein Replay. Beende es zuerst, dann dieses Konto traden.', 'warn'); } location.hash = '#charts'; return; }
      db.active = id; TF.save(); location.hash = '#charts'; App.toast('Konto aktiv. Starte jetzt eine neue Backtest-Session (NAS100, US500, US30 oder Gold).');
    };
    $('#tfNew', el).onclick = () => { const a = TF.create(size, price); db.accounts.push(a); db.active = a.id; TF.save(); render(); go(a.id); };
    $$('[data-off]', el).forEach((b) => b.onclick = () => { if (App.replay.active) { App.toast('Erst das laufende Replay beenden.', 'warn'); return; } db.active = null; TF.save(); render(); });
    $$('[data-go]', el).forEach((b) => b.onclick = () => go(b.dataset.go));
    $$('[data-fund]', el).forEach((b) => b.onclick = () => { const [id, plan] = b.dataset.fund.split('|'), old = TF.acc(id), a = TF.create(old.size, 0, 'funded', plan); old.next = a.id; db.accounts.push(a); db.active = a.id; TF.save(); render(); });
    $$('[data-pay]', el).forEach((b) => b.onclick = () => { const a = TF.acc(b.dataset.pay), p = TF.payout(a, TF.openKey(a)); if (!p.ok) return; a.payouts.push({ n: a.trades.length, amount: p.amount, net: p.net, t: Date.now() }); TF.save(); J.toast('Payout ' + usd(p.amount) + ' – dein Anteil ' + usd(p.net)); render(); });
    $$('[data-del]', el).forEach((b) => b.onclick = async () => {
      if (App.replay.active && App.replay.konto === b.dataset.del) { App.toast('Erst das laufende Replay beenden.', 'warn'); return; }
      if (!(await App.confirm('Übungskonto löschen?', 'Das Konto und seine Bilanz verschwinden. Deine Journal-Trades bleiben.', 'Löschen'))) return;
      db.accounts = db.accounts.filter((a) => a.id !== b.dataset.del); if (db.active === b.dataset.del) db.active = null; TF.save(); render();
    });
  };
  render();
};
if (typeof module !== 'undefined') module.exports = TF;
