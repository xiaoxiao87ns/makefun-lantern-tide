// Lantern Tide — illustrated sprite atlases (HD painted track).
// assets/fish.webp: all 65 species in SPECIES order, 13x5 grid of 280x196
// cells, each fish trimmed and fitted into a 270x186 box, head facing +x.
// assets/fisher.webp: 4 poses (idle, cast, fight, caught), 384x448 cells,
// feet on the cell floor. Procedural painting in render.js stays as the
// fallback until the atlases decode (and if they ever fail to load).
'use strict';

var FISH_CELL_W = 280, FISH_CELL_H = 196, FISH_COLS = 13;
var FISH_FIT_W = 270, FISH_FIT_H = 186;
// Trimmed width/height of each species illustration, SPECIES order.
var FISH_ASPECT = [1.378, 3.053, 1.709, 1.476, 1.505, 1.345, 1.855, 1.633, 2.735, 1.747, 4.529, 1.238, 1.848, 3.078, 1.314, 2.857, 1.497, 1.046, 2.448, 1.279, 2.929, 1.358, 3.44, 2.013, 1.637, 2.882, 2.254, 2.602, 1.271, 3.077, 1.72, 2.457, 1.353, 1.545, 1.556, 1.553, 0.839, 2.254, 1.788, 1.71, 1.658, 1.517, 0.791, 1.684, 0.487, 1.172, 2.667, 1.155, 1.744, 1.916, 1.402, 1.762, 2.094, 2.857, 1.115, 1.282, 1.338, 1.802, 1.047, 0.83, 1.547, 2.5, 1.672, 1.951, 1.167];
var FISHER_CELL_W = 384, FISHER_CELL_H = 448;

var fishAtlas = null, fisherAtlas = null;
var fishIndexById = {};
for (var fai = 0; fai < SPECIES.length; fai++) fishIndexById[SPECIES[fai].id] = fai;
var silhouetteCache = {};

function loadAtlas(src, done) {
  if (typeof Image === 'undefined') return;
  var img = new Image();
  img.onload = function () { done(img); };
  img.onerror = function () { /* procedural fallback stays */ };
  img.src = src;
}
loadAtlas('assets/fish.webp', function (img) { fishAtlas = img; });
loadAtlas('assets/fisher.webp', function (img) { fisherAtlas = img; });

function artReady() { return !!(fishAtlas && fisherAtlas); }

// Draw species art centred on (0,0) with the fish body L long, head +x.
// Returns false when the atlas is not decoded yet (caller paints instead).
function drawFishArt(ctx, sp, L, t, hero) {
  if (!fishAtlas) return false;
  var idx = fishIndexById[sp.id];
  if (idx === undefined) return false;
  var aspect = FISH_ASPECT[idx] || 1.6;
  // content was fitted into FISH_FIT_W x FISH_FIT_H inside the cell;
  // scale so the content itself is L long
  var contentW = Math.min(FISH_FIT_W, FISH_FIT_H * aspect);
  var s = L / contentW;
  var dw = FISH_CELL_W * s, dh = FISH_CELL_H * s;
  var sx = (idx % FISH_COLS) * FISH_CELL_W;
  var sy = Math.floor(idx / FISH_COLS) * FISH_CELL_H;
  ctx.save();
  // swim wiggle: gentle skew + breathing scale, stronger for the hero
  var amp = hero ? 1 : 0.6;
  ctx.transform(1 + Math.sin(t * 7) * 0.018 * amp, 0, Math.sin(t * 7 + 0.6) * 0.045 * amp, 1, 0, Math.sin(t * 3.1) * L * 0.012 * amp);
  if (sp.glow && hero) { ctx.shadowColor = sp.fin; ctx.shadowBlur = 24; }
  // inset the source rect so neighbouring cells never bleed in as slivers
  ctx.drawImage(fishAtlas, sx + 4, sy + 3, FISH_CELL_W - 8, FISH_CELL_H - 6, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  return true;
}

// Dark silhouette of a species (unseen almanac entries, waiting shadows).
function drawFishArtSilhouette(ctx, sp, L, t, alpha) {
  if (!fishAtlas || typeof document === 'undefined') return false;
  var idx = fishIndexById[sp.id];
  if (idx === undefined) return false;
  var sil = silhouetteCache[sp.id];
  if (!sil) {
    sil = document.createElement('canvas');
    sil.width = FISH_CELL_W; sil.height = FISH_CELL_H;
    var sctx = sil.getContext('2d');
    sctx.drawImage(fishAtlas, (idx % FISH_COLS) * FISH_CELL_W + 4, Math.floor(idx / FISH_COLS) * FISH_CELL_H + 3,
      FISH_CELL_W - 8, FISH_CELL_H - 6, 0, 0, FISH_CELL_W, FISH_CELL_H);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#04101e';
    sctx.fillRect(0, 0, FISH_CELL_W, FISH_CELL_H);
    silhouetteCache[sp.id] = sil;
  }
  var aspect = FISH_ASPECT[idx] || 1.6;
  var contentW = Math.min(FISH_FIT_W, FISH_FIT_H * aspect);
  var s = L / contentW;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.transform(1, 0, Math.sin(t * 5) * 0.04, 1, 0, 0);
  ctx.drawImage(sil, -FISH_CELL_W * s / 2, -FISH_CELL_H * s / 2, FISH_CELL_W * s, FISH_CELL_H * s);
  ctx.restore();
  return true;
}

// Fisher pose anchored by the feet at (0,0), drawn H tall, facing +x.
// pose: 0 idle/waiting, 1 casting, 2 fighting, 3 celebrating a catch.
function drawFisherArt(ctx, pose, H) {
  if (!fisherAtlas) return false;
  var w = H * FISHER_CELL_W / FISHER_CELL_H;
  ctx.drawImage(fisherAtlas, pose * FISHER_CELL_W, 0, FISHER_CELL_W, FISHER_CELL_H,
    -w / 2, -H, w, H);
  return true;
}
