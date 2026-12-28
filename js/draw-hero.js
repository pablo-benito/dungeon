// Héroe procedural: capa carmesí, coraza de acero, escudo y espada que sigue el apuntado.
import { HW, HH, TAU, clamp, lerp } from './utils.js';
import { shadow, rrect, glow } from './draw-common.js';

export function aimScreenAngle(ax, ay) { return Math.atan2((ax + ay) * HH, (ax - ay) * HW); }
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function drawSword(ctx, angle, len = 34) {
  ctx.save();
  ctx.rotate(angle);
  // Hoja.
  const bg = ctx.createLinearGradient(0, -3, 0, 3);
  bg.addColorStop(0, '#f4f7fc'); bg.addColorStop(0.45, '#c3ccdb'); bg.addColorStop(1, '#7b869a');
  ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(8,10,16,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6, -3); ctx.lineTo(len - 7, -2.4); ctx.lineTo(len, 0); ctx.lineTo(len - 7, 2.4); ctx.lineTo(6, 3); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(len - 9, -0.7); ctx.stroke();
  // Guarda y empuñadura.
  ctx.fillStyle = '#e2ab45'; ctx.strokeStyle = '#4a2f10'; ctx.lineWidth = 1;
  rrect(ctx, 2.5, -7.5, 4, 15, 1.6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4c3320'; rrect(ctx, -7, -2, 10, 4, 1.5); ctx.fill();
  ctx.fillStyle = '#e2ab45'; ctx.beginPath(); ctx.arc(-8, 0, 2.6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawHeroSprite(ctx, gx, gy, hero, time) {
  const moving = Math.hypot(hero.moveX || 0, hero.moveY || 0) > 0.05;
  const bob = moving ? Math.abs(Math.sin(hero.walkPhase || 0)) * 2.2 : Math.sin(time * 2.2) * 0.7;
  const ws = Math.sin(hero.walkPhase || 0);
  const face = hero.facing >= 0 ? 1 : -1;
  const swinging = hero.swingT > 0;
  const aimAngle = aimScreenAngle(hero.aimX, hero.aimY);
  const blink = hero.invuln > 0 && hero.hurtFlash <= 0 ? 0.62 + 0.3 * Math.sin(time * 42) : 1;

  ctx.save();
  ctx.globalAlpha *= blink;
  ctx.translate(gx, gy);
  shadow(ctx, 15, 7, 0.48);
  if (hero.dashT > 0) {
    ctx.strokeStyle = 'rgba(120,205,255,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 1, 19, 9, 0, 0, TAU); ctx.stroke();
  }
  if (hero.potionFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, -22, 34, '110,235,160', Math.min(0.5, hero.potionFlash * 1.4));
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, bob * 0.35);

  // Capa carmesí ondeante.
  const wave = Math.sin(time * 5 + (hero.walkPhase || 0)) * 2.2 + (moving ? 2.5 : 0);
  const cg = ctx.createLinearGradient(-16, -32, 2, -4);
  cg.addColorStop(0, '#a63233'); cg.addColorStop(0.6, '#7c2228'); cg.addColorStop(1, '#50151c');
  ctx.fillStyle = cg; ctx.strokeStyle = 'rgba(24,8,10,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5, -34); ctx.quadraticCurveTo(-16, -28, -17 - wave, -9);
  ctx.lineTo(-14 - wave * 0.8, -5); ctx.lineTo(-10 - wave * 0.5, -9); ctx.lineTo(-6, -5);
  ctx.lineTo(-1, -8); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Piernas y botas.
  const legA = ws * 3.2, legB = -ws * 3.2;
  for (const [lx, off] of [[-5.5, legA], [3.2, legB]]) {
    ctx.fillStyle = '#3e4658'; rrect(ctx, lx, -17 + bob * 0.2, 5.6, 12, 2.2); ctx.fill();
    ctx.fillStyle = '#e8dcc6'; rrect(ctx, lx - 0.3, -7.5 + bob * 0.2, 6.2, 3, 1.4); ctx.fill();
    ctx.fillStyle = '#33241a'; rrect(ctx, lx - 1.2 + off * 0.4, -6 + Math.max(0, off * 0.5), 8, 5.8, 2); ctx.fill();
  }

  // Faldón acolchado.
  ctx.fillStyle = '#6f2429'; ctx.strokeStyle = 'rgba(20,8,10,0.7)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-10, -19); ctx.lineTo(9, -19); ctx.lineTo(11, -11); ctx.lineTo(4, -14); ctx.lineTo(0, -10); ctx.lineTo(-5, -14); ctx.lineTo(-11, -10); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Torso / coraza.
  const tg = ctx.createLinearGradient(-11, -34, 10, -16);
  tg.addColorStop(0, '#98a5bf'); tg.addColorStop(0.5, '#6f7c97'); tg.addColorStop(1, '#444e65');
  ctx.fillStyle = tg; ctx.strokeStyle = '#1a1f2c'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-11, -32); ctx.quadraticCurveTo(0, -37, 10, -32); ctx.lineTo(9, -20);
  ctx.quadraticCurveTo(0, -15, -10, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Luz de la coraza.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-6, -31); ctx.quadraticCurveTo(-2, -32.5, 2, -31); ctx.stroke();
  // Correa y hebilla.
  ctx.fillStyle = '#3a2718'; rrect(ctx, -10, -22, 19, 4, 1.5); ctx.fill();
  ctx.fillStyle = '#e3ad48'; ctx.beginPath(); ctx.arc(0, -20, 2.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#5b3a12'; ctx.lineWidth = 0.8; ctx.stroke();

  // Escudo en el brazo adelantado.
  ctx.save();
  ctx.translate(-10.5, -23); ctx.rotate(-0.12);
  ctx.fillStyle = '#2c3345'; ctx.strokeStyle = '#d9b15e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(8, -7, 8, 1); ctx.quadraticCurveTo(7, 7, 0, 10); ctx.quadraticCurveTo(-7, 7, -8, 1); ctx.quadraticCurveTo(-8, -7, 0, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a83635'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(2.2, 0); ctx.lineTo(0, 6); ctx.lineTo(-2.2, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e3ad48'; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill();
  ctx.restore();

  // Hombreras.
  for (const sx of [-9, 9]) {
    const g = ctx.createRadialGradient(sx - 1.5, -33, 0.5, sx, -31, 7);
    g.addColorStop(0, '#c5cfdf'); g.addColorStop(1, '#505b74');
    ctx.fillStyle = g; ctx.strokeStyle = '#1a1f2c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(sx, -31.5, 6.2, 4.8, sx < 0 ? -0.25 : 0.25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0aa47'; ctx.beginPath(); ctx.arc(sx + (sx < 0 ? -2 : 2), -33, 1.2, 0, TAU); ctx.fill();
  }

  // Cabeza y capucha.
  const hx = 1.2, hy = -41.5 + bob * 0.25;
  ctx.fillStyle = '#d9a982'; ctx.beginPath(); ctx.arc(hx, hy, 7.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b98865'; ctx.beginPath(); ctx.arc(hx + 2.8, hy + 1.5, 5.4, -0.4, 1.5); ctx.fill();
  // Capucha de cuero azulada.
  const hg = ctx.createLinearGradient(hx - 8, hy - 9, hx + 6, hy + 2);
  hg.addColorStop(0, '#3b4760'); hg.addColorStop(1, '#1e2535');
  ctx.fillStyle = hg; ctx.strokeStyle = '#10141e'; ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(hx - 8.2, hy + 2); ctx.quadraticCurveTo(hx - 9, hy - 8, hx + 0.5, hy - 9.2);
  ctx.quadraticCurveTo(hx + 8.8, hy - 8.5, hx + 8, hy + 0.5); ctx.quadraticCurveTo(hx + 4, hy - 2, hx - 2.5, hy - 1.5);
  ctx.quadraticCurveTo(hx - 5, hy + 0.5, hx - 8.2, hy + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(hx - 5.5, hy - 4); ctx.quadraticCurveTo(hx - 2, hy - 7, hx + 2.5, hy - 7); ctx.stroke();
  // Ojos.
  ctx.fillStyle = '#ffd46e'; ctx.beginPath(); ctx.arc(hx + 1.2, hy, 1.05, 0, TAU); ctx.arc(hx + 5.2, hy, 1.05, 0, TAU); ctx.fill();
  // Pañuelo carmesí.
  ctx.fillStyle = '#b33a36'; ctx.strokeStyle = 'rgba(30,8,10,0.7)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-7, -35.5); ctx.quadraticCurveTo(0, -32.5, 8, -35); ctx.lineTo(6.5, -31.5); ctx.quadraticCurveTo(0, -29.5, -7.5, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Espada (en espacio de pantalla, sin voltear, para que apunte al ratón).
  let swordAngle;
  if (swinging) {
    const p = easeOut(clamp(1 - hero.swingT / hero.swingDur, 0, 1));
    const start = aimAngle + (hero.swingSign || 1) * (hero.swingArc || 2.05) * 0.5;
    const end = aimAngle - (hero.swingSign || 1) * (hero.swingArc || 2.05) * 0.5;
    swordAngle = lerp(start, end, p);
  } else {
    swordAngle = aimAngle - face * 0.55;
  }
  const handX = gx + face * 10.5 + Math.cos(aimAngle) * (swinging ? 6 : 2);
  const handY = gy - 24 + bob * 0.35 + Math.sin(aimAngle) * (swinging ? 4 : 1.5);
  ctx.save();
  ctx.translate(handX, handY);
  if (hero.hurtFlash > 0) { ctx.shadowColor = 'rgba(255,90,70,0.9)'; ctx.shadowBlur = 12; }
  drawSword(ctx, swordAngle);
  ctx.restore();

  // Mano enguantada sobre la espada.
  ctx.fillStyle = '#3b2a1c'; ctx.beginPath(); ctx.arc(handX, handY, 3.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d7a640'; ctx.beginPath(); ctx.arc(handX - 0.6, handY - 0.8, 1.2, 0, TAU); ctx.fill();

  // Destello de daño recibido.
  if (hero.hurtFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= Math.min(1, hero.hurtFlash * 4);
    ctx.fillStyle = 'rgba(255,120,100,0.55)';
    ctx.beginPath(); ctx.ellipse(face * 2, -24, 14, 22, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// Silueta simple para las estelas del dash.
export function drawHeroGhost(ctx, gx, gy, alpha, face) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(gx, gy);
  ctx.fillStyle = '#7fd2ff';
  ctx.beginPath(); ctx.ellipse(0, -22, 11, 21, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(face * 7, -13, 12, 8, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
