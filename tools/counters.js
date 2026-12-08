// Builds the rivals' counter table (CTAB in index.html) with the battle simulator.
// For each arena size it fights every rival weapon + order set against every player weapon + order style,
// using Mk I parts on the toughest chassis and armor the budget allows, and stores the rival win rate.
// Usage:  node tools/counters.js          (about 5 minutes on 4 cores; rewrites CTAB in index.html)
// Re-run it after balance changes so rivals keep picking counters that really work.
const path=require('path'),fs=require('fs'),os=require('os'),{fork}=require('child_process');
const STOPS={S:4,M:8,L:13},FIGHTS=8;
const RO={charge:[[['always','charge']],[['always','nearest']]],pin:[[['foewall','pin'],['always','charge']],[['foe30','weakest'],['always','weakest']]],
  surround:[[['walled','center'],['always','surround']],[['always','focus']]],auto:[[['always','auto']],[['foe30','weakest'],['always','nearest']]],
  kite:[[['close','retreat'],['walled','retreat'],['always','kite']],[['foe30','weakest'],['always','focus']]]};
const PO={surround:[[['walled','center'],['always','surround']],[['always','focus']]],charge:[[['always','charge']],[['always','nearest']]],
  kite:[[['close','retreat'],['always','kite']],[['always','nearest']]],hold:[[['always','hold']],[['always','nearest']]],auto:[[['always','auto']],[['always','nearest']]]};
const R=a=>a.map(([i,d])=>({i,d}));
function setup(BB,size){const {TOURN,CH,AR,WP,UNLOCK,val,wt}=BB,s=STOPS[size],T=TOURN[s-1],max={S:3,M:4,L:5}[size];
  const build=(w,budget)=>{let best=null;for(const c of CH)for(const a of AR){if((UNLOCK[c.id]||1)>s+1||(UNLOCK[a.id]||1)>s+1)continue;const b={c:c.id,a:a.id,w};if(wt(b)>c.cap||val(b)>budget)continue;const sc=c.hp+a.hp*(1+a.red)+c.sp*15;if(!best||sc>best.sc)best={sc,b}}return best&&best.b};
  const tm=(n,b,o)=>Array.from({length:n},(_,i)=>({name:'B'+i,...b,up:null,move:R(o[0]),aim:R(o[1])}));
  const ws=WP.filter(w=>w.id!=='none'&&!w.sup&&(UNLOCK[w.id]||1)<=s+1),ply=[],riv=[];
  for(const w of ws){const pb=build(w.id,T.cap/max),rb=build(w.id,T.cap*.9/T.riv);
    if(pb)for(const k of(w.rg?['surround','charge','kite','hold','auto']:['surround','charge']))ply.push([w.id+'/'+k,tm(max,pb,PO[k])]);
    if(rb)for(const k of(w.rg?['auto','kite','surround','pin']:['charge','pin','surround']))riv.push([w.id+'/'+k,tm(T.riv,rb,RO[k])])}
  return{T,s,ply,riv}}
if(process.env.CT_WORKER){ // worker: one slice of one arena size
  const BB=require('./sim.js'),[size,i,n]=process.env.CT_WORKER.split(':'),{T,s,ply,riv}=setup(BB,size),out={};
  riv.forEach(([rk,rt],j)=>{if(j%n!=i)return;out[rk]=ply.map(([,pt])=>{let w=0;for(let k=0;k<FIGHTS;k++){const r=BB.duel(rt,pt,{seed:k*31+7,size:T.size,tournament:k%2?s:0});w+=r.winner===1?0:r.winner===.5?.5:1}return w/FIGHTS})});
  process.send(out);process.exit(0)}
(async()=>{const BB=require('./sim.js'),N=Math.max(1,os.cpus().length),tab={};
  for(const size of Object.keys(STOPS)){const {ply,riv}=setup(BB,size),out={};
    await Promise.all(Array.from({length:N},(_,i)=>new Promise((ok,bad)=>{const c=fork(__filename,[],{env:{...process.env,CT_WORKER:`${size}:${i}:${N}`}});c.on('message',m=>Object.assign(out,m));c.on('exit',code=>code?bad(code):ok())})));
    const rk=riv.map(x=>x[0]);tab[size]={p:ply.map(x=>x[0]).join(','),r:rk.join(','),m:rk.map(k=>out[k].map(v=>String.fromCharCode(97+Math.round(v*25))).join('')).join('')};
    console.log(`${size}: ${rk.length} rival setups x ${ply.length} player styles`)}
  const f=path.join(__dirname,'..','index.html'),html=fs.readFileSync(f,'utf8'),re=/const CTAB=.*?;\n/;
  if(!re.test(html))throw'CTAB line not found in index.html';
  fs.writeFileSync(f,html.replace(re,()=>`const CTAB=${JSON.stringify(tab)};\n`));console.log('CTAB updated in index.html')})();
