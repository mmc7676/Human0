// The in-chat page, run in a simulated page (jsdom) inside a simulated chat host, next to the website page.
// Both read the same graph from the Worker, in this process: no browser and no network needed.
// It checks that what the two pages compute is the same and that every control works; it can't check how the page looks.
//   (cd server && npm ci)   npm install --no-save jsdom   node app/test_inchat.mjs
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url)), server = join(here, "..", "server");
const load = (name, from) => createRequire(join(from, "package.json"))(name);
const { JSDOM, VirtualConsole } = load("jsdom", process.env.JSDOM_DIR ?? process.cwd());
const { build } = await import(process.env.ESBUILD ?? pathToFileURL(createRequire(join(server, "package.json")).resolve("esbuild")).href);

let pass = 0, fail = 0;
const ok = (good, what) => { if (good) pass++; else { fail++; console.log("FAIL", what); } };
const same = (a, b, what) => { try { assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null))); pass++; } catch (e) { fail++; console.log("FAIL", what, "\n", e.message.slice(0, 700)); } };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const out = join(mkdtempSync(join(tmpdir(), "cpdom-")), "w.mjs");
await build({ entryPoints: [join(server, "src", "index.ts")], bundle: true, format: "esm", platform: "neutral", outfile: out, logLevel: "error", loader: { ".html": "text" } });
const worker = (await import(pathToFileURL(out).href)).default;
const ORIGIN = "https://cp.example";
const rpc = async (method, params) => (await (await worker.fetch(new Request(ORIGIN + "/mcp", { method: "POST",
  headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), {})).json()).result;

/** Open a page. In the chat, window.parent is a host that answers ui/initialize and sends the tool's arguments. */
async function open(html, { host = false, args = {} } = {}) {
  const drawn = [], errors = [], requests = [], hostLog = [], copied = [], downloads = [];
  const console_ = new VirtualConsole(); console_.on("jsdomError", (e) => errors.push(e.detail?.stack ?? e.message));
  const dom = new JSDOM(html, { url: ORIGIN + "/app?connect=0", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: console_,
    beforeParse(window) {
      // a canvas that draws nothing and writes down every drawing command, so two pages' pictures can be compared
      const command = (k) => (...args) => { drawn.push(k + JSON.stringify(args)); return k === "measureText" ? { width: String(args[0]).length * 6 }
        : /Gradient$/.test(k) ? { addColorStop: (...stop) => { drawn.push("stop" + JSON.stringify(stop)); } } : undefined; };
      const context = new Proxy({}, { get: (t, k) => (k in t ? t[k] : command(k)), set: (t, k, v) => { drawn.push(k + "=" + JSON.stringify(v)); t[k] = v; return true; } });
      window.HTMLCanvasElement.prototype.getContext = () => context;
      window.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600, right: 1000, bottom: 600 });
      window.HTMLCanvasElement.prototype.setPointerCapture = () => {};
      window.Element.prototype.scrollIntoView = () => {};
      window.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
      window.TextEncoder = TextEncoder;
      window.URL.createObjectURL = (blob) => { downloads.push(blob); return "blob:x"; }; window.URL.revokeObjectURL = () => {};
      window.HTMLAnchorElement.prototype.click = () => {};
      Object.defineProperty(window.navigator, "clipboard", { value: { writeText: async (t) => { copied.push(t); } } });
      window.fetch = async (url, init) => { const u = new URL(url, ORIGIN); requests.push((init?.method ?? "GET") + " " + u.origin + u.pathname);
        return u.origin === ORIGIN ? worker.fetch(new Request(u, { method: init?.method, headers: init?.headers, body: init?.body }), {}) : Promise.reject(new Error("blocked: " + u.origin)); };
      if (host) {
        const parent = { postMessage(m) { hostLog.push(m);
          const reply = (data) => setTimeout(() => { const e = new window.MessageEvent("message", { data }); Object.defineProperty(e, "source", { value: parent }); window.dispatchEvent(e); }, 0);
          if (m.method === "ui/initialize") reply({ jsonrpc: "2.0", id: m.id, result: { protocolVersion: "2026-01-26", hostInfo: { name: "test" }, hostCapabilities: {}, hostContext: { displayMode: "inline" } } });
          if (m.method === "ui/notifications/initialized") reply({ jsonrpc: "2.0", method: "ui/notifications/tool-input", params: { arguments: args } });
          if (m.method === "ui/request-display-mode") reply({ jsonrpc: "2.0", id: m.id, result: { mode: m.params.mode } });
          if (m.method === "ui/message") reply({ jsonrpc: "2.0", id: m.id, result: {} }); } };
        Object.defineProperty(window, "parent", { value: parent });
      }
      window.addEventListener("error", (e) => errors.push(String(e.error?.stack ?? e.message)));
      window.addEventListener("unhandledrejection", (e) => errors.push("rejection: " + e.reason));
    } });
  const w = dom.window;
  for (let i = 0; i < 400 && !(w.__l5 && w.__cpv); i++) await wait(25);
  await wait(300);
  return { w, $: (id) => w.document.getElementById(id), drawn, errors, requests, hostLog, copied, downloads };
}

const TASK = "quantum entanglement of two qubits";
const inchatHtml = (await rpc("resources/read", { uri: "ui://maxey0-context-plane/graph.html" })).contents[0].text;
const websiteHtml = await (await worker.fetch(new Request(ORIGIN + "/app"), {})).text();
const chat = await open(inchatHtml, { host: true, args: { task: TASK } });
const site = await open(websiteHtml);
const graph = await (await worker.fetch(new Request(ORIGIN + "/graph.json"), {})).json();

// ---- inside the chat host
ok(chat.w.__l5 && chat.w.__l5.nodes() === graph.domains.length + graph.topics.length + graph.concepts.length + graph.skills.length + graph.agents.length + graph.mcp.length, "every node of the graph is loaded");
ok(chat.hostLog[0]?.method === "ui/initialize" && chat.hostLog.some((m) => m.method === "ui/notifications/size-changed"), "talks to the host: initialize, size");
ok(/Best route: Quantum Physics/.test(chat.$("taskMsg").textContent), "the tool's task is routed: " + chat.$("taskMsg").textContent.slice(0, 200));
ok(chat.w.__cpv.host().on && !chat.$("cpHostFs").hidden, "the host's full screen button shows");
chat.$("cpHostFs").click(); await wait(50);
ok(chat.w.__cpv.host().mode === "fullscreen", "full screen asks the host");
ok(chat.$("logo").getAttribute("src") === ORIGIN + "/logo.png", "the logo comes from the server");

// ---- the two pages compute the same
const run = (p, text, mode) => { p.$("taskMode").value = mode; p.w.__v3.submit(text); return { task: p.w.__v6.task(), lit: p.w.__v01.highlighted().sort(), message: p.$("taskMsg").textContent, route: p.$("exec").textContent }; };
for (const text of [TASK, "price a call option", "kubernetes cluster deployment", "build an android app for beekeepers", "zzz qqq"]) for (const mode of ["flat", "lens"]) {
  const a = run(chat, text, mode), b = run(site, text, mode); // run numbers differ because the chat page already ran the tool's task
  const plain = (r) => JSON.parse(JSON.stringify(r).replace(/run-\d+/g, "run"));
  same(plain(a), plain(b), `same ${mode} route: ${text}`);
  same(chat.w.__cpv.gap(), site.w.__cpv.gap(), `same coverage: ${text}`);
  same(chat.w.__cpv.gapFillReq(), site.w.__cpv.gapFillReq(), `same request for the gap: ${text}`);
  const A = chat.w.__cpv.harness(), B = site.w.__cpv.harness();
  const cut = (h) => h && Object.fromEntries(Object.entries(h.text).filter(([f]) => f !== "cost.json").map(([f, t]) => [f, t.replace(/\n## Estimated cost[\s\S]*?params\.\n/, "").replace(/run-\d+/g, "run")]));
  same(cut(A), cut(B), `same Claude Code project: ${text}`);
  if (A) ok(!A.files.includes("cost.json") && !/Estimated cost/.test(A.text["CLAUDE.md"]), "no cost in the chat's project");
}
same(chat.w.__v6.genRequest("Falconry", "Hoods"), site.w.__v6.genRequest("Falconry", "Hoods"), "same generation request");
const exported = (p) => { const o = p.w.__v6.exportObj(); delete o.scw0_knowledge; return o; };
same(exported(chat), exported(site), "same export of locations and gates");
for (const key of ["d:engineering", "t:quantum-physics", "a:Maxey1"].filter((id) => chat.w.__v6.node(id))) { for (const p of [chat, site]) p.w.__cpv.select(key); await wait(80); same(chat.$("detail").textContent, site.$("detail").textContent, "same details: " + key); }

// ---- the style sheet: the same rules in the same order, except those of removed parts
const rules = (p) => [...p.w.document.styleSheets].flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText.replace("cpCC", "cpCode").replace(/\s+/g, " ").replace(/="(\w+)"\]/g, "=$1]").replace(/, /g, ",")));
const removed = /cpClaude|cpd(lg|card|row|msg)|^\.jf |dvst_|app4body|fgFrame|pongCv/;
same(rules(chat), rules(site).filter((rule) => !removed.test(rule)), "same styles in the same order");

// ---- the picture: the same drawing commands, view by view (the website's cost labels switched off)
site.$("cpCostChk").checked = false; site.$("cpCostChk").onchange();
const views = {
  "full graph": () => {}, "a routed task": (p) => run(p, TASK, "flat"), "observer lens with the embedding field": (p) => { run(p, "price a call option", "lens"); p.$("cpFieldBtn").click(); },
  "isolated path": (p) => p.$("iso").click(), "execution boundaries": (p) => { p.w.__cpv.select("a:" + graph.agents[0].key); p.$("isoScw").click(); }, "turned and zoomed": (p) => { p.w.__cpv.track(120, 60, false); },
  "related concepts, all labels": (p) => { p.$("bRel").click(); p.$("lAll").click(); }, "a dragged node": (p) => p.w.__cpv.move("a:" + graph.agents[0].key, 40, 10),
};
for (const [view, change] of Object.entries(views)) {
  for (const p of [chat, site]) change(p);
  await wait(80);
  for (const p of [chat, site]) { p.w.__cpv.fit(); p.drawn.length = 0; p.w.__cpv.track(30, 10, false); }
  ok(chat.drawn.length > 1000 && chat.drawn.join("\n") === site.drawn.join("\n"), `same picture: ${view} (${chat.drawn.length} and ${site.drawn.length} commands)`);
}

// ---- packs, uploads, saved state
const pack = JSON.parse(readFileSync(join(here, "test_android_pack.json"), "utf8"));
for (const p of [chat, site]) p.added = p.w.__v6.addPack(p.w.JSON.parse(JSON.stringify(pack)));
ok(chat.added.ok, "a generated topic is added"); same(chat.added, site.added, "same result of adding a topic");
same(run(chat, "build an android app", "flat").task, run(site, "build an android app", "flat").task, "same route through the added topic");
const state = JSON.parse(JSON.stringify(chat.w.__cpv.getState())), siteState = JSON.parse(JSON.stringify(site.w.__cpv.getState()));
ok(siteState.observer.domView === "all" && siteState.observer.cost === false, "the website also saves its domain view and cost button");
delete siteState.observer.domView; delete siteState.observer.cost;
same(state, siteState, "same saved state otherwise");
ok(state.user_packs.length === 1, "the added topic is in the saved state");
ok(chat.w.__v6.removePack(pack.id).ok, "the topic is removed again");
chat.w.__cpv.setState(chat.w.JSON.parse(JSON.stringify(state)));
ok(chat.w.__cpv.packs().includes(pack.id), "restoring the state brings the topic back");
const skill = "---\nname: Bell test\ndescription: Measure entanglement of two qubits with a Bell inequality test\n---\n";
for (const p of [chat, site]) p.up = p.w.__v03.up.parse(skill, "SKILL.md", "skill");
same(chat.up, site.up, "same reading of an uploaded skill");
chat.w.__cpv.ask("generate a topic for falconry"); await wait(30);
ok(chat.hostLog.some((m) => m.method === "ui/message" && m.params.content[0].text === "generate a topic for falconry"), "Ask Claude goes to the conversation");
chat.w.__v3.submit(TASK); await wait(60); chat.$("cpCodeBtn").click();
ok(chat.downloads.length === 1 && /Downloaded maxey0-harness/.test(chat.$("cpCodeMsg").textContent), "Send to Claude Code makes the project file");

// ---- on the website only: domain views (All / None / Task domain) and the Estimate Costs button
{
  const { w, $, drawn, errors } = await open(websiteHtml);
  const pressed = (id) => $(id).getAttribute("aria-pressed") === "true" && $(id).classList.contains("on");
  const view = (id) => ["cpDomBtn", "cpDomNoneBtn", "cpDomTaskBtn"].every((b) => pressed(b) === (b === id));
  const labels = () => { drawn.length = 0; w.__cpv.track(1, 0, false); return drawn.filter((d) => /^fillText.* tok . /.test(d)).length; };
  const allNodes = { domain: graph.domains.length, topic: graph.topics.length, concept: graph.concepts.length, skill: graph.skills.length, agent: graph.agents.length, mcp: graph.mcp.length };
  // what the domains hold, worked out here from /graph.json, not by the page
  const under = (...domains) => { const topics = new Set(graph.topics.filter((t) => domains.includes(t.domain)).map((t) => t.id)), concepts = new Set(graph.concepts.filter((c) => topics.has(c.topic)).map((c) => c.id));
    const skills = graph.skills.filter((s) => concepts.has(s.concept)), agents = new Set(skills.flatMap((s) => s.agents.map((a) => a.key)));
    return { domain: domains.length, topic: topics.size, concept: concepts.size, skill: skills.length, agent: agents.size, mcp: new Set(graph.agent_mcp.filter((l) => agents.has(l.agent)).map((l) => l.mcp)).size }; };
  const shown = () => Object.fromEntries(Object.keys(allNodes).map((k) => [k, w.__cpv.cnt()[k] ?? 0]));
  const whole = () => { if ($("iso").className === "on") $("iso").click(); };   // a routed task isolates its path; look at the whole view
  ok(view("cpDomBtn"), "the page opens with All"); same(shown(), allNodes, "All shows every node");
  $("cpDomTaskBtn").click();
  ok(view("cpDomTaskBtn") && /route a task or select a topic first; showing all domains/.test(w.__cpv.live()), "Task domain with nothing chosen says so"); same(shown(), allNodes, "and shows every node");
  w.__cpv.select("t:quantum-physics"); same(shown(), under("math-physical-sciences"), "Task domain: the selected topic's domain, down to its MCP servers");
  $("taskMode").value = "flat"; w.__v3.submit("price a call option"); whole();
  const domainOf = (topic) => graph.topics.find((t) => t.id === topic).domain;
  const route = async (body) => (await worker.fetch(new Request(ORIGIN + "/route", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), {})).json();
  const routed = domainOf((await route({ task: "price a call option" })).paths[0].topic);
  same(shown(), under(routed), "Task domain: the routed task's domain (" + routed + ")");
  $("taskMode").value = "lens"; w.__v3.submit("film an eclipse from the surface of a moon"); whole();
  const lens = await route({ task: "film an eclipse from the surface of a moon", mode: "lens" });
  const chosen = [...new Set(lens.lens.find((l) => l.level === "topic").selected.map((x) => domainOf(x.id)))].sort();
  same(shown(), under(...chosen), "Task domain, observer lens: the chosen topics' domains (" + chosen + ")");
  const start = performance.now(); for (let i = 0; i < 5; i++) w.__cpv.track(1, 0, false); const each = (performance.now() - start) / 5;
  $("cpDomBtn").click(); const start2 = performance.now(); for (let i = 0; i < 5; i++) w.__cpv.track(1, 0, false); const eachAll = (performance.now() - start2) / 5;
  ok(each < eachAll * 1.5, `Task domain draws no slower than All (${each.toFixed(0)} and ${eachAll.toFixed(0)} ms)`);
  $("cpDomNoneBtn").click(); ok(view("cpDomNoneBtn"), "None is pressed"); same(shown(), { ...allNodes, domain: 0 }, "None hides the domain level only");
  $("cpDomBtn").click(); same(shown(), allNodes, "All brings everything back");
  ok(pressed("cpCostBtn") && $("cpCostChk").checked && labels() > 0, "cost labels are on, button and checkbox agree");
  $("cpCostBtn").click(); ok(!pressed("cpCostBtn") && !$("cpCostChk").checked && labels() === 0, "Estimate Costs off: no labels, the checkbox follows");
  ok(/Estimated harness|estimate/i.test($("cpCost").textContent), "the cost line under the task stays");
  $("cpDomTaskBtn").click(); const saved = JSON.parse(JSON.stringify(w.__cpv.getState()));
  same([saved.observer.domView, saved.observer.cost], ["task", false], "both are saved");
  $("cpDomBtn").click(); $("cpCostChk").checked = true; $("cpCostChk").onchange(); ok(pressed("cpCostBtn") && labels() > 0, "the checkbox moves the button");
  w.__cpv.setState(w.JSON.parse(JSON.stringify(saved))); ok(view("cpDomTaskBtn") && !pressed("cpCostBtn") && !$("cpCostChk").checked, "both are restored");
  const old = JSON.parse(JSON.stringify(saved)); delete old.observer.domView; delete old.observer.cost; old.observer.domains = false;
  w.__cpv.setState(w.JSON.parse(JSON.stringify(old))); ok(view("cpDomNoneBtn"), "a state saved before 1.7.2 with Domains off opens as None");
  chat.w.__cpv.setState(chat.w.JSON.parse(JSON.stringify(saved))); ok(chat.$("cpDomBtn").getAttribute("aria-pressed") === "true" && !chat.$("cpDomTaskBtn"), "the chat opens a website state and keeps its one Domains button");
  same(errors, [], "no errors on the website page");
}

// ---- press every button once: nothing may throw, and nothing may call another address
let pressed = 0;
for (const button of [...chat.w.document.querySelectorAll("button")]) { if (!button.isConnected) continue; button.click(); pressed++; }
for (const select of chat.w.document.querySelectorAll("select")) { select.selectedIndex = select.options.length - 1; select.dispatchEvent(new chat.w.Event("change", { bubbles: true })); }
for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "Escape", "Home"]) chat.$("g").dispatchEvent(new chat.w.KeyboardEvent("keydown", { key, bubbles: true }));
for (const type of ["pointerdown", "pointermove", "pointerup", "click"]) { const e = new chat.w.MouseEvent(type, { clientX: 500, clientY: 300, bubbles: true }); Object.defineProperty(e, "pointerId", { value: 1 }); chat.$("g").dispatchEvent(e); }
await wait(500);
ok(pressed > 60, "buttons pressed: " + pressed);
same(chat.errors, [], "no errors in the in-chat page");
const allowed = ["GET /graph.json", "POST /route", "GET /embedding"].map((r) => r.replace(" ", " " + ORIGIN));
same([...new Set(chat.requests)].filter((r) => !allowed.includes(r)), [], "requests of the in-chat page");
ok(!chat.w.document.querySelector("input[type=password]"), "no key box appears while it is used");
ok(!/api key|\$\d|estimated/i.test([...chat.w.document.querySelectorAll("header,main,aside")].map((e) => e.textContent).join(" ")), "no key or cost wording on screen");
if (site.errors.length) console.log("note: website page errors in jsdom:", site.errors.slice(0, 2).join(" | ").slice(0, 400));
console.log(`# pressed ${pressed} buttons\n# pass ${pass}\n# fail ${fail}`);
process.exit(fail ? 1 : 0);
