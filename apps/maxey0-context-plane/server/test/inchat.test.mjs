// The page Claude shows in the chat (ui://maxey0-context-plane/graph.html), as the server hands it out. The directory's
// automatic review reads this text, so it must stay readable, inside the size limits, and free of key boxes and price or
// payment wording. The website page (GET /app) is a separate build and keeps its own features.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url)), app = join(here, "..", "..", "app");
const read = (name) => readFileSync(join(app, name), "utf8").replace(/\r\n/g, "\n");   // Windows checkouts may use CRLF
const LIVE = "https://maxey0-context-plane-mcp.maxey0.workers.dev", ORIGIN = "https://cp.example";
let worker, pages, page, website;

const rpc = async (method, params = {}) => (await (await worker.fetch(new Request(ORIGIN + "/mcp", { method: "POST",
  headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-11-25" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }), {})).json()).result;

before(async () => {
  const out = join(mkdtempSync(join(tmpdir(), "cpinchat-")), "w.mjs");
  await build({ entryPoints: [join(here, "..", "src", "index.ts")], bundle: true, format: "esm", platform: "neutral", outfile: out, logLevel: "error", loader: { ".html": "text" } });
  worker = (await import(pathToFileURL(out).href)).default;
  const uris = (await rpc("resources/list")).resources.filter((r) => r.uri.startsWith("ui://")).map((r) => r.uri);
  pages = await Promise.all(uris.map(async (uri) => (await rpc("resources/read", { uri })).contents[0]));
  page = pages[0].text.replace(/\r\n/g, "\n");
  website = await (await worker.fetch(new Request(ORIGIN + "/app"), {})).text();
});

test("one in-chat page, served as built, under the size limits", () => {
  assert.equal(pages.length, 1);
  assert.equal(page, read("maxey0-context-plane-inchat.html").split(LIVE).join(ORIGIN));
  const sizes = pages.map((p) => Buffer.byteLength(p.text));
  assert.ok(sizes.every((s) => s < 600_000) && sizes.reduce((a, b) => a + b) < 2_000_000, "bytes: " + sizes);
});

test("the in-chat page was built from the current website page (run app/build_inchat.mjs after build_ui.py)", () => {
  const record = JSON.parse(read("maxey0-context-plane-inchat.build.json")), sha = (t) => createHash("sha256").update(t).digest("hex");
  assert.equal(record.built_from_sha256, sha(read("maxey0-context-plane-graph.html")));
  assert.equal(record.page_sha256, sha(read("maxey0-context-plane-inchat.html")));
});

test("no key boxes, and no key, card, price or payment wording anywhere in the text", () => {
  assert.doesNotMatch(page, /type\s*[=:]\s*["']?password/i);
  const words = /password|passcode|api[ _-]?key|x-api-key|bearer|secret key|sk-ant|\bcards?\b|\bcvv\b|\bcvc\b|expiry|\bpay(s|ing|ment|ments|pal)?\b|apple ?pay|google ?pay|checkout|stripe|\bprices?\b|pricing|\bcosts?\b|\busd\b|billing|invoice|purchase|subscri|wallet|credit|spend/gi;
  assert.deepEqual([...new Set(page.match(words) ?? [])], []);
  assert.doesNotMatch(page, /cpCost|cpClaude|cpAnthropic|apiKey|typesafe|jev-|JEV_/i, "code of the removed parts");
});

test("it talks to the server that serves it and to nothing else", () => {
  const hosts = new Set([...page.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]));
  assert.deepEqual([...hosts].sort(), ["cp.example", "github.com"]);   // github.com: the source link in the opening comment
  assert.equal([...page.matchAll(/https?:\/\/github\.com/g)].length, 1);
  assert.deepEqual([...page.matchAll(/fetch\(([^,)]*\+ "[^"]*")/g)].map((m) => /"(\/[a-z.]+)/.exec(m[1])[1]).sort(), ["/embedding", "/graph.json", "/route"]);
  assert.equal(page.match(/\bfetch\(/g).length, 3);
  assert.deepEqual(pages[0]._meta.ui.csp, { connectDomains: [ORIGIN], resourceDomains: [ORIGIN] });
  assert.doesNotMatch(page, /URLSearchParams|location\.(search|hash)/, "no address setting can point it elsewhere");
  assert.doesNotMatch(page, /<script[^>]+src=|<link\b|<iframe|<form|XMLHttpRequest|WebSocket|sendBeacon|importScripts|import\(/);
});

test("the code reads as plain source: short lines, no encoded data, nothing evaluated from text", () => {
  const lines = page.split("\n");
  assert.ok(lines.length > 5000, "lines: " + lines.length);
  assert.ok(Math.max(...lines.map((l) => l.length)) <= 200, "longest line: " + Math.max(...lines.map((l) => l.length)));
  assert.doesNotMatch(page, /data:[a-z]+\/|base64|[A-Za-z0-9+/]{80,}/, "encoded data");
  assert.doesNotMatch(page, /\beval\(|new Function|\batob\(|\bbtoa\(|fromCharCode|unescape\(/);
  assert.doesNotMatch(page, /(\\x[0-9a-f]{2}|\\u[0-9a-f]{4}){6,}/i, "escaped text");
  for (const [, code] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(code);
  assert.equal(page.match(/<script>/g).length, 2);
});

test("the graph app itself is all there: every control on the website is in the chat too, except the removed ones", () => {
  const ids = (html) => new Set([...html.replace(/<script>[\s\S]*?<\/script>/g, "").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1].replace("cpCC", "cpCode")));
  const inChat = ids(page), onWebsite = ids(website);
  assert.deepEqual([...onWebsite].filter((id) => !inChat.has(id)).sort(), ["cpCost", "cpCostBtn", "cpCostChk", "cpCostLoops", "cpCostModel", "cpDomNoneBtn", "cpDomTaskBtn"]);
  assert.deepEqual([...inChat].filter((id) => !onWebsite.has(id)), []);
  assert.doesNotMatch(page, /cpDom(View|Keep|Hide|Set|None|Task)|Estimate Costs|Task domain/, "code of the website's domain views and cost button");
  for (const needed of ["ui/initialize", "ui/notifications/tool-input", "ui/message", "ui/request-display-mode"]) assert.ok(page.includes(needed), needed);
});

test("the website page keeps its own features", () => {
  for (const kept of ["cpClaudeKey", "https://api.anthropic.com", 'id="cpCostModel"', "Connect to Claude", ">Estimate Costs</button>", ">All</button>", ">None</button>", ">Task domain</button>"]) assert.ok(website.includes(kept), kept);
});

test("/logo.png, which the page shows, is an image any page may load", async () => {
  assert.ok(page.includes(`src="${ORIGIN}/logo.png"`));
  const logo = await worker.fetch(new Request(ORIGIN + "/logo.png"), {});
  assert.equal(logo.headers.get("content-type"), "image/png");
  assert.equal(logo.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.equal(Buffer.from(await logo.arrayBuffer()).subarray(1, 4).toString(), "PNG");
});
