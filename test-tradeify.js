const assert = require('assert'), C = require('./src/core.js');
global.Core = C.Engine ? C : global.Core;
const TF = require('./src/tradeify.js');
const T = (k, pnl, dur = 120) => ({ k, pnl, dur });
const ev = (tr, size = 25000, phase = 'eval', plan) => Object.assign(TF.create(size, 0, phase, plan), { trades: tr });
let a, s;
s = TF.state(ev([T('1', 600), T('2', 500), T('3', 400)])); assert(s.passed, 'pass');
s = TF.state(ev([T('1', 1000), T('2', 300), T('3', 200)])); assert(!s.passed, 'consistency');
s = TF.state(ev([T('1', 800), T('2', 800)])); assert(!s.passed, 'min days');
s = TF.state(ev([T('1', -1000)])); assert(s.dead, 'dd');
s = TF.state(ev([T('1', 500), T('2', 0)])); assert.strictEqual(s.floor, 24500, 'trail');
s = TF.state(ev([T('1', 2000), T('2', 0)])); assert.strictEqual(s.floor, 25100, 'lock');
s = TF.state(ev([T('1', 500)]), '1'); assert.strictEqual(s.floor, 24000, 'open day no trail'); assert.strictEqual(s.dayPnl, 500);
/* Daily payout */
a = ev([T('1', 700), T('2', 800), T('3', 100)], 25000, 'funded', 'daily'); let p = TF.payout(a); assert(p.ok && p.amount === 500 && p.net === 450, JSON.stringify(p));
a.payouts.push({ n: 3, amount: p.amount, net: p.net }); s = TF.state(a); assert.strictEqual(s.bal, 26100); assert(!TF.payout(a).ok);
/* Flex payout */
a = ev([1, 2, 3, 4, 5].map((d) => T('' + d, 200)), 25000, 'funded', 'flex'); p = TF.payout(a); assert(p.ok && p.amount === 500, JSON.stringify(p));
a.payouts.push({ n: 5, amount: 500, net: 450 }); assert.strictEqual(TF.state(a).winDays, 0);
a.trades.push(T('6', 200)); assert.strictEqual(TF.state(a).winDays, 1);
/* Scalping */
a = ev([1, 2, 3, 4, 5].map((d) => T('' + d, 200, 0)), 25000, 'funded', 'flex'); assert(!TF.payout(a).ok);
/* Skalierung */
assert.strictEqual(TF.state(ev([T('1', 1600)], 25000, 'funded', 'daily')).maxMini, 2);
assert.strictEqual(TF.price(25000, 30), 76.3); assert.strictEqual(TF.codes(Date.UTC(2027, 0, 2)).length, 0);
console.log('tradeify ok');
