'use strict';
// Pure lifecycle model. No brokerage integration or personal data.
const makeLifecycle = function makeLifecycle(){
  const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const quantile=(a,p)=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),i=(b.length-1)*p,j=Math.floor(i);return b[j]+(b[Math.min(j+1,b.length-1)]-b[j])*(i-j)};
  const stats=a=>({mean:mean(a),p05:quantile(a,.05),p10:quantile(a,.1),p50:quantile(a,.5),p90:quantile(a,.9),p95:quantile(a,.95)});
  const rate=(a,b)=>b?a/b:null;
  const rng=seed=>{let x=seed>>>0;return()=>{x=(x+0x6D2B79F5)>>>0;let t=x;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}};
  const methods={actual:"Original trading",six:"Six-position maximum",plan:"Full risk plan"};
  const defaults={nominal:50000,fee:135,activation:0,renewal:0,renewEvery:30,evalTarget:3000,evalDD:3000,fundDD:3000,evalMin:0,evalConsistency:0,fundMin:10,fundConsistency:.30,greenDays:0,greenMin:0,firstProfit:0,nextProfit:0,requests:[1500,1500],caps:[1500,1500,2000,2000,2500,2500],split:.9,retain:3000,maxFraction:.5,fractionBasis:"balance",lag:3,drawdown:"eod",lock:true,lockAfterPayout:true,evalHorizon:120,fundHorizon:120,evalExpiry:0,fundExpiry:0,evalScale:1,fundScale:2/3,winnerFactor:1,lossFactor:1,extraCost:0,maxPositions:6,evalDailyLoss:300,fundDailyLoss:250,evalStop:300,fundStop:200,fullLossProxy:40,breakMinutes:15,method:"plan",stage:"new",startBalance:0,startFloor:-3000,startBest:0,startDays:0,startCycleProfit:0,startGreenDays:0,startPaid:0,paths:5000,seed:42,block:1,outer:false,goal:1500};
  const presets=[
    {id:"legacy50",name:"Legacy 50K Core (existing terms)",nominal:50000,fee:0,activation:130,evalTarget:3000,evalDD:3000,fundDD:3000,retain:3000,evalScale:1,fundScale:2/3,evalDailyLoss:300,fundDailyLoss:250,evalStop:300,fundStop:200},
    {id:"core50",name:"New 50K Core",nominal:50000,fee:135,activation:0,evalTarget:3000,evalDD:2000,fundDD:2000,retain:2000,evalScale:2/3,fundScale:4/9,evalDailyLoss:200,fundDailyLoss:500/3,evalStop:200,fundStop:400/3},
    {id:"core100",name:"New 100K Core",nominal:100000,fee:225,activation:0,evalTarget:6000,evalDD:3000,fundDD:3000,retain:3000},
    {id:"rapid25",name:"Rapid 25K (illustrative)",nominal:25000,fee:79,activation:0,evalTarget:1500,evalDD:1000,fundDD:1000,retain:1000,split:.8,fundMin:1,fundConsistency:0,evalScale:1/3,fundScale:2/9,evalDailyLoss:100,fundDailyLoss:250/3,evalStop:100,fundStop:200/3},
    {id:"rapid50",name:"Rapid 50K (illustrative)",nominal:50000,fee:135,activation:0,evalTarget:3000,evalDD:2000,fundDD:2000,retain:2000,split:.8,fundMin:1,fundConsistency:0,evalScale:2/3,fundScale:4/9,evalDailyLoss:200,fundDailyLoss:500/3,evalStop:200,fundStop:400/3},
    {id:"rapid100",name:"Rapid 100K (illustrative)",nominal:100000,fee:225,activation:0,evalTarget:6000,evalDD:3000,fundDD:3000,retain:3000,split:.8,fundMin:1,fundConsistency:0},
    {id:"flex25",name:"Flex 25K (illustrative)",nominal:25000,fee:95,activation:0,evalTarget:1500,evalDD:1000,fundDD:1000,retain:1000,greenDays:5,greenMin:150,fundMin:5,fundConsistency:0,evalScale:1/3,fundScale:2/9,evalDailyLoss:100,fundDailyLoss:250/3,evalStop:100,fundStop:200/3},
    {id:"flex50",name:"Flex 50K (illustrative)",nominal:50000,fee:139,activation:0,evalTarget:3000,evalDD:2000,fundDD:2000,retain:2000,greenDays:5,greenMin:250,fundMin:5,fundConsistency:0,evalScale:2/3,fundScale:4/9,evalDailyLoss:200,fundDailyLoss:500/3,evalStop:200,fundStop:400/3},
    {id:"flex100",name:"Flex 100K (illustrative)",nominal:100000,fee:225,activation:0,evalTarget:6000,evalDD:3000,fundDD:3000,retain:3000,greenDays:5,greenMin:500,fundMin:5,fundConsistency:0}
  ];
  function config(input={}){const c={...defaults,...input};c.requests=[...c.requests];c.caps=[...c.caps];for(const [k,v] of Object.entries(defaults))if(typeof v==="number"&&!Number.isFinite(c[k]))throw Error("Invalid "+k);
    for(const k of ["paths","seed","block","evalHorizon","fundHorizon","evalExpiry","fundExpiry","evalMin","fundMin","greenDays","lag","renewEvery","maxPositions","startDays","startGreenDays","startPaid"])if(!Number.isInteger(c[k])||c[k]<0)throw Error("Invalid integer: "+k);
    for(const k of ["nominal","evalTarget","evalDD","fundDD","evalScale","fundScale","evalDailyLoss","fundDailyLoss","evalStop","fundStop","fullLossProxy","renewEvery","goal"])if(c[k]<=0)throw Error(k+" must be positive");
    for(const k of ["fee","activation","renewal","greenMin","retain","firstProfit","nextProfit","extraCost","winnerFactor","lossFactor","startBest","breakMinutes"])if(c[k]<0)throw Error(k+" must be nonnegative");
    for(const k of ["split","evalConsistency","fundConsistency","maxFraction"])if(c[k]<0||c[k]>1)throw Error(k+" must be 0–1");
    if(c.split===0||c.maxFraction===0||c.paths<100||c.paths>100000||c.block<1||c.block>30||c.maxPositions<1||c.maxPositions>100||c.evalHorizon<1||c.evalHorizon>520||c.fundHorizon<1||c.fundHorizon>520||c.lag>90||c.requests.length<1||c.requests.length>6||c.requests.some(x=>!Number.isFinite(x)||x<=0)||!c.caps.length||c.caps.some(x=>!Number.isFinite(x)||x<0)||!Object.hasOwn(methods,c.method)||!["new","eval","funded"].includes(c.stage)||!["static","eod","intraday"].includes(c.drawdown)||!["balance","cycle"].includes(c.fractionBasis)||c.startPaid>100)throw Error("Settings outside supported ranges");
    if(c.stage!=="new"&&c.startFloor>=c.startBalance)throw Error("Starting floor must be below starting balance");
    if(c.stage==="funded"&&c.startPaid>=c.requests.length)throw Error("Payouts already received must be fewer than modeled total");
    return c;
  }
  function preset(id,overrides={}){const p=presets.find(x=>x.id===id);if(!p)throw Error("Unknown preset");return config({...p,startFloor:-p.evalDD,...overrides})}
  function validatePool(pool){if(!Array.isArray(pool)||!pool.length||!pool.some(d=>Array.isArray(d.positions)&&d.positions.length))throw Error("Import trading sessions first");for(const d of pool)if(!Array.isArray(d.positions)||d.positions.some(t=>!Number.isFinite(t.pnl)))throw Error("Invalid session outcome");}
  function adjusted(p,c,ev){return p*(ev?c.evalScale:c.fundScale)*(p>0?c.winnerFactor:c.lossFactor)-c.extraCost;}
  function session(day,c,ev=true){let pnl=0,n=0,losses=0,prev=null,values=[],kept=[];const limit=ev?c.evalDailyLoss:c.fundDailyLoss,stop=ev?c.evalStop:c.fundStop;
    for(const t of day.positions){if(c.method!=="actual"&&n>=c.maxPositions)break;if(c.method==="plan"&&(pnl>=stop||pnl<=-limit))break;
      if(c.method==="plan"&&losses>=2&&prev!==null&&Number.isFinite(t.entry)&&t.entry-prev<c.breakMinutes*60000)continue;
      const p=adjusted(t.pnl,c,ev);pnl+=p;n++;values.push(p);kept.push(t);prev=Number.isFinite(t.exit)?t.exit:null;losses=p<=-c.fullLossProxy?losses+1:0;
    }return {pnl,n,values,kept};
  }
  function replay(pool,input={}){const c=config(input);validatePool(pool);const ds=pool.map(d=>session(d,c,true)),a=ds.flatMap(d=>d.values),w=a.filter(x=>x>0),l=a.filter(x=>x<0),net=sum(a);let equity=0,peak=0,dd=0;const curve=ds.map((d,i)=>{for(const p of d.values){equity+=p;peak=Math.max(peak,equity);dd=Math.max(dd,peak-equity)}return {date:pool[i].date,equity,pnl:d.pnl,positions:d.n}});
    return {positions:a.length,sessions:pool.length,active:ds.filter(d=>d.n).length,net,winRate:rate(w.length,a.length),avgWin:mean(w),avgLoss:l.length?-mean(l):null,expectancy:mean(a),perDay:net/pool.length,frequency:a.length/pool.length,pf:l.length?sum(w)/-sum(l):null,payoff:w.length&&l.length?mean(w)/-mean(l):null,dd,nearBE:a.filter(x=>Math.abs(x)<=10).length,curve};
  }
  const consistent=(best,profit,ratio)=>!ratio||(profit>0&&best<=ratio*profit+1e-8);
  function initial(c,ev,existing){const dd=ev?c.evalDD:c.fundDD,b=existing?c.startBalance:0,f=existing?c.startFloor:-dd;return {balance:b,floor:f,high:Math.max(0,b,f+dd),best:existing?c.startBest:0,profit:existing?c.startCycleProfit:0,active:existing?c.startDays:0,green:existing?c.startGreenDays:0,age:0,positions:0,minBuffer:b-f,maxDD:0,peak:b,paid:ev?0:existing?c.startPaid:0,daysSincePayout:0}}
  function updateFloor(a,c,ev){if(c.drawdown==="static")return;const dd=ev?c.evalDD:c.fundDD;a.high=Math.max(a.high,a.balance);const candidate=a.high-dd;a.floor=Math.max(a.floor,c.lock?Math.min(0,candidate):candidate);}
  function play(a,d,c,ev){let pnl=0;for(const p of d.values){a.balance+=p;pnl+=p;a.positions++;a.peak=Math.max(a.peak,a.balance);a.maxDD=Math.max(a.maxDD,a.peak-a.balance);a.minBuffer=Math.min(a.minBuffer,a.balance-a.floor);if(a.balance<=a.floor+1e-8)return true;if(c.drawdown==="intraday"){updateFloor(a,c,ev);a.minBuffer=Math.min(a.minBuffer,a.balance-a.floor);if(a.balance<=a.floor+1e-8)return true;}}
    if(d.n){a.active++;if(pnl>=c.greenMin&&pnl>0)a.green++}a.profit+=pnl;a.best=Math.max(a.best,pnl);if(c.drawdown==="eod")updateFloor(a,c,ev);a.minBuffer=Math.min(a.minBuffer,a.balance-a.floor);return a.balance<=a.floor+1e-8;
  }
  function payoutAllowed(a,c){const index=a.paid,request=c.requests[index],cap=c.caps[Math.min(index,c.caps.length-1)]||Infinity,floor=c.lockAfterPayout?Math.max(0,a.floor):a.floor;
    const profit=a.profit,base=c.fractionBasis==="cycle"?profit:a.balance;const allowed=Math.max(0,Math.min(cap,base*c.maxFraction,a.balance-floor-c.retain,a.balance));
    const minProfit=index===0?c.firstProfit:c.nextProfit;
    return {request,allowed,floor,eligible:request!==undefined&&a.active>=c.fundMin&&a.green>=c.greenDays&&profit>=minProfit&&consistent(a.best,profit,c.fundConsistency)&&allowed+1e-8>=request};
  }
  function run(pool,input={}){const c=config(input);validatePool(pool);
    const evalDays=pool.map(d=>session(d,c,true)),fundDays=pool.map(d=>session(d,c,false)),random=rng(c.seed),count=c.paths,evalOut={pass:0,breach:0,timeout:0,expiry:0,skip:0},fundOut={complete:0,breach:0,timeout:0,expiry:0,notStarted:0},reached=Array(c.requests.length).fill(0),payoutTimes=c.requests.map(()=>[]),evalTime=[],passTime=[],fundTime=[],cycleTime=[],net=[],gross=[],costs=[],minBuffers=[],maxDD=[],evalBuffers=[],fundBuffers=[],goalTimes=[],records=[],checkpoints=[7,21,30,60,90,120,180,240,360,520,1040].filter(x=>x<=c.evalHorizon+c.fundHorizon),curves=checkpoints.map(()=>[]);let activationCount=0,fundStarted=0,evalStarted=0,anyBreach=0;
    for(let i=0;i<count;i++){
      const indices=c.outer?Array.from({length:pool.length},()=>Math.floor(random()*pool.length)):null;let index=0,left=0;
      const sample=ev=>{if(!left){index=Math.floor(random()*pool.length);left=c.block}const j=indices?indices[index]:index;index=(index+1)%pool.length;left--;return (ev?evalDays:fundDays)[j]};
      let elapsed=0,received=0,spent=c.stage==="new"?c.fee:0,events=spent?[[0,-spent]]:[],evalStatus="skip",fundStatus="notStarted",startIndex=c.stage==="funded"?c.startPaid:0,paidCount=startIndex,goalDay=null,mins=[],dds=[];
      const fee=(amount)=>{if(amount){spent+=amount;events.push([elapsed,-amount])}};
      let canFund=c.stage==="funded";
      if(!canFund){evalStarted++;let a=initial(c,true,c.stage==="eval"),status="timeout";left=0;
        for(let d=1;d<=c.evalHorizon;d++){elapsed++;a.age++;if(c.renewal&&d>1&&(d-1)%c.renewEvery===0)fee(c.renewal);if(play(a,sample(true),c,true)){status="breach";break}if(a.balance>=c.evalTarget&&a.active>=c.evalMin&&consistent(a.best,a.balance,c.evalConsistency)){status="pass";break}if(c.evalExpiry&&a.age>=c.evalExpiry){status="expiry";break}}
        evalStatus=status;evalTime.push(a.age);evalBuffers.push(a.minBuffer);mins.push(a.minBuffer);dds.push(a.maxDD);if(status==="pass"){passTime.push(a.age);canFund=true;activationCount++;fee(c.activation)}
      }
      evalOut[evalStatus]++;
      if(canFund){fundStarted++;let a=initial(c,false,c.stage==="funded"),status="timeout",fundStart=elapsed,stageAge=0;left=0;
        for(let d=1;d<=c.fundHorizon;d++){elapsed++;stageAge++;a.age++;if(play(a,sample(false),c,false)){status="breach";break}const allowed=payoutAllowed(a,c);
          if(allowed.eligible){a.balance-=allowed.request;a.floor=allowed.floor;a.minBuffer=Math.min(a.minBuffer,a.balance-a.floor);a.peak=a.balance; // exclude cash withdrawals from trading drawdown
            // Freeze trading during processing. No receipt is counted beyond the stage deadline.
            const delay=c.lag;if(stageAge+delay>c.fundHorizon||(c.fundExpiry&&stageAge+delay>c.fundExpiry)){const available=Math.min(c.fundHorizon-stageAge,c.fundExpiry?c.fundExpiry-stageAge:Infinity);elapsed+=Math.max(0,available);status=c.fundExpiry&&stageAge+available>=c.fundExpiry?"expiry":"timeout";break;}
            elapsed+=delay;stageAge+=delay;d+=delay;a.age+=delay;const cash=allowed.request*c.split;received+=cash;events.push([elapsed,cash]);reached[a.paid]++;payoutTimes[a.paid].push(elapsed-fundStart);a.paid++;paidCount=a.paid;if(goalDay===null&&received>=c.goal)goalDay=elapsed;
            a.active=0;a.green=0;a.profit=0;a.best=0;if(a.paid>=c.requests.length){status="complete";break}
          }
          if(c.fundExpiry&&stageAge>=c.fundExpiry){status="expiry";break}
        }
        fundStatus=status;fundTime.push(elapsed-fundStart);fundBuffers.push(a.minBuffer);mins.push(a.minBuffer);dds.push(a.maxDD);
      }
      fundOut[fundStatus]++;if(evalStatus==="breach"||fundStatus==="breach")anyBreach++;if(goalDay!==null)goalTimes.push(goalDay);cycleTime.push(elapsed);net.push(received-spent);gross.push(received);costs.push(spent);minBuffers.push(Math.min(...mins));maxDD.push(Math.max(...dds));records.push({net:received-spent,cash:received,cost:spent,days:elapsed,eval:evalStatus,fund:fundStatus,paid:paidCount-startIndex});
      checkpoints.forEach((day,j)=>curves[j].push(sum(events.filter(e=>e[0]<=day).map(e=>e[1]))));
    }
    const frequencies=(o,n)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,rate(v,n)]));
    const probabilityPayout=reached.map((x,j)=>c.stage==="funded"&&j<c.startPaid?null:x/count);
    const conditionalPayout=reached.map((x,j)=>c.stage==="funded"&&j<c.startPaid?null:rate(x,j===0||c.stage==="funded"&&j===c.startPaid?fundStarted:reached[j-1]));
    const firstIndex=c.stage==="funded"?c.startPaid:0,firstProb=probabilityPayout[firstIndex];
    return {config:c,paths:count,sessions:pool.length,evalStarted,fundStarted,eval:frequencies(evalOut,evalStarted),evalCounts:evalOut,fund:frequencies(Object.fromEntries(Object.entries(fundOut).filter(([k])=>k!=="notStarted")),fundStarted),fundCounts:fundOut,probabilityPayout,conditionalPayout,payoutTimes:payoutTimes.map(stats),both:probabilityPayout[c.requests.length-1],first:firstProb,breach:anyBreach/count,unresolved:(evalOut.timeout+fundOut.timeout)/count,expiry:(evalOut.expiry+fundOut.expiry)/count,evalTime:stats(evalTime),passTime:stats(passTime),fundTime:stats(fundTime),cycleTime:stats(cycleTime),cash:stats(gross),cost:stats(costs),net:stats(net),lossProbability:net.filter(v=>v<0).length/count,noCash:gross.filter(v=>v===0).length/count,costPerFunded:fundStarted?sum(costs)/fundStarted:null,acquisitionPerFunded:fundStarted?((c.stage==="new"?c.fee*count:0)+c.activation*activationCount)/fundStarted:null,netPerDay:mean(net)/mean(cycleTime),goalProbability:goalTimes.length/count,goalTime:stats(goalTimes),minBuffer:stats(minBuffers),maxDD:stats(maxDD),evalBuffer:stats(evalBuffers),fundBuffer:stats(fundBuffers),checkpoints:checkpoints.map((day,j)=>({day,...stats(curves[j]),lossProbability:curves[j].filter(v=>v<0).length/count})),records};
  }
  function manual({pe,p1,p2,fee,activation,first=1500,second=1500,split=.9,evalDays=25,fundDays=30,secondDays=15}){for(const p of [pe,p1,p2,split])if(!Number.isFinite(p)||p<0||p>1)throw Error("Probabilities must be 0–1");for(const n of [fee,activation,first,second,evalDays,fundDays,secondDays])if(!Number.isFinite(n)||n<0)throw Error("Invalid valuation input");const pFirst=pe*p1,pBoth=pFirst*p2,expectedRevenue=split*(pFirst*first+pBoth*second),cost=fee+pe*activation,days=evalDays+pe*fundDays+pFirst*secondDays;return {pFirst,pBoth,expectedRevenue,cost,ev:expectedRevenue-cost,costPerFunded:pe?fee/pe+activation:null,days,evPerDay:days?(expectedRevenue-cost)/days:null,breakEvenFirstOnly:first*split?cost/(first*split):null}}
  function batch(records,{attempts=10,cohort=1,budget=1000,paths=5000,seed=42,goal=1500,reserve=null}={}){if(!records.length||!Number.isInteger(attempts)||attempts<1||attempts>500||!Number.isInteger(cohort)||cohort<1||cohort>attempts||!Number.isFinite(budget)||budget<0||!Number.isInteger(paths)||paths<100||paths>100000||!Number.isFinite(goal)||goal<=0)throw Error("Invalid batch assumptions");const maxCost=records.reduce((m,r)=>Math.max(m,r.cost),0);reserve=reserve===null?maxCost:reserve;if(!Number.isFinite(reserve)||reserve<maxCost)throw Error("Reserve must cover maximum simulated cost per purchase");const random=rng(seed),cash=[],profit=[],spend=[],passes=[],first=[],both=[],days=[],streaks=[],used=[];let goals=0,blocked=0;for(let i=0;i<paths;i++){let rec=0,cost=0,time=0,n=0,p=0,f=0,b=0,streak=0,worst=0;while(n<attempts){let u=Math.min(cohort,attempts-n);if(cost+reserve*u>budget+1e-8){blocked++;break}const r=records[Math.floor(random()*records.length)];n+=u;cost+=r.cost*u;rec+=r.cash*u;time+=r.days;p+=(r.eval==="pass"?u:0);f+=(r.paid>=1?u:0);b+=(r.paid>=2?u:0);streak=r.eval==="pass"?0:streak+u;worst=Math.max(worst,streak)}cash.push(rec);profit.push(rec-cost);spend.push(cost);passes.push(p);first.push(f);both.push(b);days.push(time);streaks.push(worst);used.push(n);if(rec>=goal)goals++}return {cash:stats(cash),net:stats(profit),spend:stats(spend),passes:stats(passes),first:stats(first),both:stats(both),days:stats(days),streak:stats(streaks),attempts:stats(used),loss:profit.filter(x=>x<0).length/paths,noCash:cash.filter(x=>x===0).length/paths,goal:goals/paths,budgetStopped:blocked/paths,reserve}}
  return {defaults,presets,methods,config,preset,session,replay,run,manual,batch,stats,rng,payoutAllowed};
};
const PropLifecycle=makeLifecycle();
if(typeof module!=='undefined'&&module.exports)module.exports=PropLifecycle;
if(typeof self!=='undefined')self.PropLifecycle=PropLifecycle;
