'use strict';
(function boot(){
  "use strict";
  const E=window.PropEngine,L=window.PropLifecycle,$=id=>document.getElementById(id);
  const KEY="prop-expectancy-v2-trades",SET="prop-expectancy-v2-settings";
  const n=(v,d=2)=>v==null||!Number.isFinite(v)?"—":v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
  const usd=v=>v==null||!Number.isFinite(v)?"—":(v<0?"−":"")+"$"+n(Math.abs(v));
  const pct=v=>v==null||!Number.isFinite(v)?"—":v===0?"0.00%":v>0&&v<.0001?"<0.01%":n(v*100)+"%";
  const time=v=>v==null?"—":n(v,1)+" slots";
  function el(tag,attrs={},...children){
    const x=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs)){if(k==="class")x.className=v;else x.setAttribute(k,String(v))}
    for(const c of children.flat(Infinity))if(c!=null)x.append(c instanceof Node?c:document.createTextNode(String(c)));
    return x;
  }
  const clear=x=>(x.replaceChildren(),x);
  const status=(id,s)=>{$(id).textContent=s};
  const note=(s,kind="muted")=>el("p",{class:kind},s);
  const h=s=>el("h3",{},s);
  function table(headers,rows){
    const top=el("tr",{},headers.map(v=>el("th",{scope:"col"},v)));
    const body=el("tbody");
    for(const r of rows)body.append(el("tr",{},r.map((v,i)=>el(i?"td":"th",i?{}:{scope:"row"},v))));
    return el("div",{class:"table"},el("table",{},el("thead",{},top),body));
  }
  const card=(label,value,sub="",kind="")=>el("div",{class:"card"},el("small",{},label),el("div",{class:"big "+kind},value),el("small",{},sub));
  const cards=(...xs)=>el("div",{class:"grid"},xs);
  function load(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
  function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
  function exportJSON(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));const a=el("a",{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  let trades=load(KEY,[]),saved=load(SET,{}),cfg={...L.preset("legacy50"),stage:"eval",...(saved.config||{})},selected=saved.profile||"legacy50";
  if(!Array.isArray(trades))trades=[];
  let inputs={},pool=[],windows=[],worker=null,token=0,last=null;
  const controls=[
    ["Model and sample",[
      ["method","Trading method","select",Object.entries(L.methods)],["paths","Paths / scenario",100,100000,100],["seed","Seed",0,4294967295,1],["block","Consecutive-session block",1,30,1],["outer","Outer sample bootstrap","check"],["evalHorizon","Evaluation horizon (slots)",1,520,1],["fundHorizon","Total funded horizon (slots)",1,520,1],["winnerFactor","Winner multiplier",0,5,.05],["lossFactor","Loss multiplier",0,5,.05],["extraCost","Extra cost per position ($)",0,1000,.01]
    ]],
    ["Account purchase and drawdown",[
      ["nominal","Nominal account ($)",1,1000000,1],["fee","Purchase fee ($)",0,10000,.01],["activation","Activation fee ($)",0,10000,.01],["renewal","Renewal / extension fee ($)",0,10000,.01],["renewEvery","Renewal interval (slots)",1,520,1],["evalTarget","Evaluation profit target ($)",1,100000,.01],["evalDD","Evaluation drawdown ($)",1,100000,.01],["fundDD","Funded drawdown ($)",1,100000,.01],["drawdown","Drawdown model","select",[["eod","EOD trailing"],["static","Static"],["intraday","Intraday trailing (closed P&L proxy)"]]],["lock","Lock trailing floor at nominal","check"],["lockAfterPayout","Raise floor to nominal on payout","check"],["evalMin","Minimum active evaluation days",0,520,1],["evalConsistency","Evaluation consistency % (0 = off)",0,100,.1,"pct"],["evalExpiry","Evaluation expiry (0 = none)",0,520,1],["fundExpiry","Funded expiry (0 = none)",0,520,1]
    ]],
    ["Risk policy",[
      ["evalScale","Evaluation exposure multiplier",.01,10,.001],["fundScale","Funded exposure multiplier",.01,10,.001],["maxPositions","Maximum positions per session",1,100,1],["evalDailyLoss","Evaluation daily loss cap ($)",1,100000,.01],["fundDailyLoss","Funded daily loss cap ($)",1,100000,.01],["evalStop","Evaluation stop-new-entry profit ($)",1,100000,.01],["fundStop","Funded stop-new-entry profit ($)",1,100000,.01],["fullLossProxy","Full-stop proxy loss ($)",.01,100000,.01],["breakMinutes","Break after two proxy losses (minutes)",0,180,1],["maxLoss","Evaluation max initial risk ($; audit only)",0,100000,.01],["fundMaxLoss","Funded max initial risk ($; planner only)",0,100000,.01]
    ]],
    ["Payout policy",[
      ["requests","Gross withdrawals, 1–6 (comma-separated)","array"],["caps","Gross caps, 0 = unlimited (comma-separated)","array"],["split","Cash split %",1,100,.1,"pct"],["retain","Retained liquidation buffer ($)",0,100000,.01],["maxFraction","Maximum withdrawal fraction %",1,100,.1,"pct"],["fractionBasis","Withdrawal fraction basis","select",[["balance","Remaining account profit"],["cycle","New payout-cycle profit"]]],["fundMin","Minimum active days per payout",0,520,1],["fundConsistency","Funded consistency % (0 = off)",0,100,.1,"pct"],["greenDays","Qualifying profitable days per payout",0,520,1],["greenMin","Minimum qualifying day profit ($)",0,100000,.01],["firstProfit","Minimum first-cycle net profit ($)",0,100000,.01],["nextProfit","Minimum later-cycle net profit ($)",0,100000,.01],["lag","Processing delay (slots)",0,90,1],["goal","Cash received goal ($)",1,1000000,.01]
    ]],
    ["Existing account state — enter dashboard values",[
      ["startBalance","Balance offset from nominal ($)",-100000,1000000,.01],["startFloor","Liquidation floor offset ($)",-100000,1000000,.01],["startDays","Active days already completed",0,520,1],["startBest","Largest green day in stage/cycle ($)",0,100000,.01],["startCycleProfit","Funded cycle net profit ($)",-100000,1000000,.01],["startGreenDays","Qualifying green days already recorded",0,520,1],["startPaid","Prior payouts already received",0,5,1]
    ]]
  ];
  function settings(){
    inputs={};const root=clear($("fields"));
    for(const [i,[label,defs]] of controls.entries()){
      const d=el("details",i===0||i===3?{open:""}:{}),body=el("div",{class:"controls"});d.append(el("summary",{},label),body);
      for(const [k,name,type,max,step,format] of defs){
        let x;if(type==="select"){x=el("select",{},max.map(([v,l])=>el("option",{value:v},l)));x.value=cfg[k]}
        else if(type==="check"){x=el("input",{type:"checkbox"});x.checked=!!cfg[k]}
        else if(type==="array"){x=el("input",{type:"text"});x.value=(cfg[k]||[]).join(", ")}
        else {x=el("input",{type:"number",min:type,max,step:"any"});const v=cfg[k]??(k==="maxLoss"?150:100);x.value=format==="pct"?v*100:v}
        inputs[k]={x,type,format};body.append(el("label",{class:type==="check"?"check":""},name,x));
        x.addEventListener("change",()=>{cancel();try{cfg=read();persist();history();risk();invalidate()}catch(e){status("simstatus",e.message)}});
      }
      if(i===2)d.append(note("Six-position rule counts completed campaigns including BE. Daily brakes use completed P&L, not floating equity or initial risk. No three-SL/BE or SSS exception."));
      if(i===3)d.append(note("Default: two $1,500 gross withdrawals, 90% split, retain $3,000 above a locked floor on the legacy plan. Fraction basis and later-cycle profit requirements are editable; verify your exact agreement."));
      if(i===4)d.append(note("For a $50K account with $52K balance and $49K floor, enter +2000 and −1000. Do not infer actual account state from CSV alone."));
      root.append(d);
    }
  }
  function read(){
    const c={...cfg,stage:$("stage").value};
    for(const [k,{x,type,format}] of Object.entries(inputs)){
      if(type==="check")c[k]=x.checked;
      else if(type==="select")c[k]=x.value;
      else if(type==="array"){const vals=x.value.split(",").map(s=>s.trim());if(vals.some(s=>!s))throw Error("Enter comma-separated numbers for "+k);c[k]=vals.map(Number)}
      else {if(x.value===""||!x.checkValidity())throw Error("Invalid "+k);c[k]=Number(x.value)/(format==="pct"?100:1)}
    }
    return L.config(c);
  }
  function persist(){save(SET,{profile:selected,config:cfg,account:$("account").value,asof:$("asof").value,fees:$("fees").value,weekday:$("weekday").value,window:$("sample-window").value})}
  function invalidate(){last=null;$("export-results").disabled=true;clear($("results")).append(note("Run a simulation with the selected settings."));clear($("chart"));clear($("comparison"))}
  const key=t=>JSON.stringify([t.provider,t.providerAccount,t.account]);
  function accounts(preferred){
    const m=new Map();for(const t of trades)m.set(key(t),t.account+" · "+t.provider+(t.providerAccount?" · "+t.providerAccount:""));
    const a=clear($("account"));a.append(...[...m].map(([k,v])=>el("option",{value:k},v)));
    if(!m.size)a.append(el("option",{value:""},"No accounts"));else if(m.has(preferred))a.value=preferred;
    const latest=trades.filter(t=>key(t)===a.value).reduce((m,t)=>t.day>m?t.day:m,"");
    $("asof").max=latest;if(latest&&(!$("asof").value||$("asof").value>latest))$("asof").value=latest;
  }
  function plot(root,series,labels,format){
    if(!labels.length)return;const all=series.flatMap(s=>s.values.filter(Number.isFinite));if(!all.length)return;
    const colors=["#70d9bf","#6aaefc","#ffd18a","#ff9b9b","#b3a4ff"],lo=Math.min(0,...all),hi=Math.max(0,...all),span=hi-lo||1;
    const W=860,H=230,X=i=>80+760*(labels.length===1?.5:i/(labels.length-1)),Y=v=>15+175*(hi-v)/span;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.setAttribute("role","img");svg.setAttribute("aria-label",series.map(s=>s.label).join(", ")+"; values in table");
    function shape(tag,attrs,text){const a=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);if(text!=null)a.textContent=text;svg.append(a)}
    for(let i=0;i<=4;i++){const v=lo+span*i/4;shape("line",{x1:80,y1:Y(v),x2:840,y2:Y(v),stroke:"#34465c"});shape("text",{x:72,y:Y(v)+4,"text-anchor":"end",fill:"#9daec5","font-size":11},format(v))}
    series.forEach((s,j)=>{let d="",pen=false;s.values.forEach((v,i)=>{if(!Number.isFinite(v)){pen=false;return}d+=(pen?" L":" M")+X(i)+" "+Y(v);pen=true;shape("circle",{cx:X(i),cy:Y(v),r:2.5,fill:colors[j%colors.length]})});shape("path",{d,fill:"none",stroke:colors[j%colors.length],"stroke-width":2})});
    const every=Math.max(1,Math.ceil(labels.length/8));labels.forEach((v,i)=>{if(i%every===0||i===labels.length-1)shape("text",{x:X(i),y:213,"text-anchor":"middle",fill:"#9daec5","font-size":10},v)});
    root.append(el("div",{class:"row"},series.map((s,j)=>el("small",{},el("span",{style:"color:"+colors[j%colors.length]},"● "),s.label))),svg);
  }
  function history(){
    const m=clear($("metrics")),tr=clear($("trend")),eq=clear($("equity")),audit=clear($("audit"));pool=[];windows=[];
    const subset=trades.filter(t=>key(t)===$("account").value);if(!subset.length){m.append(note("Import your DeepCharts CSV to begin."));return}
    const c=E.campaigns(subset,$("fees").value),w=E.windows(c,$("asof").value||c.at(-1).day,$("weekday").value==="weekday"),all=w.all||[];
    windows=[{key:"all",label:"All history",pool:all},{key:"30",label:"Last 30 calendar days",pool:w["30"]||[]},{key:"7",label:"Last 7 calendar days",pool:w["7"]||[]},{key:"recent6",label:"Latest 6 active sessions",pool:all.filter(d=>d.positions.length).slice(-6)}];
    pool=windows.find(w=>w.key===$("sample-window").value)?.pool||all;
    const a=E.metrics(all);
    m.append(cards(card("Net after costs",usd(a.net),a.rows+" records"),card("Grouped positions",a.positions,a.active+" active days"),card("EV per position",usd(a.expectancy)),card("Win rate",pct(a.winRate),a.winCI?"Wilson interval "+a.winCI.map(pct).join(" – "):""),card("Profit factor",n(a.pf),"Payoff "+n(a.payoff)),card("Max realized drawdown",usd(a.dd))));
    const ws=[...windows,{label:"Prior 7 days",pool:w.prior7||[]},{label:"Prior 30 days",pool:w.prior30||[]}];
    m.append(table(["Window","Positions","Sessions","Net","Win %","Avg win","Avg loss","EV / trade","EV / day","PF","Drawdown"],ws.map(v=>{const x=E.metrics(v.pool);return [v.label,x.positions,x.sessions,usd(x.net),pct(x.winRate),usd(x.avgWin),usd(x.avgLoss),usd(x.expectancy),usd(x.perDay),n(x.pf),usd(x.dd)]})));
    let cumulative=0;const daily=all.map(d=>{let p=0,low=0,high=0;for(const t of d.positions){p+=t.pnl;low=Math.min(low,p);high=Math.max(high,p)}cumulative+=d.pnl;return [d.date,d.positions.length,usd(d.pnl),usd(cumulative),usd(low),usd(high)]});
    eq.append(el("details",{},el("summary",{},"Daily P&L and realized session extremes"),table(["Date","Positions","Daily P&L","Cumulative","Worst closed P&L","Best closed P&L"],daily)));
    if(!pool.some(d=>d.positions.length)){tr.append(note("No positions in selected sample.","warn"));return}
    const replay=Object.keys(L.methods).map(method=>({method,...L.replay(pool,{...cfg,method,evalScale:1,winnerFactor:1,lossFactor:1,extraCost:0})}));
    tr.append(h("Historical rule replay"),note("Unscaled historical P&L. The full plan includes a two-loss break proxy. Selecting rules on the same sample is not out-of-sample validation."),table(["Method","Positions","Win %","Avg win","Avg loss","Payoff","PF","Net","EV / trade","EV / avg realized loss","Trades / day","EV / day","Max DD","±$10 BE"],replay.map(v=>[L.methods[v.method],v.positions,pct(v.winRate),usd(v.avgWin),usd(v.avgLoss),n(v.payoff),n(v.pf),usd(v.net),usd(v.expectancy),n(v.avgLoss>0?v.expectancy/v.avgLoss:null),n(v.frequency),usd(v.perDay),usd(v.dd),v.nearBE])));
    plot(tr,replay.map(v=>({label:L.methods[v.method],values:v.curve.map(x=>x.equity)})),replay[0].curve.map(x=>x.date.slice(5)),usd);
    const flags=E.audit(pool,{...E.defaults,...cfg,maxLoss:cfg.maxLoss??150});
    audit.append(note("Campaigns held at least 15 seconds: "+a.longHold+" / "+a.positions+"; mixed overlapping groups: "+a.mixed+". Not a firm eligibility determination."),flags.length?table(["Date","Positions","P&L","Flags"],flags.map(f=>[f.date,f.positions,usd(f.pnl),f.flags.join("; ")])):note("No closed-position flags in this sample."));
    if(pool.length<30)tr.append(note("Only "+pool.length+" sampled sessions. High pass percentages and zero observed breaches are not reliable estimates of real-world odds.","warn"));
  }
  const runButtons=["run","compare","size-run","accounts-run","windows-run","batch-run"];
  function busy(on){runButtons.forEach(id=>{$(id).disabled=on});$("cancel-run").disabled=!on}
  function cancel(){token++;if(worker){worker.terminate();worker=null;busy(false);status("simstatus","Cancelled.")}}
  function compareTable(rs){
    return table(["Scenario","Eval pass","Eval breach","Eval timeout","Fund breach*","First receipt","Final receipt conditional","All receipts","Any breach","Unresolved","Expiry","Net EV","Cost / funded","Median cycle (all)","Median funded to final receipt (successful)","EV / slot","Loss probability","Buffer P10"],rs.map(r=>[r.label,pct(r.eval.pass),pct(r.eval.breach),pct(r.eval.timeout),pct(r.fund.breach),pct(r.first),pct(r.conditionalPayout[r.config.requests.length-1]),pct(r.both),pct(r.breach),pct(r.unresolved),pct(r.expiry),usd(r.net.mean),usd(r.costPerFunded),time(r.cycleTime.p50),time(r.payoutTimes.at(-1).p50),usd(r.netPerDay),pct(r.lossProbability),usd(r.minBuffer.p10)]))
  }
  function quant(rows){return table(["Metric","Mean","P05","P10","Median","P90","P95"],rows.map(([name,v,f])=>[name,...["mean","p05","p10","p50","p90","p95"].map(k=>f(v[k]))]))}
  function show(mode,rs){
    last={mode,results:rs};$("export-results").disabled=false;const out=clear($("results")),chart=clear($("chart")),comp=clear($("comparison")),r=rs[0],c=r.config;
    out.append(note(n(r.paths,0)+" simulated paths per case; "+r.sessions+" source sessions for first case. Percentages are conditional model frequencies, not calibrated future odds. 0.00% means no observed events or rounding, not impossible.","warn"));
    if(mode==="accounts"){
      const ranked=rs.filter(x=>!x.label.endsWith(" · stress")).sort((a,b)=>b.netPerDay-a.netPerDay);
      out.append(h("New challenge ranking — modeled EV per slot"),note("Presets are planning assumptions, not live offers. Each uses its drawdown-scaled risk, fee and provisional eligibility. Payout requests/caps and global stress/cost settings are shared; verify actual product limits."));
      out.append(table(["Plan","Fee","Target","Eval DD","Target/DD","Exposure eval/fund","Net EV","Stress EV","EV / slot","All receipts","Breach"],ranked.map((x,i)=>{const s=rs.find(v=>v.label===x.label+" · stress");return [(i+1)+". "+x.label,usd(x.config.fee),usd(x.config.evalTarget),usd(x.config.evalDD),n(x.config.evalTarget/x.config.evalDD),n(x.config.evalScale)+"× / "+n(x.config.fundScale)+"×",usd(x.net.mean),usd(s?.net.mean),usd(x.netPerDay),pct(x.both),pct(x.breach)]})));
    }
    if(mode!=="single"&&mode!=="batch"){
      if(mode!=="accounts")out.append(h(mode==="size"?"Exposure sensitivity":mode==="methods"?"Three trading methods":"History-window sensitivity"));
      out.append(note("Stress reduces positive net outcomes by an additional 20%; other settings stay fixed. Size scales net P&L, not exact contracts; daily thresholds stay fixed. * Funded breach is conditional on reaching funding."),compareTable(rs));
      plot(chart,[{label:"All receipts",values:rs.map(x=>100*x.both)},{label:"Any breach",values:rs.map(x=>100*x.breach)},{label:"Unresolved",values:rs.map(x=>100*x.unresolved)}],rs.map((_,i)=>String(i+1)),v=>n(v,0)+"%");
      chart.append(note("Chart index follows scenario row order."));return;
    }
    out.append(cards(card("Evaluation pass",pct(r.eval.pass),r.evalStarted+" started"),card("Eval drawdown breach",pct(r.eval.breach),"Before passing","neg"),card("First remaining payout",pct(r.first),"Unconditional from selected stage"),card("All requested payouts",pct(r.both),"Actual modeled cash receipts","pos"),card("Any drawdown breach",pct(r.breach),"Before final receipt or deadline","neg"),card("Unresolved",pct(r.unresolved),"Horizon reached"),card("Net EV",usd(r.net.mean),"Receipts minus all simulated fees"),card("Net EV per slot",usd(r.netPerDay)),card("Cash milestone",pct(r.goalProbability),usd(c.goal)),card("Net cash loss",pct(r.lossProbability)),card("Cost per funded",usd(r.costPerFunded),"All simulated costs / funded starts"),card("No cash received",pct(r.noCash))));
    out.append(h("Stage outcomes"),table(["Stage","Started","Success","Breach","Timeout","Expiry"],[["Evaluation",r.evalStarted,pct(r.eval.pass),pct(r.eval.breach),pct(r.eval.timeout),pct(r.eval.expiry)],["Funded (conditional)",r.fundStarted,pct(r.fund.complete),pct(r.fund.breach),pct(r.fund.timeout),pct(r.fund.expiry)]]));
    out.append(h("Payout funnel"),table(["Payout","Gross request","Cash after split","Receipt probability (all paths)","Conditional probability","Median funded slots"],c.requests.map((v,i)=>[i+1,usd(v),usd(v*c.split),pct(r.probabilityPayout[i]),pct(r.conditionalPayout[i]),time(r.payoutTimes[i].p50)])),note("First modeled receipt is conditional on funding; later receipts on previous receipts. Previously received payouts are excluded from new cash."));
    out.append(h("Downside / median / upside distributions"),quant([["Net cash",r.net,usd],["Receipts",r.cash,usd],["Fees",r.cost,usd],["Evaluation duration (all)",r.evalTime,time],["Evaluation duration (passed)",r.passTime,time],["Funded duration (all)",r.fundTime,time],["Cycle duration",r.cycleTime,time],["Goal duration (reached)",r.goalTime,time],["Minimum buffer",r.minBuffer,usd],["Eval minimum buffer",r.evalBuffer,usd],["Fund minimum buffer",r.fundBuffer,usd],["Max trading drawdown",r.maxDD,usd]]));
    chart.append(h("Net cash over time"));plot(chart,[{label:"P10",values:r.checkpoints.map(x=>x.p10)},{label:"Median",values:r.checkpoints.map(x=>x.p50)},{label:"P90",values:r.checkpoints.map(x=>x.p90)}],r.checkpoints.map(x=>String(x.day)),usd);
    chart.append(table(["Slot","P10","Median","P90","Mean","Negative cash %"],r.checkpoints.map(x=>[x.day,usd(x.p10),usd(x.p50),usd(x.p90),usd(x.mean),pct(x.lossProbability)])));
    if(r.batch)comp.append(h("Budget and copied cohorts"),note("Each copied cohort shares one entire lifecycle outcome; cohorts run serially. Reserve maximum modeled cost before purchasing; no reinvestment. Nonpass streak includes timeouts."),table(["Copies","Mean purchases","Mean passes","Mean first receipts","Mean 2+ receipts","Net EV","Net P10","Net P90","No cash %","Loss %","Goal %","Budget stopped","Median duration","P90 nonpass streak"],r.batch.map(x=>[x.cohort,n(x.attempts.mean,1),n(x.passes.mean,1),n(x.first.mean,1),n(x.both.mean,1),usd(x.net.mean),usd(x.net.p10),usd(x.net.p90),pct(x.noCash),pct(x.loss),pct(x.goal),pct(x.budgetStopped),time(x.days.p50),n(x.streak.p90,0)])),note("Per-account reserve "+usd(r.batch[0].reserve)+". Future cohort outcomes may not be independent."));
  }
  function run(mode){
    cancel();try{
      cfg=read();persist();history();if(!pool.some(d=>d.positions.length))throw Error("Import a CSV and select a nonempty sample.");
      const batch={attempts:Number($("attempts").value),cohort:Number($("cohort").value),budget:Number($("budget").value),copyConfirmed:$("copy-confirm").checked};
      if(mode==="batch"&&(!$("copy-confirm").checked&&batch.cohort>1))throw Error("Confirm own-account copying permission first.");
      if(mode==="batch"&&(!Number.isInteger(batch.cohort)||batch.cohort<1||batch.cohort>10||!Number.isInteger(batch.attempts)||batch.attempts<1||batch.attempts>500||batch.cohort>batch.attempts||!Number.isFinite(batch.budget)||batch.budget<0))throw Error("Invalid batch settings");
      const id=++token;worker=new Worker("worker.js");busy(true);status("simstatus","Preparing simulation…");
      worker.onmessage=e=>{if(id!==token)return;const m=e.data;if(m.type==="progress"){status("simstatus",m.message);return}worker.terminate();worker=null;busy(false);if(m.type==="error")status("simstatus","Simulation error: "+m.message);else{show(m.mode,m.results);status("simstatus","Completed "+m.results.length+" scenarios.")}};
      worker.onerror=e=>{if(id!==token)return;cancel();status("simstatus","Worker failed: "+(e.message||"Use a local HTTP server"))};worker.postMessage({mode,config:cfg,pool,windows,batch});
    }catch(e){busy(false);status("simstatus",e.message)}
  }
  const p=clear($("profile"));p.append(...L.presets.map(x=>el("option",{value:x.id},x.name)),el("option",{value:"custom"},"Custom scenario"));p.value=selected;$("stage").value=cfg.stage;
  $("fees").value=saved.fees||"net";$("weekday").value=saved.weekday||"active";$("sample-window").value=saved.window||"all";$("asof").value=saved.asof||"";accounts(saved.account);settings();
  p.addEventListener("change",()=>{cancel();selected=p.value;if(selected!=="custom"){cfg={...L.preset(selected),stage:selected==="legacy50"?"eval":"new",paths:cfg.paths,seed:cfg.seed,evalHorizon:cfg.evalHorizon,fundHorizon:cfg.fundHorizon};$("stage").value=cfg.stage;settings()}persist();history();risk();invalidate()});
  $("stage").addEventListener("change",()=>{cancel();cfg.stage=$("stage").value;cfg.startBalance=0;cfg.startFloor=-(cfg.stage==="funded"?cfg.fundDD:cfg.evalDD);cfg.startDays=0;cfg.startBest=0;cfg.startCycleProfit=0;cfg.startGreenDays=0;cfg.startPaid=0;settings();persist();invalidate()});
  for(const id of ["account","asof","fees","weekday","sample-window"])$(id).addEventListener("change",()=>{cancel();if(id==="account"){$("asof").value="";accounts($("account").value)}persist();history();invalidate()});
  $("file").addEventListener("change",async()=>{cancel();const report=[];for(const f of $("file").files){try{const r=E.importCSV(await f.text(),trades);trades=r.trades;report.push(f.name+": "+r.added+" new, "+r.duplicates+" duplicates, "+r.conflicts+" conflicts, "+r.rejected+" rejected",...r.errors)}catch(e){report.push(f.name+": "+e.message)}}const ok=save(KEY,trades);$("asof").value="";accounts($("account").value);persist();history();invalidate();status("status",report.join("\n")+(ok?"\nSaved locally.":"\nStorage unavailable/full. Export backup."));$("file").value=""});
  $("backup").addEventListener("click",()=>exportJSON("prop-expectancy-backup.json",{version:2,trades,settings:{profile:selected,config:cfg}}));
  $("restore").addEventListener("change",async()=>{const f=$("restore").files[0];if(!f)return;try{const b=JSON.parse(await f.text());if(b.version!==2||!Array.isArray(b.trades)||!b.trades.every(t=>t&&typeof t.key==="string"&&typeof t.contract==="string"&&typeof t.day==="string"&&Number.isFinite(t.net)&&Number.isFinite(t.entry)&&Number.isFinite(t.exit)&&Number.isFinite(t.commission)))throw Error("Invalid backup");if(confirm("Replace local trading history with backup?")){cancel();trades=b.trades;save(KEY,trades);$("asof").value="";accounts("");history();invalidate();status("status","Restored "+trades.length+" records.")}}catch(e){status("status",e.message)}finally{$("restore").value=""}});
  $("clear").addEventListener("click",()=>{if(confirm("Clear local history? Export backup first if needed.")){cancel();trades=[];save(KEY,trades);$("asof").value="";accounts("");history();invalidate();status("status","Local history cleared.")}});
  [["run","single"],["compare","methods"],["size-run","size"],["accounts-run","accounts"],["windows-run","windows"],["batch-run","batch"]].forEach(([id,mode])=>$(id).addEventListener("click",()=>run(mode)));
  $("cancel-run").addEventListener("click",cancel);$("export-results").addEventListener("click",()=>{if(last)exportJSON("prop-expectancy-results.json",last)});
  busy(false);invalidate();
  function numericFields(root,defs,fn){const nodes={};for(const [key,label,value] of defs){const x=el("input",{type:"number",step:"any",value});nodes[key]=x;root.append(el("label",{},label,x));x.addEventListener("input",fn)}return nodes}
  const manualInputs=numericFields($("manual-fields"),[["pe","Evaluation pass %",75],["p1","First receipt if funded %",60],["p2","Second receipt after first %",70],["fee","Purchase fee ($)",135],["activation","Activation fee ($)",39],["first","First gross withdrawal ($)",1500],["second","Second gross withdrawal ($)",1500],["split","Profit split %",90],["evalDays","Mean eval duration",25],["fundDays","Mean first funded stage duration",30],["secondDays","Mean second stage duration",15]],manual);
  function values(nodes){return Object.fromEntries(Object.entries(nodes).map(([k,x])=>[k,x.value.trim()===""?NaN:Number(x.value)]))}
  function manual(){const out=clear($("manual-output"));try{const v=values(manualInputs);for(const k of ["pe","p1","p2","split"])v[k]/=100;const r=L.manual(v);out.append(cards(card("First payout probability",pct(r.pFirst)),card("Both payouts",pct(r.pBoth),"Pass × first × second"),card("Net EV per purchase",usd(r.ev),"Illustrative, not measured"),card("Cost per funded",usd(r.costPerFunded)),card("Expected receipts",usd(r.expectedRevenue)),card("Expected fees",usd(r.cost)),card("Cycle duration",time(r.days)),card("EV / slot",usd(r.evPerDay))),note("First-only break-even combined probability: "+pct(r.breakEvenFirstOnly)+". Excludes renewals and later payouts."))}catch(e){out.append(note(e.message,"warn"))}}
  $("manual-from-run").addEventListener("click",()=>{const r=last?.results[0];if(!r||r.config.stage!=="new"||r.config.requests.length<2){status("simstatus","Run a new challenge with at least two payouts first.");return}const v={pe:100*(r.eval.pass??0),p1:100*(r.conditionalPayout[0]??0),p2:100*(r.conditionalPayout[1]??0),fee:r.config.fee,activation:r.config.activation,first:r.config.requests[0],second:r.config.requests[1],split:100*r.config.split};for(const [k,x] of Object.entries(v))manualInputs[k].value=x;manual();status("simstatus","Copied modeled probabilities and fees; manual duration inputs remain illustrative.")});
  const riskInputs=numericFields($("risk-fields"),[["pnl","Current session net P&L ($)",-150],["positions","Completed positions",2],["risk","Planned risk including costs ($)",90],["buffer","Live liquidation buffer ($)",3000],["margin","Additional safety reserve ($)",10],["points","MNQ stop distance (points)",20],["qty","MNQ contracts",2]],risk);
  function risk(){const out=clear($("risk-output")),v=values(riskInputs);if(Object.values(v).some(x=>!Number.isFinite(x))||["positions","risk","buffer","margin","points","qty"].some(k=>v[k]<0)||!Number.isInteger(v.positions)||!Number.isInteger(v.qty)||v.qty<1){out.append(note("Enter valid risk inputs.","warn"));return}const ev=$("risk-stage").value==="eval",limit=ev?cfg.evalDailyLoss:cfg.fundDailyLoss,stop=ev?cfg.evalStop:cfg.fundStop,max=ev?(cfg.maxLoss??150):(cfg.fundMaxLoss??100),available=Math.max(0,Math.min(limit+v.pnl,v.buffer)-v.margin),mnq=v.points*2*v.qty,ok=v.pnl<stop&&v.pnl>-limit&&v.positions<cfg.maxPositions&&v.risk<=max&&v.risk<available&&v.risk>=mnq;out.append(cards(card("Remaining usable risk",usd(available)),card("P&L at planned SL",usd(v.pnl-v.risk)),card("MNQ gross stop risk",usd(mnq),"Add costs"),card("Risk / nominal",pct(v.risk/cfg.nominal),"Risk / live buffer: "+pct(v.buffer?v.risk/v.buffer:null)+" · Initial DD: "+pct(v.risk/(ev?cfg.evalDD:cfg.fundDD)))),note(ok?"Within numerical limits only; all other setup and firm rules must qualify.":"No additional position under entered limits.","warn"))}
  $("risk-stage").addEventListener("change",risk);manual();risk();
  history();if(trades.length)status("status","Loaded "+trades.length+" local records.");
})();
