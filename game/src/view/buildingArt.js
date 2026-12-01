// Structures in a three-quarter view. Owner colour flies on banners; upgraded ones get brass trim.
import { box, oval, poly, stroke, shadow, glow } from './drawingKit.js';

const flame = (g, x, y, size, time) => {
  const f = Math.sin(time * 11 + x) * size * 0.15;
  glow(g, x, y - size * 0.4, size * 3.4, '#ffb347', 0.55);
  poly(g, [[x - size * 0.6, y], [x - size * 0.2 + f, y - size * 1.5], [x + size * 0.1, y - size * 0.7], [x + size * 0.4 - f, y - size * 1.2], [x + size * 0.6, y]], '#ff8a2a', 1.5);
  poly(g, [[x - size * 0.3, y], [x + f * 0.5, y - size * 0.8], [x + size * 0.3, y]], '#ffe27a', 0);
};

const hut = (g, w, wall, roof, h = w * 0.55) => {
  box(g, -w / 2, -h + 10, w, h, wall);
  poly(g, [[-w / 2 - 5, -h + 12], [0, -h - 20], [w / 2 + 5, -h + 12]], roof);
  box(g, -7, -h + 10 + h - 18, 14, 18, '#3a2a1c');
};

const planks = (g, x, y, w, h, color) => {
  box(g, x, y, w, h, color);
  for (let i = 8; i < w; i += 8) stroke(g, '#0004', 1.5, [[x + i, y + 2], [x + i, y + h - 2]]);
};

const ART = {
  core(g, time, o) {
    box(g, -28, -14, 56, 36, '#7a6a52');
    planks(g, -22, -34, 44, 30, '#9a7a50');
    poly(g, [[-27, -32], [0, -50], [27, -32]], '#5a4634');
    box(g, -8, -22, 16, 18, '#2c2016');
    box(g, -18, -26, 7, 7, '#ffd77a', 1.5);
    box(g, 11, -26, 7, 7, '#ffd77a', 1.5);
    glow(g, 0, -20, 90, '#ffc766', 0.35);
    stroke(g, '#2c2016', 3, [[0, -48], [0, -78]]);
    const wave = Math.sin(time * 3) * 3;
    poly(g, [[1, -78], [30, -73 + wave], [24, -66], [30, -59 + wave], [1, -62]], o.color);
  },
  campfire(g, time) {
    for (let i = 0; i < 7; i++) oval(g, Math.cos(i * 0.9) * 12, 5 + Math.sin(i * 0.9) * 6, 4, 3, '#8a8780', 1.5);
    stroke(g, '#5a3a20', 5, [[-9, 8], [9, 1]]);
    stroke(g, '#5a3a20', 5, [[-9, 1], [9, 8]]);
    flame(g, 0, 4, 11, time);
  },
  bedroll(g) {
    box(g, -13, -8, 26, 18, '#6a5a8a', 2, 5);
    box(g, -11, -6, 9, 14, '#e8dcc0', 1.5, 3);
    stroke(g, '#4a3a68', 2, [[3, -7], [3, 9]]);
  },
  storage(g) {
    hut(g, 54, '#8a6a42', '#6b4c30', 34);
    box(g, 14, 2, 14, 14, '#b0874f');
    box(g, -28, 6, 12, 11, '#b0874f');
  },
  collector(g) {
    box(g, -11, -10, 22, 24, '#4f6f8a', 2, 6);
    oval(g, 0, -10, 11, 4, '#8fd0ff');
    stroke(g, '#14110e', 2, [[-11, -2], [11, -2]]);
    poly(g, [[-18, -24], [18, -24], [6, -13], [-6, -13]], '#b8c4cc');
  },
  purifier(g, time) {
    box(g, -13, -4, 26, 18, '#6a6f74');
    oval(g, -5, -10, 8, 10, '#9ad8e8');
    oval(g, 8, -6, 5, 6, '#b08a4a');
    stroke(g, '#d0d4d8', 3, [[-5, -20], [8, -22], [8, -12]]);
    flame(g, -5, 14, 5, time);
  },
  farm(g, time, o) {
    box(g, -29, -26, 58, 54, '#5a3d26');
    for (let row = 0; row < 4; row++) {
      stroke(g, '#3f2a18', 4, [[-24, -17 + row * 13], [24, -17 + row * 13]]);
      for (let i = 0; i < 5; i++) {
        const x = -20 + i * 10, y = -17 + row * 13;
        stroke(g, '#4f8f3a', 2.5, [[x, y], [x - 3, y - 7]]);
        stroke(g, '#7ac950', 2.5, [[x, y], [x + 3, y - 8]]);
        if (o.working && (i + row) % 3 === 0) oval(g, x + 1, y - 7, 2.5, 2.5, '#ffb347', 1);
      }
    }
  },
  pen(g) {
    box(g, -29, -18, 58, 44, '#7a6040', 0);
    for (let x = -29; x <= 29; x += 14) box(g, x - 2, -24, 4, 14, '#b0874f', 1.5);
    stroke(g, '#b0874f', 3, [[-29, -19], [29, -19]]);
    oval(g, -8, 6, 12, 8, '#d98a8a');
    oval(g, 4, 3, 6, 5, '#d98a8a');
    stroke(g, '#b0874f', 4, [[-29, 24], [29, 24]]);
  },
  workbench(g) {
    box(g, -14, -6, 28, 10, '#a8804c');
    stroke(g, '#5a3a20', 4, [[-11, 4], [-11, 15]]);
    stroke(g, '#5a3a20', 4, [[11, 4], [11, 15]]);
    stroke(g, '#c9d2da', 3, [[-7, -10], [4, -10]]);
    box(g, 6, -15, 8, 9, '#6f7a84');
  },
  furnace(g, time) {
    poly(g, [[-15, 14], [-12, -14], [12, -14], [15, 14]], '#8a8780');
    box(g, -6, -28, 12, 15, '#6a6760');
    box(g, -7, 0, 14, 11, '#2a1a10');
    flame(g, 0, 10, 6, time);
    oval(g, Math.sin(time) * 3, -36 - ((time * 12) % 12), 5, 5, '#9998', 0);
  },
  workshop(g, time) {
    hut(g, 56, '#6f747c', '#8a4a32', 36);
    oval(g, 16, -8, 8, 8, '#c9d2da');
    oval(g, 16, -8, 3, 3, '#333', 0);
    stroke(g, '#c9d2da', 3, [[-22, -4], [-12, -14]]);
  },
  ammo_station(g) {
    box(g, -14, -8, 28, 22, '#5d6b3f');
    for (let i = 0; i < 4; i++) box(g, -10 + i * 6, -17, 4, 11, '#e8b84a', 1.2, 2);
    box(g, -8, 0, 16, 6, '#3a4428', 1);
  },
  generator(g, time, o) {
    box(g, -15, -10, 30, 24, '#b0562f');
    box(g, -11, -5, 12, 12, '#3a3a3a');
    box(g, 6, -20, 5, 11, '#6a6a6a');
    if (o.working) {
      oval(g, 9, -26 - ((time * 20) % 14), 4, 4, '#7778', 0);
      glow(g, -5, 1, 14, '#7ef3ff', 0.8);
    }
  },
  research(g, time) {
    hut(g, 52, '#c9c4b4', '#4a6a8a', 32);
    oval(g, 0, -42, 14, 9, '#d8e8f0');
    stroke(g, '#d8e8f0', 2, [[0, -48], [Math.cos(time) * 14, -60]]);
    box(g, 11, -14, 9, 9, '#7ef3ff', 1.5);
  },
  wall(g, time, o) {
    for (let i = 0; i < 3; i++) {
      const x = -16 + i * 11;
      poly(g, [[x, 15], [x, -14], [x + 5, -22], [x + 10, -14], [x + 10, 15]], i % 2 ? '#8a6238' : '#9a7044', 1.5);
    }
    stroke(g, '#5a3a20', 4, [[-15, -2], [15, -2]]);
  },
  stone_wall(g) {
    box(g, -16, -18, 32, 33, '#8f8c85');
    for (let i = 0; i < 2; i++) box(g, -16 + i * 20, -25, 12, 9, '#a5a29a', 1.5);
    stroke(g, '#0005', 1.5, [[-15, -7], [15, -7]]);
    stroke(g, '#0005', 1.5, [[-15, 4], [15, 4]]);
    stroke(g, '#0005', 1.5, [[0, -18], [0, -7]]);
    stroke(g, '#0005', 1.5, [[-7, -7], [-7, 4]]);
    stroke(g, '#7ab0c8', 2, [[-14, -16], [14, -16]]);
  },
  gate(g, time, o) {
    box(g, -17, -26, 7, 42, '#6a4a2a');
    box(g, 10, -26, 7, 42, '#6a4a2a');
    planks(g, -10, -16, 20, 32, '#a8804c');
    box(g, -17, -30, 34, 8, '#5a3a20');
    oval(g, 0, -26, 4, 4, o.color);
  },
  trap(g) {
    box(g, -14, -10, 28, 22, '#4a3a28');
    for (let x = -10; x <= 10; x += 7) for (let y = -4; y <= 8; y += 8) poly(g, [[x - 3, y + 2], [x, y - 8], [x + 3, y + 2]], '#d8d8d8', 1);
  },
  tower(g, time, o) {
    for (const x of [-22, 22]) stroke(g, '#6a4a2a', 7, [[x, 24], [x * 0.55, -34]]);
    stroke(g, '#6a4a2a', 4, [[-18, 6], [14, -20]]);
    stroke(g, '#6a4a2a', 4, [[18, 6], [-14, -20]]);
    planks(g, -22, -46, 44, 16, '#a8804c');
    for (const x of [-20, 16]) box(g, x, -66, 4, 20, '#6a4a2a', 1.5);
    poly(g, [[-27, -64], [0, -82], [27, -64]], o.color);
    oval(g, 0, -54, 6, 6, '#e0b890');
    stroke(g, '#c8a05a', 2.5, [[6, -60], [13, -53], [6, -45]]);
  },
  turret(g, time, o) {
    box(g, -13, 0, 26, 15, '#4a5560');
    oval(g, 0, -4, 12, 11, '#8fa0b0');
    g.save();
    g.translate(0, -6);
    g.rotate(o.aim ?? Math.sin(time) * 0.8);
    box(g, 4, -6, 20, 4, '#2a3038', 1.5);
    box(g, 4, 2, 20, 4, '#2a3038', 1.5);
    g.restore();
    glow(g, 0, -6, 10, o.working ? '#7ef3ff' : '#ff4a4a', 0.9);
    oval(g, 0, -6, 3.5, 3.5, o.working ? '#7ef3ff' : '#ff4a4a', 1);
  },
  decon(g, time, o) {
    box(g, -26, -2, 52, 28, '#5a6a70');
    oval(g, 0, -20, 20, 26, '#bff6ff');
    glow(g, 0, -20, o.working ? 95 : 25, '#5affd8', o.working ? 0.55 : 0.3);
    g.save();
    g.translate(0, -20);
    g.rotate(o.working ? time * 2.4 : 0);
    for (let i = 0; i < 3; i++) { g.rotate((Math.PI * 2) / 3); poly(g, [[0, 0], [5, -18], [-5, -14]], '#2fbfa8', 1.5); }
    g.restore();
    box(g, -22, 4, 10, 8, o.working ? '#5affd8' : '#ff6a4a', 1);
  },
  radio(g, time) {
    stroke(g, '#c9d2da', 4, [[-10, 14], [0, -40], [10, 14]]);
    stroke(g, '#c9d2da', 2, [[-7, 0], [6, -10]]);
    stroke(g, '#c9d2da', 2, [[7, 0], [-6, -10]]);
    oval(g, 0, -42, 4, 4, '#ff5a4a');
    for (let i = 1; i < 3; i++) {
      g.beginPath();
      g.arc(0, -42, i * 9 + (time * 6) % 6, -2.4, -0.7);
      g.strokeStyle = '#ffd27a99';
      g.lineWidth = 2;
      g.stroke();
    }
  },
  evo_lab(g, time) {
    hut(g, 58, '#4a4458', '#2f2a40', 38);
    oval(g, -14, -14, 9, 13, '#7dffb0');
    glow(g, -14, -14, 34, '#8dff8a', 0.7);
    oval(g, -14, -14 + Math.sin(time * 2) * 4, 3, 3, '#fff', 0);
    oval(g, 15, -12, 8, 10, '#c98bff');
    glow(g, 15, -12, 28, '#c98bff', 0.6);
  },
};

export function drawBuilding(g, type, x, y, time, options = {}) {
  g.save();
  g.translate(x, y);
  const wide = ['core', 'storage', 'farm', 'pen', 'workshop', 'research', 'tower', 'decon', 'evo_lab'].includes(type);
  if (type !== 'farm' && type !== 'trap' && type !== 'bedroll') shadow(g, 3, 14, wide ? 34 : 18);
  ART[type](g, time, { color: '#ffd27a', working: true, ...options });
  if (options.level > 1) {
    const r = wide ? 29 : 15;
    stroke(g, '#ffc94a', 3, [[-r, 18], [r, 18]]);
    for (const dx of [-r, r]) oval(g, dx, 18, 3.5, 3.5, '#ffc94a', 1);
  }
  g.restore();
}
