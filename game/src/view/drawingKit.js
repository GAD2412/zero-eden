// Small vector helpers: every sprite is flat colour with a dark outline.
export const OUTLINE = '#14110e';

export function shape(g, fill, draw, line = 2) {
  g.beginPath();
  draw(g);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = OUTLINE;
    g.stroke();
  }
}

export const oval = (g, x, y, rx, ry, fill, line = 2, angle = 0) => shape(g, fill, () => g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2), line);
export const box = (g, x, y, w, h, fill, line = 2, radius = 2) => shape(g, fill, () => g.roundRect(x, y, w, h, radius), line);
export const poly = (g, points, fill, line = 2) => shape(g, fill, () => points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), line);

export function stroke(g, color, width, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

export const shadow = (g, x, y, rx, ry = rx * 0.38) => oval(g, x, y, rx, ry, 'rgba(0,0,0,0.3)', 0);

export function glow(g, x, y, radius, color, alpha = 0.5) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = gradient;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  g.restore();
}

export function label(g, text, x, y, size = 13, color = '#fff', align = 'center') {
  g.font = `800 ${size}px system-ui, sans-serif`;
  g.textAlign = align;
  g.lineWidth = Math.max(3, size / 4);
  g.strokeStyle = '#000c';
  g.lineJoin = 'round';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

export function bar(g, x, y, width, fraction, color, height = 5) {
  box(g, x - width / 2 - 1, y - 1, width + 2, height + 2, '#000b', 0);
  g.fillStyle = color;
  g.fillRect(x - width / 2, y, width * Math.max(0, Math.min(1, fraction)), height);
}
