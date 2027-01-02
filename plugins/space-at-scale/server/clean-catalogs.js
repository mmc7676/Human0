'use strict';
// node clean-catalogs.js   Takes what not-real.json rules out off the two star catalogs. Run it again after a fresh catalog download; a second run changes nothing. Then run correct-catalogs.js.
const fs=require('fs'),path=require('path'),N=require('./not-real.json'),rd=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8')),wr=(f,o)=>fs.writeFileSync(path.join(__dirname,f),JSON.stringify(o));
const gone=new Set(Object.values(N.removed).flatMap(g=>g.names)),other=new Set(Object.values(N.companions).flatMap(g=>Object.keys(g.names))),hit={removed:new Set(),companion:new Set()};
const O=rd('exo_systems.json'),alias=new Set();
O.systems.forEach(s=>{let planets=0,confirmed=0;const off=new Set();(function walk(n){if(!n.kids)return;
  n.kids=n.kids.filter(k=>{if(k.type!=='planet'||!gone.has(k.names[0]))return true;hit.removed.add(k.names[0]);k.names.forEach(x=>{off.add(x);alias.add(x)});return false});
  n.kids.forEach(k=>{if(k.type==='planet'){if(s.name==='Sun')k.status=k.names[0]==='Pluto'?'dwarf planet':'confirmed';if(other.has(k.names[0])){hit.companion.add(k.names[0]);k.status='companion';k.mass=null}else planets++;if(k.status==='confirmed')confirmed++}walk(k)});if(!n.kids.length)delete n.kids})(s);
  if(!s.kids)s.kids=[];const host=[];(function w(n){(n.kids||[]).forEach(k=>{host.push(...(k.names||[]));w(k)})})(s);s.all_names=s.all_names.filter(x=>!off.has(x)||host.includes(x));s.planets=planets;s.confirmed=confirmed});
wr('exo_systems.json',O);
// stars.json names planets its own way, so match on letters and digits, through the other catalog's aliases.
const key=x=>x.toLowerCase().replace(/^fomalhaut/,'alppsa').replace(/^gliese/,'gj').replace(/[^a-z0-9.+-]/g,''),K=new Set([...gone,...alias].map(key)),S=rd('stars.json'),out=[];
S.stars.forEach(s=>{s[17]=s[17].filter(p=>{const no=K.has(key(p[0]))||p[8]==='Retracted';if(no)out.push(p[0]);return!no})});wr('stars.json',S);
console.log('exo_systems.json: '+hit.removed.size+' removed, '+hit.companion.size+' marked as companions; stars.json: '+out.length+' removed: '+out.join(', '));
