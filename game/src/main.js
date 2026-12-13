// Lantern Tide — boot and the one loop.
// Fixed 1/60 steps with an accumulator (a slow frame catches up a few steps,
// a hidden tab drops the stall). ?shot= stages a screenshot scene instead of
// running the loop. ?seed=N fixes the day's pattern; with no seed the pattern
// comes from today's date (the daily-seed mode). Exposes render_game_to_text
// and advanceTime(ms) for automated play-testing.
'use strict';

var STEP = 1 / 60;
var MAX_FRAME = 0.25;
var SAVE_KEY = 'lantern-tide-save-v1';

var params = new URLSearchParams(window.location.search);
var shot = params.get('shot');
var seedParam = Number.parseInt(params.get('seed') || '', 10);
function dateSeed() {
  var d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
var seed = Number.isInteger(seedParam) ? seedParam : dateSeed();

var canvas = document.getElementById('game');
var statusEl = document.getElementById('status');
var state = createGame(seed);
var renderer = createRenderer(canvas);
var audio = createAudio();

function loadSave() {
  if (shot) return;
  try {
    var raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    var v = sanitizeSave(JSON.parse(raw));
    state.coins = v.coins; state.ownedRods = v.ownedRods; state.ownedLures = v.ownedLures;
    state.rodId = v.rodId; state.lureId = v.lureId; state.spotId = v.spotId;
    state.seenSpecies = v.seenSpecies; state.questDone = v.questDone; state.achDone = v.achDone;
    state.caughtTotal = v.caughtTotal; state.caughtLb = v.caughtLb;
    state.rareCaught = v.rareCaught; state.epicCaught = v.epicCaught;
    state.legendaryCaught = v.legendaryCaught; state.biggestLb = v.biggestLb;
    state.spotsCaught = v.spotsCaught;
  } catch (e) { /* corrupt/private: fresh start, never crash */ }
}
function saveGame() {
  if (shot) return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: state.coins, ownedRods: state.ownedRods, ownedLures: state.ownedLures,
      rodId: state.rodId, lureId: state.lureId, spotId: state.spotId,
      seenSpecies: state.seenSpecies, questDone: state.questDone, achDone: state.achDone,
      caughtTotal: state.caughtTotal, caughtLb: state.caughtLb,
      rareCaught: state.rareCaught, epicCaught: state.epicCaught,
      legendaryCaught: state.legendaryCaught, biggestLb: state.biggestLb,
      spotsCaught: state.spotsCaught
    }));
  } catch (e) { /* storage off: session-only progress */ }
}
loadSave();

function drainEvents() {
  var evs = state.events;
  if (!evs.length) return;
  state.events = [];
  for (var i = 0; i < evs.length; i++) {
    var fn = audio[evs[i]];
    if (typeof fn === 'function') { try { fn.call(audio); } catch (e) { /* silent */ } }
    if (evs[i] === 'caught' || evs[i] === 'buy' || evs[i] === 'stamp') saveGame();
  }
  if (state.message) statusEl.textContent = state.message.text;
}

function screenNow() {
  if (state.mode === 'title') return 'title';
  if (state.mode === 'settlement') return 'settlement';
  return 'play';
}

function startDayOne() {
  state.mode = 'play';
  state.view = 'play';
  state.phase = 'idle';
  spawnShadows(state);
  say(state, 'Day 1 — earn $' + state.quota + ' by dusk', '#ffffff');
  statusEl.textContent = 'Lantern Tide. Day 1. Earn $' + state.quota + ' by dusk.';
}

function confirmAction() {
  audio.unlock();
  var scr = screenNow();
  if (scr === 'title') startDayOne();
  else if (scr === 'settlement') { nextDay(state); saveGame(); }
}

var input = createInput(canvas, renderer, {
  onGesture: function () { audio.unlock(); },
  onConfirm: confirmAction,
  onPause: function () {
    if (state.mode !== 'play') return;
    state.paused = !state.paused;
    statusEl.textContent = state.paused ? 'Paused.' : 'Playing.';
  },
  onEscape: function () {
    if (state.view === 'shop' || state.view === 'spots' || state.view === 'almanac') { state.view = 'play'; return; }
    if (state.mode === 'play') {
      state.paused = !state.paused;
      statusEl.textContent = state.paused ? 'Paused.' : 'Playing.';
    }
  },
  onToggleShop: function () {
    if (state.mode !== 'play') return;
    state.view = state.view === 'shop' ? 'play' : 'shop';
    audio.ui();
  },
  onToggleSpots: function () {
    if (state.mode !== 'play') return;
    state.view = state.view === 'spots' ? 'play' : 'spots';
    audio.ui();
  },
  onToggleAlmanac: function () {
    if (state.mode !== 'play') return;
    state.view = state.view === 'almanac' ? 'play' : 'almanac';
    audio.ui();
  },
  onMute: function () {
    audio.setMuted(!audio.isMuted());
    say(state, audio.isMuted() ? 'Sound off' : 'Sound on', '#ffffff');
  },
  onDigit: function (n) {
    if (state.mode !== 'play' || state.view !== 'spots') return;
    if (n >= 1 && n <= SPOTS.length) { setSpot(state, SPOTS[n - 1].id); drainEvents(); }
  }
});

function handleClickTarget(frame) {
  if (!frame.click) return false;
  var v = renderer.toVirtual(frame.click.x, frame.click.y);
  var hit = renderer.hitTest(v.x, v.y);
  if (!hit) return false;
  if (hit.action === 'rod') { buyRod(state, hit.data); drainEvents(); }
  else if (hit.action === 'lure') { buyLure(state, hit.data); drainEvents(); }
  else if (hit.action === 'spot') { setSpot(state, hit.data); state.view = 'play'; drainEvents(); }
  else if (hit.action === 'nextday') { nextDay(state); saveGame(); drainEvents(); }
  return true;
}

function runShot(name) {
  var screen = 'play';
  try {
    screen = stageShot(name, state);
    renderer.draw(state, screen); // synchronous first paint: headless capture cannot miss it
  } catch (err) {
    statusEl.textContent = 'SHOT ERROR: ' + (err && err.message);
    try {
      var c2 = canvas.getContext('2d');
      c2.fillStyle = '#200'; c2.fillRect(0, 0, canvas.width, canvas.height);
      c2.fillStyle = '#fff'; c2.font = '28px sans-serif';
      c2.fillText('SHOT ERROR: ' + (err && err.message), 30, 60);
    } catch (e2) { /* ignore */ }
    window.__shotReady = true;
    return;
  }
  var painted = 1;
  function paint() {
    renderer.draw(state, screen);
    painted += 1;
    // wait for the illustration atlases so captures show the real art
    if (painted < 3 || (painted < 240 && typeof artReady === 'function' && !artReady())) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  var accumulator = 0;
  var last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    var frameInput = input.takeFrame();
    var scr = screenNow();
    var clickedUi = handleClickTarget(frameInput);

    // title / settlement confirm on press; in play the press goes to the world
    if (frameInput.press && !clickedUi && scr !== 'play' && !state.paused) {
      confirmAction();
      scr = screenNow();
    }

    var pressForWorld = (scr === 'play' && state.view === 'play' && !state.paused) ? frameInput.press : false;
    // a click that hit nothing still counts as a cast/hook press
    while (accumulator >= STEP) {
      stepWorld(state, STEP, { hold: frameInput.hold, press: pressForWorld, steer: frameInput.steer || 0 });
      pressForWorld = false; // edge applies once
      accumulator -= STEP;
      if (state.mode === 'settlement') { saveGame(); break; }
    }
    drainEvents();
    renderer.draw(state, screenNow());
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.mode === 'play' && !state.paused) {
      state.paused = true;
      statusEl.textContent = 'Paused.';
    }
  });

  statusEl.textContent = 'Lantern Tide. Press Space or click to start.';
  requestAnimationFrame(frame);
}

// Play-testing hooks (develop-web-game skill): text state + deterministic step.
window.render_game_to_text = function () { return gameToText(state); };
window.advanceTime = function (ms) {
  var steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (var i = 0; i < steps; i++) {
    stepWorld(state, STEP, { hold: input.holdNow(), press: false });
  }
  drainEvents();
  renderer.draw(state, screenNow());
};
window.__game = state;

if (shot) runShot(shot);
else runGame();
