const fs = require('fs');
// ── Загрузка resin-bundle в Node ──
global.window = globalThis;
if (!global.document) global.document = { createElement: () => ({ style: {}, getContext: () => null, appendChild: () => {} }), body: { appendChild: () => {} }, addEventListener: () => {} };
if (!global.navigator) global.navigator = { userAgent: 'node' };
const bundle = fs.readFileSync('resin-bundle.js', 'utf8');
try { (0, eval)(bundle); } catch (e) { console.log('BUNDLE LOAD ERROR:', e.message); process.exit(1); }
const ResinBridge = global.window.ResinBridge;
if (!ResinBridge) { console.log('NO ResinBridge'); process.exit(1); }

// ── Встроенное ядро Stealth (эталон raw-сигналов) ──
const refSrc = `//@version=6
indicator("ref", overlay=true)
yHigh = request.security(syminfo.tickerid, "D", high[0])
yLow  = request.security(syminfo.tickerid, "D", low[0])
localMaxRaw = ta.pivothigh(high, 20, 20)
localMinRaw = ta.pivotlow(low, 20, 20)
var float localMaxD = na
var float localMinD = na
if not na(localMaxRaw)
    localMaxD := localMaxRaw
if not na(localMinRaw)
    localMinD := localMinRaw
touchUpper  = high >= yHigh and close < yHigh
red3        = close < open and close[1] < open[1] and close[2] < open[2]
lowerCloseS = close[2] < close[3]
volGrowS    = volume[2] > volume[3]
noLowBreak  = low > yLow
shortSig = touchUpper and red3 and lowerCloseS and volGrowS and noLowBreak
touchLower  = low <= yLow and close > yLow
green3      = close > open and close[1] > open[1] and close[2] > open[2]
higherClose = close[2] > close[3]
volGrowL    = volume[2] > volume[3]
noHighBreak = high < yHigh
longSig = touchLower and green3 and higherClose and volGrowL and noHighBreak
plotshape(shortSig, "SHORT", shape.labeldown, location.abovebar, color.red, size=size.normal, text="SHORT")
plotshape(longSig, "LONG", shape.labelup, location.belowbar, color.green, size=size.normal, text="LONG")
plot(yHigh, "yHigh", color.blue)
plot(yLow, "yLow", color.blue)
plot(localMaxD, "localMax", color.red)
plot(localMinD, "localMin", color.red)`;

const newSrc = fs.readFileSync('indicators/Stealth Reversal.pine', 'utf8');

// ── Синтетические бары 15m за ~12 дней (с пивотами и дневными границами) ──
function genBars(n) {
  const time = [], open = [], high = [], low = [], close = [], volume = [];
  let price = 100; let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const start = Date.UTC(2026, 10, 1, 0, 0, 0); // UTC midnight
  for (let i = 0; i < n; i++) {
    const drift = Math.sin(i / 25) * 2.5 + (rnd() - 0.5) * 3.5;
    const o = price;
    const c = Math.max(5, o + drift);
    const h = Math.max(o, c) + rnd() * 0.8;
    const l = Math.min(o, c) - rnd() * 0.8;
    const v = 1000 + Math.floor(rnd() * 5000) + (i % 7 === 0 ? 4000 : 0);
    time.push(start + i * 900000); open.push(o); high.push(h); low.push(l); close.push(c); volume.push(v);
    price = c;
  }
  return { time, open, high, low, close, volume };
}
const bars = genBars(1920); // 20 дней * 96
const barsObj = bars;

function runPine(src, inputs) {
  const tr = ResinBridge.transpile(src);
  if (!tr.ok) throw new Error('transpile: ' + (tr.errors || []).join('; '));
  const run = ResinBridge.run(tr, barsObj, inputs ? { inputs } : {});
  return run;
}
function shapeBy(run, text) {
  const s = (run.viz.shapes || []).find(x => x.text === text);
  return s ? s.condition : null;
}
function plotBy(run, title) {
  const p = (run.plots || []).find(x => x.title === title);
  return p ? p.values : null;
}
function idxOf(cond) { const a = []; if (cond) cond.forEach((v, i) => { if (v) a.push(i); }); return a; }
function eqArr(a, b) { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!!a[i] !== !!b[i]) return false; return true; }

let pass = 0, fail = 0;
const ok = (n, c) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n); } };

try {
  const ref = runPine(refSrc);
  const refShort = shapeBy(ref, 'SHORT'), refLong = shapeBy(ref, 'LONG');
  const yH = plotBy(ref, 'yHigh'), yL = plotBy(ref, 'yLow'), lmax = plotBy(ref, 'localMax'), lmin = plotBy(ref, 'localMin');
  ok('ref transpile/run + shapes', !!refShort && !!refLong);
  console.log('  ref raw signals: SHORT=' + idxOf(refShort).length + ' LONG=' + idxOf(refLong).length);

  // ── Тест 1: паритет сырых сигналов (фильтры выкл, showRaw=true) ──
  const newRaw = runPine(newSrc, { 'Min R/R': 0, 'Min Range %': 0, 'Session Filter (MSK)': false, 'Show Raw Signals (debug)': true, 'Show Levels': true });
  const rawS = shapeBy(newRaw, 'RAW_SHORT'), rawL = shapeBy(newRaw, 'RAW_LONG');
  console.log('  DEBUG rawS len=' + (rawS ? rawS.length : 'null') + ' idx=' + JSON.stringify(idxOf(rawS)) + ' | refShort idx=' + JSON.stringify(idxOf(refShort)));
  console.log('  DEBUG rawL len=' + (rawL ? rawL.length : 'null') + ' idx=' + JSON.stringify(idxOf(rawL)) + ' | refLong idx=' + JSON.stringify(idxOf(refLong)));
  ok('core parity RAW_SHORT == embedded SHORT', eqArr(rawS, refShort));
  ok('core parity RAW_LONG == embedded LONG', eqArr(rawL, refLong));

  // ── JS-эталон checkSignal (из runStealthAv8) ──
  const opts = { minRR: 1.5, minRange: 1.5, sessionFilter: true, sessionStartH: 14, sessionStartM: 30, sessionEndH: 20, slBufferPct: 0.5 };
  function checkSignal(side, idx) {
    const yh = yH[idx], yl = yL[idx];
    if (isNaN(yh) || isNaN(yl) || yl <= 0) return false;
    if ((yh - yl) / yl * 100 < opts.minRange) return false;
    if (opts.sessionFilter) { const d = new Date(bars.time[idx]); const tMin = ((d.getUTCHours() + 3) % 24) * 60 + d.getUTCMinutes(); if (tMin < opts.sessionStartH * 60 + opts.sessionStartM || tMin >= opts.sessionEndH * 60) return false; }
    const entry = bars.close[idx]; let stop, tp1; const lm = lmax[idx], ln = lmin[idx];
    if (side === 'short') { stop = yh * (1 + opts.slBufferPct / 100); if (!isNaN(ln) && ln < entry * 0.99) tp1 = ln; else if (yl < entry * 0.99) tp1 = yl; else tp1 = entry * 0.95; if (tp1 < entry * 0.95) tp1 = entry * 0.95; }
    else { stop = yl * (1 - opts.slBufferPct / 100); if (!isNaN(lm) && lm > entry * 1.01) tp1 = lm; else if (yh > entry * 1.01) tp1 = yh; else tp1 = entry * 1.05; if (tp1 > entry * 1.05) tp1 = entry * 1.05; }
    let valid = !isNaN(stop) && !isNaN(tp1);
    if (side === 'short') valid = valid && stop > entry && tp1 < entry; else valid = valid && stop < entry && tp1 > entry;
    if (!valid) return false;
    const rr = side === 'short' ? (entry - tp1) / (stop - entry) : (tp1 - entry) / (entry - stop);
    return rr >= opts.minRR;
  }
  const jsShort = [], jsLong = [];
  for (let i = 0; i < bars.close.length; i++) { if (refShort[i] && checkSignal('short', i)) jsShort.push(i); if (refLong[i] && checkSignal('long', i)) jsLong.push(i); }

  // ── Тест 2: паритет фильтрованных сигналов (default inputs) ──
  const newDef = runPine(newSrc, { 'Show Raw Signals (debug)': false });
  const buy = idxOf(shapeBy(newDef, 'BUY')), sell = idxOf(shapeBy(newDef, 'SELL'));
  console.log('  filtered: Pine BUY=' + buy.length + ' SELL=' + sell.length + ' | JS LONG=' + jsLong.length + ' SHORT=' + jsShort.length);
  ok('filter parity BUY == JS passedLong', JSON.stringify(buy) === JSON.stringify(jsLong));
  ok('filter parity SELL == JS passedShort', JSON.stringify(sell) === JSON.stringify(jsShort));

  // ── Тест 2b: пониженные пороги (больше прошедших сигналов → реальная сверка арифметики фильтров) ──
  const lowOpts = { minRR: 0.5, minRange: 0.3, sessionFilter: false, sessionStartH: 14, sessionStartM: 30, sessionEndH: 20, slBufferPct: 0.5 };
  function checkWith(o, side, idx) {
    const yh = yH[idx], yl = yL[idx];
    if (isNaN(yh) || isNaN(yl) || yl <= 0) return false;
    if ((yh - yl) / yl * 100 < o.minRange) return false;
    if (o.sessionFilter) { const d = new Date(bars.time[idx]); const tMin = ((d.getUTCHours() + 3) % 24) * 60 + d.getUTCMinutes(); if (tMin < o.sessionStartH * 60 + o.sessionStartM || tMin >= o.sessionEndH * 60) return false; }
    const entry = bars.close[idx]; let stop, tp1; const lm = lmax[idx], ln = lmin[idx];
    if (side === 'short') { stop = yh * (1 + o.slBufferPct / 100); if (!isNaN(ln) && ln < entry * 0.99) tp1 = ln; else if (yl < entry * 0.99) tp1 = yl; else tp1 = entry * 0.95; if (tp1 < entry * 0.95) tp1 = entry * 0.95; }
    else { stop = yl * (1 - o.slBufferPct / 100); if (!isNaN(lm) && lm > entry * 1.01) tp1 = lm; else if (yh > entry * 1.01) tp1 = yh; else tp1 = entry * 1.05; if (tp1 > entry * 1.05) tp1 = entry * 1.05; }
    let valid = !isNaN(stop) && !isNaN(tp1);
    if (side === 'short') valid = valid && stop > entry && tp1 < entry; else valid = valid && stop < entry && tp1 > entry;
    if (!valid) return false;
    const rr = side === 'short' ? (entry - tp1) / (stop - entry) : (tp1 - entry) / (entry - stop);
    return rr >= o.minRR;
  }
  const jsLowS = [], jsLowL = [];
  for (let i = 0; i < bars.close.length; i++) { if (refShort[i] && checkWith(lowOpts, 'short', i)) jsLowS.push(i); if (refLong[i] && checkWith(lowOpts, 'long', i)) jsLowL.push(i); }
  const newLow = runPine(newSrc, { 'Min R/R': 0.5, 'Min Range %': 0.3, 'Session Filter (MSK)': false, 'Show Raw Signals (debug)': false });
  const buyLow = idxOf(shapeBy(newLow, 'BUY')), sellLow = idxOf(shapeBy(newLow, 'SELL'));
  console.log('  low-threshold: Pine BUY=' + buyLow.length + ' SELL=' + sellLow.length + ' | JS LONG=' + jsLowL.length + ' SHORT=' + jsLowS.length);
  ok('low-threshold BUY == JS', JSON.stringify(buyLow) === JSON.stringify(jsLowL));
  ok('low-threshold SELL == JS', JSON.stringify(sellLow) === JSON.stringify(jsLowS));
  ok('low-threshold has signals (meaningful)', buyLow.length + sellLow.length > 0);

  // ── Тест 3: сессионный фильтр выкл → больше/равно сигналов ──
  const newNoSess = runPine(newSrc, { 'Session Filter (MSK)': false, 'Show Raw Signals (debug)': false });
  const buyNS = idxOf(shapeBy(newNoSess, 'BUY')), sellNS = idxOf(shapeBy(newNoSess, 'SELL'));
  ok('session off >= session on (BUY)', buyNS.length >= buy.length);
  ok('session off >= session on (SELL)', sellNS.length >= sell.length);
} catch (e) { console.log('ERROR:', e.message); fail++; }

console.log('\nRESULT: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
