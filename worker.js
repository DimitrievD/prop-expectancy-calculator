'use strict';
importScripts('lifecycle.js');
const L=self.PropLifecycle;
self.onmessage=({data})=>{
  try{
    const {mode,config:c,pool,windows,batch}=data;
    const cases=[];
    const add=(label,config,p=pool)=>cases.push({label,config,pool:p});
    if(mode==='single')add('Selected scenario',c);
    else if(mode==='methods')for(const method of Object.keys(L.methods)){
      add(L.methods[method]+' · baseline',{...c,method});
      add(L.methods[method]+' · stress',{...c,method,winnerFactor:c.winnerFactor*.8});
    }
    else if(mode==='size')for(const scale of [1,1.25,1.5,2]){
      add(scale+'× current exposure',{...c,evalScale:c.evalScale*scale,fundScale:c.fundScale*scale});
      add(scale+'× · stress',{...c,evalScale:c.evalScale*scale,fundScale:c.fundScale*scale,winnerFactor:c.winnerFactor*.8});
    }
    else if(mode==='accounts')for(const p of L.presets.filter(p=>p.id!=='legacy50')){
      // Apply each preset's own drawdown, fee, and stage rules. Preserve user-controlled
      // global sample, seed, model settings, and stress/expense assumptions.
      const common={paths:c.paths,seed:c.seed,block:c.block,outer:c.outer,method:c.method,stage:'new',requests:c.requests,caps:c.caps,evalHorizon:c.evalHorizon,fundHorizon:c.fundHorizon,winnerFactor:c.winnerFactor,lossFactor:c.lossFactor,extraCost:c.extraCost,goal:c.goal,lag:c.lag,maxPositions:c.maxPositions,renewal:c.renewal,renewEvery:c.renewEvery};
      const cfg=L.preset(p.id,common);
      add(p.name,cfg);
      add(p.name+' · stress',{...cfg,winnerFactor:cfg.winnerFactor*.8});
    }
    else if(mode==='windows'){for(const w of windows)if(w.pool.some(d=>d.positions.length))add(w.label,c,w.pool);}
    else if(mode==='batch'){
      if(c.stage!=='new')throw Error('Choose New challenge before running acquisition cohorts.');
      add('Single purchase lifecycle',c);
    }
    else throw Error('Unknown run mode');
    const results=[];
    for(let i=0;i<cases.length;i++){
      const x=cases[i];self.postMessage({type:'progress',message:'Running '+(i+1)+' of '+cases.length+': '+x.label});
      const r=L.run(x.pool,x.config);
      if(mode==='batch'){
        const counts=[...new Set([1,...(batch.copyConfirmed?[Math.min(2,batch.attempts),batch.cohort]:[])])].sort((a,b)=>a-b);
        r.batch=counts.map(cohort=>({cohort,...L.batch(r.records,{...batch,cohort,paths:c.paths,seed:c.seed,goal:c.goal})}));
      }
      delete r.records;results.push({label:x.label,...r});
    }
    self.postMessage({type:'done',mode,results});
  }catch(e){self.postMessage({type:'error',message:e.message||String(e)})}
};
