#!/usr/bin/env node
// Build the page Claude shows in the chat from the built website page.
//
// Input  : app/maxey0-context-plane-graph.html          (the website page, made by build_ui.py; not changed here)
// Output : app/maxey0-context-plane-inchat.html         (served as ui://maxey0-context-plane/graph.html)
//          app/maxey0-context-plane-inchat.build.json   (which website page it was built from; checked by npm test)
//
// The directory review reads this page, so three things hold for it (tested in server/test/inchat.test.mjs):
//  1. It holds only what works in the chat. Left out: the website's Claude connection and its API key box, the decision
//     nodes the orchestrator runs (with their key box), the cost estimate, the domain views, the local pack server, and
//     unused helpers.
//     They are removed from the text, not hidden.
//  2. It is plain, readable code: whole-word names, formatted by Prettier, no encoded data. The logo is loaded from /logo.png.
//  3. The graph, routing, lens, embeddings, packs, uploads, state and Claude Code export work as on the website.
//
// Every edit is an anchor that must occur exactly once, so the build fails instead of leaving something half removed.
// Run after build_ui.py:   node app/build_inchat.mjs      (needs Prettier 3.10.2 on the PATH, or npx fetches it)
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readableCode } from "./readable_code.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(here, "maxey0-context-plane-graph.html");
const OUTPUT = join(here, "maxey0-context-plane-inchat.html");
const RECORD = join(here, "maxey0-context-plane-inchat.build.json");
const SERVER = "https://maxey0-context-plane-mcp.maxey0.workers.dev"; // the Worker swaps in its own origin when it serves
const PRETTIER = "3.10.2";
const LINE = 120;

const source = readFileSync(SOURCE, "utf8").replace(/\r\n/g, "\n");
let page = source;

function fail(what, why) {
  console.error(`FAIL ${what}: ${why}`);
  process.exit(1);
}
function count(text) {
  return page.split(text).length - 1;
}
/** Replace a text that must occur exactly once. */
function swap(what, before, after) {
  if (count(before) !== 1) fail(what, `anchor found ${count(before)} times`);
  page = page.replace(before, () => after);
}
/** Remove everything from one anchor up to (not including) the next; both must be unambiguous. */
function cut(what, from, to, replacement = "") {
  if (count(from) !== 1) fail(what, `start anchor found ${count(from)} times`);
  const start = page.indexOf(from);
  const end = page.indexOf(to, start + from.length);
  if (end < 0) fail(what, "end anchor not found");
  page = page.slice(0, start) + replacement + page.slice(end);
}
/** Remove a whole line, given how it starts. */
function dropLine(what, start) {
  cut(what, "\n" + start, "\n");
}

// ---- 1. Page head: what this page is, and no encoded pictures ------------------------------------------------------------------------------
swap("about this page", '<!doctype html>\n', `<!doctype html>
<!--
  Maxey0 Context Plane Graph, as shown in the chat (MCP App ui://maxey0-context-plane/graph.html). By Human0.
  It draws a read-only map: domains, topics, concepts, skills, agents and MCP servers.
  Its requests all go to the server that serves it: /graph.json (the map), /route (a task to place on the map),
  /embedding (one node's values) and /logo.png. It has no sign-in and loads no other code.
  Source: https://github.com/mmc7676/Human0, apps/maxey0-context-plane/app (build_ui.py, then build_inchat.mjs).
-->
`);
swap("address of the server", "  const qs = new URLSearchParams(location.search);\n  const API = (qs.get('api') || '" + SERVER + "').replace(/\\/+$/, '');", "  const API = '" + SERVER + "';");
cut("favicon", '<link rel="icon"', "<style>");
cut("logo", 'src="data:image/jpeg;base64,', '"', `src="${SERVER}/logo.png`);

// ---- 2. The website's Claude connection (API key box, direct API calls) ---------------------------------------------
const RULE = "// " + "=".repeat(118) + "\n";
cut("Claude connection", RULE + "// Claude connection (website only", RULE + "// Send to Claude Code");
cut("Claude connection styles", "#cpClaudeDock{position:fixed", "#cpCCMsg{");
swap("ask Claude", " if(cpClaude.key){cpGenerateApi(text);return'api'}\n", "");
swap("ask Claude: comment", "// ask the host model: inside an MCP Apps host the request goes to the conversation (ui/message); on the website with an\n// API key in memory it goes to the chosen model; otherwise it is copied\n",
  "// ask Claude: inside the chat the request goes to the conversation (ui/message); otherwise it is copied\n");
swap("ask Claude: result", "if(how==='api')return;", "");
cut("fill the gap with a key", " if(cpClaude.mode==='api'&&cpClaude.key){", " const how=cpAskHost(req);");
swap("fill the gap: hint", " Or enter an API key under Connect to Claude to do this in one step.", "");
swap("test hook: Claude connection", "claude:()=>({mode:cpClaude.mode,model:cpClaude.model,hasKey:!!cpClaude.key,models:cpClaude.models.length}),", "");

// ---- 3. Cost estimate -----------------------------------------------------------------------------------------------
cut("cost estimate", "// ---- Cost estimate for a route's harness", '// ---- Coverage and "Fill the gap"');
cut("cost controls", '<label title="Show estimated token cost', '<button type="button" id="cpCCBtn"');
cut("cost readout", '<div id="cpCost"', "<br><label title=\"Route on the server");
cut("cost wiring", "const ck=$('cpCostChk')", "},0);\n{const _st=submitTask");
cut("cost button", '<button type="button" id="cpCostBtn"', '<button type="button" id="cpColorBtn"');
swap("cost button: wiring", "on('cpCostBtn',()=>{cpCostOn=!cpCostOn;const c=$('cpCostChk');if(c)c.checked=cpCostOn});", "");
swap("cost button: look", "try{t('cpCostBtn',cpCostOn)}catch(e){}", "");
swap("cost button: save", ",cost:cpCostOn", "");
swap("cost button: restore", "if(typeof ob.cost==='boolean'){cpCostOn=ob.cost;if($('cpCostChk'))$('cpCostChk').checked=cpCostOn}", "");
swap("cost after a route", "setTimeout(cpCostOut,0);", "");
swap("cost labels on the graph", "cpDrawCost(w,h);", "");
cut("cost in the Claude Code project", " if(!cpHarness._inCost)", " files.push(['route.json'");
swap("cost copy button", "#cpCost, ", "");
swap("cost copy field", ",'cpCost']", "]");
swap("test hook: cost", "cost:p=>cpCost(task,p),", "");
swap("test hook: cost text", "costText:()=>($('cpCost')||{}).textContent||'',", "");

// ---- 3b. Domain views (All / None / Task domain): on the website only; the chat keeps its one Domains button ----------
cut("domain views: buttons", '<span class="cplbl">Domains</span>', '<div id="cpLive"', `<button type="button" id="cpDomBtn" class="on" aria-pressed="true" title="Show each topic's domain as a coloured ring and label each domain where its topics are">Domains</button>`);
cut("domain views: code", "// Domain view: 'all' every domain;", "function cpObserver(){");
swap("domain views: once per picture", " cpDomKeepSet();cpDrawRings", " cpDrawRings");
swap("domain views: counts", "||cpDomHide(n.id))continue;cpCnt[n.kind]", ")continue;cpCnt[n.kind]");
swap("domain views: nodes", "if(cpDomHide(n.id))continue;", "");
swap("domain views: edges", "if(cpDomHide(e.a)||cpDomHide(e.b))continue;", "");
swap("domain views: picking", "||cpDomHide(o.n.id)", "");
swap("domain views: labels", "if(cpDomHide('d:'+d))continue;if(!cpField&&d!==sel&&cpDomView!=='task')continue;", "if(!cpField&&d!==sel)continue;");
swap("domain views: keyboard list", "&&!cpDomHide(n.id)", "");
swap("domain views: look", "t('cpDomBtn',cpDomView==='all');t('cpDomNoneBtn',cpDomView==='none');t('cpDomTaskBtn',cpDomView==='task');", "t('cpDomBtn',cpDomOn);");
swap("domain views: wiring", "on('cpDomBtn',()=>cpDomSet('all'));on('cpDomNoneBtn',()=>cpDomSet('none'));on('cpDomTaskBtn',()=>cpDomSet('task'));", "on('cpDomBtn',()=>{cpDomOn=!cpDomOn;vis.domain=cpDomOn});");
swap("domain views: save", ",domView:cpDomView", "");
swap("domain views: restore", "if(ob.domView)cpDomSet(ob.domView);else cpDomSet(cpDomOn?'all':'none');", "");

// ---- 4. Decision nodes: they run in the orchestrator, and the task panel on both pages stops before them -------------
swap("decision state", ",dec={},s1On=true,harness='Claude Agent SDK',apiKey='',endpoint='https://api.typesafe.ai/v1/systemone';", ";");
cut("decision settings", "const DECIDERS=", "const fnv=");
swap("new task", ".slice(0,5);dec={};resetJev();", ".slice(0,5);");
swap("clear task", "cpLensOut();dec={};resetJev();", "cpLensOut();");
swap("rebuild", "task=null;dec={};resetJev();", "task=null;");
cut("decision functions", "function chosenAgent(){", "function renderExec(){");
cut("decision panel", "return;\n const g=el('div','row');const cb=", "\n$('taskGo').onclick=", "}");
cut("decision transport", "// ================= v5: bridge-safe", "// ============ v6: topic packs");
swap("decided agent", "function decidedAgent(){return dec.agent&&dec.agent.status==='ok'?dec.agent.selected:null}\n", "");
swap("decided agent: boundaries", "const d=decidedAgent();if(d)s.add(d);", "");
swap("decided agent: groups", "a===sel||a===decidedAgent()", "a===sel");
swap("gate weight", "w:effW(a,g.m,g.s)", "w:g.s");
swap("SCW0 panel: decision docs", "if(s.kind==='scw0')scw0Knowledge(b);", "");
swap("export: decision docs", "o.scw0_knowledge=jevKnowledge();", "");
cut("test hooks: decisions", "decide,dec:()=>dec,", "pts:()=>pts.map");
swap("test hooks: decision request", "buildReq,exportAll", "exportAll");

// ---- 5. The local pack server (human0_server.py): a page in the chat has none ----------------------------------------
swap("pack server state", "let srv={ok:false,keyConfigured:false,saved:[],err:null};\n", "");
cut("pack server calls", "const SH={", "async function savePack(");
cut("save a pack", "async function savePack(p){if(srv.ok)", " const ok=download(", "function savePack(p){\n");
cut("saved packs", "async function loadSaved(", "// ---------- UI\nlet tpSt");
swap("save button", "btn(srv.ok?'Save pack (server)':'Save pack (download)'", "btn('Save pack (download)'");
swap("save button: call", "tpSave',async()=>", "tpSave',()=>");
swap("save message", "const s=await savePack(x.p);", "const s=savePack(x.p);");
cut("save message: server", "s.where==='server'?", "'Downloaded '+s.file");
cut("saved list", " if(srv.ok){d.append(", " d.querySelectorAll('small')");
cut("test hooks: pack server", " srv:()=>({...srv})", "doms:()=>[...DOMS]", " ");
swap("test hook: transport", "setTransport:v=>{transport=v;renderExec()},", "");
swap("start: server check", "serverDetect();", "");
dropLine("help: pack server", " {k:'tpserver'");

// ---- 6. Leftovers of the old four-app shell --------------------------------------------------------------------------
swap("physics example", "const PHYSICS_PACK=null;\n", "");
swap("section title", "// ================= v7: collapsible sections, the MCP Apps frame (OKF graph · File Graph · Pong · Human0.chat dev environment) =================\n// Injected into the same <script> as the v5/v6 code, so $, N, task, submitTask, sj, srv, plain, csState helpers are in scope.\n",
  "// ================= collapsible sections =================\n");
cut("unused helpers", "const mk7=", "// ---------- 1. collapsible sections and frames");
cut("help for the other apps", " {k:'a2intro'", "let xpBusy=false;", " ];\n");
cut("styles for the other apps", ".dvst_approved{", "</style>");
dropLine("File Graph full screen", "details.cs.app.fs-app #fgFrame");
dropLine("other app full screen", "details.cs.app.fs-app #pongCv");
cut("built-in packs", "const BUILTIN_PACKS=[];", "// ================= v0.3 =================",
  "window.__v01={version:'1.5.0',graph:()=>__CP.digest,api:()=>__CP.api,highlighted:()=>[...taskSet]};\n\n");
swap("built-in packs: state", ".filter(([id])=>!BUILTIN_PACKS.some(b=>b.id===id))", "");
swap("built-in packs: clear", "Object.keys(packs).filter(id=>!BUILTIN_PACKS.some(b=>b.id===id)).forEach", "Object.keys(packs).forEach");
swap("built-in packs: hook", " packs:()=>BUILTIN_PACKS.map(p=>p.id),\n", "");
swap("built-in packs: start", "v01init();", "");

swap("unused: level colors", "const RC=", "const unusedRC=");
dropLine("unused: level colors", "const unusedRC=");
dropLine("unused: number list", "const f3=");
swap("unused: rotation", "rot=-.35,tilt=1.0,", "");
swap("unused: spread axis", ",cpFanAxis=null", "");

swap("section title: v3", "// ================= v3: colour system, ID registry, multi-select, task + decision nodes =================", "// ================= colour system, ID registry, multi-select, task =================");
swap("section title: v6", "// ============ v6: topic packs · in-place graph rebuild · Human0 server ============", "// ============ topic packs · in-place graph rebuild ============");
swap("section title: v0.3", "// ================= v0.3 =================", "// ================= browse, explanations, uploads, saved state, full screen =================");
swap("section title: task", "// ---- task submission, execution path, decision nodes", "// ---- task submission, route panel");
swap("section title: v0.4", "// ================= v0.4 =================\n// (1) visible task status under the task bar: matched / no match, why, nearest candidates, vocabulary check\n// (2) 20 built-in topic packs (9 new or extended: research reasoning governance observability knowledge protocol math human-language data)", "// ================= task result =================\n// task status under the task bar: matched / no match, why, nearest candidates, vocabulary check");
swap("section title: download", "// ---------- download / server", "// ---------- download");

// ---- 7. Styles set from code move to the style sheet, where they are formatted too -------------------------------------
{
  const task = /\(function\(\)\{const s=document\.createElement\('style'\);s\.textContent=\n((?: '[^\n]*'\+?;?\n)+) document\.head\.append\(s\)\}\)\(\);\n/;
  const app = /function v03Style\(\)\{const s=document\.createElement\('style'\);s\.id='v03css';s\.textContent=`([^`]*)`;document\.head\.append\(s\)\}\n/;
  const colors = /const UPC=\{skill:'(#[0-9a-f]{6})',agent:'(#[0-9a-f]{6})'\};/.exec(page);
  const taskMatch = task.exec(page), appMatch = app.exec(page);
  if (!taskMatch || !appMatch || !colors) fail("styles set from code", "not found");
  const taskCss = [...taskMatch[1].matchAll(/'([^'\n]*)'/g)].map((m) => m[1]).join("\n");
  const appCss = appMatch[1].split("${UPC.skill}").join(colors[1]).split("${UPC.agent}").join(colors[2]);
  if (appCss.includes("${")) fail("styles set from code", "a value was not filled in");
  page = page.replace(task, "").replace(app, "");
  swap("styles set from code: call", "function v03init(){v03Style();", "function v03init(){");
  const end = page.indexOf("</style>"); // the style sheet in <head>
  page = page.slice(0, end) + "/* task result */\n" + taskCss + "\n/* explanations, state bar, uploads, full screen */" + appCss + "\n" + page.slice(end);
}

// ---- 8. Names: whole words for everything the page's functions share ---------------------------------------------------
// "CC" in two element ids meant Claude Code.
for (const [before, after] of [["cpCCBtn", "cpCodeBtn"], ["cpCCMsg", "cpCodeMsg"]]) page = page.split(before).join(after);
const NAMES = {
  $: "byId", hh: "makeElement", N: "nodesById", E: "treeLinks", G: "gateLinks", GC: "gateCounts", D: "graphData", M: "mcpRows",
  S: "gateScores", GP: "mcpPositions", K: "gatesPerAgent", TH: "minSimilarity", COL: "levelColors", ZP: "levelHeights", RAD: "levelRadii",
  LBL: "levelNames", LEX: "domainWords", LEX_BASE: "lexiconBase", DOMS: "lexiconDomains", tokDom: "wordDomain", toks: "wordsOf",
  aIds: "agentIds", mIds: "mcpIds", cTopic: "topicOfConcept", ovr: "gateOverrides", ovrK: "gateCountOverrides", lbl: "labelsOn", lblX: "labelsOff",
  sel: "selectedId", hov: "hoveredId", msel: "multiSelected", iso: "isolatePath", tab: "listTab", q: "searchText", pts: "drawnNodes",
  vis: "levelVisible", cv: "graphCanvas", cx: "canvasContext", pl: "placeOnCircle", fit: "fitEllipse", hd: "hueDistance", dot: "dotProduct",
  cap: "capitalize", add: "addNode", SC: "scwColors", BG: "shadeBaseColor", idx: "agentIndex", PK: "packRules", V3: "uiState", V4: "taskRules",
  UPC: "uploadColors", XP: "helpSections", num: "numberOr", fnv: "textDigest", cpM: "viewMatrix", cpT: "ringThickness", showDT: "showDomainTopic",
  showTC: "showTopicConcept", showCS: "showConceptSkill", showAg: "showSkillAgent", showGt: "showGates", tpSt: "packForm",
};
const server = createRequire(join(here, "..", "server", "package.json"));
let typescript;
try { typescript = server("typescript"); } catch { fail("names", "TypeScript not found: run npm ci in server/ first"); }
page = page.replace(/<script>([\s\S]*?)<\/script>/g, (_, code) =>
  "<script>" + readableCode(typescript, code, code.startsWith("(async()=>{'use strict';") ? NAMES : {}, LINE) + "</script>");

// Section rules made of "=" become ordinary comments.
page = page.replace(/^\/\/ ={20,}\n/gm, "").replace(/^\/\/ =+ (.+?) =+$/gm, "// ---------- $1");

// ---- 9. Readable formatting --------------------------------------------------------------------------------------------
function format(text) {
  const args = ["--parser", "html", "--print-width", String(LINE), "--end-of-line", "lf"];
  const options = { input: text, encoding: "utf8", maxBuffer: 1 << 26, shell: process.platform === "win32" };
  let version = "";
  try { version = execFileSync("prettier", ["--version"], { encoding: "utf8", shell: options.shell }).trim(); } catch { /* not installed */ }
  return version === PRETTIER
    ? execFileSync("prettier", args, options)
    : execFileSync("npx", ["--yes", `prettier@${PRETTIER}`, ...args], options);
}
page = format(page);

writeFileSync(OUTPUT, page);
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
writeFileSync(RECORD, JSON.stringify({ built_from: "maxey0-context-plane-graph.html", built_from_sha256: sha256(source), page_sha256: sha256(page), prettier: PRETTIER }, null, 2) + "\n");
console.log(`${OUTPUT}: ${Buffer.byteLength(page)} bytes, ${page.split("\n").length} lines, longest ${Math.max(...page.split("\n").map((l) => l.length))}`);
