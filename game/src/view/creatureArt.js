// One silhouette per species, drawn side-on and mirrored toward travel. Mutants carry glowing
// eyes and growths so they never read as ordinary wildlife.
import { box, oval, poly, stroke, shadow, glow, OUTLINE } from './drawingKit.js';

function legs(g, color, xs, top, length, walk, width = 5) {
  xs.forEach((x, i) => {
    const swing = Math.sin(walk + (i % 2) * Math.PI) * 4;
    stroke(g, OUTLINE, width + 3, [[x, top], [x + swing, top + length]]);
    stroke(g, color, width, [[x, top], [x + swing, top + length]]);
  });
}

const eye = (g, x, y, color, size = 2.2) => {
  if (color !== '#111') glow(g, x, y, size * 4, color, 0.8);
  oval(g, x, y, size, size, color, 0);
};

function spikes(g, color, from, to, y, height, count) {
  for (let i = 0; i < count; i++) {
    const x = from + ((to - from) * i) / Math.max(1, count - 1);
    poly(g, [[x - 4, y], [x - 2, y - height - (i % 2) * 3], [x + 5, y + 1]], color, 1.5);
  }
}

// Generic four-legged body: wolves, boar, deer, behemoths differ by parameters and extras.
function beast(g, walk, o) {
  const { body, belly = body, w, h, leg, head, snout = 8, ears = 'point', eyes = '#111', tail = 'bush' } = o;
  const top = -leg - h;
  legs(g, o.legColor ?? body, [-w * 0.6, -w * 0.3, w * 0.35, w * 0.65], -leg - 3, leg + 2, walk, o.legWidth ?? 5);
  if (tail === 'bush') poly(g, [[-w * 0.8, top + h * 0.5], [-w - 14, top + h * 0.1], [-w - 8, top + h * 0.85]], body);
  if (tail === 'nub') oval(g, -w, top + h * 0.6, 4, 4, '#eee');
  oval(g, 0, top + h, w, h, body);
  oval(g, 2, top + h * 1.45, w * 0.7, h * 0.45, belly, 0);
  const hx = w * 0.85, hy = top + h * 0.4;
  oval(g, hx, hy, head, head * 0.85, body);
  box(g, hx + head * 0.5, hy - 1, snout, head * 0.65, o.snoutColor ?? body);
  oval(g, hx + head * 0.5 + snout, hy + 2, 2.2, 2.2, OUTLINE, 0);
  if (ears === 'point') poly(g, [[hx - head * 0.6, hy - head * 0.5], [hx - head * 0.3, hy - head * 1.7], [hx + head * 0.2, hy - head * 0.7]], body);
  if (ears === 'round') oval(g, hx - head * 0.4, hy - head * 0.8, head * 0.35, head * 0.45, body);
  eye(g, hx + head * 0.35, hy - head * 0.2, eyes);
  return { hx, hy, top };
}

const SPRITES = {
  rabbit(g, walk) {
    const hop = Math.abs(Math.sin(walk * 0.6)) * 5;
    g.translate(0, -hop);
    oval(g, -2, -8, 9, 7, '#c9b49a');
    oval(g, 6, -14, 5.5, 5, '#c9b49a');
    oval(g, 4, -23, 2.4, 8, '#c9b49a', 1.5, -0.25);
    oval(g, 9, -22, 2.4, 8, '#c9b49a', 1.5, 0.2);
    oval(g, -11, -9, 3.5, 3.5, '#fff', 1);
    eye(g, 8, -15, '#111', 1.4);
  },
  deer(g, walk) {
    const { hx, hy } = beast(g, walk, { body: '#a9713f', belly: '#d9b88c', w: 18, h: 11, leg: 17, head: 6, snout: 6, tail: 'nub', legWidth: 3.5 });
    for (const side of [-3, 3]) {
      stroke(g, '#e8dcc0', 2.5, [[hx + side, hy - 6], [hx + side - 4, hy - 17], [hx + side + 2, hy - 24]]);
      stroke(g, '#e8dcc0', 2, [[hx + side - 3, hy - 15], [hx + side - 10, hy - 19]]);
    }
  },
  boar(g, walk) {
    const { hx, hy, top } = beast(g, walk, { body: '#6b4a33', w: 18, h: 13, leg: 8, head: 9, snout: 7, snoutColor: '#a3705a', ears: 'round' });
    poly(g, [[hx + 7, hy + 5], [hx + 14, hy - 4], [hx + 11, hy + 7]], '#f3ead2', 1.5);
    stroke(g, '#3a281c', 3, [[-12, top + 3], [8, top]]);
  },
  irradiated_boar(g, walk) {
    const { hx, hy, top } = beast(g, walk, { body: '#5d5a35', w: 21, h: 15, leg: 9, head: 10, snout: 8, snoutColor: '#8a7a4a', ears: 'round', eyes: '#c6ff3b' });
    poly(g, [[hx + 8, hy + 6], [hx + 17, hy - 7], [hx + 13, hy + 8]], '#d9ff8a', 1.5);
    for (const [x, y, r] of [[-9, top + 5, 5], [3, top + 2, 4], [-2, top + 12, 3]]) { glow(g, x, y, r * 3, '#b6ff3b'); oval(g, x, y, r, r, '#b6ff3b', 1.5); }
  },
  wolf(g, walk) {
    beast(g, walk, { body: '#8b8d93', belly: '#c4c4c4', w: 18, h: 9, leg: 12, head: 8, snout: 9 });
  },
  radwolf(g, walk) {
    const { top } = beast(g, walk, { body: '#4f5b45', belly: '#6d7a52', w: 20, h: 10, leg: 13, head: 9, snout: 10, eyes: '#c6ff3b' });
    spikes(g, '#b6ff3b', -13, 9, top + 3, 8, 5);
  },
  bonefang(g, walk) {
    const { hx, hy, top } = beast(g, walk, { body: '#5a4650', belly: '#7a5a60', w: 25, h: 13, leg: 15, head: 11, snout: 12, eyes: '#ffd23f', legWidth: 7 });
    spikes(g, '#eee6cf', -18, 12, top + 4, 12, 5);
    for (const x of [hx + 9, hx + 17]) poly(g, [[x, hy + 6], [x + 2, hy + 17], [x + 5, hy + 6]], '#fff6dd', 1.5);
  },
  alpha_bonefang(g, walk) {
    glow(g, 0, -28, 60, '#ff8c1a', 0.45);
    g.scale(1.45, 1.45);
    SPRITES.bonefang(g, walk);
    stroke(g, '#ff8c1a', 3, [[10, -34], [14, -45], [22, -42], [26, -50]]);
    spikes(g, '#ffb35a', -20, -2, -24, 15, 4);
  },
  rat(g, walk) {
    stroke(g, '#c98f8a', 2.5, [[-9, -6], [-18, -9], [-23, -4]]);
    legs(g, '#6d5d55', [-5, 5], -5, 5, walk * 1.6, 2.5);
    oval(g, 0, -8, 11, 6.5, '#6d5d55');
    oval(g, 10, -9, 5.5, 4.5, '#6d5d55');
    oval(g, 8, -14, 3, 3, '#c98f8a', 1);
    eye(g, 12, -10, '#ff5a4a', 1.4);
  },
  hollow(g, walk) {
    const lurch = Math.sin(walk) * 3;
    legs(g, '#4a4a52', [-4, 4], -16, 16, walk, 5);
    poly(g, [[-9, -17], [-7, -37], [9 + lurch, -36], [8, -15], [3, -19], [-2, -14]], '#6f7f74');
    stroke(g, OUTLINE, 7, [[4, -33], [17 + lurch, -27], [22 + lurch, -20]]);
    stroke(g, '#9fb49a', 4, [[4, -33], [17 + lurch, -27], [22 + lurch, -20]]);
    oval(g, 5 + lurch, -43, 7, 7.5, '#a9c0a4');
    eye(g, 8 + lurch, -44, '#c6ff3b', 1.8);
    stroke(g, OUTLINE, 2, [[4, -39], [10, -38]]);
  },
  spore_crawler(g, walk) {
    legs(g, '#5a6b3a', [-11, -4, 5, 12], -8, 8, walk, 3);
    oval(g, 0, -11, 15, 9, '#6d7f42');
    for (const [x, y, r] of [[-8, -19, 7], [4, -22, 9], [12, -15, 5]]) {
      box(g, x - 2, y, 4, 8, '#cfd8a0', 1);
      shape_cap(g, x, y, r);
    }
    eye(g, 13, -9, '#fff27a', 1.8);
  },
  spiderling(g, walk) { arachnid(g, walk, '#5a4466', '#c9a0ff', 1); },
  weaver(g, walk) {
    arachnid(g, walk, '#3f5230', '#8dff5a', 1.6);
    glow(g, -14, -20, 22, '#7dff4a', 0.7);
    oval(g, -14, -20, 7, 7, '#9dff5a', 1.5);
  },
  broodmother(g, walk) {
    glow(g, 0, -28, 62, '#ff8c1a', 0.35);
    arachnid(g, walk, '#4a2f4f', '#ff8c1a', 2.7);
    for (const [x, y] of [[-30, -44], [-18, -52], [-36, -30], [-8, -42]]) oval(g, x, y, 7, 8, '#e8dcc0', 1.5);
  },
  ironhide(g, walk) {
    const { hx, hy, top } = beast(g, walk, { body: '#6f675c', w: 28, h: 18, leg: 10, head: 12, snout: 9, ears: 'round', eyes: '#ffd23f', legWidth: 9, tail: 'none' });
    for (let i = 0; i < 3; i++) poly(g, [[-24 + i * 15, top + 14], [-18 + i * 15, top - 5], [-3 + i * 15, top + 3], [-8 + i * 15, top + 18]], '#9a9286');
    poly(g, [[hx + 12, hy], [hx + 25, hy - 12], [hx + 18, hy + 6]], '#d8d0c0');
  },
  burrower(g, walk) {
    for (let i = 4; i >= 0; i--) oval(g, -i * 9, -9 - Math.sin(walk + i) * 3, 11 - i, 11 - i, i % 2 ? '#b98a56' : '#a87444');
    oval(g, 8, -14, 11, 12, '#c89a60');
    for (const dir of [-1, 1]) poly(g, [[13, -14 + dir * 4], [28, -14 + dir * 11], [26, -14 + dir * 2]], '#f1e2c0', 1.5);
    eye(g, 11, -19, '#ffd23f', 2);
  },
  behemoth(g, walk) {
    glow(g, 0, -45, 100, '#ff3b3b', 0.35);
    const { hx, hy, top } = beast(g, walk * 0.6, { body: '#5b4038', belly: '#8a6250', w: 52, h: 34, leg: 22, head: 22, snout: 18, ears: 'none', eyes: '#ff3b3b', legWidth: 17, tail: 'none' });
    spikes(g, '#d8c8a8', -42, 26, top + 12, 24, 6);
    poly(g, [[hx + 20, hy + 2], [hx + 52, hy - 30], [hx + 34, hy + 12]], '#efe2c2', 2.5);
    poly(g, [[hx + 6, hy + 10], [hx + 38, hy + 4], [hx + 14, hy + 20]], '#efe2c2', 2);
    stroke(g, '#ff6a4a', 3, [[-24, top + 30], [-8, top + 44], [4, top + 36]]);
  },
  colossus(g, walk) {
    glow(g, 0, -50, 110, '#8dff3b', 0.45);
    legs(g, '#4a5a35', [-22, 20], -30, 30, walk * 0.5, 18);
    poly(g, [[-40, -30], [-46, -66], [-24, -92], [12, -96], [40, -72], [38, -34], [10, -22], [-20, -24]], '#566b3a', 2.5);
    for (const [x, y, r] of [[-28, -72, 12], [2, -84, 9], [20, -52, 11], [-10, -46, 8], [-34, -44, 7]]) { glow(g, x, y, r * 2.5, '#b6ff3b'); oval(g, x, y, r, r, '#b6ff3b', 2); }
    oval(g, 30, -66, 16, 15, '#44552e', 2.5);
    eye(g, 34, -70, '#e6ff5a', 3.5);
    eye(g, 42, -66, '#e6ff5a', 3);
    stroke(g, OUTLINE, 15, [[28, -48], [50, -28], [52, -8]]);
    stroke(g, '#566b3a', 11, [[28, -48], [50, -28], [52, -8]]);
  },
  titan(g, walk) {
    glow(g, 0, -75, 170, '#e05bff', 0.55);
    legs(g, '#33223f', [-34, 30], -50, 50, walk * 0.4, 28);
    for (const [dir, lift] of [[-1, 0], [1, 6]]) {
      const arm = [[dir * 40, -110], [dir * 78, -86 + lift], [dir * 88, -40 + Math.sin(walk * 0.5) * 6]];
      stroke(g, OUTLINE, 27, arm);
      stroke(g, '#4b2f5c', 22, arm);
      for (const k of [-10, 2, 14]) poly(g, [[arm[2][0] + k - 5, arm[2][1]], [arm[2][0] + k, arm[2][1] + 22], [arm[2][0] + k + 5, arm[2][1]]], '#f0d8ff', 1.5);
    }
    poly(g, [[-46, -52], [-58, -112], [-30, -148], [30, -148], [58, -112], [46, -52], [0, -36]], '#4b2f5c', 3);
    spikes(g, '#c98bff', -46, 40, -132, 34, 6);
    glow(g, 0, -90, 55, '#ff5f7e', 0.9);
    poly(g, [[0, -114], [18, -90], [0, -66], [-18, -90]], '#ff8aa8', 2.5);
    oval(g, 0, -146, 24, 22, '#3a2348', 3);
    for (const dir of [-1, 1]) {
      poly(g, [[dir * 16, -160], [dir * 46, -190], [dir * 30, -152]], '#f0d8ff', 2.5);
      eye(g, dir * 9, -148, '#ffec5a', 4.5);
    }
    stroke(g, '#ff5f7e', 3, [[-12, -134], [-5, -130], [0, -136], [6, -130], [13, -134]]);
  },
};

function shape_cap(g, x, y, r) {
  poly(g, [[x - r, y + 1], [x - r * 0.7, y - r * 0.7], [x, y - r], [x + r * 0.7, y - r * 0.7], [x + r, y + 1]], '#d96ad0', 1.5);
  oval(g, x - r * 0.3, y - r * 0.45, r * 0.18, r * 0.18, '#fff', 0);
}

function arachnid(g, walk, color, eyes, scale) {
  g.scale(scale, scale);
  for (let i = 0; i < 4; i++) {
    const swing = Math.sin(walk + i * 1.6) * 3;
    for (const dir of [-1, 1]) {
      const x = -6 + i * 4;
      stroke(g, OUTLINE, 3.6, [[x, -9], [x + dir * (9 + i), -17 + (i % 2) * 3], [x + dir * (13 + i) + swing, 0]]);
      stroke(g, color, 1.8, [[x, -9], [x + dir * (9 + i), -17 + (i % 2) * 3], [x + dir * (13 + i) + swing, 0]]);
    }
  }
  oval(g, -7, -11, 10, 8, color);
  oval(g, 6, -10, 7, 6, color);
  for (const [x, y] of [[9, -12], [11.5, -9], [7, -9]]) eye(g, x, y, eyes, 1.1);
}

export function drawCreature(g, type, x, y, facing, time, options = {}) {
  const size = { titan: 60, behemoth: 50, colossus: 44, broodmother: 34, alpha_bonefang: 36, ironhide: 28, bonefang: 25 }[type] ?? 14;
  g.save();
  g.translate(x, y + size * 0.35);
  shadow(g, 0, 2, size * 1.1);
  if (Math.cos(facing) < 0) g.scale(-1, 1);
  if (options.lunge) g.translate(options.lunge * 8, 0);
  SPRITES[type](g, options.still ? 0 : time * 9);
  g.restore();
}
