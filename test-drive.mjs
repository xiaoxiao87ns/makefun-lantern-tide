// Lantern Tide headless test-drive: plays the real world simulation in Node.
// Loads the exact game/data.js + game/world.js the browser ships, then drives
// an autopilot through full days: cast -> wait -> read the bite -> fight ->
// catch math, plus shop, settlement, snap/escape/spook paths and species coverage.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('.', import.meta.url).pathname;
vm.runInThisContext(readFileSync(root + 'game/src/data.js', 'utf8'), { filename: 'data.js' });
vm.runInThisContext(readFileSync(root + 'game/src/world.js', 'utf8'), { filename: 'world.js' });

const { createGame, stepWorld, buyRod, buyLure, setSpot, nextDay, pickSpecies, gameToText } = globalThis;
const STEP = 1 / 60;
let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('  ok  ' + name);
  else { failures++; console.log('FAIL  ' + name + (extra ? ' — ' + extra : '')); }
}
function finiteState(s) {
  const nums = [s.coins, s.dayCoins, s.caughtLb, s.clockT, s.trauma];
  if (s.fight) nums.push(s.fight.tension, s.fight.distance, s.fight.stamina, s.fight.fishX, s.fight.fishY);
  return nums.every((n) => Number.isFinite(n));
}
function drain(s) { const e = s.events.slice(); s.events = []; return e; }

// Autopilot: cast when idle, press the instant the real bite lands, then hold
// the tension needle inside the rod's green zone (reel low, ease high).
function autopilotInput(s) {
  const input = { hold: false, press: false, steer: 0 };
  if (s.mode !== 'play') return input;
  if (s.phase === 'idle') input.press = true;
  else if (s.phase === 'bite') input.press = true;
  else if (s.phase === 'fight' && s.fight) {
    const f = s.fight;
    const rod = globalThis.rodById(s.rodId);
    const hi = 70 + rod.tolerance - 4;
    input.steer = -(f.pullDir || 1); // counter-steer the pull
    input.hold = f.tension < hi - 8 && !(f.surgeWarnT > 0); // ease the telegraph
    if (f.leapT > 0 && !f.bowed) {
      const lt = 1 - f.leapT / 0.62;
      if (lt > 0.35 && lt < 0.7) input.press = true; // bow at the apex
    }
    if (f.landing) {
      const needle = 0.5 + Math.sin((f.landT || 0) * Math.PI * 2) * 0.5;
      if (needle > 0.45 && needle < 0.55) input.press = true; // tap the green
      input.hold = false;
    }
  }
  return input;
}
function playSteps(s, n, inputFn) {
  let events = [];
  for (let i = 0; i < n; i++) {
    stepWorld(s, STEP, (inputFn || autopilotInput)(s));
    events = events.concat(drain(s));
    if (!finiteState(s)) return { events, nan: true };
  }
  return { events, nan: false };
}

console.log('== full day, autopilot (classic twig rod) ==');
{
  const s = createGame(12345);
  s.mode = 'play';
  const startCoins = s.coins;
  let allEvents = [];
  let steps = 0;
  const MAX = 60 * 600; // 10 minutes of game time cap
  while (s.mode !== 'settlement' && steps < MAX) {
    stepWorld(s, STEP, autopilotInput(s));
    allEvents = allEvents.concat(drain(s));
    steps++;
    if (!finiteState(s)) break;
  }
  check('settlement reached', s.mode === 'settlement', gameToText(s));
  check('no NaN during full day', finiteState(s));
  check('caught fish today', s.caughtTotal >= 3, 'caught=' + s.caughtTotal);
  check('ledger matches catches', s.ledger.length === s.caughtTotal);
  const sum = s.ledger.reduce((a, e) => a + e.worth, 0);
  check('coins = start + ledger + quest rewards', s.coins === startCoins + sum + s.questCoins, s.coins + ' vs ' + (startCoins + sum + s.questCoins));
  check('dayCoins = ledger + quest rewards', s.dayCoins === sum + s.questCoins);
  check('every worth > 0', s.ledger.every((e) => e.worth > 0 && e.lb > 0));
  check('worth arithmetic exact', s.ledger.every((e) => {
    const sp = globalThis.speciesById(e.speciesId);
    const w = globalThis.catchWorth(sp, e.lb, globalThis.lureById(e.lureId || 'crumb'), globalThis.weatherById(e.weatherId || 'clear'));
    return w.total + (e.style || 0) === e.worth;
  }));
  check('grade assigned', ['S', 'A', 'B', 'C', 'D'].includes(s.grade), s.grade);
  check('saw cast+bite+hook events', ['cast', 'bite', 'hookSet', 'stamp'].every((e) => allEvents.includes(e)));
  console.log('   day1: caught=' + s.caughtTotal + ' worth=$' + sum + ' grade=' + s.grade + ' speciesSeen=' + Object.keys(s.seenSpecies).length);
  nextDay(s);
  check('nextDay resets day', s.day === 2 && s.dayCoins === 0 && s.mode === 'play' && s.quota > 150);
}

console.log('== species coverage ==');
{
  const union = new Set();
  for (const spot of globalThis.SPOTS) for (const row of spot.table) union.add(row[0]);
  check('all 65 species appear in some spot table', union.size === 65 && globalThis.SPECIES.every((sp) => union.has(sp.id)), 'union=' + union.size);
  // every table row is actually pickable
  for (const spot of globalThis.SPOTS) {
    const s = createGame(999);
    s.spotId = spot.id;
    const seen = new Set();
    for (let i = 0; i < 4000; i++) seen.add(pickSpecies(s).species.id);
    const missing = spot.table.map((r) => r[0]).filter((id) => !seen.has(id));
    check('spot ' + spot.id + ' can roll all ' + spot.table.length + ' species', missing.length === 0, 'missing: ' + missing.join(','));
  }
  check('data counts: 65 species / 8 spots / 12 rods / 24 lures / 12 quests / 16 badges',
    globalThis.SPECIES.length === 65 && globalThis.SPOTS.length === 8 && globalThis.RODS.length === 12 && globalThis.LURES.length === 24 && globalThis.QUESTS.length === 12 && globalThis.ACHIEVEMENTS.length === 16);
}

console.log('== every species catchable in a fight (best gear) ==');
for (const sp of globalThis.SPECIES) {
  const s = createGame(777);
  s.mode = 'play';
  s.rodId = 'tideheart'; s.ownedRods.tideheart = true;
  s.lureId = 'heart'; s.ownedLures.heart = true;
  s.pendingFish = { species: sp, lb: (sp.minLb + sp.maxLb) / 2 };
  s.phase = 'fight';
  s.fight = {
    species: sp, lb: s.pendingFish.lb, tension: 34, distance: 88, stamina: 100,
    snapT: 0, surgeT: 1.5, surgeOn: 0, leapT: 0, leapCd: 2, fishX: 700, fishY: 400, angle: 0
  };
  s.castX = 800;
  let caught = false, steps = 0;
  while (steps < 60 * 90 && s.phase === 'fight') {
    stepWorld(s, STEP, autopilotInput(s));
    drain(s);
    steps++;
  }
  caught = s.phase === 'caught' || s.ledger.length === 1;
  check(sp.name + ' catchable', caught, 'phase=' + s.phase + ' steps=' + steps);
}

console.log('== failure paths ==');
{
  // line snap: hold forever against a strong fish
  const s = createGame(31);
  s.mode = 'play';
  const sp = globalThis.speciesById('leviathan');
  s.pendingFish = { species: sp, lb: 30 };
  s.phase = 'fight'; s.castX = 900;
  s.fight = { species: sp, lb: 30, tension: 34, distance: 80, stamina: 100, snapT: 0, surgeT: 0.5, surgeOn: 0, leapT: 0, leapCd: 9, fishX: 800, fishY: 400, angle: 0 };
  let ev = [];
  for (let i = 0; i < 60 * 20 && s.phase === 'fight'; i++) { stepWorld(s, STEP, { hold: true, press: false }); ev = ev.concat(drain(s)); }
  check('line snaps under full hold', s.phase === 'gone' && ev.includes('snap') && s.message && s.message.text.includes('SNAPPED'), 'phase=' + s.phase);
}
{
  // escape: never reel, fish runs out the line
  const s = createGame(32);
  s.mode = 'play';
  const sp = globalThis.speciesById('bass');
  s.pendingFish = { species: sp, lb: 4 };
  s.phase = 'fight'; s.castX = 800;
  s.fight = { species: sp, lb: 4, tension: 34, distance: 80, stamina: 100, snapT: 0, surgeT: 99, surgeOn: 0, leapT: 0, leapCd: 99, fishX: 700, fishY: 400, angle: 0 };
  let ev = [];
  for (let i = 0; i < 60 * 30 && s.phase === 'fight'; i++) { stepWorld(s, STEP, { hold: false, press: false }); ev = ev.concat(drain(s)); }
  check('fish escapes on a slack line', s.phase === 'gone' && ev.includes('escape'), 'phase=' + s.phase);
}
{
  // bite window missed
  const s = createGame(33);
  s.mode = 'play'; s.phase = 'bite'; s.biteT = 0.05; s.biteWindow = 0.55;
  s.bobber.x = 600; s.bobber.y = 308;
  s.pendingFish = { species: globalThis.speciesById('perch'), lb: 2 };
  for (let i = 0; i < 30 && s.phase === 'bite'; i++) { stepWorld(s, STEP, { hold: false, press: false }); drain(s); }
  check('missed bite window -> gone', s.phase === 'gone');
}
{
  // nibble spook: pressing on a nibble scares the fish
  const s = createGame(34);
  s.mode = 'play';
  s.phase = 'idle';
  stepWorld(s, STEP, { hold: false, press: true }); // cast
  let spooked = false;
  for (let i = 0; i < 60 * 10 && s.phase !== 'gone'; i++) {
    const press = s.phase === 'waiting' && s.nibbleT > 0;
    stepWorld(s, STEP, { hold: false, press });
    drain(s);
    if (s.phase === 'gone') spooked = true;
  }
  check('pressing on a nibble spooks the fish', spooked);
}
{
  // press spam during waiting never crashes / never NaNs
  const s = createGame(35);
  s.mode = 'play'; s.phase = 'idle';
  let ok = true;
  for (let i = 0; i < 60 * 60; i++) {
    stepWorld(s, STEP, { hold: i % 7 === 0, press: true });
    drain(s);
    if (!finiteState(s)) { ok = false; break; }
  }
  check('press spam survives 60s', ok);
}
{
  // pause freezes a fight
  const s = createGame(36);
  s.mode = 'play';
  const sp = globalThis.speciesById('pike');
  s.pendingFish = { species: sp, lb: 6 };
  s.phase = 'fight'; s.castX = 800;
  s.fight = { species: sp, lb: 6, tension: 50, distance: 60, stamina: 80, snapT: 0, surgeT: 99, surgeOn: 0, leapT: 0, leapCd: 99, fishX: 600, fishY: 400, angle: 0 };
  s.paused = true;
  for (let i = 0; i < 120; i++) stepWorld(s, STEP, { hold: true, press: true });
  check('pause freezes fight', s.fight.tension === 50 && s.fight.distance === 60 && s.phase === 'fight');
}

console.log('== shop ==');
{
  const s = createGame(41);
  s.mode = 'play';
  s.coins = 100;
  check('buy denied when broke', buyRod(s, 'carbon') === false && s.coins === 100);
  drain(s);
  s.coins = 500;
  check('buy rod deducts + equips', buyRod(s, 'carbon') === true && s.coins === 180 && s.rodId === 'carbon' && s.ownedRods.carbon);
  check('re-equip owned rod free', buyRod(s, 'twig') === true && s.coins === 180 && s.rodId === 'twig');
  check('buy lure works', buyLure(s, 'moonbait') === false && s.coins === 180); // 750 > 180 denied
  s.coins = 2000;
  check('buy expensive lure', buyLure(s, 'moonbait') === true && s.lureId === 'moonbait');
  check('spot travel sets spot', (setSpot(s, 'reef'), s.spotId === 'reef'));
}

console.log('== determinism ==');
{
  const run = () => {
    const s = createGame(20261213);
    s.mode = 'play';
    for (let i = 0; i < 60 * 120 && s.mode !== 'settlement'; i++) {
      stepWorld(s, STEP, autopilotInput(s));
      drain(s);
    }
    return gameToText(s);
  };
  check('same seed -> same day', run() === run());
}


console.log('== weather/tide/quests/save armour ==');
{
  const s = createGame(31337); s.mode = 'play';
  check('weather+tide assigned', !!globalThis.weatherById(s.weatherId) && !!globalThis.tideById(s.tideId));
  // lure preference + time habit shift the table measurably
  const countPref = (lureId) => { const g = createGame(555); g.spotId='reef'; g.lureId=lureId; g.clockT=0.9; let n=0; for(let i=0;i<3000;i++){const sp=pickSpecies(g).species; if(sp.pref===globalThis.lureById(lureId).cat)n++;} return n; };
  check('lure preference pulls its category', countPref('firefly') > countPref('crumb'));
  // corrupt saves never crash and clamp
  const bad = [null, 42, 'x', [], {coins: NaN}, {coins:-50, ownedRods:{nope:true}, rodId:'nope', spotId:'nope'}, {coins:1e18, seenSpecies:{minnow:true, fake:true}}];
  let okAll = true;
  for (const b of bad) { const v = globalThis.sanitizeSave(b); if (!(v.coins>=0 && v.coins<=9999999 && v.ownedRods.twig && globalThis.spotById(v.spotId))) okAll=false; }
  check('corrupt save sanitized', okAll);
  check('unknown species filtered from save', !globalThis.sanitizeSave({seenSpecies:{fake:true}}).seenSpecies.fake);
  // quest + badge unlock on catch
  const g = createGame(808); g.mode='play'; g.caughtTotal=4;
  const sp = globalThis.speciesById('leviathan');
  g.pendingFish={species:sp,lb:25}; g.phase='fight'; g.castX=800;
  g.fight={species:sp,lb:25,tension:50,distance:3,stamina:10,snapT:0,surgeT:99,surgeOn:0,leapT:0,leapCd:99,fishX:600,fishY:400,angle:0};
  for(let i=0;i<60*60 && g.phase==='fight';i++) stepWorld(g,STEP,autopilotInput(g));
  check('legendary catch unlocks quest+badge', g.phase==='caught' && g.legendaryCaught===1 && Object.keys(g.questDone).length>=1 && Object.keys(g.achDone).length>=1, gameToText(g));
  // every spot/weather/tide combo picks finite fish
  let finite=true;
  for(const spot of globalThis.SPOTS) for(const w of globalThis.WEATHERS) for(const t of globalThis.TIDES){
    const gg=createGame(1); gg.spotId=spot.id; gg.weatherId=w.id; gg.tideId=t.id;
    const f=pickSpecies(gg); if(!f.species || !Number.isFinite(f.lb) || f.lb<=0) finite=false;
  }
  check('all spot x weather x tide picks finite', finite);
  // press spam + random hold fuzz, 3 days
  const fz=createGame(2026); fz.mode='play'; let nan=false;
  for(let i=0;i<60*900;i++){ stepWorld(fz,STEP,{hold:(i%37)<18,press:(i%53)===0}); drain(fz); if(!finiteState(fz)){nan=true;break;} if(fz.mode==='settlement') nextDay(fz); }
  check('15-min fuzz no NaN', !nan, gameToText(fz));
}

console.log('== fight stages: steer / surge / leap / landing / style ==');
{
  const mkFight = (seed, spId, lb) => {
    const s = createGame(seed); s.mode = 'play';
    const sp = globalThis.speciesById(spId);
    s.pendingFish = { species: sp, lb };
    s.phase = 'fight'; s.castX = 820;
    s.fight = { species: sp, lb, tension: 50, distance: 60, stamina: 90,
      snapT: 0, surgeT: 99, surgeOn: 0, leapT: 0, leapCd: 99,
      fishX: 640, fishY: 400, angle: 0,
      pullDir: -1, pullT: 99, balance: 0, surgeWarnT: 0, surgeEased: false,
      bowed: false, landing: false, landT: 0, landCd: 0, landWait: 0, perfects: 0 };
    return s;
  };
  // counter-steer recentres balance and drains stamina faster than wrong-way
  const counter = mkFight(61, 'bass', 4), wrong = mkFight(61, 'bass', 4);
  counter.fight.tension = wrong.fight.tension = 38;
  for (let i = 0; i < 45; i++) {
    stepWorld(counter, STEP, { hold: true, press: false, steer: 1 });
    stepWorld(wrong, STEP, { hold: true, press: false, steer: -1 });
    drain(counter); drain(wrong);
  }
  check('counter-steer beats wrong-way (balance+tension+distance)',
    counter.fight.balance > wrong.fight.balance &&
    counter.fight.tension < wrong.fight.tension &&
    counter.fight.distance < wrong.fight.distance,
    JSON.stringify([counter.fight.balance, wrong.fight.balance]));
  // surge telegraph: releasing inside the warning pays a perfect
  const sg = mkFight(62, 'pike', 6);
  sg.fight.surgeT = 0.01;
  let ev = [];
  for (let i = 0; i < 40 && sg.phase === 'fight'; i++) {
    stepWorld(sg, STEP, { hold: false, press: false, steer: 1 });
    ev = ev.concat(drain(sg));
  }
  check('perfect ease on surge telegraph', sg.fight.perfects >= 1 && ev.includes('perfect'),
    'perfects=' + sg.fight.perfects);
  // leap bow at apex
  const lp = mkFight(63, 'koi', 5);
  lp.fight.leapT = 0.31; lp.fight.tension = 70;
  stepWorld(lp, STEP, { hold: false, press: true, steer: 0 });
  check('perfect bow drops tension + pays style',
    lp.fight.perfects === 1 && lp.fight.tension < 55, 'tension=' + lp.fight.tension);
  // landing sweep: green tap lands, red tap surges away
  const ld = mkFight(64, 'bass', 4);
  ld.fight.distance = 14; ld.fight.stamina = 20;
  stepWorld(ld, STEP, { hold: false, press: false, steer: 1 });
  check('landing stage arms at the pier', ld.fight && ld.fight.landing === true);
  let landed = false;
  for (let i = 0; i < 60 * 10 && ld.phase === 'fight'; i++) {
    stepWorld(ld, STEP, autopilotInput(ld)); drain(ld);
    if (ld.phase === 'caught') landed = true;
  }
  check('landing sweep green tap catches', landed && ld.ledger.length === 1);
  check('style bonus in ledger worth', ld.ledger[0].style >= 5 &&
    ld.ledger[0].worth === ld.ledger[0].base + ld.ledger[0].bonus + ld.ledger[0].style,
    JSON.stringify(ld.ledger[0]));
  const whiff = mkFight(65, 'bass', 4);
  whiff.fight.distance = 14;
  stepWorld(whiff, STEP, { hold: false, press: false, steer: 1 });
  whiff.fight.landT = 0.25; // needle at the red edge
  stepWorld(whiff, STEP, { hold: false, press: true, steer: 1 });
  check('landing whiff surges back out',
    whiff.phase === 'fight' && whiff.fight.landing === false && whiff.fight.distance > 20,
    'distance=' + (whiff.fight && whiff.fight.distance));
  // hand-built fight objects (no stage fields) never crash
  const bare = createGame(66); bare.mode = 'play';
  const bsp = globalThis.speciesById('perch');
  bare.pendingFish = { species: bsp, lb: 2 }; bare.phase = 'fight'; bare.castX = 800;
  bare.fight = { species: bsp, lb: 2, tension: 40, distance: 50, stamina: 80,
    snapT: 0, surgeT: 9, surgeOn: 0, leapT: 0, leapCd: 9, fishX: 600, fishY: 400, angle: 0 };
  let bareOk = true;
  for (let i = 0; i < 600 && bare.phase === 'fight'; i++) {
    stepWorld(bare, STEP, autopilotInput(bare)); drain(bare);
    if (!finiteState(bare)) { bareOk = false; break; }
  }
  check('bare fight object defaults safely', bareOk);
  // GREEN HELD clock accumulates only inside the green zone
  const gh = mkFight(99, 'bass', 3);
  gh.fight.tension = 55; gh.fight.greenHeld = 0;
  for (let i = 0; i < 60; i++) { gh.fight.tension = 55; stepWorld(gh, STEP, { hold: false, press: false, steer: 0 }); drain(gh); }
  check('green held clock accumulates in green', gh.fight && gh.fight.greenHeld > 0.5);
  // NEW RECORD flag on a record catch, carried to the catch card
  const nr = mkFight(7, 'emperor', 9.4); nr.biggestLb = 1; nr.bestCatch = { name: 'Minnow', lb: 1, worth: 10 };
  Object.assign(nr.fight, { tension: 55, distance: 10, stamina: 5, greenHeld: 6.8, perfects: 2, landing: true, landT: 0, landCd: 0, landWait: 0 });
  stepWorld(nr, STEP, { hold: false, press: true, steer: 0 }); drain(nr);
  check('new record catch flagged with green held', nr.phase === 'caught' && nr.caughtFish.newRecord === true && nr.caughtFish.greenHeld === 6.8);
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : '\n' + failures + ' CHECK(S) FAILED');
process.exit(failures === 0 ? 0 : 1);
