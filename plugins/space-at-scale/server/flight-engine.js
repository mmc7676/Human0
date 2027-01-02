'use strict';
// The parts of Space at Scale that can fly a saved flight again. In the package this file is one bundle made by pack.sh, so the add-on needs no
// other folder. Read only: nothing in here is given a way to write to Neo4j, to ask Human0, or to change a mission.
const P = require('./mission-program.js'), PF = require('./page-flight.js'), FF = require('./flight-file.js'), LIVE = require('./live-mission.js'), MF = require('./mission-flight.js'), { createMissionGraph } = require('./mission-graph.js');
const core = require('./physics-core.js'), life = require('./life-mission.js'), agent = require('./mission-agent.js'), scw = require('./mission-scw.js'), spaceGraph = require('./space-graph.js'), universe = require('./universe.js');
function createEngine({ read, secret, runs }) {
  const nobody = async () => ({ none: 'This program never asks for a mission.' }), graph = createMissionGraph({ core, life, agent, scw, spaceGraph, universe, positions: MF.SITE_POSITIONS, runner: () => ({ run: read }) });
  const missions = P.createProgram({ graph, read, saver: null, context: null, person: nobody, dir: runs, secret }); // load() refuses a file that anything but the mission program changed
  return { open: () => graph.open('neo4j'), use: graph.use, load: missions.load, again: missions.inside.craft };
}
module.exports = { createEngine, replayPage: PF.replay, pageFiles: PF.files, unpack: FF.unpack, shape: FF.shape, numbersOf: FF.numbersOf, HARSH: LIVE.HARSH, GAME: LIVE.GAME, CAP: LIVE.CAP, depthAt: LIVE.depthAt, meltRateMPerDay: life.meltRateMPerDay, VERSION: P.VERSION };
