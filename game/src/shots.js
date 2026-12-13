// Lantern Tide — screenshot staging behind ?shot=cover|spots|shop|settlement.
// Each scene sets up a real mid-game state through the same state fields the
// live loop uses, so the frame is what play actually looks like. Fixed seeds
// (shots.json passes seed=7) make every capture reproducible.
'use strict';

function shotEntry(speciesId, lb, spotId, day) {
  var sp = speciesById(speciesId);
  var w = catchWorth(sp, lb, null);
  return {
    speciesId: speciesId, name: sp.name, lb: lb,
    base: w.base, bonus: w.bonus, worth: w.total,
    spotId: spotId, day: day, stampT: 1, rare: w.bonus > 0
  };
}

function shotBase(state) {
  state.mode = 'play';
  state.view = 'play';
  state.day = 1;
  state.clockT = 0.42;
  state.coins = 1840;
  state.dayCoins = 486;
  state.quota = DAY_QUOTA;
  state.caughtTotal = 14;
  state.caughtLb = 24.6;
  state.seenSpecies = {}; for (var si2 = 0; si2 < 34; si2++) state.seenSpecies[SPECIES[si2].id] = true;
  state.ledger = [
    shotEntry('minnow', 0.8, 'pier', 1),
    shotEntry('bass', 3.4, 'pier', 1),
    shotEntry('carp', 5.1, 'mangrove', 1),
    shotEntry('lanterncarp', 3.9, 'reef', 1)
  ];
  state.bestCatch = { name: 'Lantern Carp', lb: 3.9, worth: 60 };
  state.rodId = 'carbon';
  state.lureId = 'moonbait';
  state.ownedRods = { twig: true, bamboo: true, cedar: true, willow: true, carbon: true, glass: true };
  state.ownedLures = { crumb: true, glowworm: true, spoon: true, feather: true, squidstrip: true, mirror: true, firefly: true, pearljig: true, moonbait: true };
  state.spotId = 'reef';
  state.phase = 'idle';
  state.phaseT = 0;
  state.fight = null;
  state.caughtFish = null;
  state.message = null;
  state.trauma = 0;
  state.time = 42;
  state.weatherId = 'ember'; state.tideId = 'high';
  state.questDone = { q_catch5: true, q_seen10: true };
  state.achDone = { a_first: true, a_10: true, a_seen16: true, a_rare1: true };
  state.rareCaught = 4; state.epicCaught = 1; state.biggestLb = 9.4;
  state.spotsCaught = { pier: true, mangrove: true, reef: true, kelp: true };
}

// Returns the screen name ('play' | 'settlement') to draw over the staged state.
function stageShot(name, state) {
  shotBase(state);
  if (name === 'cover') {
    // mid-fight climax: a Reef Emperor leaping at the surface, tension in the red
    var sp = speciesById('emperor');
    state.rodId = 'cedar'; // narrower green zone, so 91 reads as danger
    state.castX = 830;
    state.phase = 'fight';
    state.phaseT = 0;
    state.fight = {
      species: sp, lb: 9.4,
      tension: 91, distance: 58, stamina: 46,
      snapT: 0.3, surgeT: 2.4, surgeOn: 0.4, surgeWarnT: 0, surgeEased: false,
      leapT: 0.34, leapCd: 2.2, bowed: false,
      pullDir: -1, pullT: 2.2, balance: -58,
      landing: false, landT: 0, landCd: 0, landWait: 0,
      perfects: 2, hookGrade: 'perfect',
      fishX: 0, fishY: 0, angle: 0
    };
    state.steer = 1; // counter-steering against the left pull
    var lt = 1 - 0.34 / 0.6;
    state.fight.fishX = lerp(340, state.castX, 0.58);
    state.fight.fishY = WATER_Y + 40 - Math.sin(lt * Math.PI) * 92;
    state.fight.angle = lerp(-0.7, 0.7, lt);
    state.bobber.x = state.fight.fishX;
    state.bobber.y = WATER_Y + 6;
    state.bobber.dunk = 0;
    state.bestCatch = { name: 'Lantern Carp', lb: 3.9, worth: 60 };
    // splash crown droplets mid-air
    burst(state, state.fight.fishX, WATER_Y + 2, 22, '#dff2ff', 170, 120);
    ripple(state, state.fight.fishX, WATER_Y + 6, 90);
    ripple(state, state.castX, WATER_Y + 6, 54);
    state.message = null; // worth panel is the headline; keep the leap unobstructed
    return 'play';
  }
  if (name === 'spots') {
    state.spotId = 'pier';
    state.view = 'spots';
    state.phase = 'waiting';
    state.bobber.x = 650; state.bobber.y = WATER_Y + 6; state.bobber.dunk = 0.5;
    state.castX = 650;
    spawnShadows(state);
    return 'play';
  }
  if (name === 'almanac') {
    state.view = 'almanac';
    return 'play';
  }
  if (name === 'shop') {
    state.view = 'shop';
    state.rodId = 'bamboo';
    state.lureId = 'glowworm';
    return 'play';
  }
  if (name === 'settlement') {
    state.mode = 'settlement';
    state.clockT = 1;
    state.dayCoins = 486;
    state.caughtTotal = 11;
    state.caughtLb = 38.2;
    state.bestCatch = { name: 'Reef Emperor', lb: 9.4, worth: 297 };
    state.ledger = [
      shotEntry('perch', 2.1, 'pier', 1),
      shotEntry('bass', 4.0, 'pier', 1),
      shotEntry('koi', 5.6, 'reef', 1),
      shotEntry('lanterncarp', 3.9, 'reef', 1),
      shotEntry('emperor', 9.4, 'reef', 1)
    ];
    state.grade = 'S';
    state.settleAt = state.time;
    return 'settlement';
  }
  // title / unknown: a quiet harbour at dawn
  state.mode = 'title';
  state.phase = 'idle';
  state.clockT = 0.15;
  spawnShadows(state);
  return 'title';
}
