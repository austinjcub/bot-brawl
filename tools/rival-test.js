// Rival win rate vs a player who repeats one strategy: learn() 4 times, then real enemyTeam() rivals fight that lineup.
// Usage: node tools/sim.js tools/rival-test.js   (env: STOPS=4,8,13  N=24 fights  ONLY="MG swarm (surround)")
module.exports=(BB)=>{
const {TOURN,CH,AR,WP,CLS,UNLOCK,val,wt,kids}=BB;
const R=a=>a.map(([i,d])=>({i,d}));
const PO={surround:[[['walled','center'],['always','surround']],[['always','focus']]],charge:[[['always','charge']],[['always','nearest']]],
  pin:[[['foewall','pin'],['always','charge']],[['always','weakest']]],
  kite:[[['close','retreat'],['always','kite']],[['always','nearest']]],hold:[[['always','hold']],[['always','nearest']]],auto:[[['always','auto']],[['always','nearest']]]};
const UPT={2:3,3:6,4:10};
function build(w,budget,t){let best=null;for(const c of CH)for(const a of AR){if((UNLOCK[c.id]||1)>t||(UNLOCK[a.id]||1)>t)continue;const b={c:c.id,a:a.id,w};if(wt(b)>c.cap||val(b)>budget)continue;const s=c.hp+a.hp*(1+a.red)+c.sp*15;if(!best||s>best.s)best={s,b}}
  if(!best)return null;const pk={...best.b,up:null};
  for(;;){const ks=kids(pk.up||pk.w).filter(k=>UPT[CLS[k].t]<=t);if(!ks.length)break;const k=ks[0];if(val({...pk,up:k})>budget)break;pk.up=k}return pk}
// strategies: list of [weapon, order, count share]
const STRATS={
  'MG swarm (surround)':[['mg','surround',1]],
  'Fireworks swarm':[['fire','surround',1]],
  'Saw chargers':[['saw','charge',1]],
  'Jackhammer pin':[['jack','pin',1]],
  'Laser kiters':[['laser','kite',1]],
  'Cannon campers (hold)':[['cannon','hold',1]],
  'Nail auto':[['nail','auto',1]],
  'Mixed saw+laser':[['saw','charge',.5],['laser','kite',.5]],
  'Rifle kiters':[['rifle','kite',1]],
  'Rocket kiters':[['rocket','kite',1]],
  'Tesla swarm':[['tesla','surround',1]],
};
const stops=(process.env.STOPS||'4,8,13').split(',').map(Number),N=+(process.env.N||24);
const only=process.env.ONLY?process.env.ONLY.split('|'):null;
const res={};
for(const s of stops){const T=TOURN[s-1],max={S:3,M:4,L:5}[T.size],pb=T.cap/max;
  const line=[];
  for(const [name,mix] of Object.entries(STRATS)){if(only&&!only.includes(name))continue;
    if(mix.some(([w])=>(UNLOCK[w]||1)>s))continue;
    const team=[];let i=0;for(const [w,o,sh] of mix){const k=Math.round(sh*max);for(let j=0;j<k&&team.length<max;j++){const b=build(w,pb,s);if(!b)break;team.push({name:'P'+i++,...b,move:R(PO[o][0]),aim:R(PO[o][1])})}}
    if(team.length<max)continue;
    BB.S={cash:0,best:s,team:[],inv:{c:{},a:{},w:{}},prof:null};
    for(let k=0;k<4;k++)BB.learn(team);
    let rw=0,ws={};for(let k=0;k<N;k++){const round=k%3;const en=BB.enemyTeam(T,round);
      for(const b of en){const key=(b.up||b.w)+'/'+(b.move?b.move.map(r=>r.d).join('>'):'sup');ws[b.w]=(ws[b.w]||0)+1}
      const r=BB.duel(team,en,{seed:k*977+13,size:T.size,tournament:s});rw+=r.winner===1?1:r.winner===.5?.5:0;
      if(BB.rivalResult)BB.rivalResult(en,r.winner===1)}
    const top=Object.entries(ws).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([w,n])=>w+' '+Math.round(n/Object.values(ws).reduce((a,b)=>a+b)*100)+'%').join(', ');
    line.push([name,Math.round(rw/N*100),top]);}
  console.log(`\n=== Stop ${s} ${T.n}: rival win rate vs a player who repeats one strategy (${N} fights)`);
  for(const [n,w,top] of line)console.log(n.padEnd(24)+(w+'%').padStart(5)+'   rivals used: '+top);
}};
