// Survival mode balance: how long hands-off runs last (bots only follow their orders, nobody steers) with a simple shopper.
// Usage: node tools/sim.js tools/survival-test.js        (RUNS=8 START=0 ONLY=saw CAP=15 to change how many seeds, the first seed, which build and the longest run in minutes)
module.exports=BB=>{const{g,CH,AR,WP,CLS,kids,val,wt}=BB,UPC={2:150,3:250,4:400},O=(m,a='nearest')=>({move:m.map(([i,d])=>({i,d})),aim:[{i:'always',d:a}],smove:[{i:'always',d:'follow'}],saim:[{i:'always',d:'hurt'}]});
  const careful=O([['hp25','retreat'],['always','kite']]),plain=O([['always','auto']]),charge=O([['hp25','retreat'],['always','charge']]);
  const starts={'Scout MG, default orders':{c:'scout',a:'light',w:'mg',...plain},'Scout MG, careful orders':{c:'scout',a:'light',w:'mg',...careful},'Scout saw, charging':{c:'scout',a:'none',w:'saw',...charge}};
  // shopper: next weapon mark, then armor that fits, then another copy of the first bot's starting build
  const shop=base=>S=>{for(let k=0;k<20;k++){let did=false;
    for(const b of S.team){const ks=kids(b.up||b.w);if(ks.length&&S.cash>=UPC[CLS[ks[0]].t]){b.up=ks[(b.sid||0)%ks.length];S.cash-=UPC[CLS[b.up].t];did=true;break}
      const i=AR.findIndex(a=>a.id===b.a),n=AR[i+1];if(n&&S.cash>=n.p&&wt({...b,a:n.id})<=g(CH,b.c).cap){b.a=n.id;S.cash-=n.p;did=true;break}}
    if(!did&&S.team.length<5&&S.cash>=val(base)){S.cash-=val(base);S.team.push({...JSON.parse(JSON.stringify(base)),name:'B'+k,on:true,dmg:0});did=true}
    if(!did)break}};
  const N=+process.env.RUNS||8,s0=+process.env.START||0;
  for(const[n,b]of Object.entries(starts)){if(process.env.ONLY&&!n.includes(process.env.ONLY))continue;const base={name:'A',up:null,on:true,dmg:0,...b},t0=Date.now();let ticks=0;const rs=[];for(let k=0;k<N;k++)rs.push(BB.survival(base,{seed:(s0+k)*101+3,maxMin:+process.env.CAP||15,shop:shop(base),onTick:()=>ticks++}));
    const srt=k=>rs.map(r=>r[k]).sort((a,b)=>a-b);
    console.log(n.padEnd(26),'minutes',srt('min').map(x=>x.toFixed(1)).join(' '),'| kills',srt('kills').join(' '),'| earned',srt('earned').join(' '),`| ${((Date.now()-t0)/ticks).toFixed(2)} ms/tick`)}}
