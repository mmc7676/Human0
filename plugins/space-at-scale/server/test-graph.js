'use strict';
// The two-source tools. The first part needs no database: a small stand-in answers over HTTP the way Neo4j does when things go wrong.
// The second part runs when NEO4J_URI, NEO4J_USERNAME and NEO4J_PASSWORD point at a loaded graph, and asks both sources everything.
const http=require('http'),{settings,connect}=require('./graph-http.js'),{firstDifference}=require('./graph-source.js'),S=require('./server.js'),U=require('./universe.js');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const tools=opts=>{const t=new Map();S.buildServer({appHtml:'',recorder:{registerTool:(n,m,h)=>t.set(n,{s:S.z.object(m.inputSchema||{}),h}),registerResource(){}},...opts});return async(n,a={})=>{const x=t.get(n),r=await x.h(x.s.parse(a));return{err:!!r.isError,text:r.content[0].text,said:r.content[1]&&r.content[1].text,data:r.isError?null:JSON.parse(r.content[0].text)}}};
const code=async f=>{try{await f();return'none'}catch(e){return e.code||e.message}},SIX={scw_get:{id:'SCW6'},scw_children:{id:'SCW6'},scw_search:{query:'europa'},scw_laws:{id:'SCW6'},scw_inheritance_rules:{},scw_relations:{id:'SCW6'}};
(async()=>{
 // settings
 const E={NEO4J_URI:'neo4j+s://abc123.databases.neo4j.io',NEO4J_USERNAME:'abc123',NEO4J_PASSWORD:'pä:ss',NEO4J_DATABASE:'abc123'},c=settings(E);
 ok(c.url==='https://abc123.databases.neo4j.io/db/abc123/query/v2'&&Buffer.from(c.auth.slice(6),'base64').toString()==='abc123:pä:ss','Settings: the lines of an Aura credentials file become an HTTPS address and a login');
 ok(settings({})===null&&settings({...E,NEO4J_DATABASE:undefined}).url.includes('/db/neo4j/'),'Settings: none means memory only; no database name means neo4j');
 ok(await code(async()=>settings({NEO4J_URI:E.NEO4J_URI}))==='settings'&&await code(async()=>settings({...E,NEO4J_URI:'http://example.com'}))==='settings','Settings: half set up, or a password over plain http, is refused');
 ok(settings({...E,NEO4J_URI:'bolt://db.example.com:7687'}).url.startsWith('https://db.example.com/'),'Settings: any database that is not on this computer is reached over HTTPS');
 // nothing set up: exactly today's answers
 const off=tools({graphEnv:()=>({})});for(const n in SIX){const r=await off(n,SIX[n]);if(r.err||r.said)ok(false,n+' changed with no database set up')}ok(true,'No database set up: all six tools answer from memory, with nothing added');
 ok((await off('scw_get',{id:'SCW6',source:'neo4j'})).err&&(await off('scw_get',{id:'SCW6',source:'compare'})).err&&(await off('graph_status')).data.neo4j.connected===false,'No database set up: asking for Neo4j is an error, not a memory answer');
 // a stand-in that fails in every way
 let mode='',seen=[];const srv=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{seen.push(JSON.parse(b));const send=(s,o)=>{r.statusCode=s;r.end(typeof o==='string'?o:JSON.stringify(o))};
  if(mode==='hang')return;if(mode==='401')return send(401,{errors:[{code:'Neo.ClientError.Security.Unauthorized',message:'x'}]});if(mode==='html')return send(200,'<html>');if(mode==='redirect'){r.setHeader('location','http://127.0.0.1:1/');return send(302,'')}if(mode==='gone')return send(404,{errors:[{code:'Neo.ClientError.Database.DatabaseNotFound',message:'x'}]});if(mode==='syntax')return send(400,{errors:[{code:'Neo.ClientError.Statement.SyntaxError',message:'SECRET TEXT'}]});send(202,{data:{fields:['a'],values:[[1]]}})})});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port,run=connect(settings({...E,NEO4J_URI:url}),{timeoutMs:300}),on=tools({graphRun:run});
 for(const [m,want] of [['401','refused'],['html','malformed'],['redirect','unreachable'],['gone','unreachable'],['syntax','query'],['hang','timeout']]){mode=m;const got=await code(()=>run('RETURN 1'));const d=await on('scw_get',{id:'SCW6'}),n=await on('scw_get',{id:'SCW6',source:'neo4j'}),k=await on('scw_get',{id:'SCW6',source:'compare'}),s=(await on('graph_status')).data;
  ok(got===want&&d.err&&d.text===n.text&&/Neo4j/.test(d.text)&&n.err&&k.err&&!/SECRET/.test(d.text+n.text+k.text)&&!s.neo4j.connected&&s.answers_come_from==='memory','Database '+m+': '+want+'; the tool says why and memory does not stand in, status says not connected')}
 ok(seen.length>0&&seen.every(x=>x.accessMode==='READ'),'Every one of '+seen.length+' requests was sent read only');srv.closeAllConnections();await new Promise(r=>srv.close(r));
 ok(await code(()=>run('RETURN 1'))==='unreachable','Database off: unreachable');
 ok(firstDifference({a:[1,2],b:1},{b:1,a:[1,2]})===null&&firstDifference({a:[1,2]},{a:[1,3]}).at==='a.1'&&firstDifference({a:1},{}).neo4j==='nothing','Compare: key order does not count, a changed or missing value does');
 // a real, loaded graph
 let live;try{live=settings(process.env)}catch(e){ok(false,e.message)}
 if(!live)console.log('NOT RUN: both sources on a real graph (set NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD)');
 else{const T=tools({}),st=(await T('graph_status')).data;ok(st.neo4j.connected&&st.same_spaces_and_laws&&st.neo4j.europas===1&&st.answers_come_from==='neo4j','Graph status: '+JSON.stringify(st.neo4j));
  const q=[['scw_inheritance_rules',{}]];['europa','Europa (52)','sgr','a','voyager','bubble','M','nothing here','61 cyg','system'].forEach(query=>q.push(['scw_search',{query}]));const ids=[...U.nodes.keys(),'SCW99'];ids.forEach(id=>['scw_get','scw_children','scw_laws','scw_relations'].forEach(n=>q.push([n,{id}])));
  ids.forEach((id,i)=>[ids[(i*7+3)%ids.length],'SCW4:sgr-a-star','SCW6'].forEach(to=>q.push(['scw_relations',{id,to}])));
  let same=0,first;for(let i=0;i<q.length;i+=8)for(const [r,x] of await Promise.all(q.slice(i,i+8).map(async x=>[await T(x[0],{...x[1],source:'compare'}),x])))r.data&&r.data.same?same++:first=first||[x,r.text.slice(0,400)];ok(same===q.length,same+' of '+q.length+' questions get the same answer from memory and Neo4j'+(first?'; first: '+JSON.stringify(first):''));
  const d=await T('scw_get',{id:'SCW8:jupiter/europa'}),u=await T('scw_get',{id:'SCW99'});ok(d.said==='Source: Neo4j.'&&d.data.name.includes('Europa')&&u.err&&/Unknown SCW/.test(u.text),'Connected: Neo4j answers by default and is named; an unknown id is still refused');
  ok(await code(()=>connect(live)('CREATE (n:Test) RETURN n'))==='query'&&(await connect(live)('MATCH (n:Test) RETURN count(n) AS n'))[0].n===0,'The database refuses a write from this server');
  U.sim.comets.push({name:'test'});const k=await T('scw_get',{id:'SCW6'});U.sim.comets.pop();ok(/^Source: memory\. This session added/.test(k.said),'After a simulated comet is added, memory answers and says why')}
 console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})();
