// Lantern Tide — canvas renderer (virtual 1280x720, letterboxed).
// Reads state only; never advances the game RNG (decor uses a local hash), so
// screenshots and headless tests see the same world. Juice follows the
// game-feel skill: trauma-squared shake from summed sines on real time,
// eased pops, everything settling back to rest.
'use strict';

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixHex(a, b, t) {
  var A = hexRgb(a), B = hexRgb(b);
  var r = Math.round(A[0] + (B[0] - A[0]) * t), g = Math.round(A[1] + (B[1] - A[1]) * t), bl = Math.round(A[2] + (B[2] - A[2]) * t);
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}
function hash01(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function easeOutBack(t) { var c = 1.70158; t = clamp(t, 0, 1); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

var SERIF = "Georgia, 'Times New Roman', serif";
var SANS = "'Trebuchet MS', Verdana, sans-serif";

// ---- painted fish -----------------------------------------------------------
// Drawn centred on (0,0), head at +x, length L. Shape/pattern/colour come
// from the species row so each of the 65 reads as itself at thumbnail size.
function fishBodyPath(ctx, sp, L) {
  var h = L * (sp.shape === 'tall' ? 0.52 : sp.shape === 'deep' ? 0.44 : sp.shape === 'long' ? 0.26 : sp.shape === 'eel' ? 0.18 : sp.shape === 'flat' ? 0.34 : 0.36);
  var nose = L * 0.5, tail = -L * 0.34;
  ctx.beginPath();
  ctx.moveTo(nose, 0);
  ctx.bezierCurveTo(L * 0.34, -h * 0.52, -L * 0.05, -h * 0.55, tail, -h * 0.16);
  ctx.lineTo(tail, h * 0.16);
  if (sp.shape === 'flat') {
    ctx.bezierCurveTo(-L * 0.02, h * 0.58, L * 0.36, h * 0.5, nose, 0);
  } else {
    ctx.bezierCurveTo(-L * 0.05, h * 0.55, L * 0.34, h * 0.52, nose, 0);
  }
  ctx.closePath();
  return h;
}

function drawFishShape(ctx, sp, L, t, hero) {
  // illustrated atlas first; procedural painting is the loading fallback
  if (typeof drawFishArt === 'function' && drawFishArt(ctx, sp, L, t, hero)) return;
  drawFishPainted(ctx, sp, L, t, hero);
}

function drawFishPainted(ctx, sp, L, t, hero) {
  var h = fishBodyPath(ctx, sp, L);
  var wag = Math.sin(t * 7) * 0.16;
  ctx.save();
  if (sp.glow) { ctx.shadowColor = sp.fin; ctx.shadowBlur = hero ? 26 : 14; }
  var grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, sp.body); grad.addColorStop(0.55, sp.body); grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  // pattern, clipped to the body
  ctx.save();
  fishBodyPath(ctx, sp, L); ctx.clip();
  ctx.fillStyle = sp.fin;
  if (sp.pattern === 'stripes') {
    for (var i = 0; i < 5; i++) {
      var bx = L * (0.28 - i * 0.17);
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(bx, 0, L * 0.045, h * 0.62, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (sp.pattern === 'bands') {
    ctx.globalAlpha = 0.45;
    for (var j = 0; j < 3; j++) { ctx.fillRect(L * (0.22 - j * 0.26), -h / 2, L * 0.09, h); }
    ctx.globalAlpha = 1;
  } else if (sp.pattern === 'spots') {
    ctx.globalAlpha = 0.55;
    for (var k = 0; k < 7; k++) {
      var sx = L * (0.3 - k * 0.11), sy = (hash01(k * 3 + sp.name.length) - 0.5) * h * 0.55;
      ctx.beginPath(); ctx.arc(sx, sy, L * 0.035 + hash01(k + 9) * L * 0.02, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (sp.pattern === 'diamonds') {
    ctx.globalAlpha = 0.5;
    for (var d2 = 0; d2 < 4; d2++) {
      var dx2 = L * (0.24 - d2 * 0.18);
      ctx.beginPath(); ctx.moveTo(dx2, -h * 0.3); ctx.lineTo(dx2 + L * 0.07, 0); ctx.lineTo(dx2, h * 0.3); ctx.lineTo(dx2 - L * 0.07, 0); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // scale arcs (painted texture, every species)
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = Math.max(1, L * 0.008);
  for (var sc = 0; sc < 5; sc++) for (var sr = 0; sr < 3; sr++) {
    ctx.beginPath();
    ctx.arc(L * (0.22 - sc * 0.13), -h * 0.22 + sr * h * 0.22, L * 0.055, -0.9, 0.9);
    ctx.stroke();
  }
  // flank sheen
  var sheen = ctx.createLinearGradient(0, -h / 2, 0, h * 0.1);
  sheen.addColorStop(0, 'rgba(255,255,255,0.35)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(-L / 2, -h / 2, L, h * 0.6);
  ctx.restore();
  if (hero) { fishBodyPath(ctx, sp, L); ctx.strokeStyle = 'rgba(10,14,24,0.55)'; ctx.lineWidth = Math.max(2, L * 0.014); ctx.stroke(); }
  // tail fin (forked, wagging)
  ctx.save();
  ctx.translate(-L * 0.34, 0); ctx.rotate(wag);
  ctx.fillStyle = sp.fin; ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-L * 0.22, -h * 0.42);
  ctx.quadraticCurveTo(-L * 0.13, 0, -L * 0.22, h * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // dorsal fin
  ctx.fillStyle = sp.fin; ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(L * 0.18, -h * 0.42);
  ctx.quadraticCurveTo(-L * 0.02, -h * 0.72, -L * 0.24, -h * 0.34);
  ctx.quadraticCurveTo(-L * 0.04, -h * 0.36, L * 0.18, -h * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  // pectoral fin, flapping
  ctx.save();
  ctx.translate(L * 0.24, h * 0.12); ctx.rotate(0.5 + Math.sin(t * 9) * 0.35);
  ctx.fillStyle = sp.fin; ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.ellipse(-L * 0.05, 0, L * 0.09, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
  // gill + mouth
  ctx.strokeStyle = 'rgba(20,20,30,0.35)'; ctx.lineWidth = Math.max(1.5, L * 0.012);
  ctx.beginPath(); ctx.arc(L * 0.3, 0, h * 0.34, -1.1, 1.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(L * 0.47, h * 0.05, h * 0.09, 0.4, 2.2); ctx.stroke();
  // eye
  var er = Math.max(2, L * 0.032);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(L * 0.36, -h * 0.1, er, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#141824';
  ctx.beginPath(); ctx.arc(L * 0.375, -h * 0.1, er * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(L * 0.385, -h * 0.14, er * 0.2, 0, Math.PI * 2); ctx.fill();
  // glow lantern dot for luminous species
  if (sp.glow) {
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(L * 0.05, -h * 0.05, Math.max(2.5, L * 0.03), 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawFishSilhouette(ctx, L, t, alpha, sp) {
  if (sp && typeof drawFishArtSilhouette === 'function' &&
      drawFishArtSilhouette(ctx, sp, L, t, alpha)) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#04101e';
  var h = L * 0.3;
  ctx.beginPath();
  ctx.moveTo(L / 2, 0);
  ctx.bezierCurveTo(L * 0.3, -h * 0.5, -L * 0.1, -h * 0.5, -L * 0.34, -h * 0.12);
  ctx.lineTo(-L * 0.5, -h * 0.4 + Math.sin(t * 5) * h * 0.08);
  ctx.lineTo(-L * 0.44, 0);
  ctx.lineTo(-L * 0.5, h * 0.4 - Math.sin(t * 5) * h * 0.08);
  ctx.lineTo(-L * 0.34, h * 0.12);
  ctx.bezierCurveTo(-L * 0.1, h * 0.5, L * 0.3, h * 0.5, L / 2, 0);
  ctx.fill();
  ctx.restore();
}

// ---- renderer ---------------------------------------------------------------
function createRenderer(canvas) {
  var ctx = canvas.getContext('2d');
  var view = { scale: 1, ox: 0, oy: 0, w: 1280, h: 720 };
  var targets = [];
  var shakeT = 0;

  var lastSize = { w: 0, h: 0, dpr: 0 };
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = window.innerWidth, h = window.innerHeight;
    if (w === lastSize.w && h === lastSize.h && dpr === lastSize.dpr) return;
    lastSize = { w: w, h: h, dpr: dpr };
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    view.w = w; view.h = h;
    view.scale = Math.min(w / VIRTUAL_W, h / VIRTUAL_H);
    view.ox = (w - VIRTUAL_W * view.scale) / 2;
    view.oy = (h - VIRTUAL_H * view.scale) / 2;
    view.dpr = dpr;
  }
  window.addEventListener('resize', resize);
  resize();

  function toVirtual(cx, cy) {
    return { x: (cx - view.ox) / view.scale, y: (cy - view.oy) / view.scale };
  }
  function hitTest(vx, vy) {
    for (var i = targets.length - 1; i >= 0; i--) {
      var tg = targets[i];
      if (vx >= tg.x && vx <= tg.x + tg.w && vy >= tg.y && vy <= tg.y + tg.h) return tg;
    }
    return null;
  }
  function addTarget(x, y, w, h, action, data) { targets.push({ x: x, y: y, w: w, h: h, action: action, data: data }); }

  function text(str, x, y, size, color, align, font, alpha) {
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.font = size + 'px ' + (font || SANS);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  // time-of-day palettes: dawn warmth -> harbour night -> dusk ember
  function skyColors(state, pal) {
    var t = state.clockT;
    var top = pal.skyTop, bot = pal.skyBot;
    if (t < 0.3) { bot = mixHex(bot, '#e8a06a', 0.35 * (1 - t / 0.3)); }
    else if (t > 0.72) { bot = mixHex(bot, '#d96f3f', 0.5 * ((t - 0.72) / 0.28)); top = mixHex(top, '#2a1a3e', 0.4); }
    return { top: top, bot: bot };
  }

  function drawSkyWater(state, pal) {
    var sky = skyColors(state, pal);
    var g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
    g.addColorStop(0, sky.top); g.addColorStop(1, sky.bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIRTUAL_W, WATER_Y + 2);
    // stars (hash-stable)
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < 60; i++) {
      var sx = hash01(i * 1.7) * VIRTUAL_W, sy = hash01(i * 2.3) * 200;
      ctx.globalAlpha = 0.25 + hash01(i * 3.1) * 0.55 * (0.4 + state.clockT * 0.6);
      ctx.fillRect(sx, sy, hash01(i) > 0.8 ? 2.4 : 1.4, hash01(i) > 0.8 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
    // celestial body arcs dawn -> dusk
    var cx = lerp(150, 1030, state.clockT);
    var cy = WATER_Y - 40 - Math.sin(state.clockT * Math.PI) * 170;
    var cgrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
    cgrad.addColorStop(0, pal.sun); cgrad.addColorStop(0.25, pal.sun + '55'); cgrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cgrad; ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI * 2); ctx.fill();
    // distant harbour silhouette
    ctx.fillStyle = 'rgba(6,12,24,0.85)';
    ctx.beginPath();
    ctx.moveTo(300, WATER_Y);
    for (var hx = 300; hx <= 1030; hx += 46) {
      var hh = 14 + hash01(hx * 0.37) * 34;
      ctx.lineTo(hx, WATER_Y - hh);
      ctx.lineTo(hx + 30, WATER_Y - hh);
    }
    ctx.lineTo(1030, WATER_Y); ctx.closePath(); ctx.fill();
    // masts
    ctx.strokeStyle = 'rgba(6,12,24,0.9)'; ctx.lineWidth = 3;
    for (var m = 0; m < 5; m++) {
      var mx = 380 + m * 150 + hash01(m * 7) * 40;
      ctx.beginPath(); ctx.moveTo(mx, WATER_Y); ctx.lineTo(mx + 6, WATER_Y - 92 - hash01(m * 3) * 30); ctx.stroke();
    }
    // lit windows
    ctx.fillStyle = '#ffd166';
    for (var wnd = 0; wnd < 26; wnd++) {
      var wx = 320 + hash01(wnd * 5.3) * 690, wy = WATER_Y - 8 - hash01(wnd * 8.1) * 36;
      ctx.globalAlpha = 0.5 + hash01(wnd * 2) * 0.5;
      ctx.fillRect(wx, wy, 4, 5);
    }
    ctx.globalAlpha = 1;
    // water
    var wg = ctx.createLinearGradient(0, WATER_Y, 0, VIRTUAL_H);
    wg.addColorStop(0, pal.waterTop); wg.addColorStop(1, pal.waterBot);
    ctx.fillStyle = wg; ctx.fillRect(0, WATER_Y, VIRTUAL_W, VIRTUAL_H - WATER_Y);
    // drifting wave highlights
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2;
    for (var r = 0; r < 4; r++) {
      ctx.beginPath();
      for (var x = 0; x <= VIRTUAL_W; x += 32) {
        var yy = WATER_Y + 26 + r * 34 + Math.sin(x * 0.02 + state.time * (0.7 + r * 0.3) + r * 2) * 3.5;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // lantern reflections (shimmer columns)
    var refl = [262, 640, 880];
    for (var q = 0; q < refl.length; q++) {
      var rx = refl[q];
      for (var s2 = 0; s2 < 9; s2++) {
        var ry = WATER_Y + 8 + s2 * 16;
        var rw = 10 + Math.sin(state.time * 3 + s2 * 1.7 + q) * 6 + s2 * 1.6;
        ctx.fillStyle = 'rgba(255,179,71,' + (0.20 - s2 * 0.018) + ')';
        ctx.fillRect(rx - rw / 2 + Math.sin(state.time * 2 + s2) * 3, ry, rw, 3);
      }
    }
    // deep gradient
    var dg = ctx.createLinearGradient(0, WATER_Y + 180, 0, VIRTUAL_H);
    dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = dg; ctx.fillRect(0, WATER_Y + 180, VIRTUAL_W, VIRTUAL_H - WATER_Y - 180);
    // seabed life: kelp, rocks, bubbles, glowing plankton (fills lower water)
    for (var kb = 0; kb < 26; kb++) {
      var kx = 330 + hash01(kb * 19) * 690, kh = 46 + hash01(kb * 7) * 110;
      ctx.strokeStyle = 'rgba(70,190,140,' + (0.16 + hash01(kb) * 0.22) + ')';
      ctx.lineWidth = 4 + hash01(kb * 3) * 4;
      ctx.beginPath(); ctx.moveTo(kx, VIRTUAL_H - 30);
      ctx.quadraticCurveTo(kx + Math.sin(state.time * 0.9 + kb) * 16, VIRTUAL_H - 30 - kh * 0.6,
        kx + Math.sin(state.time * 0.7 + kb * 2) * 24, VIRTUAL_H - 30 - kh);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(8,20,34,0.85)';
    for (var rk = 0; rk < 12; rk++) {
      var rx2 = 320 + hash01(rk * 23) * 700, rw2 = 44 + hash01(rk * 11) * 90;
      ctx.beginPath(); ctx.ellipse(rx2, VIRTUAL_H - 26, rw2, 20 + hash01(rk) * 16, 0, Math.PI, Math.PI * 2); ctx.fill();
    }
    for (var bb = 0; bb < 42; bb++) {
      var bx2 = 340 + hash01(bb * 29) * 680;
      var by2 = VIRTUAL_H - 40 - ((hash01(bb * 37) * 340 + state.time * (14 + hash01(bb) * 22)) % 340);
      ctx.strokeStyle = 'rgba(200,235,255,0.35)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(bx2 + Math.sin(state.time * 2 + bb) * 5, by2, 2 + hash01(bb * 5) * 4, 0, Math.PI * 2); ctx.stroke();
    }
    for (var pk = 0; pk < 60; pk++) {
      var px2 = 330 + hash01(pk * 41) * 690, py2 = WATER_Y + 30 + hash01(pk * 43) * 330;
      ctx.fillStyle = 'rgba(140,230,255,' + (0.10 + 0.16 * Math.abs(Math.sin(state.time * 1.6 + pk))) + ')';
      ctx.beginPath(); ctx.arc(px2, py2, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPierAndFisherman(state, pal) {
    var t = state.time;
    // floating lantern buoys
    var buoys = [[640, WATER_Y + 52], [880, WATER_Y + 88]];
    for (var b = 0; b < buoys.length; b++) {
      var bx = buoys[b][0] + Math.sin(t * 0.9 + b * 2) * 5, by = buoys[b][1] + Math.sin(t * 1.3 + b) * 3;
      var bg = ctx.createRadialGradient(bx, by, 2, bx, by, 44);
      bg.addColorStop(0, 'rgba(255,179,71,0.55)'); bg.addColorStop(1, 'rgba(255,179,71,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffcf87';
      rr(ctx, bx - 8, by - 10, 16, 20, 4); ctx.fill();
      ctx.fillStyle = '#5a3a16'; ctx.fillRect(bx - 9, by - 13, 18, 4); ctx.fillRect(bx - 9, by + 9, 18, 4);
    }
    // pier deck
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(0, 344, 302, 16);
    ctx.fillStyle = '#54402a';
    ctx.fillRect(0, 344, 302, 5);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    for (var px = 24; px < 302; px += 34) { ctx.beginPath(); ctx.moveTo(px, 344); ctx.lineTo(px, 360); ctx.stroke(); }
    ctx.fillStyle = '#2c2114';
    var posts = [36, 128, 220, 288];
    for (var p = 0; p < posts.length; p++) ctx.fillRect(posts[p], 358, 12, 86);
    ctx.fillStyle = 'rgba(255,179,71,0.10)';
    ctx.fillRect(30, 360, 260, 10);
    // lantern post
    ctx.fillStyle = '#241a10';
    ctx.fillRect(274, 196, 10, 150);
    ctx.fillRect(250, 196, 52, 8);
    var lg = ctx.createRadialGradient(258, 222, 4, 258, 222, 120);
    lg.addColorStop(0, 'rgba(255,179,71,0.5)'); lg.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(232, 222, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a'; rr(ctx, 246, 206, 24, 32, 6); ctx.fill();
    ctx.fillStyle = '#7a4d14'; ctx.fillRect(244, 202, 28, 6); ctx.fillRect(244, 236, 28, 6);
    ctx.strokeStyle = '#7a4d14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(258, 196); ctx.lineTo(258, 206); ctx.stroke();
    // bucket + coiled rope props
    ctx.fillStyle = '#31435c';
    ctx.beginPath(); ctx.moveTo(52, 344); ctx.lineTo(60, 318); ctx.lineTo(84, 318); ctx.lineTo(92, 344); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(282, 338, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(282, 338, 5, 0, Math.PI * 2); ctx.stroke();

    // illustrated fisherman: pose follows the phase, lean follows the fight
    var tensionK = state.phase === 'fight' && state.fight ? state.fight.tension / 100 : 0;
    var balanceK = state.phase === 'fight' && state.fight ? (state.fight.balance || 0) / 100 : 0;
    var pose = state.phase === 'caught' ? 3 : state.phase === 'fight' ? 2
      : state.phase === 'flying' ? 1 : 0;
    var fisherH = 242;
    // contact shadow + lantern pool under the boots (grounding)
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(140, 348, 86, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,179,71,0.13)';
    ctx.beginPath(); ctx.ellipse(150, 346, 120, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(140, 346);
    ctx.rotate(-tensionK * 0.07 + balanceK * 0.05 + (state.steer || 0) * 0.03);
    var drewFisher = typeof drawFisherArt === 'function' && drawFisherArt(ctx, pose, fisherH);
    ctx.restore();
    if (drewFisher) return;
    // fallback silhouette (rim-lit by the lantern) until the atlas decodes
    var lean = -0.06 - tensionK * 0.22 + (state.phase === 'caught' ? 0.14 : 0);
    var caught = state.phase === 'caught';
    ctx.save();
    ctx.translate(150, 344);
    ctx.rotate(lean);
    ctx.fillStyle = '#0b1220';
    // legs
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-8, -58); ctx.lineTo(4, -58); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(12, -58); ctx.lineTo(24, -58); ctx.lineTo(20, 0); ctx.closePath(); ctx.fill();
    // boots
    ctx.fillRect(-18, -4, 20, 6); ctx.fillRect(4, -4, 22, 6);
    // torso (oilskin coat)
    ctx.beginPath();
    ctx.moveTo(-16, -56); ctx.quadraticCurveTo(-20, -104, -6, -122);
    ctx.lineTo(16, -124); ctx.quadraticCurveTo(24, -100, 20, -56);
    ctx.closePath(); ctx.fill();
    // head + wide-brim hat
    ctx.beginPath(); ctx.arc(6, -136, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -146, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -152, 15, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
    // arms toward rod handle (raised when showing a catch)
    ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, -112);
    if (caught) ctx.lineTo(46, -132); else ctx.lineTo(52, -96);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -108);
    if (caught) ctx.lineTo(40, -118); else ctx.lineTo(44, -84);
    ctx.stroke();
    // warm rim light on the lantern side
    ctx.strokeStyle = 'rgba(255,179,71,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(6, -136, 13, -0.9, 0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -124); ctx.quadraticCurveTo(24, -100, 20, -56); ctx.stroke();
    ctx.restore();
  }

  function rodTipDraw(state) {
    // rod flexes down as tension rises and sideways with steer/balance
    var bend = 0, sway = 0;
    if (state.phase === 'fight' && state.fight) {
      bend = state.fight.tension / 100;
      sway = (state.steer || 0) * 26 + (state.fight.balance || 0) * 0.22;
    } else if (state.phase === 'bite') bend = 0.45;
    else if (state.phase === 'waiting') bend = 0.12 + Math.sin(state.time * 2) * 0.03;
    return { x: ROD_TIP.x + bend * 34 + sway, y: ROD_TIP.y + bend * 46, bend: bend };
  }

  // where the illustrated hands grip, per pose (fisher feet at 140,346, H=242)
  function rodHandleDraw(state) {
    if (state.phase === 'caught') return { x: 238, y: 228 };
    if (state.phase === 'fight') return { x: 212, y: 236 };
    if (state.phase === 'flying') return { x: 238, y: 150 };
    return { x: 190, y: 224 };
  }

  function drawRodLineBobber(state, pal) {
    var tip = rodTipDraw(state);
    var handle = rodHandleDraw(state);
    // rod: tapered curve handle -> tip, bending with tension
    var mx = (handle.x + tip.x) / 2, my = (handle.y + tip.y) / 2 + tip.bend * 26;
    ctx.strokeStyle = '#2a1c0e'; ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(handle.x, handle.y); ctx.quadraticCurveTo(mx, my, tip.x, tip.y); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#4a3018';
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo((mx + tip.x) / 2, (my + tip.y) / 2, tip.x, tip.y); ctx.stroke();
    // guides
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
    var g1 = { x: lerp(handle.x, tip.x, 0.45), y: lerp(handle.y, tip.y, 0.45) + tip.bend * 10 };
    var g2 = { x: lerp(handle.x, tip.x, 0.75), y: lerp(handle.y, tip.y, 0.75) + tip.bend * 6 };
    ctx.beginPath(); ctx.arc(g1.x, g1.y, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(g2.x, g2.y, 4, 0, Math.PI * 2); ctx.stroke();
    // reel
    ctx.fillStyle = '#8a6f4d';
    ctx.beginPath(); ctx.arc(handle.x - 4, handle.y + 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a4630';
    ctx.beginPath(); ctx.arc(handle.x - 4, handle.y + 10, 4, 0, Math.PI * 2); ctx.fill();

    var b = state.bobber;
    var showLine = state.phase !== 'idle' || state.mode === 'title';
    if (showLine) {
      var tension = state.phase === 'fight' && state.fight ? state.fight.tension : 20;
      var sag = state.phase === 'fight' ? (1 - clamp(tension / 100, 0, 1)) * 46 : 26;
      var lx = (tip.x + b.x) / 2, ly = (tip.y + b.y) / 2 + sag;
      ctx.strokeStyle = tension > 88 ? '#ff6a4d' : 'rgba(240,248,255,0.85)';
      ctx.lineWidth = tension > 88 ? 2.2 : 1.6;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(lx, ly, b.x, b.y); ctx.stroke();
    }
    // bobber (hidden while it hangs at the rod tip in idle)
    if (state.phase !== 'idle') {
      var dunkY = b.dunk * 7;
      ctx.save();
      ctx.translate(b.x, b.y + dunkY);
      ctx.fillStyle = '#e8eef4';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e84a3a';
      ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22303f';
      ctx.fillRect(-1.5, -16, 3, 9);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, -17, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawRipplesParticles(state) {
    for (var i = 0; i < state.ripples.length; i++) {
      var r = state.ripples[i];
      var t = r.t / 0.9;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = '#cfe9ff'; ctx.lineWidth = 2.5 - t * 1.5;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.maxR * easeOut(t), r.maxR * 0.32 * easeOut(t), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.maxR * 0.6 * easeOut(t), r.maxR * 0.19 * easeOut(t), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    for (var j = 0; j < state.particles.length; j++) {
      var p = state.particles[j];
      ctx.save();
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawShadows(state) {
    if (state.phase !== 'waiting' && state.phase !== 'bite' && state.phase !== 'flying') return;
    for (var i = 0; i < state.shadows.length; i++) {
      var s = state.shadows[i];
      var table = spotById(state.spotId).table;
      var shadowSp = speciesById(table[Math.floor(hash01(i * 17 + s.ph) * table.length) % table.length][0]);
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.dir < 0) ctx.scale(-1, 1);
      drawFishSilhouette(ctx, s.len * 1.25, state.time + s.ph, 0.42, shadowSp);
      ctx.restore();
    }
  }

  function drawFightFish(state) {
    var f = state.fight;
    if (!f || state.phase !== 'fight') return;
    var L = clamp(150 + Math.sqrt(f.lb) * 86, 180, 530); // hero fish: ~32% of frame width at 9 lb+
    var halo = ctx.createRadialGradient(f.fishX, f.fishY, 10, f.fishX, f.fishY, L * 0.72);
    halo.addColorStop(0, 'rgba(255,209,102,0.28)'); halo.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(f.fishX, f.fishY, L * 0.72, 0, Math.PI * 2); ctx.fill();
    if (f.leapT > 0) {
      // splash crown at exit point
      ctx.save();
      ctx.strokeStyle = 'rgba(207,233,255,0.8)'; ctx.lineWidth = 3;
      for (var i = 0; i < 7; i++) {
        var a = -Math.PI * (0.15 + i * 0.12);
        ctx.beginPath();
        ctx.moveTo(f.fishX, WATER_Y + 4);
        ctx.quadraticCurveTo(f.fishX + Math.cos(a) * 40, WATER_Y - 30, f.fishX + Math.cos(a) * 66, WATER_Y + 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(f.fishX, f.fishY);
    ctx.rotate(f.angle);
    if (f.fishX < state.castX - 10) ctx.scale(1, 1); // head toward pier (drawn facing +x = right) flip:
    ctx.scale(-1, 1);
    ctx.globalAlpha = f.leapT > 0 ? 1 : 0.92;
    drawFishShape(ctx, f.species, L, state.time, true);
    ctx.restore();
    // underwater glow wake for luminous species
    if (f.species.glow && f.leapT <= 0) {
      var gg = ctx.createRadialGradient(f.fishX, f.fishY, 4, f.fishX, f.fishY, L * 0.8);
      gg.addColorStop(0, 'rgba(255,209,102,0.20)'); gg.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(f.fishX, f.fishY, L * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCaughtFish(state) {
    if (state.phase !== 'caught' || !state.caughtFish) return;
    var cf = state.caughtFish;
    var pop = easeOutBack(clamp(state.phaseT / 0.35, 0, 1));
    var L = clamp(150 + Math.sqrt(cf.lb) * 84, 185, 520) * pop;
    ctx.save();
    ctx.translate(500, 252);
    ctx.rotate(-0.35 + Math.sin(state.time * 4) * 0.05);
    drawFishShape(ctx, cf.species, L, state.time, true);
    ctx.restore();
    // sparkles
    for (var i = 0; i < 5; i++) {
      var sx = 500 + Math.cos(i * 2.2 + state.time * 2) * 130;
      var sy = 252 + Math.sin(i * 2.2 + state.time * 2) * 64;
      ctx.fillStyle = 'rgba(255,209,102,0.85)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 2, sy - 2); ctx.lineTo(sx + 7, sy); ctx.lineTo(sx + 2, sy + 2);
      ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 2, sy + 2); ctx.lineTo(sx - 7, sy); ctx.lineTo(sx - 2, sy - 2);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawBiteMark(state) {
    if (state.phase === 'bite') {
      // the biter itself, huge under the bobber — the cast/bite hero moment
      var pf = state.pendingFish;
      if (pf) {
        ctx.save();
        ctx.translate(state.bobber.x, WATER_Y + 96);
        ctx.rotate(-0.28);
        ctx.scale(-1, 1);
        ctx.globalAlpha = 0.95;
        drawFishShape(ctx, pf.species, clamp(150 + Math.sqrt(pf.lb) * 86, 185, 530), state.time, true);
        ctx.restore();
      }
      var b = state.bobber;
      var pulse = 1 + Math.sin(state.time * 16) * 0.12;
      ctx.save();
      ctx.translate(b.x, WATER_Y - 66);
      ctx.scale(pulse, pulse);
      text('!', 0, 0, 64, '#ffd166', 'center', SANS);
      ctx.restore();
      // window ring shrinking over the bobber
      var frac = clamp(state.biteT / Math.max(0.01, state.biteWindow), 0, 1);
      ctx.strokeStyle = frac > 0.35 ? '#ffd166' : '#ff6a4d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, WATER_Y + 4, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      text('SET THE HOOK!', b.x, WATER_Y - 118, 34, '#ffd166', 'center', SANS);
    } else if (state.phase === 'waiting' && state.nibbleT > 0) {
      text('?', state.bobber.x, WATER_Y - 44, 30, 'rgba(207,233,255,0.9)', 'center', SANS);
    }
  }

  function timeWord(t) {
    if (t < 0.18) return 'DAWN';
    if (t < 0.42) return 'MORNING';
    if (t < 0.62) return 'MIDDAY';
    if (t < 0.85) return 'AFTERNOON';
    return 'DUSK';
  }

  function drawHud(state, pal) {
    // top-left: day clock + quota
    ctx.save();
    ctx.fillStyle = 'rgba(4,10,20,0.55)';
    rr(ctx, 12, 10, 408, 64, 10); ctx.fill();
    text('DAY ' + state.day + ' · ' + timeWord(state.clockT), 26, 28, 19, '#ffffff', 'left', SANS);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, 26, 44, 250, 10, 5); ctx.fill();
    var qfrac = clamp(state.dayCoins / Math.max(1, state.quota), 0, 1);
    ctx.fillStyle = qfrac >= 1 ? '#7dd87d' : '#ffb347';
    if (qfrac > 0.01) { rr(ctx, 26, 44, 250 * qfrac, 10, 5); ctx.fill(); }
    var sunx = 26 + 250 * state.clockT;
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sunx, 49, 8, 0, Math.PI * 2); ctx.fill();
    text('$' + state.dayCoins + ' / $' + state.quota, 292, 49, 19, qfrac >= 1 ? '#7dd87d' : '#ffd166', 'left', SANS);
    ctx.restore();
    // coins + counts, top centre-left of ledger
    ctx.save();
    ctx.fillStyle = 'rgba(4,10,20,0.55)';
    rr(ctx, 434, 10, 586, 64, 10); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(462, 42, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a87c1e';
    ctx.beginPath(); ctx.arc(462, 42, 9, 0, Math.PI * 2); ctx.fill();
    text('$' + state.coins, 484, 43, 30, '#ffd166', 'left', SANS);
    var seen = Object.keys(state.seenSpecies).length;
    text(state.caughtTotal + ' CAUGHT · ' + state.caughtLb.toFixed(1) + ' LB · ' + seen + '/' + SPECIES.length + ' SPECIES', 598, 43, 17, '#ffffff', 'left', SANS);
    text(spotById(state.spotId).name.toUpperCase() + ' · ' + weatherById(state.weatherId).name.toUpperCase() + ' · ' + tideById(state.tideId).name.toUpperCase(), 598, 62, 12, '#7dd8ff', 'left', SANS);
    ctx.restore();
    // key hints bottom-left above strip
    var aq = activeQuest(state);
    if (aq && state.phase !== 'fight' && state.phase !== 'caught' && state.phase !== 'bite') {
      ctx.fillStyle = 'rgba(242,231,205,0.92)'; rr(ctx, 12, 606, 330, 52, 6); ctx.fill();
      ctx.fillStyle = '#c2438f'; ctx.beginPath(); ctx.arc(28, 618, 6, 0, Math.PI * 2); ctx.fill();
      text('QUEST ' + aq.name + '  ' + Math.min(aq.goal, Math.floor(progressValue(state, aq.type))) + '/' + aq.goal + '  +$' + aq.reward, 44, 624, 15, '#5a3420', 'left', SANS);
      text(aq.desc + ' · badges ' + Object.keys(state.achDone).length + '/' + ACHIEVEMENTS.length, 44, 644, 12, '#8a6f4d', 'left', SANS);
    }
    if (state.phase === 'fight' || state.phase === 'caught') return;
    text('SPACE cast / reel · B shop · TAB spots · G almanac · M mute', 16, 662, 14, 'rgba(255,255,255,0.55)', 'left', SANS);
  }

  // Horizontal segmented tension gauge: SLACK | GREEN | SINGING | RED.
  // The needle and the GREEN HELD clock are the readable decision at 200px.
  function drawTension(state) {
    var bite = state.phase === 'bite';
    if (!bite && (state.phase !== 'fight' || !state.fight)) return;
    var f = state.fight || { tension: 34, stamina: 100, greenHeld: 0 };
    var rod = rodById(state.rodId);
    var greenLo = 40 - rod.tolerance, greenHi = 70 + rod.tolerance;
    var x = 250, w = 740, y = 552, h = 34;
    function zx(v) { return x + clamp(v, 0, 100) / 100 * w; }
    ctx.save();
    ctx.fillStyle = 'rgba(4,10,20,0.78)';
    rr(ctx, x - 18, y - 46, w + 36, h + 92, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.5;
    rr(ctx, x - 18, y - 46, w + 36, h + 92, 14); ctx.stroke();
    var held = (f.greenHeld || 0).toFixed(1);
    var inGreen = f.tension >= greenLo && f.tension <= greenHi;
    text(bite ? 'TENSION READY' : 'TENSION ' + Math.round(f.tension) + '%', x, y - 22, 24, '#ffffff', 'left', SANS);
    text('GREEN HELD ' + held + 's', x + w, y - 22, 26, inGreen ? '#7dd87d' : '#ffd166', 'right', SANS);
    // segments
    var segs = [[0, greenLo, '#3d6d8e', 'SLACK'], [greenLo, greenHi, '#2e9e4f', 'GREEN'],
      [greenHi, 88, '#d9a441', 'SINGING'], [88, 100, '#d93a2b', 'RED']];
    for (var i = 0; i < segs.length; i++) {
      var a = zx(segs[i][0]), b = zx(segs[i][1]);
      ctx.fillStyle = segs[i][2];
      ctx.globalAlpha = (f.tension >= segs[i][0] && f.tension < segs[i][1]) || (i === 3 && f.tension >= 88) ? 1 : 0.45;
      ctx.fillRect(a, y, Math.max(2, b - a - 2), h);
      ctx.globalAlpha = 1;
      if (b - a > 52) { var ls = 19; ctx.font = '700 ' + ls + 'px ' + SANS; while (ctx.measureText(segs[i][3]).width > b - a - 10 && ls > 11) { ls -= 1; ctx.font = '700 ' + ls + 'px ' + SANS; } text(segs[i][3], (a + b) / 2, y + h / 2 + 1, ls, '#ffffff', 'center', SANS); }
    }
    // needle
    var nx = zx(f.tension);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(nx, y - 8); ctx.lineTo(nx - 10, y - 22); ctx.lineTo(nx + 10, y - 22); ctx.closePath(); ctx.fill();
    ctx.fillRect(nx - 3, y - 4, 6, h + 8);
    ctx.strokeStyle = 'rgba(4,10,20,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(nx - 3, y - 4, 6, h + 8);
    // stamina as one slim line under the gauge
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(ctx, x, y + h + 12, w, 10, 5); ctx.fill();
    ctx.fillStyle = '#7dd87d'; rr(ctx, x, y + h + 12, w * clamp(f.stamina / 100, 0, 1), 10, 5); ctx.fill();
    text('FISH STAMINA', x, y + h + 38, 15, 'rgba(255,255,255,0.8)', 'left', SANS);
    text(state.reelHeld ? 'REEL…' : 'EASE…', x + w, y + h + 38, 17, state.reelHeld ? '#7dd8ff' : '#ffd166', 'right', SANS);
    ctx.restore();
  }

  function worthLines(state, species, lb, style) {
    var lure = lureById(state.lureId);
    var weather = weatherById(state.weatherId);
    var w = catchWorth(species, lb, lure, weather);
    var s = lb.toFixed(1) + ' lb × $' + species.price + ' ×' + lure.value.toFixed(2) + ' lure ×' + weather.value.toFixed(2) + ' wx = $' + w.base;
    if (w.bonus > 0) s += ' + $' + w.bonus + ' ' + species.rarity.toUpperCase();
    if (style > 0) s += ' + $' + style + ' STYLE';
    s += ' = $' + (w.total + (style || 0));
    return { text: s, worth: w };
  }

  function drawWorthPanel(state) {
    var species = null, lb = 0, big = false, style = 0;
    if (state.phase === 'fight' && state.fight) {
      species = state.fight.species; lb = state.fight.lb;
      style = Math.min(25, (state.fight.perfects || 0) * 5);
    } else if (state.phase === 'caught' && state.caughtFish) {
      species = state.caughtFish.species; lb = state.caughtFish.lb; big = true;
      style = state.caughtFish.style || 0;
    } else return;
    var wl = worthLines(state, species, lb, style);
    var total = wl.worth.total + style;
    ctx.save();
    if (big) {
      // catch card: name, weight, NEW RECORD, money — readable at 200px
      var pw = 700, ph = 162, px = 150, py = 386;
      ctx.fillStyle = 'rgba(4,10,20,0.85)';
      rr(ctx, px, py, pw, ph, 16); ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; rr(ctx, px, py, pw, ph, 16); ctx.stroke();
      text(species.name.toUpperCase() + '  ' + lb.toFixed(1) + ' LB', px + 28, py + 42, 38, '#ffffff', 'left', SANS);
      if (state.caughtFish.newRecord) {
        ctx.fillStyle = '#c2438f'; rr(ctx, px + pw - 232, py + 16, 204, 42, 21); ctx.fill();
        text('NEW RECORD', px + pw - 130, py + 38, 24, '#ffffff', 'center', SANS);
      }
      var cfs = 25; ctx.font = '700 ' + cfs + 'px ' + SANS;
      while (ctx.measureText(wl.text).width > pw - 190 && cfs > 15) { cfs -= 1; ctx.font = '700 ' + cfs + 'px ' + SANS; }
      text(wl.text, px + 28, py + 86, cfs, '#ffd166', 'left', SANS);
      text('GREEN HELD ' + (state.caughtFish.greenHeld || 0).toFixed(1) + 's  ·  STAMPED IN THE LEDGER', px + 28, py + 128, 19, '#7dd87d', 'left', SANS);
      text('$' + total, px + pw - 28, py + 122, 52, '#ffd166', 'right', SANS);
    } else {
      // formula card under the hero fish, clear of the centre
      var pw2 = 760, ph2 = 92, px2 = 260, py2 = 378;
      ctx.fillStyle = 'rgba(4,10,20,0.82)';
      rr(ctx, px2, py2, pw2, ph2, 14); ctx.fill();
      ctx.strokeStyle = species.bonus > 0 ? '#ff8ac2' : 'rgba(255,209,102,0.7)';
      ctx.lineWidth = 2.5; rr(ctx, px2, py2, pw2, ph2, 14); ctx.stroke();
      text(species.name.toUpperCase() + '  ★ ' + species.rarity.toUpperCase() + '  ·  ' + lb.toFixed(1) + ' LB', px2 + 26, py2 + 32, 30, '#ffffff', 'left', SANS);
      text('$' + total, px2 + pw2 - 26, py2 + 40, 46, '#ffd166', 'right', SANS);
      var worthSize = 26;
      ctx.font = '700 ' + worthSize + 'px ' + SANS;
      while (ctx.measureText(wl.text).width > pw2 - 52 && worthSize > 16) {
        worthSize -= 1; ctx.font = '700 ' + worthSize + 'px ' + SANS;
      }
      text(wl.text, px2 + 26, py2 + 72, worthSize, '#ffd166', 'left', SANS);
    }
    ctx.restore();
  }

  function drawFightCoach(state) {
    if (state.phase !== 'fight' || !state.fight) return;
    var f = state.fight;
    var cx = 640, y = 506, w = 460;
    ctx.save();
    ctx.fillStyle = 'rgba(4,10,20,0.55)';
    rr(ctx, cx - w / 2 - 14, y - 26, w + 28, 40, 12); ctx.fill();
    if (f.landing) {
      // landing sweep: needle oscillates, green centre lands it
      text('LANDING SWEEP — TAP IN THE GREEN', cx, y - 16, 15, '#7dd87d', 'center', SANS);
      ctx.fillStyle = '#3a1620'; rr(ctx, cx - w / 2, y, w, 16, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.55)';
      ctx.fillRect(cx - w / 2 + w * 0.28, y, w * 0.44, 16);
      ctx.fillStyle = '#7dd87d';
      ctx.fillRect(cx - w / 2 + w * 0.4, y, w * 0.2, 16);
      var needle = 0.5 + Math.sin((f.landT || 0) * Math.PI * 2) * 0.5;
      var nx = cx - w / 2 + needle * w;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(nx, y - 4); ctx.lineTo(nx - 7, y - 14); ctx.lineTo(nx + 7, y - 14); ctx.closePath(); ctx.fill();
      ctx.fillRect(nx - 2, y, 4, 16);
    } else {
      var pullLeft = (f.pullDir || 1) < 0;
      var warn = f.surgeWarnT > 0;
      var label = warn ? '⚠ SURGE INCOMING — RELEASE!'
        : f.leapT > 0 ? 'IT LEAPS — TAP TO BOW!'
        : (pullLeft ? '◀◀ FISH PULLS LEFT — STEER ▶' : 'FISH PULLS RIGHT — STEER ◀ ▶▶');
      text(label, cx, y - 14, 17, warn ? '#ff8a7a' : '#ffd166', 'center', SANS);
      // balance bar: marker drifts with the pull, counter-steer recentres it
      ctx.fillStyle = '#16222f'; rr(ctx, cx - w / 2, y, w, 14, 7); ctx.fill();
      ctx.fillStyle = 'rgba(125,216,125,0.5)';
      ctx.fillRect(cx - w * 0.18, y, w * 0.36, 14);
      ctx.fillStyle = 'rgba(255,74,61,0.55)';
      ctx.fillRect(cx - w / 2, y, w * 0.09, 14);
      ctx.fillRect(cx + w / 2 - w * 0.09, y, w * 0.09, 14);
      var bx = cx + clamp(f.balance || 0, -100, 100) / 100 * (w / 2 - 8);
      ctx.fillStyle = Math.abs(f.balance || 0) > 82 ? '#ff4a3d' : '#7dd8ff';
      ctx.beginPath(); ctx.arc(bx, y + 7, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, y + 7, 9, 0, Math.PI * 2); ctx.stroke();
      if ((f.perfects || 0) > 0) {
        text('★ ×' + f.perfects + ' STYLE +$' + Math.min(25, f.perfects * 5),
          cx + w / 2 + 24, y + 7, 15, '#7dd87d', 'left', SANS);
      }
    }
    ctx.restore();
  }

  function drawLedger(state) {
    var x = 1040, y = 86, w = 228, h = 556;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, x + 8, y + 10, w, h, 14); ctx.fill();
    ctx.fillStyle = '#5a3420';
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.fillStyle = '#3d2214';
    ctx.fillRect(x, y, 26, h);
    ctx.fillStyle = '#f2e7cd';
    rr(ctx, x + 30, y + 12, w - 42, h - 24, 8); ctx.fill();
    var pcx = x + 30 + (w - 42) / 2;
    text('TIDE LEDGER', pcx, y + 40, 21, '#5a3420', 'center', SERIF);
    ctx.strokeStyle = 'rgba(90,52,32,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 44, y + 58); ctx.lineTo(x + w - 24, y + 58); ctx.stroke();
    var hero = state.phase === 'fight' || state.phase === 'caught' || state.phase === 'bite' || state.mode === 'settlement';
    if (hero) {
      // 5 big lines only — no text wall beside the hero fish
      var seen = Object.keys(state.seenSpecies).length;
      var lines = [
        [state.caughtTotal + ' CAUGHT', 34, '#3d2c17'],
        [state.caughtLb.toFixed(1) + ' LB', 34, '#3d2c17'],
        ['$' + state.dayCoins + ' TODAY', 30, '#a33d7d'],
        ['QUOTA $' + state.quota, 24, state.dayCoins >= state.quota ? '#2e7d32' : '#8a6f4d'],
        [seen + '/' + SPECIES.length + ' SPECIES', 24, '#5a4630']
      ];
      for (var li = 0; li < lines.length; li++) {
        var lfs = lines[li][1]; ctx.font = '700 ' + lfs + 'px ' + SANS;
        while (ctx.measureText(lines[li][0]).width > w - 62 && lfs > 14) { lfs -= 1; ctx.font = '700 ' + lfs + 'px ' + SANS; }
        text(lines[li][0], pcx, y + 128 + li * 82, lfs, lines[li][2], 'center', SANS);
        if (li < lines.length - 1) {
          ctx.strokeStyle = 'rgba(138,111,77,0.35)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x + 52, y + 162 + li * 82); ctx.lineTo(x + w - 32, y + 162 + li * 82); ctx.stroke();
        }
      }
    } else {
      var entries = state.ledger.slice(-4);
      var ey = y + 96;
      if (entries.length === 0) {
        text('No catches yet.', pcx, ey + 40, 18, '#8a6f4d', 'center', SERIF);
        text('Land one here.', pcx, ey + 74, 16, '#8a6f4d', 'center', SERIF);
      }
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        text(e.name, x + 44, ey + 16, 19, e.rare ? '#a33d7d' : '#3d2c17', 'left', SERIF);
        text(e.lb.toFixed(1) + ' lb · $' + e.worth, x + 44, ey + 46, 19, '#5a4630', 'left', SANS);
        ctx.strokeStyle = 'rgba(138,111,77,0.4)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 44, ey + 66); ctx.lineTo(x + w - 24, ey + 66); ctx.stroke();
        ey += 92;
      }
      text(state.caughtTotal + ' caught · ' + state.caughtLb.toFixed(1) + ' lb', pcx, y + h - 36, 17, '#5a3420', 'center', SANS);
    }
    ctx.restore();
  }

  function drawMessage(state) {
    if (!state.message) return;
    var m = state.message;
    var scale = easeOutBack(clamp(m.t / 0.22, 0, 1));
    var alpha = m.t > 1.8 ? clamp(1 - (m.t - 1.8) / 0.4, 0, 1) : 1;
    ctx.save();
    ctx.translate(540, 204);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.font = '700 34px ' + SANS;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(4,10,20,0.85)';
    ctx.strokeText(m.text, 0, 0);
    ctx.fillStyle = m.color;
    ctx.fillText(m.text, 0, 0);
    ctx.restore();
  }

  function drawFloaters(state) {
    for (var i = 0; i < state.floaters.length; i++) {
      var f = state.floaters[i];
      var alpha = f.t > 1.1 ? clamp(1 - (f.t - 1.1) / 0.5, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 ' + f.size + 'px ' + SANS;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(4,10,20,0.8)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function drawCountStrip(state) {
    ctx.save();
    ctx.fillStyle = 'rgba(3,7,14,0.85)';
    ctx.fillRect(0, VIRTUAL_H - 46, VIRTUAL_W, 46);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(0, VIRTUAL_H - 46, VIRTUAL_W, 3);
    text(SPECIES.length + ' SPECIES · ' + SPOTS.length + ' SPOTS · ' + RODS.length + ' RODS · ' + LURES.length + ' LURES · ' + QUESTS.length + ' QUESTS · ' + ACHIEVEMENTS.length + ' BADGES', VIRTUAL_W / 2, VIRTUAL_H - 23, 25, '#ffd9a0', 'center', SANS);
    ctx.restore();
  }

  function drawPrompt(state) {
    if (state.view !== 'play' || state.mode !== 'play') return;
    var msg = null;
    if (state.phase === 'idle') msg = 'SPACE or CLICK to cast';
    else if (state.phase === 'waiting') msg = 'wait for the bite… press only on the real dunk';
    else if (state.phase === 'fight') msg = null; // drawFightCoach carries the stage prompt
    if (!msg) return;
    ctx.save();
    var w = ctx.measureText(msg).width;
    ctx.font = '700 19px ' + SANS;
    var tw = ctx.measureText(msg).width + 36;
    ctx.fillStyle = 'rgba(4,10,20,0.6)';
    rr(ctx, 660 - tw / 2, 632, tw, 34, 17); ctx.fill();
    text(msg, 660, 650, 19, '#ffffff', 'center', SANS);
    ctx.restore();
  }

  function dim(alpha) { ctx.fillStyle = 'rgba(2,6,12,' + alpha + ')'; ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H); }


  function drawShop(state) {
    dim(0.55);
    var px = 90, py = 30, pw = 1100, ph = 660;
    ctx.save();
    ctx.fillStyle = '#101c2b'; rr(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; rr(ctx, px, py, pw, ph, 16); ctx.stroke();
    text('TACKLE SHOP — ' + RODS.length + ' RODS · ' + LURES.length + ' LURES', px + 30, py + 34, 29, '#ffd166', 'left', SERIF);
    text('COINS $' + state.coins, px + pw - 30, py + 34, 24, '#ffd166', 'right', SANS);
    text('Rods reach farther and widen the green zone. Lures pull their favourite species (bait/spoon/fly/glow/meat/royal).', px + 30, py + 60, 15, 'rgba(255,255,255,0.65)', 'left', SANS);
    text('RODS — ' + RODS.length, px + 30, py + 88, 18, '#7dd8ff', 'left', SANS);
    for (var i = 0; i < RODS.length; i++) {
      var rod = RODS[i], col = i % 2, row = Math.floor(i / 2);
      var x = px + 24 + col * 262, y = py + 102 + row * 72;
      var owned = !!state.ownedRods[rod.id], equipped = state.rodId === rod.id;
      ctx.fillStyle = equipped ? 'rgba(255,179,71,0.20)' : 'rgba(255,255,255,0.05)';
      rr(ctx, x, y, 250, 64, 8); ctx.fill();
      if (equipped) { ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; rr(ctx, x, y, 250, 64, 8); ctx.stroke(); }
      text(rod.name, x + 12, y + 16, 17, '#ffffff', 'left', SANS);
      text(equipped ? 'EQUIPPED' : owned ? 'OWNED' : '$' + rod.cost, x + 238, y + 16, 14, equipped ? '#ffd166' : (owned || state.coins >= rod.cost) ? '#7dd87d' : '#ff8a7a', 'right', SANS);
      text('cast ×' + rod.cast + ' · bite ' + rod.window + 's · power ×' + rod.power, x + 12, y + 38, 12.5, 'rgba(255,255,255,0.72)', 'left', SANS);
      text(rod.desc, x + 12, y + 54, 11, 'rgba(255,255,255,0.45)', 'left', SANS);
      addTarget(x, y, 250, 64, 'rod', rod.id);
    }
    text('LURES — ' + LURES.length, px + 566, py + 88, 18, '#ff8ac2', 'left', SANS);
    for (var j = 0; j < LURES.length; j++) {
      var lure = LURES[j], c2 = j % 2, r2 = Math.floor(j / 2);
      var lx = px + 560 + c2 * 262, ly = py + 102 + r2 * 38;
      var lOwned = !!state.ownedLures[lure.id], lEquipped = state.lureId === lure.id;
      ctx.fillStyle = lEquipped ? 'rgba(255,138,194,0.18)' : 'rgba(255,255,255,0.05)';
      rr(ctx, lx, ly, 250, 33, 7); ctx.fill();
      if (lEquipped) { ctx.strokeStyle = '#ff8ac2'; ctx.lineWidth = 2; rr(ctx, lx, ly, 250, 33, 7); ctx.stroke(); }
      text(lure.name, lx + 10, ly + 12, 14.5, '#ffffff', 'left', SANS);
      text(lEquipped ? 'RIGGED' : lOwned ? 'OWNED' : '$' + lure.cost, lx + 240, ly + 12, 13, lEquipped ? '#ff8ac2' : (lOwned || state.coins >= lure.cost) ? '#7dd87d' : '#ff8a7a', 'right', SANS);
      text(lure.cat + ' · bite ×' + lure.biteSpeed + ' · value ×' + lure.value + ' · rare ×' + lure.rareBias, lx + 10, ly + 26, 10.5, 'rgba(255,255,255,0.55)', 'left', SANS);
      addTarget(lx, ly, 250, 33, 'lure', lure.id);
    }
    text('Click to buy / equip · B or Esc to close · G almanac', px + pw / 2, py + ph - 18, 15, 'rgba(255,255,255,0.6)', 'center', SANS);
    ctx.restore();
  }


  function drawSpots(state) {
    dim(0.55);
    var px = 70, py = 44, pw = 1140, ph = 632;
    ctx.save();
    ctx.fillStyle = '#101c2b'; rr(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = '#7dd8ff'; ctx.lineWidth = 2; rr(ctx, px, py, pw, ph, 16); ctx.stroke();
    text('CHOOSE A SPOT — ' + SPOTS.length + ' WATERS · ' + SPECIES.length + ' SPECIES', px + 30, py + 38, 28, '#7dd8ff', 'left', SERIF);
    text(weatherById(state.weatherId).name + ' · ' + tideById(state.tideId).name + ' — ' + weatherById(state.weatherId).desc + ' Keys 1–8 work too.', px + 30, py + 64, 15, 'rgba(255,255,255,0.7)', 'left', SANS);
    var cw = 264, ch = 238, gap = 14, cx0 = px + 26, cy0 = py + 82;
    for (var i = 0; i < SPOTS.length; i++) {
      var sp = SPOTS[i], col = i % 4, row = Math.floor(i / 4);
      var x = cx0 + col * (cw + gap), y = cy0 + row * (ch + 14);
      var current = state.spotId === sp.id;
      ctx.fillStyle = current ? 'rgba(125,216,255,0.14)' : 'rgba(255,255,255,0.05)';
      rr(ctx, x, y, cw, ch, 12); ctx.fill();
      if (current) { ctx.strokeStyle = '#7dd8ff'; ctx.lineWidth = 2.5; rr(ctx, x, y, cw, ch, 12); ctx.stroke(); }
      var sw = ctx.createLinearGradient(0, y + 12, 0, y + 104);
      sw.addColorStop(0, sp.palette.waterTop); sw.addColorStop(1, sp.palette.waterBot);
      ctx.fillStyle = sw; rr(ctx, x + 12, y + 12, cw - 24, 92, 8); ctx.fill();
      ctx.save(); rr(ctx, x + 12, y + 12, cw - 24, 92, 8); ctx.clip();
      for (var k = 0; k < 3; k++) {
        var rowSp = speciesById(sp.table[(k * 5 + i) % sp.table.length][0]);
        ctx.save(); ctx.translate(x + 58 + k * 76, y + 42 + k * 24);
        if (k % 2) ctx.scale(-1, 1);
        drawFishShape(ctx, rowSp, 68, state.time + k + i, false);
        ctx.restore();
      }
      ctx.restore();
      ctx.fillStyle = sp.palette.glow; ctx.beginPath(); ctx.arc(x + cw - 30, y + 30, 8, 0, Math.PI * 2); ctx.fill();
      text((i + 1) + '  ' + sp.name.toUpperCase(), x + cw / 2, y + 126, 23, '#ffffff', 'center', SERIF);
      text(sp.depth + ' m deep · ' + sp.table.length + ' species here', x + cw / 2, y + 150, 16, '#7dd8ff', 'center', SANS);
      var words = sp.desc.split(' '), line = '', lines = [];
      for (var wdi = 0; wdi < words.length; wdi++) {
        if ((line + ' ' + words[wdi]).trim().length > 30) { lines.push(line.trim()); line = words[wdi]; }
        else line += ' ' + words[wdi];
      }
      if (line.trim()) lines.push(line.trim());
      for (var li = 0; li < Math.min(2, lines.length); li++) text(lines[li], x + cw / 2, y + 170 + li * 17, 12.5, 'rgba(255,255,255,0.65)', 'center', SANS);
      // depth bar
      ctx.fillStyle = 'rgba(125,216,255,0.22)'; rr(ctx, x + 24, y + 202, cw - 48, 9, 4); ctx.fill();
      ctx.fillStyle = '#7dd8ff'; rr(ctx, x + 24, y + 202, Math.max(12, (cw - 48) * sp.depth / 28), 9, 4); ctx.fill();
      text(current ? '● FISHING HERE' : 'click to travel', x + cw / 2, y + 226, 13.5, current ? '#7dd87d' : 'rgba(255,255,255,0.5)', 'center', SANS);
      addTarget(x, y, cw, ch, 'spot', sp.id);
    }
    text('Tab or Esc to close', px + pw / 2, py + ph - 16, 14, 'rgba(255,255,255,0.5)', 'center', SANS);
    ctx.restore();
  }

  function drawAlmanac(state) {
    dim(0.62);
    var px = 60, py = 16, pw = 1160, ph = 672;
    ctx.save();
    ctx.fillStyle = '#101c2b'; rr(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = '#b48aff'; ctx.lineWidth = 2; rr(ctx, px, py, pw, ph, 16); ctx.stroke();
    var seen = Object.keys(state.seenSpecies).length;
    text('TIDE ALMANAC — ' + seen + ' / ' + SPECIES.length + ' SPECIES', px + 30, py + 36, 29, '#d8c8ff', 'left', SERIF);
    text('Every species: habit, depth, feeding time and favourite lure. Seen fish are painted; unseen are silhouettes.', px + 30, py + 62, 14.5, 'rgba(255,255,255,0.65)', 'left', SANS);
    var cols = 8, cw = 136, ch = 60, x0 = px + 26, y0 = py + 72;
    for (var i = 0; i < SPECIES.length; i++) {
      var sp = SPECIES[i], col = i % cols, row = Math.floor(i / cols);
      var x = x0 + col * (cw + 4), y = y0 + row * (ch + 2);
      var known = !!state.seenSpecies[sp.id];
      ctx.fillStyle = known ? 'rgba(180,138,255,0.13)' : 'rgba(255,255,255,0.04)';
      rr(ctx, x, y, cw, ch, 8); ctx.fill();
      ctx.save(); ctx.translate(x + cw / 2, y + 20);
      if (known) drawFishShape(ctx, sp, 84, state.time + i, false);
      else drawFishSilhouette(ctx, 84, state.time + i, 0.85, sp);
      ctx.restore();
      text(known ? sp.name : '???', x + cw / 2, y + 42, 11, known ? '#ffffff' : 'rgba(255,255,255,0.4)', 'center', SANS);
      text(sp.rarity + ' · ' + sp.depth[0] + '–' + sp.depth[1] + 'm · ' + sp.time + ' · ' + sp.pref, x + cw / 2, y + 55, 9, 'rgba(255,255,255,0.55)', 'center', SANS);
    }
    text('G or Esc to close', px + pw / 2, py + ph - 14, 14, 'rgba(255,255,255,0.5)', 'center', SANS);
    ctx.restore();
  }

  function drawWeatherFx(state) {
    var w = state.weatherId;
    ctx.save();
    if (w === 'rain' || w === 'storm') {
      ctx.strokeStyle = w === 'storm' ? 'rgba(190,220,255,0.5)' : 'rgba(170,205,240,0.38)';
      ctx.lineWidth = 1.6;
      var n = w === 'storm' ? 130 : 80, slant = w === 'storm' ? 14 : 6;
      for (var i = 0; i < n; i++) {
        var rx = hash01(i * 13) * 1280, ry = (hash01(i * 29) * 720 + state.time * (w === 'storm' ? 620 : 430)) % 720;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - slant, ry + 22); ctx.stroke();
      }
    } else if (w === 'mist') {
      for (var m = 0; m < 7; m++) {
        var my = 240 + m * 62, mx = (hash01(m * 7) * 500 + state.time * 18) % 1500 - 150;
        var g = ctx.createRadialGradient(mx, my, 10, mx, my, 260);
        g.addColorStop(0, 'rgba(220,235,250,0.20)'); g.addColorStop(1, 'rgba(220,235,250,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(mx, my, 280, 44, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (w === 'ember') {
      for (var e = 0; e < 46; e++) {
        var ex = hash01(e * 17) * 1280, ey = 700 - ((hash01(e * 31) * 700 + state.time * 34) % 700);
        ctx.fillStyle = 'rgba(255,170,80,' + (0.35 + hash01(e) * 0.5) + ')';
        ctx.beginPath(); ctx.arc(ex + Math.sin(state.time * 2 + e) * 12, ey, 2 + hash01(e * 3) * 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTitle(state, pal) {
    // scene behind is drawn by caller; overlay title block left-centre
    ctx.save();
    ctx.fillStyle = 'rgba(3,7,14,0.45)';
    ctx.fillRect(0, 0, 560, VIRTUAL_H);
    text('LANTERN TIDE', 48, 150, 76, '#ffd166', 'left', SERIF);
    text('a night-harbour fishing ledger', 52, 200, 24, '#cfe3f5', 'left', SERIF);
    text(SPECIES.length + ' SPECIES · ' + SPOTS.length + ' SPOTS · ' + RODS.length + ' RODS · ' + LURES.length + ' LURES', 52, 246, 21, '#7dd8ff', 'left', SANS);
    var lines = [
      'Cast into lantern-lit water. Read the bobber:',
      'a nibble is a lie, the real dunk is your cue.',
      'Fight in stages: steer against its pull,',
      'ease the surge, bow to the leap, land the',
      'sweep in the green. Stamp the ledger,',
      'sell the story for coins, buy better gear.',
      'Earn the quota by dusk, every day.'
    ];
    for (var i = 0; i < lines.length; i++) text(lines[i], 52, 292 + i * 28, 19, 'rgba(255,255,255,0.85)', 'left', SANS);
    ctx.fillStyle = 'rgba(255,179,71,0.16)';
    rr(ctx, 44, 478, 470, 96, 12); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1.5; rr(ctx, 44, 478, 470, 96, 12); ctx.stroke();
    text('SPACE / CLICK — cast & set the hook', 64, 504, 19, '#ffffff', 'left', SANS);
    text('HOLD reel · RELEASE ease · ←/→ steer', 64, 530, 19, '#ffffff', 'left', SANS);
    text('B shop · TAB spots · G almanac · M mute', 64, 556, 19, '#ffffff', 'left', SANS);
    var pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
    ctx.globalAlpha = pulse;
    text('PRESS SPACE OR CLICK TO START DAY 1', 52, 612, 24, '#ffd166', 'left', SANS);
    ctx.restore();
  }

  function drawSettlement(state) {
    dim(0.45);
    var px = 330, py = 92, pw = 620, ph = 520;
    ctx.save();
    ctx.fillStyle = '#101c2b';
    rr(ctx, px, py, pw, ph, 18); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; rr(ctx, px, py, pw, ph, 18); ctx.stroke();
    text('DAY ' + state.day + ' COMPLETE', px + pw / 2, py + 44, 30, '#ffffff', 'center', SERIF);
    text('the tide ledger is stamped shut', px + pw / 2, py + 74, 17, 'rgba(255,255,255,0.6)', 'center', SERIF);
    // grade seal
    var grade = state.grade || gradeFor(state);
    var gradeColor = grade === 'S' ? '#ffd166' : grade === 'A' ? '#7dd87d' : grade === 'B' ? '#7dd8ff' : '#ffb347';
    var pop = easeOutBack(clamp((state.time - (state.settleAt || state.time)) / 0.4 + 1, 0, 1));
    ctx.save();
    ctx.translate(px + pw - 110, py + 130);
    ctx.rotate(-0.18);
    ctx.scale(pop, pop);
    ctx.strokeStyle = gradeColor; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke();
    text(grade, 0, 2, 64, gradeColor, 'center', SERIF);
    ctx.restore();
    text('DAY’S WORTH', px + 60, py + 116, 16, 'rgba(255,255,255,0.65)', 'left', SANS);
    text('$' + state.dayCoins, px + 60, py + 158, 68, '#ffd166', 'left', SANS);
    text('quota $' + state.quota + (state.dayCoins >= state.quota ? ' — met ✓' : ' — missed'), px + 60, py + 200, 20, state.dayCoins >= state.quota ? '#7dd87d' : '#ff8a7a', 'left', SANS);
    text(state.caughtTotal + ' caught · ' + state.caughtLb.toFixed(1) + ' lb · bank $' + state.coins, px + 60, py + 232, 23, '#ffffff', 'left', SANS);
    text('quests ' + Object.keys(state.questDone).length + '/' + QUESTS.length + ' · badges ' + Object.keys(state.achDone).length + '/' + ACHIEVEMENTS.length + ' · species ' + Object.keys(state.seenSpecies).length + '/' + SPECIES.length, px + 60, py + 256, 16, '#b48aff', 'left', SANS);
    if (state.bestCatch) {
      text('BEST CATCH', px + 60, py + 276, 16, 'rgba(255,255,255,0.65)', 'left', SANS);
      text(state.bestCatch.name + ' — ' + state.bestCatch.lb.toFixed(1) + ' lb · $' + state.bestCatch.worth, px + 60, py + 306, 30, '#ff8ac2', 'left', SANS);
    }
    // mini ledger stamps row
    var todays = state.ledger.filter(function (e) { return e.day === state.day; }).slice(-5);
    text('TODAY’S STAMPS', px + 60, py + 336, 16, 'rgba(255,255,255,0.65)', 'left', SANS);
    var sx = px + 66;
    if (todays.length === 0) text('— no catches today —', px + 60, py + 368, 18, 'rgba(255,255,255,0.5)', 'left', SANS);
    for (var i = 0; i < todays.length; i++) {
      var e = todays[i];
      ctx.save();
      ctx.translate(sx, py + 376);
      ctx.rotate(-0.15);
      ctx.strokeStyle = e.rare ? '#ff8ac2' : '#7dd8ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
      text('$' + e.worth, 0, -4, 16, e.rare ? '#ff8ac2' : '#7dd8ff', 'center', SANS);
      text(e.lb.toFixed(1) + ' lb', 0, 14, 12, 'rgba(255,255,255,0.75)', 'center', SANS);
      ctx.restore();
      sx += 84;
    }
    // next day button
    var bx = px + pw / 2 - 150, by = py + ph - 84;
    var hoverPulse = 0.85 + Math.sin(state.time * 4) * 0.15;
    ctx.fillStyle = 'rgba(255,179,71,' + (0.25 * hoverPulse + 0.15) + ')';
    rr(ctx, bx, by, 300, 52, 26); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; rr(ctx, bx, by, 300, 52, 26); ctx.stroke();
    text('NEXT DAY  →', px + pw / 2, by + 27, 24, '#ffd166', 'center', SANS);
    addTarget(bx, by, 300, 52, 'nextday', null);
    text('SPACE / ENTER also works · quota rises each day', px + pw / 2, py + ph - 18, 14, 'rgba(255,255,255,0.5)', 'center', SANS);
    ctx.restore();
  }

  function drawPaused() {
    dim(0.5);
    ctx.save();
    text('PAUSED', VIRTUAL_W / 2, 320, 56, '#ffffff', 'center', SERIF);
    text('Esc or P to resume', VIRTUAL_W / 2, 366, 20, 'rgba(255,255,255,0.75)', 'center', SANS);
    ctx.restore();
  }

  function draw(state, screen) {
    targets = [];
    resize(); // cheap enough each frame? keep canvas sized; also handles first frame
    var pal = spotById(state.spotId).palette;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#060d18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // trauma shake (visual only, real-time decay handled in world)
    shakeT += 1 / 60;
    var sh = state.trauma * state.trauma;
    var shx = sh * 14 * (Math.sin(shakeT * 47.3) + Math.sin(shakeT * 31.7)) / 2;
    var shy = sh * 10 * (Math.sin(shakeT * 53.9) + Math.sin(shakeT * 27.1)) / 2;
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale,
      view.dpr * (view.ox + shx * view.scale), view.dpr * (view.oy + shy * view.scale));

    drawSkyWater(state, pal);
    drawWeatherFx(state);
    drawShadows(state);
    drawFightFish(state);
    drawPierAndFisherman(state, pal);
    drawRodLineBobber(state, pal);
    drawRipplesParticles(state);
    drawBiteMark(state);
    drawCaughtFish(state);
    drawLedger(state);
    if (screen !== 'title') drawHud(state, pal);
    drawTension(state);
    drawWorthPanel(state);
    drawFightCoach(state);
    drawPrompt(state);
    drawMessage(state);
    drawFloaters(state);
    drawCountStrip(state);

    if (screen === 'title') drawTitle(state, pal);
    if (state.view === 'shop' && screen === 'play') drawShop(state);
    if (state.view === 'spots' && screen === 'play') drawSpots(state);
    if (state.view === 'almanac' && screen === 'play') drawAlmanac(state);
    if (screen === 'settlement') drawSettlement(state);
    if (state.paused && screen === 'play') drawPaused();
  }

  return { draw: draw, toVirtual: toVirtual, hitTest: hitTest, resize: resize, view: view };
}
