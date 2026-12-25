// Schnelles Kursformat (Dez 2026): macht aus jedem Archiv-Monat data/<ID>/<JJJJ-MM>.csv.gz eine kompakte Binärdatei
// data/bin/<ID>/<JJJJ-MM>.elb. Verlustfrei, etwa 60 % kleiner und viel schneller zu lesen als die Textdatei.
// Läuft in .github/workflows/daten.yml nach fetch-data.mjs und baut nur Monate neu, deren Quelldatei sich geändert hat.
// Einzeln: node tools/build-bin.mjs [ID …]   ·   Prüfung: node tools/build-bin.mjs --pruefen
//
// Aufbau (vor dem gzip): "ELB1", uint32 Anzahl, uint32 inv, uint32 mul  → Preis = Ganzzahl * mul / inv
// danach Blöcke zu 2048 Kerzen, je Block spaltenweise als Varint: Zeitabstand, Open (gegen letzten Close), Hoch, Tief, Close, Volumen.
// Blöcke statt ganzer Spalten, damit beim stündlichen Anhängen der Anfang der Datei gleich bleibt (Git speichert nur den Unterschied).
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data'), OUT = path.join(DATA, 'bin');
const CH = 2048;
const args = process.argv.slice(2), check = args.includes('--pruefen'), only = args.filter((a) => !a.startsWith('--'));
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const sha = (b, n) => createHash('sha1').update(b).digest('hex').slice(0, n);

export function parse(gz) {
  const lines = gunzipSync(gz).toString('utf8').split('\n'), R = [];
  for (const l of lines) {
    if (!l || l.charCodeAt(0) > 57) continue;
    const c = l.split(','); const r = [+c[0], +c[1], +c[2], +c[3], +c[4], +c[5] || 0];
    if (!(r[0] > 0) || !r.slice(1, 5).every(Number.isFinite)) continue;
    R.push(r);
  }
  return R;
}
export function encode(R) {
  let dec = 0;
  for (const r of R) for (let k = 1; k < 5; k++) { const s = String(r[k]), p = s.indexOf('.'); if (p >= 0) dec = Math.max(dec, s.length - p - 1); }
  const inv = 10 ** Math.min(6, dec); let mul = 0;
  for (const r of R) for (let k = 1; k < 5; k++) mul = gcd(mul, Math.round(r[k] * inv));
  mul = mul || 1;
  const U = (x) => Math.round(x * inv) / mul, out = [];
  const vi = (x) => { while (x > 127) { out.push((x % 128) | 128); x = Math.floor(x / 128); } out.push(x); };
  const zz = (x) => vi(x < 0 ? -2 * x - 1 : 2 * x);
  let pc = 0, pt = 0;
  for (let a = 0; a < R.length; a += CH) {
    const S = R.slice(a, a + CH), O = S.map((r) => U(r[1])), C = S.map((r) => U(r[4]));
    for (const r of S) { const d = (r[0] - pt) / 60 - 1; if (!Number.isInteger(d)) throw new Error('Zeit nicht im Minutenraster: ' + r[0]); zz(d); pt = r[0]; }
    O.forEach((o, i) => zz(o - (i ? C[i - 1] : pc)));
    S.forEach((r, i) => { const d = U(r[2]) - Math.max(O[i], C[i]); zz(d); });
    S.forEach((r, i) => { const d = Math.min(O[i], C[i]) - U(r[3]); zz(d); });
    C.forEach((c, i) => zz(c - O[i])); pc = C[C.length - 1];
    S.forEach((r) => vi(Math.max(0, Math.round(r[5]))));
  }
  const h = Buffer.alloc(16); h.write('ELB1', 0, 'latin1'); h.writeUInt32LE(R.length, 4); h.writeUInt32LE(inv, 8); h.writeUInt32LE(mul, 12);
  return Buffer.concat([h, Buffer.from(out)]);
}
export function decode(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), n = dv.getUint32(4, true), inv = dv.getUint32(8, true), mul = dv.getUint32(12, true);
  let p = 16; const vi = () => { let x = 0, m = 1, b; do { b = u8[p++]; x += (b & 127) * m; m *= 128; } while (b > 127); return x; }, zz = () => { const v = vi(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const T = [], O = [], H = [], L = [], C = [], V = []; let pt = 0, pc = 0;
  for (let a = 0; a < n; a += CH) {
    const e = Math.min(n, a + CH);
    for (let i = a; i < e; i++) T[i] = pt = pt + (zz() + 1) * 60;
    const dO = []; for (let i = a; i < e; i++) dO[i] = zz(); const dH = []; for (let i = a; i < e; i++) dH[i] = zz(); const dL = []; for (let i = a; i < e; i++) dL[i] = zz();
    for (let i = a; i < e; i++) { O[i] = pc + dO[i]; C[i] = pc = O[i] + zz(); H[i] = Math.max(O[i], C[i]) + dH[i]; L[i] = Math.min(O[i], C[i]) - dL[i]; }
    for (let i = a; i < e; i++) V[i] = vi();
  }
  const P = (x) => x * mul / inv; return T.map((t, i) => [t, P(O[i]), P(H[i]), P(L[i]), P(C[i]), V[i]]);
}

const idx = JSON.parse(readFileSync(path.join(DATA, 'index.json'), 'utf8'));
const outIdx = path.join(OUT, 'index.json');
let old = {}; try { old = JSON.parse(readFileSync(outIdx, 'utf8')); } catch { /* erster Lauf */ }
const res = { v: 1, updated: idx.updated, m: {} };
let built = 0, bytes = 0, src = 0, bad = 0;
mkdirSync(OUT, { recursive: true });
for (const inst of idx.instruments) {
  const dir = path.join(OUT, inst.id); mkdirSync(dir, { recursive: true });
  const M = res.m[inst.id] = {};
  for (const ym of inst.months) {
    const f = path.join(DATA, inst.id, ym + '.csv.gz'), o = path.join(dir, ym + '.elb'); if (!existsSync(f)) continue;
    const gz = readFileSync(f), s = sha(gz, 10), prev = old.m?.[inst.id]?.[ym];
    src += gz.length;
    if (check) {
      const a = parse(gz), b = decode(gunzipSync(readFileSync(o)));
      const same = a.length === b.length && a.every((r, i) => r.every((x, k) => x === b[i][k]));
      if (!same) { bad++; console.log('ABWEICHUNG', inst.id, ym); }
      M[ym] = prev; continue;
    }
    // [Hash der Binärdatei, Bytes, Kerzen, Hash der Quelle]
    if (prev && prev[3] === s && existsSync(o)) { M[ym] = prev; bytes += prev[1]; continue; }
    if (only.length && !only.includes(inst.id)) { if (prev) M[ym] = prev; continue; }
    const R = parse(gz); if (!R.length) continue;
    const z = gzipSync(encode(R), { level: 9 }); z[9] = 255; // Betriebssystem-Byte fest, damit das Ergebnis überall gleich ist
    writeFileSync(o, z); M[ym] = [sha(z, 8), z.length, R.length, s]; bytes += z.length; built++;
  }
  for (const n of readdirSync(dir)) if (!M[n.replace(/\.elb$/, '')]) rmSync(path.join(dir, n));
}
if (check) { console.log(bad ? bad + ' Dateien weichen ab' : 'Alle Binärdateien stimmen Kerze für Kerze mit der Quelle überein.'); process.exit(bad ? 1 : 0); }
writeFileSync(outIdx, JSON.stringify(res));
console.log('Binärformat:', built, 'Monate gebaut,', (bytes / 1e6).toFixed(1), 'MB statt', (src / 1e6).toFixed(1), 'MB');
