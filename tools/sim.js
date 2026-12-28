// Balance simulator: runs real Bot Brawl battles headless in Node, using the game's own code.
// Usage:  node tools/sim.js                 (runs the example matchups below)
//         node tools/sim.js my-test.js      (runs your own test file; see the example at the bottom)
// How it works: pulls the <script> out of index.html, stubs the browser bits, and exposes internals as globalThis.BB.
const fs=require('fs'),path=require('path'),vm=require('vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const cut=js.trimEnd().lastIndexOf('}'); // the game script is one { ... } block
const hook=`
globalThis.BB={TOURN,ARENA,CH,AR,WP,CLS,UNLOCK,PRESETS,g,val,wt,keyBot,kids,rootOf,enemyTeam,makeObs,learn,rivalResult,CT,counterW,
  get S(){return S},set S(v){S=v},get LASTINTEL(){return LASTINTEL},
  // run one fight. A/Bt: arrays of bot objects {name,c,a,w,up,move,aim}. Returns {winner:0|1|0.5, seconds, hpA, hpB}
  duel(A,Bt,{seed=1,size='M',tournament=0}={}){NSIDES=2;OUT=[];rs=seed;AW=ARENA[size].w;AH=ARENA[size].h;OBS=tournament?makeObs(tournament):[];
    U=[...A.map((b,i)=>mk(JSON.parse(JSON.stringify(b)),0,i,A.length)),...Bt.map((b,i)=>mk(JSON.parse(JSON.stringify(b)),1,i,Bt.length))];
    B=[];FX=[];T=0;LASTD=0;done=false;BT=TOURN[0];MODE='replay';let n=0;while(!done&&n<20000){step();n++}
    const p=s=>{const t=U.filter(u=>u.side===s&&!u.decoy);return t.reduce((a,u)=>a+Math.max(0,u.hp)/u.max,0)/t.length};
    const a=p(0),b=p(1);return{winner:a>b+.005?0:b>a+.005?1:.5,seconds:T/1000,hpA:a,hpB:b}},
  // free-for-all: teams = array of bot arrays (3-6). Returns {order: sides best first, seconds, hp:[per side], out:[knockout ms]}
  ffa(teams,{seed=1,size='L',tournament=0}={}){NSIDES=teams.length;OUT=[];rs=seed;AW=ARENA[size].w;AH=ARENA[size].h;OBS=tournament?ffaObs(tournament):[];
    U=teams.flatMap((t,s)=>t.map((b,i)=>mk(JSON.parse(JSON.stringify(b)),s,i,t.length)));
    B=[];FX=[];T=0;LASTD=0;done=false;BT=TOURN[0];MODE='replay';let n=0;while(!done&&n<20000){step();n++}
    const order=ffaRank(),hp=teams.map((_,s)=>sideHp(s));
    return{order,seconds:T/1000,hp,out:[...OUT]}},
  // one survival run without a screen. shop(S,min) is called every shopEvery seconds and may edit S.team and S.cash. Returns the run's stats.
  survival(bot,{seed=1,maxMin=20,shopEvery=10,shop,onTick}={}){HEADLESS=true;inSV=true;S=freshRun();S.team=[JSON.parse(JSON.stringify(bot))];S.cash-=val(bot);svStart(seed);const R=S.svRun;let n=0;
    while(!done&&R.time<maxMin*60000){step();n++;if(onTick)onTick(T,U);if(shop&&n%Math.round(shopEvery*1000/16)===0&&!done){shop(S,R.time/60000);svSync()}}
    const out={min:R.time/60000,kills:R.kills,earned:R.earned,alive:!done,bots:S.team.length,value:S.team.reduce((s,b)=>s+val(b),0)};SV=null;inSV=false;HEADLESS=false;return out},
  // run any fight tick by tick (used by tools/replay.js). sides: [{name,color,team:[bots]}]. onTick(T,U) after every 16 ms step.
  run(sides,{seed,size,lay},onTick){HEADLESS=true;setupFight(sides,seed,size,lay);BT=TOURN[0];MODE='replay';let n=0;
    while(!done&&n<20000){step();n++;if(onTick)onTick(T,U)}HEADLESS=false;return{rank:ffaRank(),hp:sides.map((_,s)=>sideHp(s)),check:fightCheck(),seconds:T/1000}}};
`;
const el=()=>new Proxy(function(){},{get:(t,p)=>p==='classList'?{toggle(){},add(){},remove(){},contains(){return false}}:p==='getContext'?()=>new Proxy({},{get:()=>()=>{}}):p==='addEventListener'?()=>{}:p==='dataset'?{}:p==='style'?{setProperty(){}}:p==='children'?[]:p==='querySelectorAll'?()=>[]:p==='clientWidth'||p==='clientHeight'?0:'',set:()=>true});
const ctx={console,Math,JSON,Date,performance:{now:()=>0},
  document:{body:{classList:{toggle(){}}},getElementById:el,querySelectorAll:()=>[],querySelector:el,createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true}),toDataURL:()=>''}),documentElement:{dataset:{}}},
  window:{scrollTo(){},devicePixelRatio:1,addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},
  ResizeObserver:class{observe(){}},requestAnimationFrame:()=>{},matchMedia:()=>({matches:false,addEventListener(){}}),setTimeout:()=>{},clearTimeout:()=>{}};
ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(js.slice(0,cut)+hook+js.slice(cut),ctx);
const BB=ctx.BB;module.exports=BB;

// helper: a team of n copies of one build
const team=(n,c,a,w,move=[['always','auto']],aim=[['always','nearest']],up=null)=>Array.from({length:n},(_,i)=>({name:'B'+i,c,a,w,up,move:move.map(([i,d])=>({i,d})),aim:aim.map(([i,d])=>({i,d}))}));
// helper: win rate of team A vs team B over many seeds (alternates pillars on/off)
function winRate(A,Bt,{fights=20,size='M',tournament=8}={}){let w=0,secs=0;for(let k=0;k<fights;k++){const r=BB.duel(A,Bt,{seed:k*31+7,size,tournament:k%2?tournament:0});w+=r.winner===0?1:r.winner===.5?.5:0;secs+=r.seconds}return{win:Math.round(w/fights*100)+'%',avgSeconds:+(secs/fights).toFixed(1)}}
module.exports.team=team;module.exports.winRate=winRate;

if(require.main===module){
  const file=process.argv[2];
  if(file){require(path.resolve(file))(BB,{team,winRate});}
  else{
    console.log('Example: 3 bots each, Medium arena, 20 fights, alternating pillars');
    const sawHeavy=team(3,'brawler','heavy','saw',[['always','charge']]);
    const laserKite=team(3,'scout','comp','laser',[['close','retreat'],['always','kite']]);
    const cannonAuto=team(3,'brawler','comp','cannon');
    console.log('Saw+heavy charging vs kiting lasers :',winRate(sawHeavy,laserKite));
    console.log('Saw+heavy charging vs cannons (auto):',winRate(sawHeavy,cannonAuto));
    console.log('Kiting lasers vs cannons (auto)     :',winRate(laserKite,cannonAuto));
  }
}
// A custom test file looks like:  module.exports=(BB,{team,winRate})=>{ console.log(winRate(team(3,'tank','comp','mg'),team(3,'scout','light','rifle'))) }
