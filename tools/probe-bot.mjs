import { createLevel } from '../game/src/level-generator.js';
import { runBot } from '../game/src/bot-solver.js';

const idx = Number(process.argv[2] ?? 44);
const t0 = Number(process.argv[3] ?? 0);
const t1 = Number(process.argv[4] ?? 12);
const stepLog = Number(process.argv[5] ?? 0.5);
const lv = createLevel(idx);
let lastWp = -1;
let lastLog = -1;
const run = runBot(lv, {
  onDecision: (state, wp, target, memory, safety, choice) => {
    if (wp !== lastWp) {
      lastWp = wp;
      console.log(`t=${state.time.toFixed(2)} wp=${wp} p=(${state.player.x.toFixed(0)},${state.player.y.toFixed(0)}) target=(${target.x.toFixed(0)},${target.y.toFixed(0)})`);
    }
    if (state.time >= t0 && state.time <= t1 && (lastLog < 0 || state.time - lastLog >= stepLog)) {
      lastLog = state.time;
      const p = state.player;
      console.log(`  t=${state.time.toFixed(2)} wp=${wp} p=(${p.x.toFixed(0)},${p.y.toFixed(0)}) tgt=(${target.x.toFixed(0)},${target.y.toFixed(0)}) mv=(${choice.ux.toFixed(1)},${choice.uy.toFixed(1)}) risk=${choice.risk.toFixed(1)} ret=${memory.retreat ? 1 : 0} imp=${memory.impatient ? 1 : 0} | ` + state.guards.map((g) => `${g.id[0]}:${g.state[0]}@(${g.x.toFixed(0)},${g.y.toFixed(0)})f${g.facing.toFixed(2)} s${g.suspicion.toFixed(0)}${g.seen ? '*' : ''}`).join(' '));
    }
    if (state.status !== 'play' && lastLog !== 1) {
      lastLog = 1;
      console.log(`t=${state.time.toFixed(2)} STATUS=${state.status} by=${state.caughtBy} wp=${wp} p=(${state.player.x.toFixed(0)},${state.player.y.toFixed(0)}) peak=${state.peak}`);
    }
  },
});
if (lastLog !== 1) {
  console.log(`END status=${run.status} wp=${run.wp} t=${run.time.toFixed(2)} p=(${run.state.player.x.toFixed(0)},${run.state.player.y.toFixed(0)}) peak=${run.peak} caughtBy=${run.state.caughtBy}`);
}
