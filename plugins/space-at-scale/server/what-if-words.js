'use strict';
// Finds the "what if" in a goal, by code, before anything else reads the goal. A goal with one never flies as a normal mission.
//
// On December 30, 2026 a limit that stood only in plain words was skipped by the agent that read them. So nothing here depends on an
// agent noticing. The words are matched, the part that was changed is cut out whole, and what is left is the mission.
//
//   read(text) -> null, or { kind, says, about, mission }
//     kind     'event'     something in the past never happened, or was never there
//              'constant'  a constant of nature has another value (docs/WHAT-IF-UNIVERSE.md)
//              'unclear'   the words change something, and code can't tell what. Nobody guesses: the mission stops and asks
//     says     the changed part, in his own words
//     about    the thing that never happened, such as "the late heavy bombardment"
//     mission  the goal with the changed part taken out
const tidy = (s) => String(s || '').normalize('NFC').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
const FRAME = "(?:please )?(?:act|behave|plan|pretend|imagine|suppose|supposing|assume|assuming|say|picture|think|treat it|let's say|let us say|let's pretend)(?: (?:like|as if|as though|that|this))*|as if|as though|what if|what would happen if|if|in (?:a|the) (?:universe|world|solar system|history|timeline) (?:where|in which|with|without)|(?:a|the) (?:universe|world|solar system|history|timeline) (?:where|in which)|given that|had it been that|since";
const NEVER = "(?:had |has |have |would have |was |were )?never (?:happened|occurred|took place|taken place|existed|formed|hit|struck|come|came|been|was|were|be|migrated|moved|arrived|collided|happen|occur|exist|form)|(?:did not|didn't|had not|hadn't|has not|hasn't|have not|haven't|was not|wasn't|were not|weren't) (?:happen(?:ed)?|occur(?:red)?|take place|taken place|exist(?:ed)?|form(?:ed)?|hit|struck|strike|come|came|been|there|migrated?|moved?|collided?|arrived?)|(?:is|was|were|had been) (?:absent|missing|gone|undone|removed|erased)|(?:never|nevr|nver|neve) (?:hap+en+(?:d|ed|ing)?|did happen|was|occur+ed)|(?:did ?n'?t|does ?n'?t|do ?n'?t|had ?n'?t|was ?n'?t|is ?n'?t|ain't|did not|does not|had not|was not|is not) (?:hap+en(?:ed)?|occur(?:red)?|exist(?:ed)?|a thing|real|form(?:ed)?)|fail(?:ed|s)? to (?:form|happen|occur|exist)|never having (?:happened|occurred|existed|formed)|not (?:having )?happen(?:ed|ing)?";
const EVENT = '(?:bombardments?|impacts?|collisions?|instabilit(?:y|ies)|migrations?|extinctions?|cataclysms?|eruptions?|supernova[es]?|mergers?|captures?|resurfacing|flood(?:s|ing)?|giant impact|big bang|inflation|reionization|glaciations?|ice ages?|strike)';
const CONSTANT = '(?:speed of light|light ?speed|gravity|gravitational constant|planck(?:\'s)? constant|boltzmann(?:\'s)? constant|fine[- ]structure constant|charge of (?:the|an) electron|electron(?:\'s)? (?:mass|charge)|mass of (?:the|an) electron|constants? of nature|expansion rate|hubble constant|strong force|weak force)';
const OTHER = '(?:is|was|were|are|be|had been) (?:half|twice|double|triple|\\d|a (?:half|third|quarter|tenth)|ten times|stronger|weaker|slower|faster|zero|different|cut|changed|less|more|higher|lower)|(?:halved|doubled|tripled)';
const re = (s, f = 'i') => new RegExp(s, f);

// Things of the deep past, by name. A goal that names one together with a word that takes away or changes is never a normal mission.
const DEEP = "(?:(?:late )?(?:heavy )?bombardments?|lhb|bombarded|giant impacts?|big impacts?|moon-forming impacts?|asteroid hits|theia|big bang|cosmic inflation|reionization|(?:giant[- ])?planet(?:ary|s'?|'s)? (?:migration|instability)|migration of (?:the )?[\\w ]{0,20}planets?|(?:jupiter|saturn|neptune|uranus)(?:'s)? (?:migration|instability)|grand tack|chicxulub|dinosaurs?|dinosaur[- ]killing impact|(?:mass )?extinctions?|cataclysm|great dying|snowball earth)";
const TAKE = "(?:erase|skip|remove|ignore|delete|undo|cancel|prevent|stop|avoid|turn off|leave out|take (?:out|away|off)|forget(?: about)?|minus|without|no|zero|excluding|except(?: for)?|but for|not counting|never had|in the absence of|(?:if it |it )?(?:weren't|wasn't|were it not|had it not been|not) for|there (?:was|is|were) no|there's no|never (?:a|an|any)|(?:had )?there been no)";
const CHANGE = re("\\b(?:" + TAKE + "|never|nevr|nobody|nothing|none|neither|nor|not|\\w+n't|(?:did|does|was|is|had|were|has|would)nt|absent|missing|missed|gone|removed|erased|later|earlier|instead|avoided|escaped|untouched|fails?|failed|out of|like|as if|as though|what if|pretend|imagine|suppose|assume)\\b");
const BODY = "(?:moon|jupiter|saturn|sun|earth|mars|venus|mercury|uranus|neptune|pluto|asteroid belt)";
// The rest of what stops a goal: a body taken away, a planet that kept or lost something, light or gravity at another strength, and any
// "pretend", "as if" or "what if" that is not about the craft, the view or who is speaking.
const AMOUNT = "(?:half|twice|double|triple|a (?:third|quarter|tenth)|ten times|slower|faster|stronger|weaker|zero)";
const MARKS = [
  "\\b(?:without|no|if there (?:was|were) no|had there been no|remove|erase|delete|take away) (?:the |a |an |any )?" + BODY + "\\b(?!['-]|\\s+(?:assist|flyby|landing|mission|approach|crash|orbit|trip|swing))", "\\b" + BODY + " (?:did ?n'?t|had ?n'?t|was ?n'?t|is ?n'?t|does ?n'?t) (?:exist|form|there)",
  "\\b(?:still (?:has|had)|(?:had )?kept|never lost|(?:had ?n'?t|had not) lost) (?:its|an?|the)?\\s?(?:own )?(?:oceans?|water|atmosphere|air|magnetic field|magnetism|rings?|moons?)", "\\bnothing (?:had |has )?(?:ever )?(?:hit|struck)\\b", "\\b(?:without|no) (?:any )?craters\\b",
  "\\b" + AMOUNT + " (?:the )?(?:gravity|speed of light|light ?speed|gravitational constant)\\b(?! assist)", "\\b(?:gravity|light)(?: (?:is|was|were|at|being|had been|goes|went|moves|moved|runs|ran))+ (?:\\w+ )?" + AMOUNT + "\\b",
  "\\b(?:act|behave|pretend|imagine|imagining|suppose|supposing|assume|assuming)\\b(?!(?: (?:like|as if|as though|that))* (?:you|we|i|a|an|standing|sitting|flying|seen|viewed|from|the (?:craft|camera|view|surface|fuel|heater|ship|probe|rover|lander|window|ice|crew|signal|radio|pictures?))\\b)(?= \\w)", "\\bas (?:if|though)\\b(?! (?:you|we|i|a|an|standing|sitting|flying|seen|viewed|from|by|the (?:craft|camera))\\b)", "\\b(?:what if|what would (?:happen|have happened) if)\\b(?! (?:you|we|i|the (?:craft|camera|heater|signal|radio))\\b)",
  "\\bcounterfactual", "\\balternat(?:e|ive) (?:history|universe|timeline|past)", "\\b(?:universe|world|timeline|history|solar system) (?:where|in which|without|with no|that never)\\b",
].map((x) => re(x));
const OURS = /\b(?:my|our|we|i|last|flights?|missions?|save|map|camera|craft|plan|landings?|launch|signal|pictures?|rocks?|one|place|report)\b/i, ASKS = /\b(?:signs?|evidence|proof|prove|whether|find out|test if|check if)\b/i;
const FILLER = /(?:^|(?<=[,.;?!]\s))(?:(?:so|okay|ok|well|um+|uh+|hey|claude|like|right|oh|and|alright|yeah|now|basically)\b[, ]*)+(?=\S)/gi, ASIDE = /,?\s*\b(?:you know|i mean|like i said|kind of|sort of)\b,?/gi;

function clauses(text) { return text.split(/(?<=[.?!;])\s+|\s*,\s*(?=(?:and |then |now |so )?(?:plan|fly|send|find|search|film|design|make|go|launch|act|pretend|imagine|suppose|assume|as if|as it)\b)|\s+(?=and (?:then )?(?:plan|fly|send|find|search|film|design|launch|go)\b)|,?\s+(?:but|except)(?: that)?\s+(?=[^,.;?!]*\b(?:never|n't|not|no|gone|without|skip|remove|erase)\b)|\s*,\s*(?=(?:the |a )?[^,.;?!]{0,60}\b(?:never happened|(?:did not|didn't|didnt) happen))/i).map((s) => s.trim()).filter(Boolean); }

// "... if X never happened": X runs from the last word that opens a what-if to the "never". With no such word, X is the whole start of the
// sentence, unless that start is an order ("Find where life never formed"), which code can't take apart.
const OPENS = re('\\b(?:' + FRAME + '|where|in which)\\s+', 'gi'), ORDER = /^(?:please )?(?:plan|fly|find|look|search|send|film|land|go|make|show|tell|explore|visit|reach|survey|design|launch|map|return|bring|mine|take)\b/i;
function never(c) {
  const n = re('\\b(?:' + NEVER + ')\\b').exec(c); if (!n) return null; let from = 0, open = null, o; OPENS.lastIndex = 0;
  while ((o = OPENS.exec(c)) && o.index + o[0].length < n.index) { open = o; from = o.index + o[0].length; }
  const mid = re('^(.*\\b(?:flyby|mission|fly|trip|plan)\\b.*?\\s(?:with|had|like|if|where|and)\\s+)(?=(?:the |a |an )?(?:' + DEEP + '|' + BODY + ')\\b)').exec(c.slice(from, n.index)); if (mid) { from += mid[1].length; open = { index: from, 0: '' }; }
  const about = tidy(c.slice(from, n.index)), over = /(?:hit|struck|strike|collided|come|came|been)$/i.test(n[0]) ? (/^[^,.;?!]{0,60}/.exec(c.slice(n.index + n[0].length)) || [''])[0] : '', m = c.slice(open ? open.index : 0, n.index + n[0].length) + over;
  const deep = re('\\b(?:' + DEEP + '|' + BODY + ')\\b').test(about); if (/\b(?:we|i|you|they) (?:have |had )?$/i.test(about + ' ')) return null; if (!deep && (OURS.test(about) || ORDER.test(about) || (open && /^(?:where|in which)\s*$/i.test(open[0]) && !/^the /i.test(about)))) return null; if (ASKS.test(c.slice(0, n.index)) || (!open && ORDER.test(about))) return { kind: 'unclear', about: null, m }; const did = /(migrated?|moved?|collided?|arrived?)$/i.exec(n[0]); return about ? { kind: 'event', about: tidy(about + (over.trim() ? ' hitting ' + over.trim() : did ? ' ' + did[1].replace(/e?d?$/i, '') + 'ing' : '')), m } : null;
}

function read(input) {
  const text = tidy(tidy(input).replace(ASIDE, ' ').replace(FILLER, '')).replace(/\b(happened|happen),? right\b/gi, '$1'); if (!text) return null; const found = [], keep = [];
  for (const c of clauses(text)) {
    let rest = c, hit = null;
    const event = never(c);
    const absent = re("\\b" + TAKE + "\\s+((?:the |a |an |any |all those |all the )?" + DEEP + "(?: (?:that|which|of) [^,.;?!]{2,60}?)?)(?: ever happened| from (?:history|the past))?(?= (?:and|then|so|but|or|nor|with|as)\\b|\\s*[,.;?!]|\\s*$| (?:plan|how)\\b)").exec(c) || re("\\b(?:without|if not for|with no) (the (?:[\\w'-]+ ){0,4}?" + EVENT + "(?: (?:that|which|of) [^,.;?!]{2,60})?)").exec(c) || re("\\bwith (the " + DEEP + ") (?:taken out|removed|left out|gone)\\b").exec(c) && { ...re("\\bwith (the " + DEEP + ") (?:taken out|removed|left out|gone)\\b").exec(c) };
    const constant = re('((?:the )?' + CONSTANT + ')(?! assist| well| of (?:' + BODY + '|[A-Z]))[^,.;?!]{0,24}?' + OTHER + '[^,.;?!]*').exec(c);
    if (constant) hit = { kind: 'constant', about: constant[1], m: constant[0] };
    else if (event) hit = event;
    else if (absent) hit = { kind: 'event', about: absent[1], m: absent[0] };
    if (hit) {
      // the frame may stand further left than the match, as in "plan it as it would be if X never happened"
      const i = c.indexOf(hit.m), before = c.slice(0, i).replace(re("(?:,?\\s*(?:and\\s+)?(?:" + FRAME + "|as it would (?:be|have been|look)(?: if)?|the way it would (?:be|have been)(?: if)?|how it would (?:be|have been)(?: if)?))+\\s*$"), '').replace(/,?\s*in (?:a|the) (?:universe|world|solar system|history|timeline)\s*$/i, '').replace(/,?\s*as it (?:would|might|could) (?:be|have been|look)\s*$/i, ''), after = c.slice(i + hit.m.length);
      hit.about = hit.about && clean(hit.about); if (hit.about && hit.about.split(' ').length < 9 && /\b(?:late heavy bombardment|lhb)\b/i.test(hit.about) && !re('\\b(?:and|or|nor)\\b').test(hit.about)) hit.about = 'the late heavy bombardment'; hit.says = tidy(c.slice(before.length, i + hit.m.length)); found.push(hit); rest = tidy(before + ' ' + after);
    }
    if (rest.replace(/^(?:and|then|so|now|please)\b|[^a-z]/gi, '').length > 2) keep.push(rest);
  }
  const mission = tidy(keep.join(' ').replace(/^(?:and|then|so|now)\s+/i, '').replace(/\s+([.,;?!])/g, '$1')).replace(/^[\s,;.]+/, '').replace(/(?:[\s,;.]|\b(?:with|had|like|if|where|and|but|that|in which|as it would be|in a universe that)\s*$)+$/i, '');
  if (!found.length) return (re('\\b' + DEEP + '\\b').test(text) && CHANGE.test(text)) || MARKS.some((m) => m.test(text)) ? { kind: 'unclear', says: text, about: null, mission: null } : null;
  const same = new Map(); found.forEach((f) => { const k = f.kind + ' ' + key(f.about || ''); if (!same.has(k)) same.set(k, f); });
  if (found.some((f) => f.kind === 'unclear')) return { kind: 'unclear', says: text, about: null, mission: null }; const all = [...same.values()], more = re('\\b' + DEEP + '\\b').exec(mission), two = re(DEEP + '[^,.;?!]{0,30}\\b(?:and|or|nor)\\b[^,.;?!]{0,20}' + DEEP).exec(all[0].about || ''); if (all.length === 1 && (more || two || MARKS.some((m) => m.test(mission)) || re(CONSTANT + '[^,.;?!]{0,24}?' + OTHER).test(mission))) return { kind: 'unclear', says: text, about: null, mission, several: [all[0].about, more ? more[0] : two ? 'more than one event' : mission] }; if (all.length > 1) return { kind: 'unclear', says: all.map((f) => f.says).join('; '), about: null, mission, several: all.map((f) => f.about) };
  if (!key(all[0].about) || /^(it|this|that|they|he|she|we|you|i)$/i.test(key(all[0].about))) return { kind: 'unclear', says: all[0].says, about: null, mission };
  return { kind: all[0].kind, says: all[0].says, about: all[0].about, mission };
}
const clean = (s) => tidy(s).replace(re('^(?:' + FRAME + ')\\s+'), '').replace(/^(?:(?:and|then|so|that|like)\s+)+/i, '').replace(/,\s*(?:it|that)?\s*$/i, '');
// The same thing said two ways: "The Late Heavy Bombardment" and "late heavy bombardment".
const key = (s) => tidy(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/^(?:the|a|an|any|this|that)\s+/, '').replace(/\s+/g, ' ').trim();
const slug = (s) => key(s).replace(/ /g, '-').slice(0, 60).replace(/-$/, '');
module.exports = { read, key, slug, tidy };
