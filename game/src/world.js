// Lantern Tide — world simulation. DOM-free on purpose: the headless
// test-drive runs these exact functions in Node, so what is tested is what
// ships. main.js feeds {hold, press} input each fixed step and drains
// state.events into the sound synth; render.js only reads state.
'use strict';

var VIRTUAL_W = 1280;
var VIRTUAL_H = 720;
var WATER_Y = 302;          // waterline in virtual pixels
var ROD_TIP = { x: 296, y: 140 };
var DAY_SECONDS = 300;      // one classic day: dawn to dusk
var DAY_QUOTA = 350;        // coins to earn by dusk for a clean grade

function createRng(seed) {
  var a = seed >>> 0 || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }

function createGame(seed) {
  var state = {
    rng: createRng(seed),
    seed: seed,
    time: 0,
    day: 1,
    clockT: 0.18,             // dawn soon after start
    mode: 'title',            // title | play | settlement
    view: 'play',             // play | shop | spots (overlays during play)
    phase: 'idle',            // idle | flying | waiting | bite | fight | caught | gone
    phaseT: 0,
    spotId: 'pier',
    rodId: 'twig',
    lureId: 'crumb',
    ownedRods: { twig: true },
    ownedLures: { crumb: true },
    coins: 120,               // banked coins spendable in the shop
    dayCoins: 0,
    quota: DAY_QUOTA,
    ledger: [],
    caughtTotal: 0,
    caughtLb: 0,
    seenSpecies: {},
    bestCatch: null,          // {name, lb, worth}
    bobber: { x: ROD_TIP.x, y: ROD_TIP.y, dunk: 0 },
    castX: 600,
    castFrom: { x: ROD_TIP.x, y: ROD_TIP.y },
    pendingFish: null,        // {species, lb}
    waitT: 0,
    biteAt: 3,
    nibbleAt: -1,
    nibbleT: 0,
    biteWindow: 0.6,
    biteT: 0,
    fight: null,              // see startFight: tension/distance/stamina + pull, surge, leap, landing stages
    caughtT: 0,
    goneT: 0,
    shadows: [],
    particles: [],
    ripples: [],
    floaters: [],
    trauma: 0,
    hitStopT: 0,
    message: null,            // {text, t, color}
    events: [],
    reelHeld: false,
    steer: 0,
    tickT: 0,
    endless: false,
    settled: false,
    paused: false,
    weatherId: WEATHERS[Math.abs(seed) % WEATHERS.length].id,
    tideId: TIDES[Math.abs(Math.floor(seed / 7)) % TIDES.length].id,
    questDone: {}, achDone: {}, questCoins: 0,
    rareCaught: 0, epicCaught: 0, legendaryCaught: 0,
    spotsCaught: {}, biggestLb: 0, lastUnlock: null
  };
  return state;
}

function say(state, text, color) { state.message = { text: text, t: 0, color: color || '#ffffff' }; }
function emit(state, name) { state.events.push(name); }

function addTrauma(state, amt) { state.trauma = clamp(state.trauma + amt, 0, 1); }

function burst(state, x, y, n, color, speed, up) {
  for (var i = 0; i < n; i++) {
    var a = state.rng() * Math.PI * 2;
    var s = (0.3 + state.rng() * 0.7) * (speed || 120);
    state.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - (up || 60),
      life: 0, maxLife: 0.4 + state.rng() * 0.5,
      size: 1.5 + state.rng() * 2.5, color: color, grav: 320
    });
  }
}

function ripple(state, x, y, maxR) {
  state.ripples.push({ x: x, y: y, t: 0, maxR: maxR || 46 });
}

function floater(state, x, y, text, color, size) {
  state.floaters.push({ x: x, y: y, text: text, t: 0, color: color || '#ffd166', size: size || 30 });
}

function pickSpecies(state) {
  var spot = spotById(state.spotId);
  var lure = lureById(state.lureId);
  var weather = weatherById(state.weatherId);
  var tide = tideById(state.tideId);
  var tod = timeWordFor(state.clockT);
  var total = 0, weights = [];
  for (var i = 0; i < spot.table.length; i++) {
    var sp = speciesById(spot.table[i][0]);
    var w = spot.table[i][1] * (sp.tier >= 2 ? lure.rareBias * weather.rare * tide.rare : 1);
    if (sp.pref === lure.cat) w *= 2.2;              // lure preference matters
    if (sp.time === tod) w *= 1.8; else w *= 0.55;   // dawn/day/dusk/night habits
    if (spot.depth >= sp.depth[0] && spot.depth <= sp.depth[1]) w *= 1.5; else w *= 0.6;
    weights.push(w); total += w;
  }
  var r = state.rng() * total;
  var chosen = spot.table[0][0];
  for (var j = 0; j < weights.length; j++) {
    r -= weights[j];
    if (r <= 0) { chosen = spot.table[j][0]; break; }
  }
  var species = speciesById(chosen);
  var lb = species.minLb + Math.pow(state.rng(), 1.5) * (species.maxLb - species.minLb);
  return { species: species, lb: Math.round(lb * 10) / 10 };
}

function spawnShadows(state) {
  state.shadows = [];
  var n = 3 + Math.floor(state.rng() * 3);
  for (var i = 0; i < n; i++) {
    state.shadows.push({
      x: 380 + state.rng() * 620,
      y: WATER_Y + 40 + state.rng() * 220,
      len: 40 + state.rng() * 90,
      speed: 12 + state.rng() * 30,
      dir: state.rng() < 0.5 ? -1 : 1,
      ph: state.rng() * 6.28
    });
  }
}

function startCast(state) {
  var rod = rodById(state.rodId);
  state.castFrom = { x: ROD_TIP.x, y: ROD_TIP.y };
  state.castX = clamp(430 + rod.cast * 320 + state.rng() * 70, 460, 1020);
  state.phase = 'flying';
  state.phaseT = 0;
  state.bobber.x = ROD_TIP.x; state.bobber.y = ROD_TIP.y; state.bobber.dunk = 0;
  emit(state, 'cast');
}

function landBobber(state) {
  var lure = lureById(state.lureId);
  state.bobber.x = state.castX; state.bobber.y = WATER_Y + 6;
  state.pendingFish = pickSpecies(state);
  state.waitT = 0;
  state.biteAt = (2.4 + state.rng() * 3.6) / (lure.biteSpeed * weatherById(state.weatherId).bite * tideById(state.tideId).bite);
  state.nibbleAt = state.biteAt * (0.3 + state.rng() * 0.25);
  state.nibbleT = 0;
  state.phase = 'waiting';
  state.phaseT = 0;
  spawnShadows(state);
  ripple(state, state.castX, WATER_Y + 4, 60);
  burst(state, state.castX, WATER_Y, 10, '#bfe9ff', 90, 50);
  emit(state, 'splash');
}

function startBite(state) {
  var rod = rodById(state.rodId);
  state.phase = 'bite';
  state.phaseT = 0;
  state.biteWindow = rod.window;
  state.biteT = rod.window;
  state.bobber.dunk = 1;
  ripple(state, state.bobber.x, WATER_Y + 4, 70);
  burst(state, state.bobber.x, WATER_Y, 14, '#ffffff', 130, 80);
  emit(state, 'bite');
}

function spookOrReelIn(state, duringNibble) {
  state.phase = 'gone';
  state.phaseT = 0;
  state.goneT = 1.1;
  state.bobber.dunk = 0;
  if (duringNibble) { say(state, 'Spooked it!', '#ffb3a0'); emit(state, 'escape'); }
  else { say(state, 'Reeled in empty.', '#cfe3f5'); emit(state, 'splash'); }
  ripple(state, state.bobber.x, WATER_Y + 4, 40);
}

// The fight is five readable stages, not one button:
//  1 hook timing (bite window)   2 steer against the fish's pull (left/right)
//  3 surge telegraph -> ease     4 leap apex -> bow (tap)
//  5 landing sweep -> tap in the green. Perfects pay a style bonus.
function fightDefaults(f) {
  // tolerate hand-built fight objects (tests, screenshot staging)
  if (f.pullDir === undefined) { f.pullDir = 1; f.pullT = 2; f.balance = 0; }
  if (f.surgeWarnT === undefined) { f.surgeWarnT = 0; f.surgeEased = false; }
  if (f.bowed === undefined) f.bowed = false;
  if (f.landing === undefined) { f.landing = false; f.landT = 0; f.landCd = 0; f.landWait = 0; }
  if (f.perfects === undefined) f.perfects = 0;
  if (f.hookGrade === undefined) f.hookGrade = 'good';
  if (f.greenHeld === undefined) f.greenHeld = 0;
  return f;
}

function startFight(state) {
  var f = state.pendingFish;
  state.phase = 'fight';
  state.phaseT = 0;
  // hook timing grade: how much of the bite window was left
  var frac = state.biteWindow > 0 ? clamp(state.biteT / state.biteWindow, 0, 1) : 0.5;
  var grade = frac > 0.62 ? 'perfect' : frac > 0.3 ? 'good' : 'late';
  state.fight = fightDefaults({
    species: f.species, lb: f.lb,
    tension: grade === 'perfect' ? 26 : grade === 'late' ? 44 : 34,
    distance: 88, stamina: grade === 'perfect' ? 92 : 100,
    snapT: 0, surgeT: 1.6 + state.rng() * 1.6, surgeOn: 0,
    leapT: 0, leapCd: 1.6 + state.rng(),
    fishX: state.castX, fishY: WATER_Y + 60, angle: 0,
    pullDir: state.rng() < 0.5 ? -1 : 1, pullT: 1.8 + state.rng() * 1.4, balance: 0,
    hookGrade: grade, perfects: grade === 'perfect' ? 1 : 0, greenHeld: 0
  });
  state.hitStopT = 0.07;
  addTrauma(state, 0.25 + f.species.strength * 0.2);
  burst(state, state.bobber.x, WATER_Y, 18, '#ffffff', 160, 90);
  ripple(state, state.bobber.x, WATER_Y + 4, 80);
  say(state, (grade === 'perfect' ? 'PERFECT HOOK! ' : 'HOOKED! ') + f.species.name.toUpperCase(),
    grade === 'perfect' ? '#7dd87d' : '#ffd166');
  if (grade === 'perfect') floater(state, state.bobber.x, WATER_Y - 90, 'PERFECT +$5 STYLE', '#7dd87d', 26);
  emit(state, 'hookSet');
}

function fightPerfect(state, label, x, y) {
  var f = state.fight;
  f.perfects += 1;
  floater(state, x || f.fishX, y || (WATER_Y - 80), label + ' +$5 STYLE', '#7dd87d', 27);
  emit(state, 'perfect');
}

function endFightGone(state, snapped) {
  state.phase = 'gone';
  state.phaseT = 0;
  state.goneT = 1.3;
  state.bobber.dunk = 0;
  if (snapped) { say(state, 'LINE SNAPPED!', '#ff8a7a'); emit(state, 'snap'); addTrauma(state, 0.5); }
  else { say(state, 'It got away…', '#ffb3a0'); emit(state, 'escape'); }
  state.fight = null;
}

function progressValue(state, type) {
  if (type === 'catch') return state.caughtTotal;
  if (type === 'seen') return Object.keys(state.seenSpecies).length;
  if (type === 'rare') return state.rareCaught;
  if (type === 'epic') return state.epicCaught;
  if (type === 'legendary') return state.legendaryCaught;
  if (type === 'lb') return state.caughtLb;
  if (type === 'spots') return Object.keys(state.spotsCaught).length;
  if (type === 'big') return state.biggestLb;
  if (type === 'dayCoins') return state.dayCoins;
  return 0;
}
function checkUnlocks(state) {
  var i, q;
  for (i = 0; i < QUESTS.length; i++) {
    q = QUESTS[i];
    if (!state.questDone[q.id] && progressValue(state, q.type) >= q.goal) {
      state.questDone[q.id] = true;
      state.coins += q.reward; state.dayCoins += q.reward; state.questCoins += q.reward;
      state.lastUnlock = 'QUEST ' + q.name + ' +$' + q.reward;
      floater(state, 560, 150, 'QUEST +' + '$' + q.reward, '#7dd87d', 34);
      emit(state, 'chime');
    }
  }
  for (i = 0; i < ACHIEVEMENTS.length; i++) {
    q = ACHIEVEMENTS[i];
    if (!state.achDone[q.id] && progressValue(state, q.type) >= q.goal) {
      state.achDone[q.id] = true;
      state.lastUnlock = 'BADGE ' + q.name;
      floater(state, 560, 196, 'BADGE ' + q.name, '#b48aff', 28);
      emit(state, 'coin');
    }
  }
}
function activeQuest(state) {
  for (var i = 0; i < QUESTS.length; i++) if (!state.questDone[QUESTS[i].id]) return QUESTS[i];
  return null;
}

function resolveCatch(state) {
  var f = state.fight;
  var lure = lureById(state.lureId);
  var w = catchWorth(f.species, f.lb, lure, weatherById(state.weatherId));
  var styleBonus = Math.min(25, (f.perfects || 0) * 5);
  w = { base: w.base, bonus: w.bonus, style: styleBonus, total: w.total + styleBonus };
  var entry = {
    speciesId: f.species.id, name: f.species.name, lb: f.lb,
    base: w.base, bonus: w.bonus, style: styleBonus, worth: w.total,
    spotId: state.spotId, day: state.day, stampT: 0, rare: f.species.tier >= 2, weatherId: state.weatherId, lureId: state.lureId, rarity: f.species.rarity
  };
  state.ledger.push(entry);
  state.coins += w.total;
  state.dayCoins += w.total;
  state.caughtTotal += 1;
  state.caughtLb += f.lb;
  state.seenSpecies[f.species.id] = true;
  state.spotsCaught[state.spotId] = true;
  if (f.species.tier >= 2) state.rareCaught += 1;
  if (f.species.tier >= 3) state.epicCaught += 1;
  if (f.species.tier >= 4) state.legendaryCaught += 1;
  var newRecord = f.lb > state.biggestLb || !state.bestCatch || w.total > state.bestCatch.worth;
  if (f.lb > state.biggestLb) state.biggestLb = f.lb;
  checkUnlocks(state);
  if (!state.bestCatch || w.total > state.bestCatch.worth) {
    state.bestCatch = { name: f.species.name, lb: f.lb, worth: w.total };
  }
  state.phase = 'caught';
  state.phaseT = 0;
  state.caughtT = 1.6;
  state.caughtFish = { species: f.species, lb: f.lb, worth: w.total, base: w.base, bonus: w.bonus, style: styleBonus, greenHeld: f.greenHeld || 0, newRecord: newRecord };
  state.fight = null;
  state.bobber.dunk = 0;
  state.hitStopT = 0.09;
  addTrauma(state, clamp(0.2 + f.species.strength * 0.25, 0, 0.7));
  burst(state, 330, 250, 26, '#ffd166', 180, 110);
  floater(state, 470, 190, '+$' + w.total, w.bonus > 0 ? '#ff8ac2' : '#ffd166', 40);
  emit(state, 'stamp');
  emit(state, 'coin');
  emit(state, 'chime');
}

function stepFight(state, dt, input) {
  var f = fightDefaults(state.fight);
  var hold = !!input.hold, press = !!input.press;
  var steer = clamp(input.steer || 0, -1, 1);
  state.steer = steer;
  var rod = rodById(state.rodId);
  var sp = f.species;
  var tired = f.stamina <= 0 ? 0.45 : 1;
  var greenLo = 40 - rod.tolerance, greenHi = 70 + rod.tolerance;

  // -- stage 2: the fish pulls left or right; steer the rod against it --
  f.pullT -= dt;
  if (f.pullT <= 0) {
    f.pullDir = state.rng() < 0.5 ? -1 : 1;
    f.pullT = 1.7 + state.rng() * 1.5;
    emit(state, 'pullShift');
  }
  var counter = steer !== 0 && steer === -f.pullDir;
  var wrongWay = steer !== 0 && steer === f.pullDir;
  // marker drifts with the pull; steering shoves it back (feather, don't pin)
  f.balance = clamp(f.balance + (f.pullDir * 26 * sp.strength * tired
    + steer * 52) * dt, -100, 100);
  if (!counter && !wrongWay) f.balance -= f.balance * 0.35 * dt; // recentre slowly
  var overbalanced = Math.abs(f.balance) > 82;

  // -- stage 3: surge, telegraphed 0.55s ahead so easing is a read --
  if (f.surgeWarnT > 0) {
    f.surgeWarnT -= dt;
    if (!hold && !f.surgeEased) {
      f.surgeEased = true;
      f.stamina = clamp(f.stamina - 8, 0, 100);
      fightPerfect(state, 'PERFECT EASE');
    }
    if (f.surgeWarnT <= 0) { f.surgeOn = 0.7 + state.rng() * 0.5; }
  } else if (f.surgeOn > 0) {
    f.surgeOn -= dt;
    if (f.surgeOn <= 0) { f.surgeT = 2.4 + state.rng() * 2.2; f.surgeEased = false; }
  } else {
    f.surgeT -= dt;
    if (f.surgeT <= 0) { f.surgeWarnT = 0.55; emit(state, 'surgeWarn'); }
  }
  var surging = f.surgeOn > 0;

  // -- stage 4: leap apex bow (tap while airborne) --
  f.leapCd -= dt;
  if (f.leapCd <= 0 && f.leapT <= 0 && !f.landing) {
    f.leapT = 0.62; f.leapCd = 2 + state.rng() * 1.8; f.bowed = false;
    emit(state, 'leap');
  }
  if (f.leapT > 0) {
    if (press && !f.bowed) {
      f.bowed = true;
      var lt = 1 - f.leapT / 0.62;
      if (lt > 0.28 && lt < 0.78) {
        f.tension = clamp(f.tension - 20, 0, 112);
        f.stamina = clamp(f.stamina - 10, 0, 100);
        fightPerfect(state, 'PERFECT BOW');
      } else {
        f.tension = clamp(f.tension - 7, 0, 112);
        floater(state, f.fishX, WATER_Y - 80, 'BOW', '#cfe3f5', 24);
        emit(state, 'bow');
      }
    }
    f.leapT -= dt;
  }

  // -- stage 5: landing sweep once the fish is at the pier --
  if (f.landCd > 0) f.landCd -= dt;
  if (!f.landing && f.distance <= 16 && f.landCd <= 0) {
    f.landing = true; f.landT = 0; f.landWait = 0;
    say(state, 'LAND IT — TAP IN THE GREEN!', '#7dd87d');
    emit(state, 'landing');
  }
  if (f.landing) {
    f.landT += dt * (0.85 + sp.strength * 0.22);
    f.landWait += dt;
    f.distance = Math.max(8, f.distance);
    if (press) {
      var needle = 0.5 + Math.sin(f.landT * Math.PI * 2) * 0.5;
      if (needle > 0.4 && needle < 0.6) {
        fightPerfect(state, 'PERFECT LANDING', 420, 210);
        resolveCatch(state);
        return;
      } else if (needle > 0.28 && needle < 0.72) {
        resolveCatch(state);
        return;
      }
      // whiffed the sweep: the fish surges back out, try again shortly
      f.landing = false; f.landCd = 1.2; f.distance += 20;
      f.tension = clamp(f.tension + 12, 0, 112);
      say(state, 'It surged away from the net!', '#ffb3a0');
      emit(state, 'escape');
    } else if (f.landWait > 7) {
      f.landing = false; f.landCd = 1.2; f.distance += 18;
      say(state, 'Too slow — it ran back out!', '#ffb3a0');
      emit(state, 'escape');
    }
  }

  // -- tension / distance core --
  if (hold) {
    f.tension += (58 / rod.power) * dt;
    if (surging) f.tension += 34 * dt * sp.strength * tired;
    if (overbalanced) f.tension += 16 * dt;
    var reel = 30 * rod.power * (1 - f.tension / 170) * (counter ? 1.18 : 1);
    if (!f.landing) f.distance -= Math.max(4, reel) * dt;
    state.tickT -= dt;
    if (state.tickT <= 0) { state.tickT = 0.07; emit(state, 'reelTick'); }
  } else {
    f.tension -= 78 * dt;
    if (f.tension < 26 && !f.landing) f.distance += (6 + sp.strength * 13 * tired) * dt;
    if (surging) { f.tension += 22 * dt * sp.strength * tired; if (!f.landing) f.distance += 6 * dt; }
  }
  if (counter) f.tension -= 7 * dt;
  if (wrongWay) { f.tension += 11 * dt; if (!f.landing) f.distance += 3.5 * dt; }
  if (surging && f.tension > 88) emit(state, 'strain');
  if (overbalanced && Math.sin(state.time * 14) > 0.6) emit(state, 'strain');

  // stamina: drains in the green zone, faster when counter-steering
  if (f.tension >= greenLo && f.tension <= greenHi) {
    f.greenHeld = (f.greenHeld || 0) + dt;
    f.stamina -= (9 + sp.strength * 7) * (counter ? 1.5 : 1) * dt;
  } else if (f.tension < greenLo) f.stamina = Math.min(100, f.stamina + 4 * dt);
  else f.stamina -= 3 * dt;
  f.stamina = clamp(f.stamina, 0, 100);

  f.tension = clamp(f.tension, 0, 112);
  if (f.tension >= 100) { f.snapT += dt; if (f.snapT > 0.55) { endFightGone(state, true); return; } }
  else f.snapT = Math.max(0, f.snapT - dt * 2);

  // fish position: distance maps cast point -> pier side, pull bends it sideways
  var nearX = 300;
  f.fishX = lerp(nearX + 40, state.castX, f.distance / 100) + f.balance * 0.55;
  var depth = 46 + (f.distance / 100) * 90;
  f.fishY = WATER_Y + depth;
  if (f.leapT > 0) {
    var lt2 = 1 - f.leapT / 0.62;
    f.fishY = WATER_Y + 26 - Math.sin(lt2 * Math.PI) * 96;
    f.angle = lerp(-0.7, 0.7, lt2);
  } else if (f.landing) {
    f.fishY = WATER_Y + 30 + Math.sin(state.time * 6) * 8;
    f.angle = Math.sin(state.time * 7) * 0.3;
  } else {
    f.angle = Math.sin(state.time * 3 + f.distance) * 0.12 + f.balance * 0.0016;
  }
  state.bobber.x = f.fishX;
  state.bobber.y = Math.min(f.fishY + 10, WATER_Y + 8);
  state.bobber.dunk = f.leapT > 0 ? 0 : 0.6;

  if (f.distance >= 100) { endFightGone(state, false); return; }
  if (f.distance <= 2 && !f.landing) { resolveCatch(state); return; }
}

function stepWaiting(state, dt, press) {
  state.waitT += dt;
  state.bobber.dunk = 0.5 + Math.sin(state.time * 2.4) * 0.25;
  // nibble: a small dip that is NOT the bite. Pressing now spooks the fish.
  if (state.nibbleAt > 0 && state.waitT >= state.nibbleAt && state.nibbleT <= 0) {
    state.nibbleT = 0.32;
    emit(state, 'nibble');
    ripple(state, state.bobber.x, WATER_Y + 4, 34);
  }
  if (state.nibbleT > 0) state.nibbleT -= dt;
  if (press) {
    spookOrReelIn(state, state.nibbleT > 0);
    return;
  }
  if (state.waitT >= state.biteAt) startBite(state);
}

function stepBite(state, dt, press) {
  state.biteT -= dt;
  state.bobber.dunk = 1;
  if (press) { startFight(state); return; }
  if (state.biteT <= 0) {
    state.phase = 'gone'; state.phaseT = 0; state.goneT = 1.1; state.bobber.dunk = 0;
    say(state, 'Too slow — it slipped away.', '#ffb3a0');
    emit(state, 'escape');
  }
}

function stepFx(state, dt) {
  var i, p;
  for (i = state.particles.length - 1; i >= 0; i--) {
    p = state.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) { state.particles.splice(i, 1); continue; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y > WATER_Y + 8 && p.vy > 0) { p.y = WATER_Y + 8; p.vy *= -0.3; p.vx *= 0.6; }
  }
  for (i = state.ripples.length - 1; i >= 0; i--) {
    state.ripples[i].t += dt;
    if (state.ripples[i].t > 0.9) state.ripples.splice(i, 1);
  }
  for (i = state.floaters.length - 1; i >= 0; i--) {
    var fl = state.floaters[i];
    fl.t += dt; fl.y -= 42 * dt;
    if (fl.t > 1.6) state.floaters.splice(i, 1);
  }
  for (i = 0; i < state.shadows.length; i++) {
    var s = state.shadows[i];
    s.x += s.speed * s.dir * dt;
    s.y += Math.sin(state.time * 0.8 + s.ph) * 6 * dt;
    if (s.x > 1060) { s.x = 1060; s.dir = -1; }
    if (s.x < 340) { s.x = 340; s.dir = 1; }
  }
  for (i = 0; i < state.ledger.length; i++) {
    if (state.ledger[i].stampT < 1) state.ledger[i].stampT = Math.min(1, state.ledger[i].stampT + dt * 2.6);
  }
  if (state.message) {
    state.message.t += dt;
    if (state.message.t > 2.2) state.message = null;
  }
}

function gradeFor(state) {
  var r = state.dayCoins / Math.max(1, state.quota);
  if (r >= 2) return 'S';
  if (r >= 1.4) return 'A';
  if (r >= 1) return 'B';
  if (r >= 0.6) return 'C';
  return 'D';
}

function openSettlement(state) {
  state.mode = 'settlement';
  state.settled = true;
  state.grade = gradeFor(state);
  emit(state, 'chime');
}

// One fixed step. input: {hold: bool, press: bool(edge)}. Events accumulate
// in state.events for the caller (audio) to drain.
function stepWorld(state, dt, input) {
  input = input || {};
  var hold = !!input.hold, press = !!input.press;
  state.reelHeld = hold;

  // hit-stop: world slows, trauma still decays on real time
  var wdt = dt;
  if (state.hitStopT > 0) { state.hitStopT -= dt; wdt = dt * 0.08; }
  state.trauma = Math.max(0, state.trauma - dt * 1.5);

  if (state.mode !== 'play' || state.paused) {
    if (!state.paused) state.time += dt; // keep water/lanterns alive behind overlays
    stepFx(state, state.paused ? 0 : dt);
    return;
  }
  state.time += wdt;

  // day clock runs during play (slower mid-fight so the day stays snappy),
  // freezes in shop/spots overlays, and settlement waits for the fight to end
  if (state.view === 'play') {
    var clockRate = state.phase === 'fight' ? 0.35 : 1;
    state.clockT = Math.min(1, state.clockT + (wdt * clockRate) / DAY_SECONDS);
  }

  switch (state.phase) {
    case 'idle':
      state.bobber.x = ROD_TIP.x + 14; state.bobber.y = ROD_TIP.y + 30; state.bobber.dunk = 0;
      if (press && state.view === 'play') startCast(state);
      break;
    case 'flying': {
      state.phaseT += wdt / 0.7;
      var t = Math.min(1, state.phaseT);
      state.bobber.x = lerp(state.castFrom.x, state.castX, t);
      state.bobber.y = lerp(state.castFrom.y, WATER_Y + 6, t) - Math.sin(t * Math.PI) * 120;
      if (t >= 1) landBobber(state);
      break;
    }
    case 'waiting': stepWaiting(state, wdt, press); break;
    case 'bite': stepBite(state, wdt, press); break;
    case 'fight': stepFight(state, wdt, { hold: hold, press: press, steer: input.steer || 0 }); break;
    case 'caught':
      state.phaseT += wdt;
      if (state.phaseT >= state.caughtT) { state.phase = 'idle'; state.phaseT = 0; state.caughtFish = null; }
      break;
    case 'gone':
      state.phaseT += wdt;
      if (state.phaseT >= state.goneT) { state.phase = 'idle'; state.phaseT = 0; }
      break;
  }

  stepFx(state, wdt);

  // dusk: settle once the line is back in hand
  if (state.clockT >= 1 && state.phase === 'idle' && state.view === 'play') openSettlement(state);
}

function nextDay(state) {
  state.day += 1;
  state.clockT = 0.12;
  state.dayCoins = 0;
  state.quota = Math.round(DAY_QUOTA * (1 + (state.day - 1) * 0.25));
  state.settled = false;
  state.grade = null;
  state.weatherId = WEATHERS[Math.floor(state.rng() * WEATHERS.length)].id;
  state.tideId = TIDES[Math.floor(state.rng() * TIDES.length)].id;
  state.mode = 'play';
  state.view = 'play';
  state.phase = 'idle';
  state.phaseT = 0;
  state.fight = null;
  state.message = null;
  say(state, 'Day ' + state.day + ' — quota $' + state.quota, '#ffffff');
}

function buyRod(state, id) {
  var rod = rodById(id);
  if (state.ownedRods[id]) { state.rodId = id; emit(state, 'ui'); return true; }
  if (state.coins < rod.cost) { emit(state, 'denied'); say(state, 'Not enough coins for ' + rod.name, '#ffb3a0'); return false; }
  state.coins -= rod.cost;
  state.ownedRods[id] = true;
  state.rodId = id;
  emit(state, 'buy');
  say(state, 'Equipped ' + rod.name, '#ffd166');
  return true;
}

function buyLure(state, id) {
  var lure = lureById(id);
  if (state.ownedLures[id]) { state.lureId = id; emit(state, 'ui'); return true; }
  if (state.coins < lure.cost) { emit(state, 'denied'); say(state, 'Not enough coins for ' + lure.name, '#ffb3a0'); return false; }
  state.coins -= lure.cost;
  state.ownedLures[id] = true;
  state.lureId = id;
  emit(state, 'buy');
  say(state, 'Rigged ' + lure.name, '#ffd166');
  return true;
}

function setSpot(state, id) {
  state.spotId = id;
  emit(state, 'ui');
  var spot = spotById(id);
  say(state, spot.name + ' — ' + spot.depth + ' m deep', '#ffffff');
  if (state.phase === 'waiting' || state.phase === 'bite') {
    // moving water spoils the wait; reel in and start fresh at the new spot
    state.phase = 'idle'; state.phaseT = 0; state.bobber.dunk = 0;
  }
}

// Deterministic snapshot for render_game_to_text / headless tests.
function gameToText(state) {
  var f = state.fight;
  return JSON.stringify({
    mode: state.mode, view: state.view, phase: state.phase,
    day: state.day, clockT: Math.round(state.clockT * 100) / 100,
    coins: state.coins, dayCoins: state.dayCoins, quota: state.quota,
    spot: state.spotId, rod: state.rodId, lure: state.lureId,
    caught: state.caughtTotal, ledgerEntries: state.ledger.length,
    speciesSeen: Object.keys(state.seenSpecies).length,
    weather: state.weatherId, tide: state.tideId,
    questsDone: Object.keys(state.questDone).length,
    badges: Object.keys(state.achDone).length,
    fight: f ? { species: f.species.id, lb: f.lb, tension: Math.round(f.tension), distance: Math.round(f.distance), stamina: Math.round(f.stamina), pullDir: f.pullDir || 0, balance: Math.round(f.balance || 0), landing: !!f.landing, perfects: f.perfects || 0, greenHeld: Math.round((f.greenHeld || 0) * 10) / 10 } : null,
    pending: state.pendingFish ? state.pendingFish.species.id : null
  });
}

// Corrupt-save armour: anything non-finite, negative, unknown or wrong-typed
// is dropped to defaults. Used by main.js loadSave; unit-tested headless.
function sanitizeSave(raw) {
  var out = { coins: 120, ownedRods: { twig: true }, ownedLures: { crumb: true },
    rodId: 'twig', lureId: 'crumb', spotId: 'pier', seenSpecies: {}, questDone: {}, achDone: {},
    caughtTotal: 0, caughtLb: 0, rareCaught: 0, epicCaught: 0, legendaryCaught: 0, biggestLb: 0, spotsCaught: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  function num(v, lo, hi, dflt) { return (typeof v === 'number' && isFinite(v)) ? clamp(v, lo, hi) : dflt; }
  out.coins = Math.floor(num(raw.coins, 0, 9999999, 120));
  out.caughtTotal = Math.floor(num(raw.caughtTotal, 0, 1000000, 0));
  out.caughtLb = num(raw.caughtLb, 0, 10000000, 0);
  out.rareCaught = Math.floor(num(raw.rareCaught, 0, 1000000, 0));
  out.epicCaught = Math.floor(num(raw.epicCaught, 0, 1000000, 0));
  out.legendaryCaught = Math.floor(num(raw.legendaryCaught, 0, 1000000, 0));
  out.biggestLb = num(raw.biggestLb, 0, 10000, 0);
  function filterIds(obj, list, base) {
    var r = base || {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (var i = 0; i < list.length; i++) if (obj[list[i].id]) r[list[i].id] = true;
    }
    return r;
  }
  out.ownedRods = filterIds(raw.ownedRods, RODS, { twig: true });
  out.ownedLures = filterIds(raw.ownedLures, LURES, { crumb: true });
  out.seenSpecies = filterIds(raw.seenSpecies, SPECIES, {});
  out.questDone = filterIds(raw.questDone, QUESTS, {});
  out.achDone = filterIds(raw.achDone, ACHIEVEMENTS, {});
  out.spotsCaught = filterIds(raw.spotsCaught, SPOTS, {});
  if (typeof raw.rodId === 'string' && out.ownedRods[raw.rodId]) out.rodId = raw.rodId;
  if (typeof raw.lureId === 'string' && out.ownedLures[raw.lureId]) out.lureId = raw.lureId;
  if (typeof raw.spotId === 'string') { for (var j = 0; j < SPOTS.length; j++) if (SPOTS[j].id === raw.spotId) out.spotId = raw.spotId; }
  return out;
}
