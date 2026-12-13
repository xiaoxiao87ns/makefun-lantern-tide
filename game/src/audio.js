// Lantern Tide — synthesized sound (Web Audio, no files).
// Every effect is oscillators + filtered noise so the game ships offline.
// The context is created lazily on the first user gesture and every call is
// guarded: headless tests and muted browsers simply hear nothing.
'use strict';

function createAudio() {
  var ctx = null;
  var master = null;
  var muted = false;
  var noiseBuf = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      var AC = (typeof window !== 'undefined') ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      var len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }

  function tone(freqA, freqB, dur, type, vol, when) {
    if (!ensure() || muted) return;
    try {
      var t = ctx.currentTime + (when || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freqA, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* silent */ }
  }

  function noise(dur, vol, freq, q, when) {
    if (!ensure() || muted || !noiseBuf) return;
    try {
      var t = ctx.currentTime + (when || 0);
      var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 800; f.Q.value = q || 0.8;
      var g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + dur + 0.02);
    } catch (e) { /* silent */ }
  }

  var musicTimer = null, musicStep = 0;
  var CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
  function musicBar() {
    if (!ctx || muted) return;
    var chord = CHORDS[musicStep % CHORDS.length]; musicStep++;
    for (var i = 0; i < chord.length; i++) tone(chord[i], chord[i], 3.6, 'sine', 0.028, i * 0.08);
    tone(chord[0] * 2, chord[0] * 2, 1.8, 'triangle', 0.016, 0.9);
    noise(2.8, 0.018, 420, 0.5); // harbour water wash
  }
  return {
    unlock: function () {
      if (!ensure()) return;
      if (!musicTimer) { musicBar(); musicTimer = setInterval(musicBar, 3600); }
    },
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    cast: function () { noise(0.18, 0.12, 1400, 0.6); tone(700, 180, 0.22, 'sine', 0.06); },
    splash: function (big) { noise(big ? 0.5 : 0.25, big ? 0.3 : 0.16, big ? 500 : 900, 0.7); },
    nibble: function () { tone(500, 300, 0.08, 'sine', 0.08); },
    bite: function () { tone(880, 660, 0.1, 'square', 0.12); tone(1174, 880, 0.12, 'square', 0.1, 0.07); },
    hookSet: function () { tone(300, 90, 0.12, 'triangle', 0.25); noise(0.15, 0.2, 2000, 1); },
    reelTick: function () { tone(1900, 1500, 0.03, 'square', 0.05); },
    strain: function () { tone(120, 90, 0.15, 'sawtooth', 0.05); },
    leap: function () { noise(0.35, 0.22, 700, 0.8); tone(400, 900, 0.25, 'sine', 0.08); },
    snap: function () { noise(0.08, 0.35, 3000, 2); tone(2000, 300, 0.2, 'square', 0.12); },
    escape: function () { tone(600, 200, 0.3, 'sine', 0.14); },
    stamp: function () { tone(180, 55, 0.16, 'sine', 0.4); noise(0.08, 0.15, 400, 0.7); },
    coin: function () { tone(1568, 1568, 0.08, 'square', 0.08); tone(2093, 2093, 0.16, 'square', 0.08, 0.07); },
    buy: function () { tone(988, 988, 0.07, 'square', 0.08); tone(1319, 1319, 0.12, 'square', 0.08, 0.06); },
    denied: function () { tone(220, 160, 0.15, 'square', 0.1); },
    chime: function () { tone(659, 659, 0.12, 'triangle', 0.12); tone(880, 880, 0.12, 'triangle', 0.12, 0.1); tone(1319, 1319, 0.25, 'triangle', 0.14, 0.2); },
    ui: function () { tone(700, 700, 0.05, 'sine', 0.08); },
    perfect: function () { tone(1046, 1046, 0.09, 'triangle', 0.14); tone(1568, 1568, 0.18, 'triangle', 0.14, 0.07); },
    bow: function () { noise(0.2, 0.14, 900, 0.7); tone(500, 300, 0.18, 'sine', 0.08); },
    landing: function () { tone(784, 784, 0.1, 'square', 0.09); tone(1046, 1046, 0.14, 'square', 0.09, 0.09); },
    surgeWarn: function () { tone(440, 440, 0.09, 'square', 0.07); tone(440, 440, 0.09, 'square', 0.07, 0.13); },
    pullShift: function () { noise(0.14, 0.1, 600, 0.8); }
  };
}
