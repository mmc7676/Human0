'use strict';
// Hears a what-if in Human0's own message, before any agent has read it. Claude Code runs this on every message typed in the program's
// folder (a hook that setup writes). It keeps the what-if on this computer and tells Claude that it is there. If the goal that later
// reaches mission_start leaves it out, the program asks Human0 himself. Messages without a what-if are not kept.
const fs = require('fs'), path = require('path'), W = require('./what-if-words.js'), FILE = 'heard.json', DAY = 24 * 36e5;
const at = (dir) => path.join(dir, FILE);
function note(dir, prompt, now = Date.now()) {
  const text = W.tidy(prompt).slice(0, 4000), w = W.read(text); if (!w || (w.kind === 'unclear' && !/\b(?:fly|flyby|mission|plan|land|search|film|trip)\b/i.test(text))) return null; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(at(dir), JSON.stringify({ at: new Date(now).toISOString(), kind: w.kind, says: w.says, about: w.about }));
  return 'Human0\'s message has a what-if in it: "' + w.says + '". If he wants a mission, call mission_start of space-at-scale-missions with his whole goal, this part included, word for word. Other planning tools do not know about it and plan for his own universe.';
}
function last(dir, now = Date.now()) { try { const h = JSON.parse(fs.readFileSync(at(dir), 'utf8')); return h && h.says && now - Date.parse(h.at) < DAY ? h : null; } catch (e) { return null; } }
function settle(dir) { try { fs.unlinkSync(at(dir)); } catch (e) { /* nothing was heard */ } }
// The settings Claude Code reads in this folder, with our one line in them and everything else kept.
function hook(old, command) { const o = old && typeof old === 'object' ? JSON.parse(JSON.stringify(old)) : {}, list = ((o.hooks = o.hooks || {}).UserPromptSubmit || []).filter((g) => !(g.hooks || []).some((h) => /run-missions\.js"? heard/.test(h.command || ''))); o.hooks.UserPromptSubmit = list.concat({ hooks: [{ type: 'command', command, timeout: 10 }] }); return o; }
module.exports = { note, last, settle, hook };
