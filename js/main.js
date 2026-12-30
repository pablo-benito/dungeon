// Entry point: instantiates the modules, wires the UI and runs the render loop.
import { Input } from './input.js';
import { TouchControls } from './touch.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { randomSeedString } from './utils.js';

const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');

const input = new Input(canvas);
new TouchControls(input);
const audio = new AudioEngine();
const renderer = new Renderer(canvas, minimap);
const ui = new UI();

// Saved mute preference (when the browser allows local storage).
try {
  if (localStorage.getItem('cripta-muted') === '1') audio.setMuted(true);
} catch (err) { /* no storage */ }
ui.setMuted(audio.muted);

let needsRedraw = true;

function resize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(240, window.innerHeight);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.resize(w, h, dpr);
  const ms = Math.round(200 * dpr);
  if (minimap.width !== ms) { minimap.width = ms; minimap.height = ms; }
  needsRedraw = true;
}
window.addEventListener('resize', resize);
resize();

const game = new Game({ input, audio, renderer, ui });
window.__game = game;

// Audio can only start after a user gesture; errors are swallowed inside the engine.
function unlockAudio() {
  audio.init();
  audio.resume();
}
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });

ui.bind({
  play: (seed) => { audio.init(); audio.play('ui'); game.startRun(seed); },
  randomSeed: () => { audio.init(); audio.play('ui'); return randomSeedString(); },
  resume: () => game.resume(),
  restart: () => { audio.init(); audio.play('ui'); game.restart(); },
  menu: () => { audio.init(); audio.play('ui'); game.toMenu(); },
  retry: () => { audio.init(); audio.play('ui'); game.retry(); },
  again: () => { audio.init(); audio.play('ui'); game.again(); },
  togglePause: () => { audio.init(); game.togglePause(); },
  toggleMute: () => { audio.init(); game.toggleMute(); },
  upgrade: (i) => game.chooseUpgrade(i),
});

window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.code === 'KeyM' && !e.repeat) {
    audio.init();
    game.toggleMute();
  }
});

// If the tab loses focus during a run, the game pauses automatically.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.pause();
});

// Modal screens that cover the world: no need to redraw the canvas every frame
// (the backdrop is a frozen snapshot, which saves a lot of compositing work).
const STILL_STATES = new Set(['paused', 'levelup', 'dead', 'victory']);
let last = performance.now();
let lastDrawnState = null;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 1 / 60;
  if (dt > 0.05) dt = 0.05; // avoids physics jumps after a stall
  try {
    game.update(dt);
    const state = game.state;
    if (needsRedraw || !STILL_STATES.has(state) || state !== lastDrawnState) {
      renderer.render(game);
      if (state !== 'menu') renderer.renderMinimap(game);
      lastDrawnState = state;
      needsRedraw = false;
    }
  } catch (err) {
    console.error('[Crypt] Error in the main loop:', err);
  }
}
requestAnimationFrame(frame);
