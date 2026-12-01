// Resource nodes, loot caches and people.
import { box, oval, poly, stroke, shadow, glow } from './drawingKit.js';

const NODE_ART = {
  tree(g, v) {
    stroke(g, '#14110e', 11, [[0, 6], [0, -14]]);
    stroke(g, '#6b4a2e', 7, [[0, 6], [0, -14]]);
    const greens = [['#2f5a30', '#3f7a3a', '#57964a'], ['#35622c', '#4b8335', '#6aa244']][v % 2];
    oval(g, 0, -24, 23, 19, greens[0]);
    oval(g, -8, -32, 15, 13, greens[1], 0);
    oval(g, 7, -36, 13, 11, greens[2], 0);
  },
  deadtree(g) {
    for (const path of [[[0, 6], [0, -30], [-12, -44]], [[0, -18], [14, -34]], [[0, -26], [3, -46]]]) {
      stroke(g, '#14110e', 7, path);
      stroke(g, '#8a7560', 4, path);
    }
  },
  bush(g) {
    oval(g, 0, -6, 17, 12, '#3f6a34');
    oval(g, -8, -10, 9, 8, '#518240', 0);
    for (const [x, y] of [[-7, -8], [5, -12], [9, -3], [-1, -2]]) oval(g, x, y, 3.4, 3.4, '#7c6bff', 1);
  },
  fibergrass(g) {
    for (let i = -4; i <= 4; i++) stroke(g, i % 2 ? '#9cc45a' : '#7aa544', 2.5, [[i * 2.5, 5], [i * 4.5, -14 - (i % 3) * 3]]);
  },
  herb(g) {
    for (const [x, y] of [[-7, -4], [6, -8], [1, 2]]) {
      oval(g, x - 4, y, 6, 3, '#4fae6a', 1, -0.5);
      oval(g, x + 4, y, 6, 3, '#6fd08a', 1, 0.5);
      oval(g, x, y - 5, 2.5, 2.5, '#ffe27a', 1);
    }
  },
  glowcap(g) {
    glow(g, 0, -8, 34, '#7dffb0', 0.5);
    for (const [x, h, r] of [[-8, 9, 7], [3, 17, 10], [11, 7, 5]]) {
      box(g, x - 2, -h + 4, 4, h, '#d8e8d0', 1);
      poly(g, [[x - r, -h + 5], [x, -h - r * 0.7], [x + r, -h + 5]], '#5aeab0', 1.5);
    }
  },
  rock(g) {
    poly(g, [[-18, 6], [-14, -10], [-2, -18], [13, -12], [18, 5]], '#85837c');
    poly(g, [[-10, -8], [-2, -15], [6, -10], [-2, -4]], '#a5a29a', 0);
  },
  rubble(g) {
    for (const [x, y, w] of [[-14, -4, 12], [-1, -9, 14], [6, 0, 11], [-8, 2, 10]]) box(g, x, y, w, 8, '#8a817a', 1.5);
    stroke(g, '#b0763f', 2, [[-6, -6], [2, -18]]);
  },
  ore(g) {
    NODE_ART.rock(g);
    for (const [x, y] of [[-7, -4], [4, -10], [8, 0], [-1, 1]]) poly(g, [[x - 4, y], [x, y - 5], [x + 4, y], [x, y + 4]], '#e08a4a', 1);
  },
  wreck(g) {
    poly(g, [[-24, 4], [-21, -8], [-10, -9], [-5, -18], [12, -17], [18, -8], [25, -5], [24, 4]], '#8a5a3c');
    box(g, -2, -15, 11, 7, '#2a3a40', 1);
    for (const x of [-13, 13]) oval(g, x, 5, 6, 6, '#22201e');
    stroke(g, '#c07a45', 2, [[-19, -3], [-8, -4]]);
  },
  fueldrum(g) {
    box(g, -9, -19, 18, 24, '#c44a30', 2, 4);
    stroke(g, '#14110e', 2, [[-9, -11], [9, -11]]);
    stroke(g, '#14110e', 2, [[-9, -2], [9, -2]]);
    oval(g, 0, -19, 9, 3, '#e86a48');
    box(g, 7, -8, 12, 14, '#a8402a', 1.5);
  },
  ruin(g) {
    poly(g, [[-27, 12], [-27, -28], [-16, -24], [-9, -36], [-4, -20], [-4, 12]], '#8d847c');
    poly(g, [[4, 12], [4, -14], [14, -10], [20, -22], [27, -18], [27, 12]], '#7d756e');
    for (const [x, y] of [[-21, -16], [-12, -16], [11, -2]]) box(g, x, y, 6, 8, '#1f2428', 1);
    box(g, -3, 4, 9, 8, '#6a625a', 1.5);
  },
  crate(g) {
    box(g, -17, -14, 34, 22, '#5d6b3f');
    box(g, -17, -14, 34, 6, '#74844f');
    poly(g, [[0, -6], [3, 0], [9, 0], [4, 4], [6, 9], [0, 5], [-6, 9], [-4, 4], [-9, 0], [-3, 0]], '#ffd23f', 1);
  },
  crystal(g, v, time) {
    glow(g, 0, -12, 48, '#c06bff', 0.45 + Math.sin(time * 2 + v) * 0.15);
    for (const [x, h, w] of [[-9, 20, 6], [2, 34, 8], [12, 16, 5]]) {
      poly(g, [[x - w, 5], [x - w * 0.6, -h + 8], [x, -h], [x + w * 0.7, -h + 9], [x + w, 5]], '#a45ae0');
      stroke(g, '#e8c0ff', 2, [[x - 1, -h + 5], [x - 2, 0]]);
    }
  },
  pond(g, v, time) {
    oval(g, 0, 0, 24, 14, 'rgba(60,140,170,0.85)', 2);
    const ripple = (time * 0.5 + v * 0.1) % 1;
    g.beginPath();
    g.ellipse(0, 0, 6 + ripple * 14, 3 + ripple * 8, 0, 0, Math.PI * 2);
    g.strokeStyle = `rgba(220,245,255,${0.6 - ripple * 0.6})`;
    g.lineWidth = 1.5;
    g.stroke();
    for (const x of [-22, 20]) stroke(g, '#7aa544', 2.5, [[x, 2], [x + 2, -14]]);
  },
};

export function drawNode(g, node, time, contamination) {
  g.save();
  g.translate(node.x, node.y);
  if (node.hits <= 0) {
    if (node.type === 'tree' || node.type === 'deadtree') oval(g, 0, 2, 8, 5, '#8a6a42');
    g.restore();
    return;
  }
  if (node.type !== 'pond') shadow(g, 2, 7, 18);
  NODE_ART[node.type](g, node.id % 7, time);
  // Water in contaminated land turns visibly sick.
  if (node.type === 'pond' && contamination > 25) oval(g, 0, 0, 22, 12, 'rgba(150,170,30,0.6)', 0);
  g.restore();
}

export function drawCache(g, cache, time) {
  const bob = Math.sin(time * 3) * 2;
  glow(g, cache.x, cache.y, 36, '#ffe27a', 0.55);
  shadow(g, cache.x, cache.y + 9, 14);
  box(g, cache.x - 12, cache.y - 10 + bob, 24, 17, '#b0874f', 2, 4);
  stroke(g, '#ffe27a', 3, [[cache.x - 12, cache.y - 3 + bob], [cache.x + 12, cache.y - 3 + bob]]);
}

/** Survivors: the player, settlers, defenders, raiders and garrisons share one body. */
export function drawPerson(g, x, y, facing, time, o) {
  const walk = o.moving ? Math.sin(time * 12) * 5 : 0;
  const side = Math.cos(facing) < 0 ? -1 : 1;
  const s = o.scale ?? 1;
  g.save();
  g.translate(x, y + 8);
  shadow(g, 0, 3, 13 * s);
  g.scale(s * side, s);
  for (const [dx, swing] of [[-4, walk], [4, -walk]]) {
    stroke(g, '#14110e', 8, [[dx, -11], [dx + swing, 2]]);
    stroke(g, o.legs ?? '#3a3f4a', 5, [[dx, -11], [dx + swing, 2]]);
  }
  if (o.pack) box(g, -14, -28, 9, 15, '#6a4a2a', 2, 3);
  box(g, -8, -29, 16, 20, o.body, 2, 5);
  if (o.trim) stroke(g, o.trim, 3, [[-7, -19], [7, -19]]);
  oval(g, 1, -36, 8, 8, o.skin ?? '#e8bc8e');
  if (o.suit) {
    oval(g, 1, -36, 9.5, 9.5, '#7fffe0');
    oval(g, 4, -36, 5, 4, '#1a4a50', 1);
  } else {
    poly(g, [[-8, -36], [-6, -45], [4, -46], [10, -39], [2, -40]], o.hair ?? '#3a2a1c', 1.5);
    oval(g, 5, -36, 1.4, 1.8, '#14110e', 0);
  }
  g.restore();

  // Weapon is drawn toward the aim, outside the mirrored body.
  g.save();
  g.translate(x + side * 5 * s, y - 10 * s);
  g.rotate(facing + (o.swing ? Math.sin(o.swing * 22) * 1.2 : 0));
  g.scale(s, s);
  drawHeld(g, o.weapon);
  g.restore();
}

function drawHeld(g, weapon) {
  if (!weapon) return;
  if (weapon === 'rifle') {
    box(g, 2, -3, 24, 5, '#3a3f48', 1.5);
    box(g, 0, -1, 9, 8, '#6a4a2a', 1.5);
  } else if (weapon === 'bow') {
    stroke(g, '#c8a05a', 3, [[10, -14], [17, -7], [19, 0], [17, 7], [10, 14]]);
    stroke(g, '#eee', 1, [[10, -14], [10, 14]]);
  } else if (weapon === 'spear') {
    stroke(g, '#a8804c', 3.5, [[-6, 0], [32, 0]]);
    poly(g, [[30, -5], [42, 0], [30, 5]], '#d8dde2', 1.5);
  } else {
    stroke(g, '#a8804c', 4, [[0, 0], [20, 0]]);
    if (weapon === 'axe') poly(g, [[15, -2], [24, -12], [27, 3]], '#c9d2da', 1.5);
    else if (weapon === 'pick') stroke(g, '#c9d2da', 4, [[17, -11], [22, 0], [17, 11]]);
    else if (weapon === 'hammer') box(g, 16, -9, 13, 18, '#b08acf', 2);
    else if (weapon === 'relic') { glow(g, 24, 0, 26, '#ff5f7e', 0.9); box(g, 16, -10, 15, 20, '#ff8aa8', 2); }
  }
}

export const weaponShape = (id) => {
  if (!id) return null;
  if (id.includes('rifle')) return 'rifle';
  if (id.includes('bow')) return 'bow';
  return { stone_axe: 'axe', pickaxe: 'pick', spear: 'spear', ironbreaker: 'hammer', titan_relic: 'relic' }[id] ?? 'axe';
};
