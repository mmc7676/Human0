// Give code that was written with short names readable ones, without changing what it does. Used by build_inchat.mjs.
// Renames go through TypeScript's own rename (the one an editor uses), which knows scopes, shorthand and destructuring.
//  1. The names a script's functions share: whole words, from the list the caller gives.
//  2. One-letter local names: a word taken from what the value visibly is (the list a loop runs over, the element made,
//     an event, an error, a node ...). Where the code doesn't show it, the letter stays; a wrong word would mislead.
//  3. Long texts are split at a space, so no line runs far past the page width.
const FILE = "page.js";

function open(ts, code) {
  const host = {
    getScriptFileNames: () => [FILE], getScriptVersion: () => "1", getCurrentDirectory: () => "", getDefaultLibFileName: () => "lib.d.ts",
    getCompilationSettings: () => ({ allowJs: true, noLib: true, noResolve: true, types: [] }),
    getScriptSnapshot: (name) => (name === FILE ? ts.ScriptSnapshot.fromString(code) : undefined),
    fileExists: (name) => name === FILE, readFile: (name) => (name === FILE ? code : undefined),
  };
  const service = ts.createLanguageService(host);
  const tree = service.getProgram().getSourceFile(FILE);
  const edits = (name, after) => service.findRenameLocations(FILE, name.getStart(tree), false, false, { providePrefixAndSuffixTextForRename: true })
    .map(({ textSpan, prefixText = "", suffixText = "" }) => [textSpan.start, textSpan.length, prefixText + after + suffixText]);
  return { tree, edits };
}
function apply(code, edits) {
  for (const [at, length, text] of edits.sort((a, b) => b[0] - a[0])) code = code.slice(0, at) + text + code.slice(at + length);
  return code;
}
function walk(ts, node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walk(ts, child, visit));
}
/** Is this identifier a use or declaration of a variable (not a property name)? */
function isVariable(ts, id) {
  const p = id.parent;
  if (ts.isPropertyAccessExpression(p) && p.name === id) return false;
  if ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p)) && p.name === id) return false;
  if (ts.isBindingElement(p) && p.propertyName === id) return false;
  return true;
}

function renameShared(ts, code, names) {
  if (!Object.keys(names).length) return code;
  const { tree, edits } = open(ts, code);
  const body = tree.statements[0].expression.expression.expression.body; // (async()=>{ body })()
  const declared = new Map();
  for (const statement of body.statements) {
    if (ts.isVariableStatement(statement)) statement.declarationList.declarations.forEach((d) => ts.isIdentifier(d.name) && declared.set(d.name.text, d.name));
    else if (ts.isFunctionDeclaration(statement)) declared.set(statement.name.text, statement.name);
  }
  const all = [];
  for (const [before, after] of Object.entries(names)) {
    if (!declared.has(before)) throw new Error(`${before} is not declared by the page`);
    if (new RegExp(`(?<![\\w$])${after}(?![\\w$])`).test(code)) throw new Error(`${after} is already used`);
    all.push(...edits(declared.get(before), after));
  }
  return apply(code, all);
}

// ---- one-letter local names --------------------------------------------------------------------------------------------
const LISTS = [ // what a list in this app holds, by the end of its name
  [/agentIds$|\bags?$|\.agents$|\blive$/, "agent"], [/mcpIds$|\.mcp$|servers$|mcpRows$/, "server"], [/gateLinks$|\bgates$/, "gate"], [/treeLinks$|\blines$/, "link"],
  [/\.concepts$|\bcons$/, "concept"], [/\.skills$|\bsk$/, "skill"], [/\.topics$|\btypes$|\btps$/, "topic"], [/\.domains$|\bds$/, "domain"],
  [/nodesById\)$|\blisted$|\bitems$|\bdrawnNodes$/, "node"], [/uiState\.(up|staged)$|\bdone$/, "upload"], [/\bchain$/, "level"], [/\.selected$/, "choice"],
  [/customGroups$|\bgroups$/, "group"], [/\.roles$/, "role"], [/\bpacks\)$/, "pack"], [/Object\.keys\([\w.]+\)$/, "key"], [/buildSCWs\(\)$|\bbubbles$/, "scw"],
  [/\bids$|multiSelected$/, "id"], [/\bwords$/, "word"], [/helpSections$/, "section"], [/\bels$|querySelectorAll\([^)]*\)\]?$/, "element"], [/\bproblems$|\bprob$/, "problem"],
  [/\bfiles$/, "file"], [/\bps$|\bpts$/, "point"], [/\blevels$|\blv$|\["mcp","agent"|\["topic","concept"/, "level"], [/split\(['"]\\n['"]\)$/, "line"], [/\bparts$/, "part"],
];
const MADE = { a: "anchor", b: "bold", button: "button", canvas: "canvas", datalist: "suggestions", details: "details", div: "box", input: "input", label: "label", option: "option",
  p: "paragraph", select: "select", small: "small", span: "span", strong: "heading", style: "style", summary: "summary", table: "table", td: "cell", textarea: "textarea", tr: "row" };
const LOOPS = new Set(["forEach", "map", "filter", "some", "every", "find", "findIndex", "flatMap"]);

/** The word for one declaration, or null when the code doesn't show what the value is. */
function wordFor(ts, tree, d) {
  const text = (node) => node.getText(tree).replace(/\s+/g, " ").trim();
  const letter = d.name.text, inList = (node) => {
    let list = node;
    while (ts.isCallExpression(list) && ts.isPropertyAccessExpression(list.expression) && /^(filter|slice|sort|concat|reverse)$/.test(list.expression.name.text)) list = list.expression.expression;
    while (ts.isParenthesizedExpression(list)) list = list.expression;
    if (ts.isArrayLiteralExpression(list) && list.elements.length === 1 && ts.isSpreadElement(list.elements[0])) list = list.elements[0].expression;
    if (ts.isBinaryExpression(list) && text(list.right) === "[]") list = list.left;
    while (ts.isParenthesizedExpression(list)) list = list.expression;
    return LISTS.find(([end]) => end.test(text(list)))?.[1] ?? null;
  };
  const propertiesUsed = (scope) => { const used = new Set(); walk(ts, scope, (n) => { if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === letter) used.add(n.name.text); }); return used; };
  const byUse = (scope) => {
    const used = propertiesUsed(scope), has = (...names) => names.some((n) => used.has(n));
    if (has("preventDefault", "clientX", "deltaY", "pointerId", "stopPropagation") || (has("target") && letter === "e")) return "event";
    if (has("kind", "raw") && has("label", "z", "concept", "desc", "x", "id")) return "node";
    if (has("append", "textContent", "className", "innerHTML", "classList")) return "element";
    return null;
  };
  if (ts.isVariableDeclaration(d)) {
    if (ts.isCatchClause(d.parent)) return "error";
    const loop = d.parent.parent;
    if (ts.isForOfStatement(loop)) return inList(loop.expression) ?? byUse(loop) ?? "item";
    if (ts.isForInStatement(loop)) return "key";
    const from = d.initializer && text(d.initializer);
    if (!from) return null;
    let m;
    if ((m = /^(?:document\.createElement|makeElement|mk|el)\((['"])(\w+)\1[^]*\)$/.exec(from)) && ts.isCallExpression(d.initializer)) return MADE[m[2]] ?? null;
    if ((m = /^byId\((['"])(\w+)\1\)$/.exec(from))) return m[2] + "Element";
    if (/^\w+\.getBoundingClientRect\(\)$/.test(from)) return "bounds";
    if (/^nodesById\[[^\]]+\]$/.test(from)) return "node";
    if (/^cpOut\(\)$/.test(from)) return "outerRadius";
    if (/^cpIn\(\)$/.test(from)) return "innerRadius";
    if (/^cpT\(\)$|^ringThickness\(\)$/.test(from)) return "thickness";
    if (/^cpHarness\(/.test(from)) return "project";
    if (/^await (fetch|cpHostReq)\(/.test(from)) return "response";
    if (/^await \w+\.json\(\)$|^JSON\.parse\(/.test(from)) return "data";
    if (/^(new Set\()/.test(from)) return "seen";
    if (/^\{\}$/.test(from)) return "result";
    if (/^\[\]$/.test(from)) return "list";
    if (/^buildSCWs\(\)$/.test(from)) return "scws";
    if (/^typeof task !==? ?['"]undefined['"] && task( && task\.lens)?/.test(from)) return "lensRoute";
    if (/^typeof task !==? ?['"]undefined['"] ?\? ?task ?: ?null$/.test(from)) return "routed";
    if (/^\w+\.(length|size)$/.test(from)) return "size";
    if (/^uiState\.bf\.topic$/.test(from)) return "topicFilter";
    if (/^uiState\.bf\.concept$/.test(from)) return "conceptFilter";
    if (/^(addPack|packPlan|removePack|upParse|parse)\(/.test(from)) return "outcome";
    if (/^graphData\.\w+\.find\(|^__CP\.graph$/.test(from)) return from === "__CP.graph" ? "graph" : /concepts/.test(from) ? "concept" : /skills/.test(from) ? "skill" : null;
    if (/^Math\.cos\(/.test(from)) return "cosine";
    if (/^Math\.sin\(/.test(from)) return "sine";
    if (/^a ?\+ ?['"]\|['"] ?\+ ?\w+$/.test(from)) return "gateKey";
    const block = d.parent.parent.parent;
    return byUse(block);
  }
  if (ts.isParameter(d)) {
    const fn = d.parent, at = fn.parameters.indexOf(d), owner = fn.parent;
    if (ts.isCallExpression(owner) && ts.isPropertyAccessExpression(owner.expression)) {
      const method = owner.expression.name.text, list = owner.expression.expression;
      if (LOOPS.has(method)) return at === 0 ? inList(list) ?? byUse(fn) ?? "item" : at === 1 ? "index" : null;
      if (method === "from" && text(list) === "Array") return at === 1 ? "index" : null;
      if (method === "sort") return at === 0 ? "first" : "second";
      if (method === "reduce") return at === 0 ? "total" : "item";
      if (method === "addEventListener") return "event";
      if (method === "replace") return "match";
    }
    if (ts.isBinaryExpression(owner) && /\.on\w+$/.test(text(owner.left))) return "event";
    return byUse(fn);
  }
  return null;
}

function renameLocals(ts, code) {
  const { tree, edits } = open(ts, code);
  const uses = new Map(); // variable name -> positions, to see what a scope already uses
  const found = [];
  walk(ts, tree, (node) => {
    if (ts.isIdentifier(node) && isVariable(ts, node)) uses.set(node.text, [...(uses.get(node.text) ?? []), node.getStart(tree)]);
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node)) && ts.isIdentifier(node.name) && node.name.text.length === 1) found.push(node);
  });
  const scopeOf = (d) => {
    if (ts.isParameter(d)) return d.parent;
    if (ts.isCatchClause(d.parent)) return d.parent;
    let node = d.parent.parent;
    if (ts.isForStatement(node) || ts.isForOfStatement(node) || ts.isForInStatement(node)) return node;
    const isVar = !(d.parent.flags & ts.NodeFlags.BlockScoped);
    while (node.parent && !(ts.isFunctionLike(node) || (!isVar && (ts.isBlock(node) || ts.isCaseBlock(node))))) node = node.parent;
    return ts.isBlock(node) && ts.isFunctionLike(node.parent) ? node.parent : node;
  };
  const taken = [], all = [];
  const free = (word, from, to) => !(uses.get(word) ?? []).some((at) => at >= from && at < to) && !taken.some((t) => t.word === word && t.from < to && from < t.to);
  for (const d of found) {
    const word = wordFor(ts, tree, d);
    if (!word) continue;
    const scope = scopeOf(d), from = scope.getStart(tree), to = scope.end;
    const capital = word[0].toUpperCase() + word.slice(1);
    const name = [word, "other" + capital, "inner" + capital, "third" + capital, "fourth" + capital].find((w) => free(w, from, to));
    if (!name) continue;
    taken.push({ word: name, from, to });
    all.push(...edits(d.name, name));
  }
  return apply(code, all);
}

function splitLongTexts(ts, code, width) {
  const tree = ts.createSourceFile(FILE, code, ts.ScriptTarget.Latest, true), long = [];
  walk(ts, tree, (node) => { if (ts.isStringLiteral(node) && node.end - node.getStart(tree) > width - 20) long.push([node.getStart(tree), node.end]); });
  return apply(code, long.map(([from, to]) => {
    const quote = code[from], parts = [""];
    for (const word of code.slice(from + 1, to - 1).split(/(?<=[ ,])/)) {
      if (parts.at(-1).length + word.length > width - 40) parts.push("");
      parts[parts.length - 1] += word;
    }
    return [from, to - from, "(" + parts.filter(Boolean).map((part) => quote + part + quote).join("+") + ")"];
  }));
}

export function readableCode(ts, code, sharedNames, width) {
  return splitLongTexts(ts, renameLocals(ts, renameShared(ts, code, sharedNames)), width);
}
