// Lantern Tide — input. Keyboard + mouse unified into the world's
// {hold, press} contract: hold = reel (Space held or mouse held),
// press = a fresh edge (cast / set the hook / confirm). Discrete keys
// (pause, shop, spots, mute, digits) fire callbacks immediately.
'use strict';

function createInput(canvas, renderer, handlers) {
  var spaceHeld = false;
  var mouseHeld = false;
  var pendingPress = false;
  var pendingClick = null; // {x,y} client coords awaiting hit-test in main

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
    } else if (e.code === 'KeyF') {
      if (!e.repeat) {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
      }
    }
  });
  window.addEventListener('keyup', function (e) {
    if (isSpace(e)) spaceHeld = false;
  });

  canvas.addEventListener('mousedown', function (e) {
    mouseHeld = true;
    pendingPress = true;
    pendingClick = { x: e.clientX, y: e.clientY };
    if (handlers.onGesture) handlers.onGesture();
  });
  window.addEventListener('mouseup', function () { mouseHeld = false; });
  canvas.addEventListener('touchstart', function (e) {
    e.preventDefault();
    mouseHeld = true;
    pendingPress = true;
    if (e.touches && e.touches[0]) pendingClick = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (handlers.onGesture) handlers.onGesture();
  }, { passive: false });
  canvas.addEventListener('touchend', function (e) { e.preventDefault(); mouseHeld = false; }, { passive: false });
  canvas.addEventListener('touchcancel', function () { mouseHeld = false; });
  window.addEventListener('blur', function () { mouseHeld = false; spaceHeld = false; });

  return {
    // consumed once per frame by main; press applies to the first step only
    takeFrame: function () {
      var out = { hold: spaceHeld || mouseHeld, press: pendingPress, click: pendingClick };
      pendingPress = false;
      pendingClick = null;
      return out;
    },
    holdNow: function () { return spaceHeld || mouseHeld; }
  };
}
