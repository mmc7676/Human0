'use strict';
// node correct-catalogs.js   Puts the values of catalog-corrections.json into the app's tables. Run it again after a fresh catalog download,
// after clean-catalogs.js. A second run changes nothing. A table that holds neither the old nor the new value stops it: look that value up again.
const fs=require('fs'),path=require('path'),C=require('./catalog-corrections.json'),rd=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8')),wr=(f,o)=>fs.writeFileSync(path.join(__dirname,f),JSON.stringify(o));
const O=rd('exo_systems.json'),G=rd('galaxy.json'),S=rd('stars.json'),at={planet:new Map(),star:new Map(),binary:new Map()};let done=0,kept=0;
const index=()=>{Object.values(at).forEach(m=>m.clear());O.systems.forEach(s=>(function walk(n){(n.kids||[]).forEach(k=>{if(k.names&&!(k.type==='star'&&n.type==='binary'&&at.star.has(k.names[0])))at[k.type].set(k.names[0],{n:k,s,up:n});walk(k)})})(s))};index();
// one missing planet home first, so its values can be corrected too
for(const m of C.moved){const x=at.planet.get(m.planet);if(!x)throw new Error('not in the catalog: '+m.planet);if(x.s.name===m.system.name){kept++;continue}
 x.up.kids=x.up.kids.filter(k=>k!==x.n);x.s.planets--;x.s.confirmed--;x.s.all_names=x.s.all_names.filter(n=>!x.n.names.includes(n));
 O.systems.push({...m.system,kids:[{type:'star',names:[m.system.name],mass:m.star_mass,kids:[x.n]}],all_names:[m.system.name,...m.system.aliases,...x.n.names],planets:1,confirmed:1});done++}
index();
const same=(a,b)=>a===b||(a==null&&b==null);
for(const c of C.values.filter(c=>c.table==='exo_systems.json')){const x=at[c.type].get(c.body);if(!x)throw new Error('not in the catalog: '+c.body);if(same(x.n[c.field],c.new)){kept++;continue}
 if(x.n[c.field]!==c.old)throw new Error(c.body+' '+c.field+' is '+x.n[c.field]+', neither the old value '+c.old+' nor the new one '+c.new);if(c.new===null)delete x.n[c.field];else x.n[c.field]=c.new;done++}
// a 0 in the pulsar table stood for "nobody has measured it"
for(const p of G.psr)for(const i of [5,6])if(p[i]===0){p[i]=null;done++}
for(const c of C.values.filter(c=>c.table==='galaxy.json')){const g=G.gwc.find(x=>x[0]===c.body);if(g[6]===c.old){g[6]=c.new;done++}else if(same(g[6],c.new))kept++;else throw new Error(c.body+' final mass is '+g[6])}
// the short planet list of the bright stars is made from the same catalog
const key=x=>x.toLowerCase().replace(/[^a-z0-9.+-]/g,''),K=new Map(C.values.filter(c=>c.type==='planet').map(c=>[key(c.body),c.body]));
S.stars.forEach(s=>s[17].forEach(p=>{if(K.has(key(p[0])))throw new Error('stars.json lists '+p[0]+' too: correct it there by hand')}));
if(done){wr('exo_systems.json',O);wr('galaxy.json',G)}
console.log(done+' values changed, '+kept+' already right');
