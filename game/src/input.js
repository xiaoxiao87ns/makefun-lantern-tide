// Lantern Tide — input. Keyboard + mouse unified into the world's
// {hold, press, steer} contract: hold = reel (Space held or mouse held),
// press = a fresh edge (cast / set the hook / bow / land / confirm),
// steer = -1/0/+1 rod side (arrow keys or A/D, or mouse/touch held to a
// side of the screen) to counter the fish's pull during a fight.
// Discrete keys (pause, shop, spots, mute, digits) fire callbacks.
'use strict';

function createInput(canvas, renderer, handlers) {
  var spaceHeld = false;
  var mouseHeld = false;
  var pendingPress = false;
  var pendingClick = null; // {x,y} client coords awaiting hit-test in main
  var steerKeys = { left: false, right: false };
  var pointerSteer = 0; // mouse/touch x side, only while held

  function isSpace(e) { return e.code === 'Space'; }

  window.addEventListener('keydown', function (e) {
    if (isSpace(e)) {
      e.preventDefault();
      if (!e.repeat) { spaceHeld = true; pendingPress = true; }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat && handlers.onToggleSpots) handlers.onToggleSpots();
    } else if (e.code === 'KeyB') {
      if (!e.repeat && handlers.onToggleShop) handlers.onToggleShop();
    } else if (e.code === 'KeyG') {
      if (!e.repeat && handlers.onToggleAlmanac) handlers.onToggleAlmanac();
    } else if (e.code === 'KeyM') {
      if (!e.repeat && handlers.onMute) handlers.onMute();
    } else if (e.code === 'KeyP') {
      if (!e.repeat && handlers.onPause) handlers.onPause();
    } else if (e.code === 'Escape') {
      if (!e.repeat && handlers.onEscape) handlers.onEscape();
    } else if (e.code === 'Enter') {
      if (!e.repeat && handlers.onConfirm) handlers.onConfirm();
    } else if (/^Digit[1-8]$/.test(e.code)) {
      if (!e.repeat && handlers.onDigit) handlers.onDigit(Number(e.code.slice(5)));
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault(); steerKeys.left = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault(); steerKeys.right = true;
    } else if (e.code === 'KeyF') {
      if (!e.repeat) {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
      }
    }
  });
  window.addEventListener('keyup', function (e) {
    if (isSpace(e)) spaceHeld = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') steerKeys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') steerKeys.right = false;
  });
  function pointerSide(clientX) {
    var frac = clientX / Math.max(1, window.innerWidth);
    return frac < 0.36 ? -1 : frac > 0.64 ? 1 : 0;
  }

  canvas.addEventListener('mousedown', function (e) {
    mouseHeld = true;
    pointerSteer = pointerSide(e.clientX);
    pendingPress = true;
    pendingClick = { x: e.clientX, y: e.clientY };
    if (handlers.onGesture) handlers.onGesture();
  });
  window.addEventListener('mouseup', function () { mouseHeld = false; pointerSteer = 0; });
  window.addEventListener('mousemove', function (e) {
    if (mouseHeld) pointerSteer = pointerSide(e.clientX);
  });
  canvas.addEventListener('touchstart', function (e) {
    e.preventDefault();
    mouseHeld = true;
    pendingPress = true;
    if (e.touches && e.touches[0]) {
      pendingClick = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      pointerSteer = pointerSide(e.touches[0].clientX);
    }
    if (handlers.onGesture) handlers.onGesture();
  }, { passive: false });
  canvas.addEventListener('touchmove', function (e) {
    e.preventDefault();
    if (e.touches && e.touches[0]) pointerSteer = pointerSide(e.touches[0].clientX);
  }, { passive: false });
  canvas.addEventListener('touchend', function (e) { e.preventDefault(); mouseHeld = false; pointerSteer = 0; }, { passive: false });
  canvas.addEventListener('touchcancel', function () { mouseHeld = false; pointerSteer = 0; });
  window.addEventListener('blur', function () { mouseHeld = false; spaceHeld = false; steerKeys.left = steerKeys.right = false; pointerSteer = 0; });

  return {
    // consumed once per frame by main; press applies to the first step only
    takeFrame: function () {
      var steer = (steerKeys.right ? 1 : 0) - (steerKeys.left ? 1 : 0);
      if (!steer && mouseHeld) steer = pointerSteer;
      var out = { hold: spaceHeld || mouseHeld, press: pendingPress, click: pendingClick, steer: steer };
      pendingPress = false;
      pendingClick = null;
      return out;
    },
    holdNow: function () { return spaceHeld || mouseHeld; }
  };
}
