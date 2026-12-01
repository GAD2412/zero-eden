// Keyboard and mouse, turned into the intent the simulation consumes each step.

export function createInput(canvas) {
  const input = { keys: new Set(), mouseX: 0, mouseY: 0, mouseDown: false, interact: false, pressed: [], clicked: false };

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    if (!event.repeat) {
      input.pressed.push(key);
      if (key === 'e') input.interact = true;
    }
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
  window.addEventListener('blur', () => { input.keys.clear(); input.mouseDown = false; });
  canvas.addEventListener('mousemove', (event) => { input.mouseX = event.offsetX; input.mouseY = event.offsetY; });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

const held = (input, ...keys) => keys.some((k) => input.keys.has(k));

export function readIntent(input, aim) {
  const intent = {
    moveX: (held(input, 'd', 'ArrowRight') ? 1 : 0) - (held(input, 'a', 'ArrowLeft') ? 1 : 0),
    moveY: (held(input, 's', 'ArrowDown') ? 1 : 0) - (held(input, 'w', 'ArrowUp') ? 1 : 0),
    run: held(input, 'Shift'),
    attack: input.mouseDown || held(input, ' '),
    interact: input.interact,
    aimX: aim.x,
    aimY: aim.y,
  };
  input.interact = false;
  return intent;
}
