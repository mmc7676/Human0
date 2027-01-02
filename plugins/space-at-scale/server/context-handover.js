'use strict';
// Hands an approved topic to the Maxey0 Context Server the only way it takes one: as a source file its own build reads.
// The live server has no tool that writes. It changes when Human0 builds and deploys it. This adds a file and one line, and changes nothing else.
const fs = require('fs'), path = require('path');
const DOMAIN = 'engineering'; // where the Context Plane keeps spaceflight: the topic aeronautics-and-astronautics is there
// dir: apps/maxey0-context-plane in a copy of the human0 repository.
function createHandOver(dir) {
  const home = ['SCW3', 'SCW1'].map((n) => path.join(dir, n)).find((d) => fs.existsSync(path.join(d, 'sources', 'packs')) && fs.existsSync(path.join(d, 'ontology.spec.json'))); if (!home) throw new Error(dir + ' is not the Context Plane\'s source folder: it should hold SCW3\\sources\\packs and SCW3\\ontology.spec.json.');
  const packs = path.join(home, 'sources', 'packs'), spec = path.join(home, 'ontology.spec.json');
  function write(pack) {
    if (!/^[a-z][a-z0-9-]{1,80}$/.test(String(pack && pack.id))) throw new Error('A topic\'s id is lowercase words joined by hyphens.');
    const file = path.join(packs, pack.id + '.pack.json'), text = JSON.stringify(pack, null, 1) + '\n', was = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null, same = was !== null && JSON.stringify(JSON.parse(was)) === JSON.stringify(pack); if (was !== null && !same) throw new Error('The Context Plane already has another topic called ' + pack.id + '. It was left as it is.');
    const s = fs.readFileSync(spec, 'utf8'), at = JSON.parse(s).regroup, has = at && at.pack_domains && Object.hasOwn(at.pack_domains, pack.id); if (!at || !at.pack_domains) throw new Error('ontology.spec.json has no place for a new topic (regroup.pack_domains).');
    let next = s; if (!has) { next = s.replace(/("pack_domains"\s*:\s*\{)(\s*)(\}|")/, (m, a, sp, b) => a + '\n   ' + JSON.stringify(pack.id) + ': ' + JSON.stringify(DOMAIN) + (b === '}' ? '\n  }' : ',\n   "')); const o = JSON.parse(next); if (o.regroup.pack_domains[pack.id] !== DOMAIN) throw new Error('The topic could not be placed in ontology.spec.json.'); delete o.regroup.pack_domains[pack.id]; if (JSON.stringify(o) !== JSON.stringify(JSON.parse(s))) throw new Error('ontology.spec.json would have changed in another place too, so it was left alone.'); }
    if (!same) fs.writeFileSync(file, text); if (!has) fs.writeFileSync(spec, next); return { topic: pack.id, file, placed_in: has || DOMAIN, changed: !same || !has };
  }
  return { where: dir, write };
}
module.exports = { createHandOver, DOMAIN };
