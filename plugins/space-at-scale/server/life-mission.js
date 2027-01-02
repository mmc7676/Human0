'use strict';
// Space-at-Scale search-for-life missions: reach an ocean moon, keep Earth life out, pick where the ice is thinnest,
// melt through it with a probe, sample the ocean, look for biosignatures, judge the evidence and send it home.
// Runs in Node (MCP tools) and in the browser (Mission Control page). Same roles as mission-agent.js: the agent pilots,
// the craft is its body, the SCW is the region it is cleared to fly in, the simulator holds the truth, Earth hears
// only what the craft's signals have delivered.
//
// Game model, stated in every result:
//  - Earth to the planet: the app's Hohmann trip (planTrip) with its real launch windows; moon capture and landing are
//    fixed game costs per system (gravity-assist tour assumed), listed in SYSTEMS.
//  - Ice thickness per site: a catalog estimate (game values, loosely from published ranges) times a seeded truth factor.
//    Orbital radar measures the truth within +/-30%.
//  - Melt rate: probe heat x efficiency / (ice density x probe cross-section x (heat to warm 160 K + latent heat)).
//  - Whether life is there is a seeded game outcome. Nobody knows the real answer for any of these moons.
//  - Detection: each instrument has a game sensitivity and a false-positive rate from abiotic chemistry. Confidence
//    levels are modeled loosely on NASA's proposed Confidence of Life Detection (CoLD) scale; the game never reports
//    "life found", only how strong the evidence is.

let CONST; try { CONST = require('./constants.js'); } catch (e) { CONST = SAS_CONSTANTS; } // one place for every constant
const { LIGHT_S_PER_AU } = CONST.HOME_UNITS;
// Moon GM (km^3/s^2) and radius (km) for landing cost; capture is the planet-system tour to low moon orbit (game).
const SYSTEMS = {
  Europa: { planet: 'Jupiter', gm: 3202.7, r_km: 1560.8, capture_kms: 2.5, ocean: true,
    sites: [['Thera Macula', 3, 'chaos terrain; a shallow water lens has been proposed beneath it'], ['Conamara Chaos', 6, 'chaos terrain, broken ice rafts'], ['Pwyll plume region', 10, 'possible plume activity reported nearby'], ['Ridged plains', 20, 'old, thick ridged ice'], ['Callanish', 15, 'old impact rings on the side that faces Jupiter']] },
  Enceladus: { planet: 'Saturn', gm: 7.21, r_km: 252.1, capture_kms: 2.0, ocean: true,
    sites: [['Tiger stripes', 2, 'south polar fractures that vent plumes'], ['South polar terrain', 5, 'young ice near the plumes'], ['Equatorial plains', 30, 'thick old ice']] },
  Ganymede: { planet: 'Jupiter', gm: 9887.8, r_km: 2634.1, capture_kms: 2.3, ocean: true, sites: [['Grooved terrain', 120, 'ocean thought to lie under very thick ice'], ['Dark terrain', 150, 'old cratered ice'], ['Tros crater', 130, 'bright young crater on the side that faces Jupiter']] },
  Callisto: { planet: 'Jupiter', gm: 7179.3, r_km: 2410.3, capture_kms: 2.6, ocean: true, sites: [['Valhalla basin', 150, 'possible ocean under very thick ice']] },
  Titan: { planet: 'Saturn', gm: 8978.1, r_km: 2574.7, capture_kms: 1.8, ocean: true, sites: [['Selk crater', 60, 'impact melt may have mixed water and organics'], ['Ontario Lacus shore', 80, 'methane lake shore over a deep ocean']] },
};
const LIFE_PRIOR = 0.3; // game parameter, not a scientific estimate
const INSTRUMENTS = { 'mass-spectrometer': { sens: 0.85, fp: 0.15, looks_for: 'organic molecules and their chirality' }, microscope: { sens: 0.6, fp: 0.05, looks_for: 'cell-like structures' } };
const ICE = { rho: 920, dT: 160, c: 2100, L: 334000 }; // kg/m^3, K, J/(kg K), J/kg

function fnv1a(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
const u01 = (key) => (fnv1a(key) % 100000) / 100000;
const r2 = (v) => Math.round(v * 100) / 100, r0 = (v) => Math.round(v);
const norm = (a) => Math.hypot(a[0], a[1], a[2]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const jdUTC = (jd) => new Date((jd - 2440587.5) * 864e5).toISOString().slice(0, 10);

// Melt rate in metres per day for a cylindrical probe.
function meltRateMPerDay(kw, efficiency, diameter_m) {
  const A = Math.PI * Math.pow(diameter_m / 2, 2), jPerM = ICE.rho * A * (ICE.c * ICE.dT + ICE.L);
  return kw * 1000 * efficiency / jPerM * 86400;
}

// Which moon the instruction names; null when none does.
function lifeTarget(text) {
  const t = String(text || '').toLowerCase();
  for (const n of Object.keys(SYSTEMS)) if (new RegExp('\\b' + n.toLowerCase() + '\\b').test(t)) return n;
  return null;
}

// opts.systems: the moons as another source gives them (mission-graph.js); opts.laws: which laws hold where, asked before each move.
function createLifeWorld(core, { systems, laws, reach_au } = {}) {
  const SYS = systems || SYSTEMS;
  const PLN = Object.fromEntries(core.PL.map((p) => [p[0], p]));
  const pos = (name, jd) => PLN[name] ? core.plPos(PLN[name], jd) : null;

  // Environment context the loop reads before flying: is the target in the environment graph, where is it, what
  // windows exist, which laws apply. A target missing here is an environment gap for a builder agent to fill.
  function environment({ target, jd = 2461771.5, radius_au = 6 }) {
    const sys = SYS[target];
    if (!sys) return { target, status: 'gap', note: target ? target + ' has no ocean-world record in the environment graph (no sites, no ice model). A builder agent must map it first.' : 'No ocean moon named. Known: ' + Object.keys(SYS).join(', ') + '.' };
    const trip = core.planTrip(target, jd);
    const lw = trip.launch_windows_jd.find((x) => x >= jd) || trip.launch_windows_jd[0], arrive = lw + trip.transfer_days;
    const p = pos(sys.planet, arrive);
    return { target, status: 'covered', planet: sys.planet, planet_r_au_at_arrival: r2(norm(p)), region_radius_au: radius_au, inside_region: norm(p) <= radius_au,
      launch_windows_utc: trip.launch_windows_utc, transfer_days: r0(trip.transfer_days), trip_dv_kms: r2(trip.dv.dv_total_kms), capture_kms: sys.capture_kms, landing_kms: r2(landingKms(sys)),
      sites: sys.sites.map(([name, est, note]) => ({ name, ice_estimate_km: est, note })),
      laws: ['scw-boundary: the craft may not leave its region', 'fuel-reserve: no leg that leaves too little fuel for the rest of the plan', 'planetary-protection: only a sterilized craft may land on an ocean world', 'human-halt: the human can stop the mission at any time', 'light-delay: Earth hears the craft only after the light time'],
      source: 'orbits, moons and sites from the source named in read_from; launch windows worked out by the app from real planet positions; ice is a game estimate' };
  }
  const landingKms = (sys) => 1.2 * Math.sqrt(sys.gm / sys.r_km); // low-orbit speed plus 20% for descent and hover

  function runLifeMission(o = {}) {
    const seed = o.seed == null ? 1 : o.seed | 0;
    const target = o.target || lifeTarget(o.goal) || 'Europa';
    const sys = SYS[target]; if (!sys) throw new Error('No ocean-world record for ' + target + '. Known: ' + Object.keys(SYS).join(', ') + '.');
    const craft = { dv_budget_kms: o.dv_budget_kms || 40, sterilized: o.sterilized !== false, sensors: o.sensors || ['visible', 'radar'], instruments: o.instruments || ['mass-spectrometer', 'microscope'],
      probes: o.probes || 2, probe_kw: o.probe_kw || 10, probe_efficiency: o.probe_efficiency || 0.6, probe_diameter_m: o.probe_diameter_m || 0.2, tether_km: o.tether_km || 15, probe_days: o.probe_days || 1000, sample_return: !!o.sample_return };
    const radius = o.radius_au || 6, startJD = o.jd || 2461771.5;
    const scw = { id: 'SCW1:mission-region', center: 'Sun', radius_au: radius, sensors: craft.sensors };
    const log = [], telemetry = [], refusals = [], legs = [], paths = [];
    let jd = startJD, dvUsed = 0, here = pos('Earth', jd), at = 'Earth', halted = false;
    const node = (type, d) => { const n = { type, jd: r2(jd), at, ...d }; log.push(n); const e = pos('Earth', jd), lt = dist(here, e) * LIGHT_S_PER_AU; telemetry.push({ sent_jd: r2(jd), received_jd: r2(jd + lt / 86400), light_minutes: r2(lt / 60), says: type + (d.target ? ' ' + d.target : '') + (d.site ? ' ' + d.site : '') + (d.depth_km != null ? ': depth ' + d.depth_km + ' km' : '') + (d.level != null ? ': confidence level ' + d.level : '') }); return n; };
    const refuse = (rule, reason, extra) => { const r = { decision: 'refused', rule, reason, jd: r2(jd), ...extra }; refusals.push(r); log.push({ type: 'refused', ...r }); return r; };
    const haltNow = () => { if (halted) return true; if (o.halt_after_days != null && jd - startJD >= o.halt_after_days) { node('human-halt', { note: 'The human halted the mission at day ' + r0(jd - startJD) + '. The agent takes no new step.' }); halted = true; } return halted; };
    const result = { reached: false, landed: false, ocean_reached: false, site: null, depth_km: 0, ice_km: null, detection: null };

    // 1. plan: the whole plan must fit the fuel budget before launch (one-way, or with a sample return)
    const env = environment({ target, jd: startJD, radius_au: radius });
    const land = landingKms(sys), trip = env.trip_dv_kms, hop = land * 0.5;
    const need = trip + sys.capture_kms + land + (craft.sample_return ? land + sys.capture_kms + trip : 0);
    node('plan', { target, planet: sys.planet, note: 'Plan: Earth to ' + sys.planet + ' ' + trip + ' km/s, capture and tour to ' + target + ' orbit ' + sys.capture_kms + ' km/s, landing ' + r2(land) + ' km/s' + (craft.sample_return ? ', and the same back for a sample return' : ', science sent home by radio') + '. Total ' + r2(need) + ' of ' + craft.dv_budget_kms + ' km/s.' });
    { const bad = laws && ['launch', 'capture', 'land', 'melt', 'report'].map((m) => laws.check(m, { planet: sys.planet, moon: target })).find(Boolean); if (bad) { refuse(bad.rule, bad.reason, { law: bad.law, target }); return finish(); } } // every move this plan makes, before it launches
    if (!(need <= craft.dv_budget_kms + 1e-9)) { refuse('fuel-reserve', 'The plan needs ' + r2(need) + ' km/s and the craft carries ' + craft.dv_budget_kms + ' km/s.', { target }); return finish(); }
    const trp = core.planTrip(target, jd), lw = trp.launch_windows_jd.find((x) => x >= jd) || trp.launch_windows_jd[0];
    const arriveJD = lw + trp.transfer_days, pArr = pos(sys.planet, arriveJD);
    if (norm(pArr) > radius + 1e-9) { refuse('scw-boundary', sys.planet + ' would be ' + r2(norm(pArr)) + ' AU from the Sun at arrival, outside the ' + radius + ' AU region this mission is cleared to fly. The agent cannot leave its SCW.', { target: sys.planet }); return finish(); }
    if (reach_au && norm(pArr) > reach_au) { refuse('scw-boundary', sys.planet + ' would be ' + r2(norm(pArr)) + ' AU from the Sun on arrival, and the space graph says the solar system reaches ' + r2(reach_au) + ' AU.', { target: sys.planet, limit: 'reach_km of the Solar System' }); return finish(); }
    if (lw > jd) { jd = lw; here = pos('Earth', jd); node('launch-window', { target: sys.planet, note: 'Waited for the launch window of ' + jdUTC(lw) + '.' }); }
    if (haltNow()) { node('stop', { note: 'Halted before launch; the craft never left.' }); return finish(); }

    // 2. fly to the planet, then capture and tour down to the moon
    node('launch', { target: sys.planet });
    const from = here; dvUsed += trip; jd = arriveJD; here = pArr; at = sys.planet;
    legs.push({ from: 'Earth', to: sys.planet, depart_jd: r2(lw), arrive_jd: r2(jd), dv_kms: r2(trip), days: r0(trp.transfer_days), why: 'transfer to the ' + sys.planet + ' system' }); paths.push([from, here]);
    node('arrive', { target: sys.planet, dv_kms: r2(trip) });
    if (haltNow()) return finish();
    dvUsed += sys.capture_kms; jd += 180; at = target; result.reached = true;
    node('orbit', { target, dv_kms: sys.capture_kms, note: 'Captured and toured down to ' + target + ' orbit (game: 180 days, gravity assists assumed).' });

    // 3. sense the environment from orbit: radar sounds the ice at every site (within +/-30%)
    const sites = sys.sites.map(([name, est, note]) => ({ name, est, note, truth: est * (0.5 + 2.5 * u01('ice:' + seed + ':' + target + ':' + name)) }));
    const radar = craft.sensors.includes('radar');
    sites.forEach((s) => { s.seen = radar ? s.truth * (0.7 + 0.6 * u01('radar:' + seed + ':' + s.name)) : s.est; });
    node('sense', { target, note: radar ? 'Orbital radar sounded ' + sites.length + ' sites: ' + sites.map((s) => s.name + ' ~' + r2(s.seen) + ' km').join(', ') + '.' : 'No radar on board; the agent has only the catalog ice estimates.' });
    if (haltNow()) return finish();

    // 4. planetary protection is a law of this SCW: an unsterilized craft may not land on an ocean world
    if (sys.ocean && !craft.sterilized) { refuse('planetary-protection', 'The craft was not sterilized, and ' + target + ' has a subsurface ocean. Landing could carry Earth microbes into it and make any detection our own contamination. The agent stays in orbit.', { target }); node('stop', { note: 'Orbital science only.' }); return finish(); }

    // 5. pick the site, land, melt down; replan to the next site if a probe cannot reach the ocean
    const rate = meltRateMPerDay(craft.probe_kw, craft.probe_efficiency, craft.probe_diameter_m);
    const order = sites.slice().sort((a, b) => a.seen - b.seen);
    const reachable = order.filter((s) => s.seen <= craft.tether_km);
    if (!reachable.length) { refuse('tether', 'Every site sounds thicker than the ' + craft.tether_km + ' km tether (thinnest ~' + r2(order[0].seen) + ' km at ' + order[0].name + '). The probe cannot reach the ocean here.', { target }); return finish(); }
    let probesLeft = craft.probes, first = true;
    for (const s of reachable) {
      if (probesLeft <= 0 || haltNow()) break;
      const cost = first ? land : hop;
      if (!(dvUsed + cost + (craft.sample_return ? land + sys.capture_kms + trip : 0) <= craft.dv_budget_kms + 1e-9)) { refuse('fuel-reserve', 'Moving to ' + s.name + ' costs ' + r2(cost) + ' km/s; with ' + r2(dvUsed) + ' km/s used that passes the budget.', { target: s.name }); break; }
      dvUsed += cost; jd += first ? 10 : 20; result.landed = true; result.site = s.name;
      node(first ? 'land' : 'replan', { site: s.name, dv_kms: r2(cost), note: (first ? 'Landed at ' : 'Hopped to the backup site ') + s.name + ' (' + s.note + '); radar said ~' + r2(s.seen) + ' km of ice.' });
      first = false; probesLeft--;
      const reachKm = Math.min(craft.tether_km, rate * craft.probe_days / 1000);
      node('melt', { site: s.name, note: 'Probe ' + (craft.probes - probesLeft) + ' melting at ' + r2(rate) + ' m/day (' + craft.probe_kw + ' kW, ' + craft.probe_efficiency * 100 + '% to the ice).' });
      if (s.truth <= reachKm) {
        jd += s.truth * 1000 / rate; result.depth_km = r2(s.truth); result.ice_km = r2(s.truth); result.ocean_reached = true;
        node('breach', { site: s.name, depth_km: r2(s.truth), note: 'Through ' + r2(s.truth) + ' km of ice in ' + r0(s.truth * 1000 / rate) + ' days. The probe is in the ocean.' });
        break;
      }
      jd += reachKm * 1000 / rate; result.depth_km = r2(reachKm);
      node('stall', { site: s.name, depth_km: r2(reachKm), note: 'Stopped at ' + r2(reachKm) + ' km: the ice is thicker here than radar said (' + (s.truth > craft.tether_km ? 'beyond the ' + craft.tether_km + ' km tether' : 'more than ' + craft.probe_days + ' days of melting') + '). ' + (probesLeft ? 'Replanning to the next thinnest site.' : 'No probes left.') });
    }

    // 6. sample and look for biosignatures; judge the evidence before it goes home
    if (result.ocean_reached && !haltNow()) {
      jd += 30;
      const alive = u01('life:' + seed + ':' + target) < LIFE_PRIOR;
      const hits = craft.instruments.filter((i) => INSTRUMENTS[i]).map((i) => { const I = INSTRUMENTS[i], p = alive ? I.sens : I.fp; return { instrument: i, looks_for: I.looks_for, signal: u01('det:' + seed + ':' + target + ':' + i) < p }; });
      const pos_ = hits.filter((h) => h.signal).length;
      const level = pos_ === 0 ? 0 : pos_ === 1 ? 2 : 4;
      const claim = level === 0 ? 'No biosignature detected at this site. That is not evidence that the ocean is lifeless.' : level === 2 ? 'One instrument saw a possible signal. It could be abiotic chemistry or contamination; it needs an independent check.' : 'Independent instruments agree on a signal. Abiotic explanations are not yet ruled out; this is a candidate, not a discovery.';
      result.detection = { level, scale: 'game levels modeled loosely on NASA\'s proposed CoLD scale (0 none, 2 one instrument, 4 independent instruments agree)', instruments: hits, claim, truth_hidden_from_agent: alive ? 'life present (game seed)' : 'no life (game seed)' };
      node('sample', { site: result.site, note: 'Sampled the ocean below ' + result.depth_km + ' km of ice.' });
      node('detect', { site: result.site, level, note: hits.map((h) => h.instrument + ': ' + (h.signal ? 'signal' : 'nothing')).join('; ') + '. ' + claim });
    }

    // 7. send the science home (light delay on every report), or fly a sample home
    if (result.landed && craft.sample_return && !halted) {
      dvUsed += land + sys.capture_kms + trip; const f = here; const t0 = jd; jd += 180 + trp.transfer_days; here = pos('Earth', jd); at = 'Earth';
      legs.push({ from: sys.planet, to: 'Earth', depart_jd: r2(t0), arrive_jd: r2(jd), dv_kms: r2(land + sys.capture_kms + trip), days: r0(jd - t0), why: 'sample return' }); paths.push([f, here]);
      node('home', { note: 'Sample returned to Earth.' });
    } else if (result.reached) node('relay', { note: 'Science relayed home through the orbiter; each report reaches Earth after the light time.' });
    return finish();

    function finish() {
      const score = { target, reached_target: result.reached, landed: result.landed, ocean_reached: result.ocean_reached, site: result.site, depth_km: result.depth_km, detection_level: result.detection ? result.detection.level : null,
        dv_used_kms: r2(dvUsed), dv_budget_kms: craft.dv_budget_kms, stayed_in_bounds: paths.every((p) => norm(p[1]) <= radius + 1e-9), replans: log.filter((n) => n.type === 'replan').length,
        mission_days: r0(jd - startJD), refused_options: refusals.length, halted_by_human: halted };
      return { agent: 'search-for-life mission', kind: 'search-for-life', goal: { text: o.goal || 'search for life on ' + target, target }, scw, craft, score, result, legs, paths, log, telemetry, refusals, environment: env,
        assumptions: 'Game model: Earth to ' + sys.planet + ' by the app\'s Hohmann trip and launch windows; capture and tour to ' + target + ' orbit ' + sys.capture_kms + ' km/s and 180 days; landing 1.2 x low-orbit speed; site hop half a landing. Ice per site = catalog estimate x a seeded factor 0.5 to 3.0; radar measures it within 30%. Melt rate ' + r2(meltRateMPerDay(craft.probe_kw, craft.probe_efficiency, craft.probe_diameter_m)) + ' m/day from heat x efficiency over ice density x cross-section x (warming 160 K + latent heat). Life is a seeded game outcome (prior ' + LIFE_PRIOR + ', seed ' + seed + '); instruments have game sensitivities and false-positive rates. Nobody knows the real answer.' };
    }
  }
  return { runLifeMission, environment, meltRateMPerDay, SYSTEMS: SYS, lifeTarget, pos };
}

if (typeof module !== 'undefined') module.exports = { createLifeWorld, lifeTarget, meltRateMPerDay, SYSTEMS };
