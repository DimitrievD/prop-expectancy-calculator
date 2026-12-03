'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const E=require('./engine.js');
const L=require('./lifecycle.js');
const day=(...pnls)=>({date:'2026-01-01',positions:pnls.map((p,i)=>({pnl:p,entry:i*120000,exit:i*120000+60000}))});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const base={paths:100,stage:'new',method:'actual',evalTarget:1000,evalDD:3000,fundDD:3000,evalScale:1,fundScale:1,evalHorizon:1,fundHorizon:15,fee:135,activation:39,fundMin:1,fundConsistency:0,retain:3000,requests:[1500,1500],lag:0};
test('CSV import is net of costs and duplicate-safe',()=>{
  const row=(id,entry,exit,net)=>['Demo','Demo','Demo','50000',id,'MNQ-Z26','1','e'+id,entry,'20000','x'+id,exit,'20001',net,'-1.6','1'].join(';');
  const csv=E.required.join(';')+'\n'+row('0001','2026-01-01 09:00:00','2026-01-01 09:01:00',100)+'\n'+row('0002','2026-01-01 09:02:00','2026-01-01 09:03:00',-40);
  const imported=E.importCSV(csv);assert.equal(imported.added,2);assert.equal(imported.trades[0].id,'0001');assert.equal(E.importCSV(csv,imported.trades).duplicates,2);
  const d=E.days(E.campaigns(imported.trades));assert.equal(E.metrics(d).net,60);assert.equal(E.metrics(d).positions,2);
  assert.equal(E.importCSV(csv.replace(';100;-1.6;',';101;-1.6;'),imported.trades).conflicts,1);
});
test('six cap includes flat and losing trades; full plan respects closed thresholds',()=>{
  const d=day(100,0,-20,100,100,100,100,100);
  assert.equal(L.replay([d],{method:'actual'}).positions,8);
  assert.equal(L.replay([d],{method:'six'}).positions,6);
  const p=L.replay([day(350,-1000)],{method:'plan'});assert.equal(p.net,350);assert.equal(p.positions,1);
  const losses=L.replay([day(-160,-150,500)],{method:'plan'});assert.equal(losses.net,-310);assert.equal(losses.positions,2);
});
test('two-loss pause uses time and does not invent three-SL/BE stop',()=>{
  const p=L.session(day(-60,-60,100,100,100,100),L.config({method:'plan'}));assert.equal(p.n,2);
  const later=day(-60,-60,400);later.positions[2].entry=20*60000;later.positions[2].exit=21*60000;
  assert.equal(L.session(later,L.config({method:'plan'})).n,3);
  const flats=day(0,0,0,100,100,100,100);assert.equal(L.session(flats,L.config({method:'plan'})).n,6);
});
test('touching liquidation floor is a breach, not timeout',()=>{
  const r=L.run([day(-3000)],{...base,evalHorizon:2});assert.equal(r.eval.breach,1);assert.equal(r.breach,1);assert.equal(r.unresolved,0);assert.equal(r.first,0);assert.equal(r.net.mean,-135);
});
test('EOD floor ratchets only after a session; intraday proxy ratchets within session',()=>{
  const d=day(2000,-3500);
  const cfg={...base,evalTarget:10000,evalHorizon:1,lock:false};
  assert.equal(L.run([d],{...cfg,drawdown:'eod'}).eval.timeout,1);
  assert.equal(L.run([d],{...cfg,drawdown:'intraday'}).eval.breach,1);
});
test('two actual cash receipts, 90% split, acquisition fees, retained buffer',()=>{
  const r=L.run([day(1000)],base);assert.equal(r.eval.pass,1);assert.equal(r.first,1);assert.equal(r.both,1);assert.equal(r.fund.complete,1);assert.equal(r.cash.mean,2700);assert.equal(r.net.mean,2526);assert.equal(r.costPerFunded,174);assert.equal(r.acquisitionPerFunded,174);assert.equal(r.breach,0);assert.equal(r.unresolved,0);
  assert.ok(r.payoutTimes[1].p50>r.payoutTimes[0].p50);
});
test('deadline classifies pending payout as unresolved and no receipt',()=>{
  const r=L.run([day(1000)],{...base,stage:'funded',startBalance:4500,startFloor:0,fundHorizon:2,lag:3});
  assert.equal(r.first,0);assert.equal(r.unresolved,1);assert.equal(r.breach,0);assert.equal(r.cash.mean,0);
});
test('consistency, qualifying days, withdrawal fractions and caps change eligibility',()=>{
  const a={paid:0,balance:4500,floor:0,profit:1500,active:10,green:4,best:600};
  const c=L.config({fundConsistency:.3,fundMin:10,greenDays:5,greenMin:150});
  assert.equal(L.payoutAllowed(a,c).eligible,false);
  const b={...a,green:5,best:300};assert.equal(L.payoutAllowed(b,c).eligible,true);
  assert.equal(L.payoutAllowed(b,{...c,fractionBasis:'cycle'}).eligible,false);
  assert.equal(L.payoutAllowed(b,{...c,caps:[1000]}).eligible,false);
});
test('existing account fee is sunk; activation remains due after pass',()=>{
  const r=L.run([day(1000)],{...base,stage:'eval',startBalance:500,startFloor:-2500});
  assert.equal(r.cash.mean,2700);assert.equal(r.cost.mean,39);assert.equal(r.net.mean,2661);
});
test('manual 31.5% is conditional multiplication, not historical frequency',()=>{
  const r=L.manual({pe:.75,p1:.6,p2:.7,fee:135,activation:39});
  approx(r.pBoth,.315);approx(r.ev,868.5);approx(r.cost,164.25);
});
test('budget reserves before sampling and fully copied cohorts share outcomes',()=>{
  const r=L.run([day(1000)],base);const b=L.batch(r.records,{attempts:10,cohort:2,budget:350,paths:100});
  assert.equal(b.attempts.mean,2);assert.equal(b.net.mean,5052);assert.equal(b.budgetStopped,1);
  const none=L.batch(r.records,{attempts:10,cohort:2,budget:300,paths:100});assert.equal(none.attempts.mean,0);
});
test('all presets classify every evaluation and have monotone payout funnel',()=>{
  for(const p of L.presets){const r=L.run([day(100,-50,150),day(-200),day(300)],L.preset(p.id,{paths:100,evalHorizon:5,fundHorizon:5}));approx(r.eval.pass+r.eval.breach+r.eval.timeout+r.eval.expiry,1);assert.ok(r.both<=r.first);assert.ok(r.breach+r.unresolved+r.expiry<=1+1e-8);}
});
test('seed reproducibility and winner haircut',()=>{
  const pool=[day(200,-50),day(-200,100),day(500)];const c={...base,evalHorizon:5,fundHorizon:15};
  assert.deepEqual(L.run(pool,c).net,L.run(pool,c).net);
  approx(L.replay([day(100,-50)],{method:'actual',winnerFactor:.8}).net,30);
});
test('worker comparison cases and copy permission',()=>{
  const messages=[];const ctx={self:{PropLifecycle:L,postMessage:m=>messages.push(m)},importScripts:()=>{}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'worker.js'),'utf8'),ctx);
  const run=(mode,batch)=>{messages.length=0;ctx.self.onmessage({data:{mode,config:L.config(base),pool:[day(1000)],windows:[],batch}});const end=messages.at(-1);assert.equal(end.type,'done',end.message);return end};
  assert.equal(run('methods').results.length,6);
  assert.equal(run('size').results.length,8);
  assert.equal(run('accounts').results.length,16);
  assert.equal(run('batch',{attempts:4,budget:1000,cohort:1,copyConfirmed:false}).results[0].batch.length,1);
  assert.equal(run('batch',{attempts:4,budget:1000,cohort:3,copyConfirmed:true}).results[0].batch.length,3);
});
test('browser scripts parse and required HTML element IDs exist',()=>{
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  const app=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
  new vm.Script(app);new vm.Script(fs.readFileSync(path.join(__dirname,'worker.js'),'utf8'));
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  for(const m of app.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.has(m[1]),'Missing '+m[1]);
});
