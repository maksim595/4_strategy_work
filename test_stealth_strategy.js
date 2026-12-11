const fs = require('fs');
global.window = globalThis;
if (!global.document) global.document = { createElement: () => ({ style: {}, getContext: () => null }), body: { appendChild: () => {} }, addEventListener: () => {} };
if (!global.navigator) global.navigator = { userAgent: 'node' };
(0, eval)(fs.readFileSync('resin-bundle.js', 'utf8'));
const RB = global.window.ResinBridge;
function genBars(n) {
  const time=[],open=[],high=[],low=[],close=[],volume=[]; let price=100,seed=42;
  const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
  const start=Date.UTC(2026,10,1);
  for(let i=0;i<n;i++){const drift=Math.sin(i/25)*2.5+(rnd()-0.5)*3.5;const o=price;const c=Math.max(5,o+drift);const h=Math.max(o,c)+rnd()*0.8;const l=Math.min(o,c)-rnd()*0.8;const v=1000+Math.floor(rnd()*5000)+(i%7===0?4000:0);time.push(start+i*900000);open.push(o);high.push(h);low.push(l);close.push(c);volume.push(v);price=c;}
  return {time,open,high,low,close,volume};
}
const bars=genBars(1920);
function run(src,inputs){const tr=RB.transpile(src);if(!tr.ok)throw new Error('transpile: '+(tr.errors||[]).join('; '));return RB.run(tr,bars,inputs?{inputs}:{});}
function cnt(run,text){const s=(run.viz.shapes||[]).find(x=>x.text===text);return s?s.condition.filter(Boolean).length:-1;}
let pass=0,fail=0;const ok=(n,c)=>{if(c){pass++;console.log('PASS',n);}else{fail++;console.log('FAIL',n);}};
try{
  const src=fs.readFileSync('indicators/Stealth Strategy.pine','utf8');
  const r=run(src);
  const buy=cnt(r,'BUY'),sell=cnt(r,'SELL'),esl=cnt(r,'EXIT_SL'),et1=cnt(r,'EXIT_TP1'),et2=cnt(r,'EXIT_TP2'),e3=cnt(r,'EXIT_3');
  console.log('  BUY='+buy+' SELL='+sell+' EXIT_SL='+esl+' EXIT_TP1='+et1+' EXIT_TP2='+et2+' EXIT_3='+e3);
  ok('transpile/run OK', buy>=0&&sell>=0);
  ok('has entries', buy+sell>0);
  ok('has exits', esl+et1+et2+e3>0);
  ok('shapes present (6 signal types)', [buy,sell,esl,et1,et2,e3].every(x=>x>=0));
  // фильтры выкл → больше входов
  const r2=run(src,{'Min R/R':0,'Min Range %':0,'Session Filter (MSK)':false});
  ok('filters off >= on entries', cnt(r2,'BUY')+cnt(r2,'SELL')>=buy+sell);
}catch(e){console.log('ERROR:',e.message);fail++;}
console.log('\nRESULT: '+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
