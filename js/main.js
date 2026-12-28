// Punto de entrada: instancia los módulos, conecta la interfaz y ejecuta el bucle de render.
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { randomSeedString } from './utils.js';

const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');

const input = new Input(canvas);
const audio = new AudioEngine();
const renderer = new Renderer(canvas, minimap);
const ui = new UI();

// Preferencia de silencio guardada (si el navegador permite almacenamiento local).
try {
  if (localStorage.getItem('cripta-muted') === '1') audio.setMuted(true);
} catch (err) { /* sin almacenamiento */ }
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

// El audio solo puede iniciarse tras un gesto del usuario; los errores se ignoran dentro del motor.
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

// Si la pestaña pierde el foco durante la partida, se pausa automáticamente.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.pause();
});

// Pantallas modales que tapan el mundo: no hace falta redibujar el canvas cada frame
// (el fondo queda congelado tras el desenfoque y se ahorra mucho trabajo de composición).
const STILL_STATES = new Set(['paused', 'levelup', 'dead', 'victory']);
let last = performance.now();
let lastDrawnState = null;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 1 / 60;
  if (dt > 0.05) dt = 0.05; // evita saltos de física tras un parón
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
    console.error('[Cripta] Error en el bucle principal:', err);
  }
}
requestAnimationFrame(frame);
