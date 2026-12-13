// Lantern Tide — game data: 18 species, 4 spots, 6 rods, 12 lures.
// Pure data, no DOM. Species carry paint params (body/belly/fin colours, shape,
// pattern, glow) so every fish is drawn as its own silhouette, never a rectangle.
// Prices: worth = round(lb * pricePerLb * lureValueMult) + rarityBonus.
'use strict';

var SPECIES = [
  { id:'minnow',    name:'Harbor Minnow',   price:2,  bonus:0,  minLb:0.2, maxLb:1.2,  strength:0.35, shape:'round', pattern:'plain',   body:'#9fb4c7', belly:'#dfe9f2', fin:'#5f7d99', glow:false },
  { id:'sardine',   name:'Silver Sardine',  price:3,  bonus:0,  minLb:0.3, maxLb:1.8,  strength:0.4,  shape:'long',  pattern:'plain',   body:'#b9c9d8', belly:'#eef4fa', fin:'#7d97ad', glow:false },
  { id:'perch',     name:'Copper Perch',    price:4,  bonus:0,  minLb:0.5, maxLb:3.0,  strength:0.55, shape:'tall',  pattern:'bands',   body:'#c98a4b', belly:'#f2ddba', fin:'#8f5a26', glow:false },
  { id:'bass',      name:'Bay Bass',        price:6,  bonus:5,  minLb:1.0, maxLb:6.0,  strength:0.7,  shape:'round', pattern:'stripes', body:'#6f8f7a', belly:'#d8e8d2', fin:'#3f5f4c', glow:false },
  { id:'carp',      name:'Moss Carp',       price:5,  bonus:0,  minLb:1.5, maxLb:8.0,  strength:0.65, shape:'deep',  pattern:'spots',   body:'#7a8a5a', belly:'#d9dfba', fin:'#4c5c33', glow:false },
  { id:'lanterncarp',name:'Lantern Carp',   price:9,  bonus:25, minLb:1.2, maxLb:5.0,  strength:0.75, shape:'deep',  pattern:'plain',   body:'#d8a04a', belly:'#f7e3b0', fin:'#a66a1f', glow:true  },
  { id:'trout',     name:'Coral Trout',     price:8,  bonus:10, minLb:0.8, maxLb:4.5,  strength:0.8,  shape:'round', pattern:'spots',   body:'#d9734f', belly:'#f6cdb4', fin:'#9c4a2c', glow:false },
  { id:'snapper',   name:'Mangrove Snapper',price:7,  bonus:8,  minLb:1.0, maxLb:6.5,  strength:0.85, shape:'tall',  pattern:'plain',   body:'#b8524f', belly:'#f3c4b8', fin:'#7e3330', glow:false },
  { id:'pike',      name:'Reed Pike',       price:10, bonus:15, minLb:2.0, maxLb:10.0, strength:0.95, shape:'long',  pattern:'spots',   body:'#5f7d5a', belly:'#cfe0bd', fin:'#38543a', glow:false },
  { id:'catfish',   name:'Mud Catfish',     price:6,  bonus:5,  minLb:2.5, maxLb:14.0, strength:0.9,  shape:'flat',  pattern:'plain',   body:'#6b6f7d', belly:'#c9cdd6', fin:'#43485a', glow:false },
  { id:'eel',       name:'Glass Eel',       price:12, bonus:20, minLb:0.6, maxLb:3.5,  strength:0.6,  shape:'eel',   pattern:'plain',   body:'#a8c8bc', belly:'#e6f4ee', fin:'#6fa08d', glow:true  },
  { id:'sunfish',   name:'Harbor Sunfish',  price:9,  bonus:12, minLb:2.0, maxLb:12.0, strength:0.7,  shape:'tall',  pattern:'spots',   body:'#8a93a8', belly:'#dde3ee', fin:'#565f78', glow:false },
  { id:'koi',       name:'Ember Koi',       price:14, bonus:40, minLb:1.5, maxLb:7.0,  strength:0.85, shape:'round', pattern:'spots',   body:'#e8763a', belly:'#f8d9bd', fin:'#b84e1e', glow:false },
  { id:'herring',   name:'Moon Herring',    price:7,  bonus:18, minLb:0.5, maxLb:2.5,  strength:0.5,  shape:'long',  pattern:'plain',   body:'#c3d4e8', belly:'#f2f7ff', fin:'#86a3c4', glow:true  },
  { id:'lanternfish',name:'Deep Lanternfish',price:16,bonus:45, minLb:1.0, maxLb:6.0,  strength:0.9,  shape:'deep',  pattern:'plain',   body:'#4a6fa8', belly:'#a9c6e8', fin:'#2c4a78', glow:true  },
  { id:'barracuda', name:'Golden Barracuda',price:18, bonus:60, minLb:3.0, maxLb:16.0, strength:1.15, shape:'long',  pattern:'stripes', body:'#c9a83f', belly:'#f4e7b8', fin:'#8a6f1e', glow:false },
  { id:'emperor',   name:'Reef Emperor',    price:22, bonus:90, minLb:4.0, maxLb:18.0, strength:1.25, shape:'tall',  pattern:'bands',   body:'#7a5fb8', belly:'#d5c6f2', fin:'#4e3791', glow:true  },
  { id:'leviathan', name:'Tide Leviathan',  price:30, bonus:250,minLb:12.0,maxLb:40.0, strength:1.5,  shape:'deep',  pattern:'spots',   body:'#2e6f8e', belly:'#9fd4e8', fin:'#17455e', glow:true  }
];

function speciesById(id) {
  for (var i = 0; i < SPECIES.length; i++) if (SPECIES[i].id === id) return SPECIES[i];
  return SPECIES[0];
}

// 4 spots. table rows: [speciesId, weight]. depth (m) biases which rows the lure
// rare-bias can pull up; palette drives water/sky colour and mood per spot.
var SPOTS = [
  { id:'pier', name:'Pier', depth:2, desc:'Shallow boards, easy bites, small fish.',
    palette:{ skyTop:'#16283f', skyBot:'#2c4a66', waterTop:'#1d4a5e', waterBot:'#0c2a3d', glow:'#ffb347', sun:'#ffd9a0' },
    table:[['minnow',30],['sardine',24],['perch',18],['bass',12],['carp',8],['herring',4],['trout',4]] },
  { id:'mangrove', name:'Mangrove', depth:5, desc:'Brackish roots. Snappers and pike hide here.',
    palette:{ skyTop:'#14261f', skyBot:'#274a3a', waterTop:'#1e5240', waterBot:'#0b2c22', glow:'#ffd166', sun:'#ffe9b0' },
    table:[['perch',14],['bass',16],['carp',16],['snapper',18],['pike',12],['catfish',10],['eel',8],['sunfish',6]] },
  { id:'deepdrop', name:'Deep Drop', depth:18, desc:'Black water, heavy fish, lantern lights below.',
    palette:{ skyTop:'#0a1428', skyBot:'#16283f', waterTop:'#12324e', waterBot:'#04101f', glow:'#7dd8ff', sun:'#bfe9ff' },
    table:[['bass',10],['carp',10],['catfish',16],['sunfish',12],['lanternfish',16],['barracuda',10],['pike',8],['leviathan',3],['eel',5],['herring',10]] },
  { id:'reef', name:'Lantern Reef', depth:9, desc:'Glowing reef at night. Rare colour under the lights.',
    palette:{ skyTop:'#1a1033', skyBot:'#322154', waterTop:'#23406e', waterBot:'#0d1c3d', glow:'#ff8ac2', sun:'#ffd166' },
    table:[['trout',14],['snapper',10],['lanterncarp',16],['koi',12],['emperor',10],['barracuda',8],['lanternfish',10],['sunfish',8],['herring',12]] }
];

function spotById(id) {
  for (var i = 0; i < SPOTS.length; i++) if (SPOTS[i].id === id) return SPOTS[i];
  return SPOTS[0];
}

// 6 rods. cast: bobber landing distance multiplier. window: bite-set seconds.
// tolerance: extra width of the green tension zone (forgiving lines).
var RODS = [
  { id:'twig',      name:'Twig Rod',      cost:0,    cast:0.8,  window:0.55, tolerance:0,  power:0.8,  desc:'A bent twig. Short casts, tight timing.' },
  { id:'bamboo',    name:'Bamboo Rod',    cost:60,   cast:1.0,  window:0.65, tolerance:4,  power:1.0,  desc:'Springy bamboo. Fair casts, fair fights.' },
  { id:'cedar',     name:'Cedar Rod',     cost:150,  cast:1.15, window:0.72, tolerance:8,  power:1.15, desc:'Long cedar blank. Casts past the pier shadow.' },
  { id:'carbon',    name:'Carbon Rod',    cost:320,  cast:1.3,  window:0.8,  tolerance:12, power:1.3,  desc:'Carbon blank. Fast hands, wide green zone.' },
  { id:'titanium',  name:'Titanium Rod',  cost:650,  cast:1.45, window:0.9,  tolerance:16, power:1.5,  desc:'Titanium guides. Punches baits to the deep water.' },
  { id:'tideheart', name:'Tideheart Rod', cost:1200, cast:1.6,  window:1.0,  tolerance:20, power:1.75, desc:'Forged from a wreck anchor. The sea notices.' }
];

function rodById(id) {
  for (var i = 0; i < RODS.length; i++) if (RODS[i].id === id) return RODS[i];
  return RODS[0];
}

// 12 lures. biteSpeed divides wait time; value multiplies price; rareBias boosts
// bonus-carrying species weights; deepBias only unlocks at Deep Drop / Reef.
var LURES = [
  { id:'crumb',      name:'Bread Crumb',    cost:0,    biteSpeed:1.0, value:1.0,  rareBias:1.0, desc:'Anything will do.' },
  { id:'glowworm',   name:'Glow Worm',      cost:40,   biteSpeed:1.25, value:1.0,  rareBias:1.1, desc:'Wriggles, glows, gets noticed.' },
  { id:'spoon',      name:'Tin Spoon',      cost:80,   biteSpeed:1.15, value:1.05, rareBias:1.0, desc:'Flashes like a falling minnow.' },
  { id:'feather',    name:'Feather Fly',    cost:120,  biteSpeed:1.4, value:1.0,  rareBias:1.2, desc:'Feather-light, trout cannot resist.' },
  { id:'squidstrip', name:'Squid Strip',    cost:200,  biteSpeed:1.1, value:1.15, rareBias:1.1, desc:'A meaty strip for bigger mouths.' },
  { id:'mirror',     name:'Mirror Minnow',  cost:280,  biteSpeed:1.3, value:1.1,  rareBias:1.3, desc:'A perfect silver double. Predators charge.' },
  { id:'firefly',    name:'Firefly Jar',    cost:400,  biteSpeed:1.5, value:1.05, rareBias:1.4, desc:'A jar of living sparks on the hook.' },
  { id:'pearljig',   name:'Pearl Jig',      cost:550,  biteSpeed:1.25, value:1.25, rareBias:1.3, desc:'Pearl sheen that reads from deep down.' },
  { id:'moonbait',   name:'Moon Bait',      cost:750,  biteSpeed:1.45, value:1.2,  rareBias:1.6, desc:'Cut under a full moon. It hums faintly.' },
  { id:'stormshrimp',name:'Storm Shrimp',   cost:950,  biteSpeed:1.6, value:1.3,  rareBias:1.5, desc:'Smells like thunder. Bites come fast.' },
  { id:'royalsquid', name:'Royal Squid',    cost:1400, biteSpeed:1.35, value:1.5,  rareBias:1.8, desc:'A whole squid. Only emperors dine.' },
  { id:'heart',      name:'Leviathan Heart',cost:2200, biteSpeed:1.7, value:1.6,  rareBias:2.2, desc:'It beats twice, then the deep answers.' }
];

function lureById(id) {
  for (var i = 0; i < LURES.length; i++) if (LURES[i].id === id) return LURES[i];
  return LURES[0];
}

// Catch arithmetic, printed big in game: round(lb * $/lb * lureMult) + bonus.
function catchWorth(species, lb, lure) {
  var mult = lure ? lure.value : 1;
  var base = Math.round(lb * species.price * mult);
  return { base: base, bonus: species.bonus, total: base + species.bonus };
}
