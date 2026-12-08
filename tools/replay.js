// Re-run a fight from a replay code (the "Copy replay code" button on the results screen) and print what happened.
// Usage:  node tools/replay.js BBR1z....            (or: node tools/replay.js --file code.txt)
//         add --every 1   to print positions every 1 s instead of every 2 s
//         add --unit Name to follow one bot every tick it changes action, target or takes damage
const fs=require('fs'),zlib=require('zlib');
const BB=require('./sim.js');
const args=process.argv.slice(2),opt=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null};
let code=opt('--file')?fs.readFileSync(opt('--file'),'utf8'):args.find(a=>/^BBR1/.test(a));
if(!code){console.log('Give a replay code (starts with BBR1).');process.exit(1)}
code=code.replace(/\s+/g,'');
const raw=Buffer.from(code.slice(5),'base64url'),d=JSON.parse((code[4]==='z'?zlib.inflateRawSync(raw):raw).toString());
const rules=(r,def)=>Array.isArray(r)&&r.length?r.map(([i,dd])=>({i,d:dd})):[{i:'always',d:def}];
const unpack=x=>({name:x[0],c:x[1],a:x[2],w:x[3],up:x[4]||null,move:rules(x[5],'auto'),aim:rules(x[6],'nearest'),smove:rules(x[7],'follow'),saim:rules(x[8],'hurt'),dmg:x[9]||0});
const sides=d.s.map(sd=>({name:sd.n,color:sd.c,team:sd.b.map(unpack)}));
console.log(`${d.label} · ${d.k==='mp'?'online':'career'} · arena ${d.size} · layout ${d.lay} · seed ${d.seed} · game v${d.v} · ${d.at||''}`);
sides.forEach((sd,i)=>console.log(`side ${i} ${sd.name}: `+sd.team.map(b=>`${b.name} [${b.c}/${b.a}/${b.up||b.w}${b.dmg?` dmg ${Math.round(b.dmg*100)}%`:''}]`).join(', ')));
const every=+(opt('--every')||2)*1000,follow=opt('--unit');let next=0;const last=new Map();
const res=BB.run(sides,{seed:d.seed,size:d.size,lay:d.lay},(T,U)=>{
  for(const u of U){const k=u,prev=last.get(k)||{hp:u.max,act:'',tg:''},act=(u.dc&&u.dc.act)||u.act||'',tg=u.tgt?u.tgt.name:'';
    if(u.hp<prev.hp-0.01&&(!follow||u.name===follow))console.log(`  ${(T/1000).toFixed(2)}s  ${u.name} (side ${u.side}) -${(prev.hp-u.hp).toFixed(1)} → ${Math.max(0,u.hp).toFixed(0)}/${u.max}`);
    if(follow&&u.name===follow&&(act!==prev.act||tg!==prev.tg))console.log(`  ${(T/1000).toFixed(2)}s  ${u.name}: ${act} → ${tg}`);
    last.set(k,{hp:u.hp,act,tg})}
  if(T>=next){next+=every;console.log(`t=${(T/1000).toFixed(1)}s  `+U.filter(u=>!u.decoy).map(u=>`${u.name}(${u.side}) ${Math.max(0,u.hp).toFixed(0)}hp @${u.x.toFixed(0)},${u.y.toFixed(0)}${u.tgt?' →'+u.tgt.name:''}`).join(' | '))}});
console.log(`Finished at ${res.seconds}s · placings: ${res.rank.map(i=>sides[i].name).join(' > ')} · HP left ${res.hp.map(h=>Math.round(h*100)+'%').join(' / ')} · fight check ${res.check}`);
