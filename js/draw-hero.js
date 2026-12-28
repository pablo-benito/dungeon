// Procedural hero: armored knight with a crimson cape and scarf, blue hood,
// articulated arms, kite shield and a sword that follows the aim.
import { HW, HH, TAU, clamp, lerp } from './utils.js';
import { shadow, rrect, glow, dot } from './draw-common.js';

export function aimScreenAngle(ax, ay) { return Math.atan2((ax + ay) * HH, (ax - ay) * HW); }
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function drawSword(ctx, angle, len = 38) {
  ctx.save();
  ctx.rotate(angle);
  // Blade with bevel, fuller and bright edge.
  const bg = ctx.createLinearGradient(0, -4.4, 0, 4.4);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.28, '#dbe4f2'); bg.addColorStop(0.62, '#9eabc2'); bg.addColorStop(1, '#5b6780');
  ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(7,10,17,0.9)'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(7.5, -4.2); ctx.lineTo(len - 10, -3.6); ctx.lineTo(len, 0);
  ctx.lineTo(len - 10, 3.6); ctx.lineTo(7.5, 4.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(74,88,112,0.65)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(len - 12, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(9, -2.1); ctx.lineTo(len - 11, -1.8); ctx.stroke();
  ctx.strokeStyle = 'rgba(215,228,248,0.55)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(9, 2.5); ctx.lineTo(len - 10, 2.2); ctx.stroke();
  // Golden crossguard with rounded quillons and a crimson gem.
  const gg = ctx.createLinearGradient(2, -8, 7, 8);
  gg.addColorStop(0, '#f7d47c'); gg.addColorStop(0.5, '#d09a38'); gg.addColorStop(1, '#855412');
  ctx.fillStyle = gg; ctx.strokeStyle = '#3a2508'; ctx.lineWidth = 1.1;
  rrect(ctx, 3.1, -7.8, 3.3, 15.6, 1.5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(4.75, -7.8, 1.65, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(4.75, 7.8, 1.65, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, 4.9, 0, 1.5, '#8f2f2a'); dot(ctx, 4.55, -0.5, 0.55, '#ffd58a');
  // Wrapped grip.
  ctx.fillStyle = '#4b3120'; ctx.strokeStyle = '#1d1209'; ctx.lineWidth = 1;
  rrect(ctx, -6.2, -2.2, 9.2, 4.4, 1.7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#7d5735'; ctx.lineWidth = 0.85;
  for (const x of [-3.8, -1.4, 1.0]) { ctx.beginPath(); ctx.moveTo(x, -2.0); ctx.lineTo(x + 1.4, 2.0); ctx.stroke(); }
  // Faceted pommel.
  const pg = ctx.createRadialGradient(-8.4, -1.0, 0.3, -8.0, 0, 2.7);
  pg.addColorStop(0, '#ffe7a0'); pg.addColorStop(0.6, '#d9a43f'); pg.addColorStop(1, '#7d4e12');
  ctx.fillStyle = pg; ctx.strokeStyle = '#3a2508'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(-8.0, 0, 2.7, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawLeg(ctx, baseX, off, back) {
  const lift = Math.max(0, off) * 0.65;
  ctx.save();
  ctx.translate(baseX + off * 0.8, -lift);
  // Cuisse (thigh plate).
  const gcu = ctx.createLinearGradient(-3, -24, 3, -14);
  gcu.addColorStop(0, back ? '#59647d' : '#6e7a95'); gcu.addColorStop(1, back ? '#333c51' : '#414b63');
  ctx.fillStyle = gcu; ctx.strokeStyle = '#111621'; ctx.lineWidth = 1.2;
  rrect(ctx, -3.2, -24, 6.4, 10.5, 2.4); ctx.fill(); ctx.stroke();
  // Greave.
  const ggr = ctx.createLinearGradient(-3, -16, 3, -6);
  ggr.addColorStop(0, back ? '#4e5870' : '#65718c'); ggr.addColorStop(1, back ? '#293145' : '#394256');
  ctx.fillStyle = ggr;
  rrect(ctx, -3.0, -15.5, 6.0, 9.5, 2.2); ctx.fill(); ctx.stroke();
  // Knee cop.
  ctx.fillStyle = back ? '#7c88a2' : '#9aa7bf'; ctx.strokeStyle = '#111621'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.ellipse(0.2, -14.8, 3.7, 3.1, 0, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, 0.2, -14.8, 1.0, '#e3ad48');
  // Boot with reinforced toe and cuff.
  const bg2 = ctx.createLinearGradient(0, -8, 4, 0);
  bg2.addColorStop(0, back ? '#2c2018' : '#3c2c20'); bg2.addColorStop(1, '#1b120d');
  ctx.fillStyle = bg2; ctx.strokeStyle = '#0d0805'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3.4, -7.6); ctx.lineTo(2.5, -7.6); ctx.quadraticCurveTo(3.4, -5.5, 7.2, -4.4);
  ctx.quadraticCurveTo(8.6, -3.5, 8.2, -1.4); ctx.lineTo(-3.4, -1.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5c4028'; ctx.strokeStyle = '#1b110a'; ctx.lineWidth = 1;
  rrect(ctx, -3.5, -8.6, 6.9, 3.2, 1.4); ctx.fill(); ctx.stroke();
  dot(ctx, -0.6, -7, 1.05, '#e3ad48');
  ctx.restore();
}

export function drawHeroSprite(ctx, gx, gy, hero, time) {
  const moving = Math.hypot(hero.moveX || 0, hero.moveY || 0) > 0.05;
  const phase = hero.walkPhase || 0;
  const breathe = Math.sin(time * 2.1);
  const bob = moving ? Math.abs(Math.sin(phase * 2)) * 2.2 : breathe * 0.65;
  const ws = Math.sin(phase);
  const face = hero.facing >= 0 ? 1 : -1;
  const swinging = hero.swingT > 0;
  const aimAngle = aimScreenAngle(hero.aimX, hero.aimY);
  const blink = hero.invuln > 0 && hero.hurtFlash <= 0 ? 0.62 + 0.3 * Math.sin(time * 42) : 1;
  const bobOff = bob * 0.35;

  const S = 0.88;
  ctx.save();
  ctx.globalAlpha *= blink;
  ctx.translate(gx, gy);
  ctx.scale(S, S);
  shadow(ctx, 16.5, 7.5, 0.5);
  if (hero.dashT > 0) {
    ctx.strokeStyle = 'rgba(120,205,255,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 1, 20, 9.5, 0, 0, TAU); ctx.stroke();
  }
  if (hero.potionFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, -26, 38, '110,235,160', Math.min(0.5, hero.potionFlash * 1.4));
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, bobOff);

  // Billowing two-layer crimson cape.
  const wave = Math.sin(time * 4.4 + phase * 0.8) * 2.0 + (moving ? 3.2 : 0);
  const flutter = Math.sin(time * 5.6 + 1.4) * 1.5;
  const capeOuter = ctx.createLinearGradient(-8, -46, -20, -6);
  capeOuter.addColorStop(0, '#7f2328'); capeOuter.addColorStop(0.55, '#5e181f'); capeOuter.addColorStop(1, '#3a0f16');
  ctx.fillStyle = capeOuter; ctx.strokeStyle = 'rgba(18,6,9,0.85)'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-4.5, -45.5);
  ctx.quadraticCurveTo(-16 - wave * 0.4, -37, -22 - wave, -13 + flutter * 0.3);
  ctx.lineTo(-19.5 - wave * 0.85, -6.5 + flutter);
  ctx.lineTo(-15.5 - wave * 0.6, -12.5 + flutter * 0.5);
  ctx.lineTo(-11.5 - wave * 0.35, -5.5 + flutter * 0.2);
  ctx.lineTo(-7.5 - wave * 0.15, -12);
  ctx.quadraticCurveTo(-4, -30, 0.5, -43);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const capeInner = ctx.createLinearGradient(-9, -42, -16, -10);
  capeInner.addColorStop(0, '#b53c39'); capeInner.addColorStop(1, '#7a2127');
  ctx.fillStyle = capeInner; ctx.strokeStyle = 'rgba(24,8,10,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-5.5, -43.5);
  ctx.quadraticCurveTo(-12.5 - wave * 0.25, -34, -16.5 - wave * 0.7, -11.5 + flutter * 0.4);
  ctx.lineTo(-12.5 - wave * 0.4, -9.5 + flutter * 0.2);
  ctx.lineTo(-9.5 - wave * 0.15, -14);
  ctx.quadraticCurveTo(-7.5, -30, -3.5, -41.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,170,150,0.22)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-7, -40); ctx.quadraticCurveTo(-12 - wave * 0.3, -28, -15 - wave * 0.55, -14); ctx.stroke();

  // Armored legs with stride, knee cops and boots.
  const stride = moving ? ws * 3.6 : 0;
  drawLeg(ctx, -6.6, -stride, true);
  drawLeg(ctx, 3.4, stride, false);

  // Chainmail fringe under the tassets.
  ctx.fillStyle = '#4f5971'; ctx.strokeStyle = '#121722'; ctx.lineWidth = 1.1; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-11.5, -24); ctx.lineTo(11.0, -24); ctx.lineTo(12.2, -15.2);
  ctx.lineTo(8.4, -17.2); ctx.lineTo(6.2, -13.8); ctx.lineTo(2.2, -17.0); ctx.lineTo(-1.0, -13.5);
  ctx.lineTo(-4.8, -17.0); ctx.lineTo(-8.6, -14.2); ctx.lineTo(-11.0, -17.4); ctx.lineTo(-12.8, -15.2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(178,194,224,0.35)';
  for (let yy = -23.5; yy <= -14; yy += 2.0) {
    for (let xx = -12 + (((yy * 5) % 3 + 3) % 3); xx <= 12; xx += 2.4) ctx.fillRect(xx, yy, 1.0, 0.8);
  }
  ctx.restore();

  // Crimson padded tassets with gold trim.
  const skg = ctx.createLinearGradient(-12, -25, 10, -14);
  skg.addColorStop(0, '#a83333'); skg.addColorStop(0.55, '#7e2429'); skg.addColorStop(1, '#55171d');
  ctx.fillStyle = skg; ctx.strokeStyle = 'rgba(24,8,10,0.8)'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10.5, -25); ctx.lineTo(10.2, -25); ctx.lineTo(11.8, -17.2);
  ctx.lineTo(7.2, -19.2); ctx.lineTo(4.6, -15.4); ctx.lineTo(0.6, -18.8); ctx.lineTo(-3.4, -15.2);
  ctx.lineTo(-7.2, -18.8); ctx.lineTo(-11.4, -16.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Gold hem following the scalloped edge and two subtle cloth folds.
  ctx.strokeStyle = 'rgba(233,181,77,0.9)'; ctx.lineWidth = 1.1; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10.8, -17.0); ctx.lineTo(-7.2, -19.6); ctx.lineTo(-3.4, -16.0); ctx.lineTo(0.6, -19.6);
  ctx.lineTo(4.6, -16.2); ctx.lineTo(7.2, -20.0); ctx.lineTo(11.2, -18.0); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,6,8,0.32)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-5.6, -23); ctx.lineTo(-5.8, -17.4); ctx.moveTo(4.0, -23); ctx.lineTo(4.2, -17.2); ctx.stroke();

  // Steel cuirass with gorget, center ridge, lames and a diagonal strap.
  const tg = ctx.createLinearGradient(-12, -44, 12, -26);
  tg.addColorStop(0, '#b3c0d9'); tg.addColorStop(0.32, '#8795b0'); tg.addColorStop(0.68, '#5a6782'); tg.addColorStop(1, '#3a4359');
  ctx.fillStyle = tg; ctx.strokeStyle = '#121724'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -42); ctx.quadraticCurveTo(0.5, -46.5, 12.2, -41.8);
  ctx.lineTo(11.2, -32); ctx.quadraticCurveTo(10.2, -27, 9.2, -25.8);
  ctx.quadraticCurveTo(0, -23.6, -9.2, -25.8);
  ctx.quadraticCurveTo(-10.2, -28, -10.5, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2d3548'; ctx.strokeStyle = '#121724'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.ellipse(1, -44.4, 7.2, 3.0, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(15,20,32,0.6)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(1.2, -42.5); ctx.lineTo(0.8, -27.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,240,255,0.45)'; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(2.4, -42); ctx.lineTo(2.0, -29); ctx.stroke();
  ctx.strokeStyle = 'rgba(18,23,36,0.55)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-9.6, -35.8); ctx.quadraticCurveTo(0.5, -33.5, 10.4, -35.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9.2, -30.8); ctx.quadraticCurveTo(0.5, -29.2, 9.4, -30.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-7.4, -41.2); ctx.quadraticCurveTo(-3.5, -43.2, 0.5, -43.4); ctx.stroke();
  dot(ctx, -9.2, -40.4, 0.95, '#f0c05a'); dot(ctx, -9.4, -38.2, 0.8, '#c8903a'); dot(ctx, 10.6, -39.8, 0.95, '#f0c05a');
  limb(ctx, -8.2, -42.4, 7.4, -27.4, 4.6, '#1b120c');
  limb(ctx, -8.2, -42.4, 7.4, -27.4, 3.0, '#5a3c25');
  ctx.strokeStyle = 'rgba(214,168,96,0.45)'; ctx.lineWidth = 0.8; ctx.setLineDash([2.4, 2.0]);
  ctx.beginPath(); ctx.moveTo(-7.2, -41.6); ctx.lineTo(6.6, -28.2); ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); ctx.translate(-0.2, -34.6); ctx.rotate(0.73);
  ctx.fillStyle = '#e9b54d'; ctx.strokeStyle = '#4a2f10'; ctx.lineWidth = 1;
  rrect(ctx, -3.2, -2.6, 6.4, 5.2, 1.4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7d2627'; rrect(ctx, -1.6, -1.3, 3.2, 2.6, 0.8); ctx.fill();
  ctx.restore();

  // Belt, gold buckle and leather hip pouch.
  ctx.fillStyle = '#2a1c12'; ctx.strokeStyle = '#0e0906'; ctx.lineWidth = 1.1;
  rrect(ctx, -10.4, -28.4, 20.4, 4.6, 1.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e9b54d'; ctx.strokeStyle = '#4a2f10'; ctx.lineWidth = 1;
  rrect(ctx, -1.4, -29.2, 6.4, 6.0, 1.6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7d2627'; ctx.beginPath(); ctx.arc(1.8, -26.2, 1.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a3b24'; ctx.strokeStyle = '#1b110a'; ctx.lineWidth = 1.1;
  rrect(ctx, 7.6, -26.6, 5.6, 6.4, 2.0); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6e4a2e'; rrect(ctx, 7.4, -27.0, 6.0, 2.8, 1.2); ctx.fill(); ctx.stroke();
  dot(ctx, 10.4, -24.4, 0.9, '#e9b54d');

  // Shield arm: sleeve, elbow cop, steel forearm and leather bracer.
  const shS = [-10.6, -41.0], shE = [-19.8, -35.0], shH = [-13.4, -23.6];
  limb(ctx, shS[0], shS[1], shE[0], shE[1], 8.0, '#0f141f');
  limb(ctx, shS[0], shS[1], shE[0], shE[1], 5.4, '#3e4c6b');
  limb(ctx, shS[0] - 0.7, shS[1] + 0.4, shE[0] + 0.8, shE[1] - 0.5, 1.8, 'rgba(130,152,194,0.55)');
  ctx.fillStyle = '#6d7a95'; ctx.strokeStyle = '#111621'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(shE[0], shE[1], 3.0, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, shE[0] - 0.3, shE[1] - 0.3, 0.9, '#e3ad48');
  limb(ctx, shE[0], shE[1], shH[0], shH[1], 7.4, '#0f141f');
  limb(ctx, shE[0], shE[1], shH[0], shH[1], 5.0, '#62708c');
  limb(ctx, lerp(shE[0], shH[0], 0.38), lerp(shE[1], shH[1], 0.38), lerp(shE[0], shH[0], 0.88), lerp(shE[1], shH[1], 0.88), 5.2, '#5b3b22');
  limb(ctx, lerp(shE[0], shH[0], 0.7), lerp(shE[1], shH[1], 0.7), lerp(shE[0], shH[0], 0.8), lerp(shE[1], shH[1], 0.8), 5.6, '#e3ad48');

  // Kite shield with gold rim, rivets, crimson field and chevron.
  ctx.save();
  ctx.translate(-21.0, -22.8); ctx.rotate(-0.16);
  const shieldPath = (s) => {
    ctx.beginPath();
    ctx.moveTo(0, -11 * s); ctx.quadraticCurveTo(8.6 * s, -8.4 * s, 8.6 * s, -1 * s);
    ctx.quadraticCurveTo(8.4 * s, 6.2 * s, 0, 12 * s); ctx.quadraticCurveTo(-8.4 * s, 6.2 * s, -8.6 * s, -1 * s);
    ctx.quadraticCurveTo(-8.6 * s, -8.4 * s, 0, -11 * s); ctx.closePath();
  };
  shieldPath(1.06); ctx.fillStyle = '#1a1108'; ctx.fill();
  shieldPath(1.0); ctx.fillStyle = '#e0aa47'; ctx.fill();
  const sg = ctx.createLinearGradient(-9, -11, 9, 11);
  sg.addColorStop(0, '#687896'); sg.addColorStop(0.48, '#3d4962'); sg.addColorStop(1, '#1f2638');
  shieldPath(0.88); ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = 'rgba(8,12,20,0.7)'; ctx.lineWidth = 1; ctx.stroke();
  for (const [rx, ry] of [[0, -9.6], [-6.5, -5.6], [6.5, -5.6], [-6.1, 2.2], [6.1, 2.2], [0, 9.2]]) dot(ctx, rx, ry, 0.85, '#7a5014');
  ctx.fillStyle = 'rgba(150,44,44,0.9)';
  ctx.beginPath(); ctx.moveTo(0, -7.4); ctx.lineTo(2.6, -1.6); ctx.lineTo(0, 6.2); ctx.lineTo(-2.6, -1.6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f0c05a'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-4.6, -2.8); ctx.lineTo(0, 2.4); ctx.lineTo(4.6, -2.8); ctx.stroke();
  ctx.fillStyle = '#f0c05a'; ctx.strokeStyle = '#4a2f10'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(0, -0.6, 2.3, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, -0.6, -1.2, 0.75, '#fff0bd');
  ctx.save(); shieldPath(0.86); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(-3, -11); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();

  // Gauntlet gripping the shield's inner rim.
  const hg2 = ctx.createRadialGradient(shH[0] - 0.9, shH[1] - 1.2, 0.5, shH[0], shH[1], 4.2);
  hg2.addColorStop(0, '#b9c6dd'); hg2.addColorStop(0.6, '#6e7c98'); hg2.addColorStop(1, '#3a445c');
  ctx.fillStyle = hg2; ctx.strokeStyle = '#10151f'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.ellipse(shH[0], shH[1], 3.7, 3.3, 0.28, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,27,42,0.8)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(shH[0] - 2.3, shH[1] - 1.3); ctx.quadraticCurveTo(shH[0] - 0.2, shH[1] - 0.2, shH[0] - 0.6, shH[1] + 2.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shH[0] - 0.2, shH[1] - 2.4); ctx.quadraticCurveTo(shH[0] + 1.8, shH[1] - 1.8, shH[0] + 2.4, shH[1] + 0.4); ctx.stroke();
  dot(ctx, shH[0] - 0.8, shH[1] - 1.9, 0.85, '#e3ad48');

  // Layered steel pauldrons with gold rims and rivets.
  for (const sx of [-1, 1]) {
    const px = sx * 11.4, py = -42.4;
    const lg = ctx.createLinearGradient(px - 5, py, px + 5, py + 6);
    lg.addColorStop(0, '#6f7d99'); lg.addColorStop(1, '#2e374b');
    ctx.fillStyle = lg; ctx.strokeStyle = '#111621'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(px + sx * 1.2, py + 3.4, 7.0, 4.0, sx * 0.25, 0, TAU); ctx.fill(); ctx.stroke();
    const pg = ctx.createRadialGradient(px - 2.2, py - 2.6, 0.8, px, py, 8.4);
    pg.addColorStop(0, '#d3deee'); pg.addColorStop(0.45, '#8b99b5'); pg.addColorStop(1, '#46526d');
    ctx.fillStyle = pg; ctx.strokeStyle = '#111621'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(px, py, 7.6, 5.7, sx * 0.22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e9b54d'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(px, py, 6.1, 4.4, sx * 0.22, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(px - sx * 0.8, py - 0.6, 5.2, 3.6, sx * 0.22, Math.PI * 0.95, Math.PI * 1.6); ctx.stroke();
    dot(ctx, px + sx * 4.2, py - 2.8, 1.0, '#f0c05a'); dot(ctx, px - sx * 3.2, py - 3.5, 0.85, '#c8903a');
  }

  // Head: neck and a sculpted face with brows, eyes, nose, mouth and shading.
  const headNod = moving ? Math.sin(phase * 2) * 0.35 : Math.sin(time * 1.7) * 0.3;
  const hx = 1.4, hy = -51.0 + headNod;
  ctx.fillStyle = '#b98660'; ctx.strokeStyle = '#3e2919'; ctx.lineWidth = 1;
  rrect(ctx, hx - 2.8, hy + 4.6, 6.2, 5.0, 1.6); ctx.fill(); ctx.stroke();
  const fg = ctx.createLinearGradient(hx - 6, hy - 6, hx + 7, hy + 8);
  fg.addColorStop(0, '#f0c59c'); fg.addColorStop(0.55, '#dca87e'); fg.addColorStop(1, '#b07c55');
  ctx.fillStyle = fg; ctx.strokeStyle = '#4a2d1b'; ctx.lineWidth = 1.25; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 6.2, hy - 2.0);
  ctx.quadraticCurveTo(hx - 6.0, hy - 7.6, hx + 0.6, hy - 7.8);
  ctx.quadraticCurveTo(hx + 6.8, hy - 7.2, hx + 6.9, hy - 1.4);
  ctx.quadraticCurveTo(hx + 6.6, hy + 4.6, hx + 2.0, hy + 6.6);
  ctx.quadraticCurveTo(hx - 2.6, hy + 6.9, hx - 4.8, hy + 3.4);
  ctx.quadraticCurveTo(hx - 6.2, hy + 1.2, hx - 6.2, hy - 2.0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(122,74,44,0.42)';
  ctx.beginPath(); ctx.moveTo(hx - 6.0, hy - 1.5); ctx.quadraticCurveTo(hx - 5.4, hy + 3.2, hx - 2.2, hy + 6.0);
  ctx.quadraticCurveTo(hx - 3.8, hy + 1.6, hx - 3.6, hy - 2.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,226,196,0.5)';
  ctx.beginPath(); ctx.ellipse(hx + 3.4, hy + 1.2, 2.4, 1.8, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(90,58,38,0.22)';
  ctx.beginPath(); ctx.moveTo(hx - 0.6, hy + 3.6); ctx.quadraticCurveTo(hx + 2.4, hy + 6.6, hx + 4.4, hy + 3.8);
  ctx.quadraticCurveTo(hx + 1.6, hy + 4.8, hx - 0.6, hy + 3.6); ctx.fill();
  // Determined brows angled toward the bridge of the nose.
  ctx.strokeStyle = '#4b2d1b'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx - 0.4, hy - 4.5); ctx.lineTo(hx + 2.0, hy - 3.8);
  ctx.moveTo(hx + 3.8, hy - 3.8); ctx.lineTo(hx + 6.2, hy - 4.4); ctx.stroke();
  for (const [ex, ey] of [[hx + 1.0, hy - 2.3], [hx + 4.9, hy - 2.2]]) {
    ctx.fillStyle = '#3e2718'; ctx.beginPath(); ctx.ellipse(ex, ey, 1.75, 1.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f3ead8'; ctx.beginPath(); ctx.ellipse(ex, ey, 1.35, 0.95, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9963e'; ctx.beginPath(); ctx.ellipse(ex + 0.35, ey, 0.85, 0.85, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#18222c'; ctx.beginPath(); ctx.arc(ex + 0.45, ey, 0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex + 0.15, ey - 0.35, 0.26, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(60,36,22,0.55)'; ctx.beginPath(); ctx.ellipse(ex, ey - 1.3, 1.7, 0.5, 0, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(122,74,44,0.8)'; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(hx + 3.0, hy - 1.6); ctx.lineTo(hx + 4.3, hy + 1.3); ctx.lineTo(hx + 2.3, hy + 1.9); ctx.stroke();
  dot(ctx, hx + 3.4, hy + 0.8, 0.7, 'rgba(255,225,196,0.6)');
  ctx.strokeStyle = '#6c3d2a'; ctx.lineWidth = 1.15;
  ctx.beginPath(); ctx.moveTo(hx + 1.4, hy + 3.5); ctx.quadraticCurveTo(hx + 3.1, hy + 3.95, hx + 4.9, hy + 3.3); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,70,45,0.5)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(hx + 2.0, hy + 4.4); ctx.quadraticCurveTo(hx + 3.2, hy + 4.7, hx + 4.3, hy + 4.3); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,92,62,0.7)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(hx - 2.6, hy - 0.6); ctx.lineTo(hx - 1.5, hy + 2.2); ctx.stroke();

  // Blue leather hood with pointed crown, folds, gold trim and brooch.
  const hg = ctx.createLinearGradient(hx - 10, hy - 12, hx + 7, hy + 4);
  hg.addColorStop(0, '#4e6288'); hg.addColorStop(0.45, '#354669'); hg.addColorStop(1, '#1c263b');
  ctx.fillStyle = hg; ctx.strokeStyle = '#0f1420'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 8.8, hy + 4.6);
  ctx.quadraticCurveTo(hx - 12.5, hy - 5.0, hx - 7.2, hy - 11.6);
  ctx.quadraticCurveTo(hx - 4.2, hy - 15.4, hx - 0.6, hy - 13.2);
  ctx.quadraticCurveTo(hx + 3.6, hy - 13.0, hx + 7.0, hy - 9.2);
  ctx.quadraticCurveTo(hx + 9.8, hy - 5.6, hx + 8.7, hy - 1.8);
  ctx.quadraticCurveTo(hx + 7.4, hy - 3.8, hx + 4.6, hy - 5.4);
  ctx.quadraticCurveTo(hx + 0.4, hy - 7.0, hx - 3.6, hy - 5.2);
  ctx.quadraticCurveTo(hx - 6.6, hy - 3.6, hx - 6.9, hy + 0.2);
  ctx.quadraticCurveTo(hx - 6.8, hy + 2.6, hx - 8.8, hy + 4.6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(hx - 8.2, hy - 5.6); ctx.quadraticCurveTo(hx - 6.4, hy - 10.2, hx - 2.6, hy - 11.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx - 7.0, hy - 1.2); ctx.quadraticCurveTo(hx - 8.0, hy - 6.0, hx - 5.6, hy - 8.8); ctx.stroke();
  ctx.strokeStyle = 'rgba(10,14,24,0.5)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(hx - 5.4, hy - 9.0); ctx.quadraticCurveTo(hx - 5.6, hy - 3.4, hx - 7.2, hy + 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(8,10,17,0.42)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(hx + 4.4, hy - 5.9); ctx.quadraticCurveTo(hx + 0.4, hy - 7.5, hx - 3.8, hy - 5.6);
  ctx.quadraticCurveTo(hx - 6.9, hy - 4.0, hx - 7.2, hy + 0.0); ctx.stroke();
  ctx.strokeStyle = 'rgba(233,181,77,0.9)'; ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.moveTo(hx + 8.6, hy - 2.2); ctx.quadraticCurveTo(hx + 7.2, hy - 4.2, hx + 4.5, hy - 5.7); ctx.stroke();
  dot(ctx, hx - 8.0, hy + 3.5, 1.7, '#e9b54d'); dot(ctx, hx - 8.2, hy + 3.1, 0.7, '#fff0bd');

  // Crimson scarf around the neck with fluttering tails.
  const scarfWave = Math.sin(time * 4.8 + 0.8) * 1.8 + (moving ? 2.2 : 0);
  const stg = ctx.createLinearGradient(-14, -46, -4, -38);
  stg.addColorStop(0, '#8f2b2f'); stg.addColorStop(1, '#5c171e');
  ctx.fillStyle = stg; ctx.strokeStyle = 'rgba(20,7,9,0.8)'; ctx.lineWidth = 1.15; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-6.5, -46.0);
  ctx.quadraticCurveTo(-11.5 - scarfWave * 0.5, -44.2, -14.6 - scarfWave, -39.2);
  ctx.lineTo(-11.8 - scarfWave * 0.8, -39.6);
  ctx.lineTo(-10.8 - scarfWave * 0.6, -37.2);
  ctx.quadraticCurveTo(-8.0, -41.6, -4.6, -43.6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a2228';
  ctx.beginPath();
  ctx.moveTo(-5.6, -44.4); ctx.quadraticCurveTo(-9.4 - scarfWave * 0.35, -42.4, -11.2 - scarfWave * 0.6, -38.4);
  ctx.lineTo(-8.4 - scarfWave * 0.4, -39.2); ctx.quadraticCurveTo(-6.4, -41.8, -3.8, -43.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  const scg = ctx.createLinearGradient(-7, -46, 8, -41);
  scg.addColorStop(0, '#c2423b'); scg.addColorStop(0.55, '#9a2c2f'); scg.addColorStop(1, '#6b1c22');
  ctx.fillStyle = scg; ctx.strokeStyle = 'rgba(24,8,10,0.85)'; ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-7.6, -45.2); ctx.quadraticCurveTo(-0.5, -48.0, 8.2, -45.1);
  ctx.quadraticCurveTo(9.4, -43.4, 7.8, -41.6); ctx.quadraticCurveTo(0.2, -44.0, -7.2, -41.8);
  ctx.quadraticCurveTo(-8.8, -43.4, -7.6, -45.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,170,150,0.28)'; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.moveTo(-5.8, -44.8); ctx.quadraticCurveTo(0, -46.4, 6.0, -44.8); ctx.stroke();

  ctx.restore();

  // Sword arm in screen space so the hand follows the mouse aim.
  let swordAngle;
  if (swinging) {
    const p = easeOut(clamp(1 - hero.swingT / hero.swingDur, 0, 1));
    const start = aimAngle + (hero.swingSign || 1) * (hero.swingArc || 2.05) * 0.5;
    const end = aimAngle - (hero.swingSign || 1) * (hero.swingArc || 2.05) * 0.5;
    swordAngle = lerp(start, end, p);
  } else {
    swordAngle = aimAngle - face * 0.55;
  }
  const handX = face * 11.4 + Math.cos(aimAngle) * (swinging ? 9.0 : 4.8);
  const handY = -27.6 + bobOff + Math.sin(aimAngle) * (swinging ? 5.2 : 2.6);
  const shX = face * 10.4, shY = -41.6 + bobOff;
  let ux = handX - shX, uy = handY - shY;
  const armLen = Math.hypot(ux, uy) || 1; ux /= armLen; uy /= armLen;
  let px = -uy, py = ux;
  if (py < 0) { px = -px; py = -py; }
  const bend = clamp(armLen * 0.26, 1.6, 4.2);
  const elX = (shX + handX) / 2 + px * bend + face * 0.9;
  const elY = (shY + handY) / 2 + py * bend;

  // Upper arm (mail sleeve), elbow cop, steel forearm and leather bracer.
  limb(ctx, shX, shY, elX, elY, 9.0, '#0f141f');
  limb(ctx, elX, elY, handX, handY, 8.0, '#0f141f');
  limb(ctx, shX, shY, elX, elY, 6.2, '#40506f');
  limb(ctx, shX + face * 0.8, shY + 0.5, lerp(shX, elX, 0.85) + face * 0.8, lerp(shY, elY, 0.85) + 0.3, 2.0, 'rgba(136,158,200,0.55)');
  ctx.fillStyle = '#6f7d99'; ctx.strokeStyle = '#10151f'; ctx.lineWidth = 1.15;
  ctx.beginPath(); ctx.arc(elX, elY, 3.45, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, elX - face * 0.4, elY - 0.5, 1.0, '#e3ad48');
  limb(ctx, elX, elY, handX, handY, 5.6, '#6a7894');
  limb(ctx, lerp(elX, handX, 0.12) - face * 0.6, lerp(elY, handY, 0.12), lerp(elX, handX, 0.5) - face * 0.6, lerp(elY, handY, 0.5), 1.5, 'rgba(210,224,246,0.5)');
  limb(ctx, lerp(elX, handX, 0.42), lerp(elY, handY, 0.42), lerp(elX, handX, 0.88), lerp(elY, handY, 0.88), 5.8, '#5d3d24');
  limb(ctx, lerp(elX, handX, 0.78), lerp(elY, handY, 0.78), lerp(elX, handX, 0.88), lerp(elY, handY, 0.88), 5.4, '#e3ad48');

  // Sword and gauntlet fist wrapped around the hilt.
  ctx.save();
  ctx.translate(handX, handY);
  if (hero.hurtFlash > 0) { ctx.shadowColor = 'rgba(255,90,70,0.9)'; ctx.shadowBlur = 12; }
  drawSword(ctx, swordAngle);
  ctx.restore();
  const fist = ctx.createRadialGradient(handX - 1.2 * face, handY - 1.3, 0.5, handX, handY, 4.4);
  fist.addColorStop(0, '#c5d1e5'); fist.addColorStop(0.55, '#7b89a5'); fist.addColorStop(1, '#3d4860');
  ctx.fillStyle = fist; ctx.strokeStyle = '#0e141f'; ctx.lineWidth = 1.35;
  ctx.beginPath(); ctx.arc(handX, handY, 3.85, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(16,22,34,0.75)'; ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(handX - face * 2.2, handY - 1.4); ctx.lineTo(handX + face * 0.9, handY - 1.7);
  ctx.moveTo(handX - face * 2.4, handY + 0.2); ctx.lineTo(handX + face * 1.2, handY + 0.1);
  ctx.moveTo(handX - face * 2.0, handY + 1.7); ctx.lineTo(handX + face * 0.8, handY + 1.9); ctx.stroke();
  dot(ctx, handX - face * 1.0, handY - 1.6, 0.95, '#e9b54d');

  // Damage-taken flash.
  if (hero.hurtFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= Math.min(1, hero.hurtFlash * 4);
    ctx.fillStyle = 'rgba(255,120,100,0.55)';
    ctx.beginPath(); ctx.ellipse(face * 2, -29, 16, 26, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// Silhouette for dash afterimages, matching the knight's cape, shield and sword.
export function drawHeroGhost(ctx, gx, gy, alpha, face) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(gx, gy);
  ctx.scale((face >= 0 ? 1 : -1) * 0.88, 0.88);
  ctx.fillStyle = '#7fd2ff';
  ctx.strokeStyle = '#7fd2ff';
  // Cape streaming behind.
  ctx.beginPath();
  ctx.moveTo(-5, -45);
  ctx.quadraticCurveTo(-17, -36, -23, -11);
  ctx.lineTo(-18, -5);
  ctx.lineTo(-13, -12);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-2, -41);
  ctx.closePath(); ctx.fill();
  // Legs and boots.
  ctx.beginPath();
  ctx.ellipse(-6.5, -13, 4.0, 11.5, 0.06, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4.4, -12, 4.2, 11.0, -0.05, 0, TAU); ctx.fill();
  ctx.beginPath(); rrect(ctx, -10.6, -5.5, 9.0, 5.5, 2.2); ctx.fill();
  ctx.beginPath(); rrect(ctx, 0.4, -5.5, 10.0, 5.5, 2.2); ctx.fill();
  // Torso and broad shoulders.
  ctx.beginPath();
  ctx.moveTo(-11, -42); ctx.quadraticCurveTo(0.5, -46, 12, -42);
  ctx.lineTo(10, -25); ctx.quadraticCurveTo(0, -22, -10, -25); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-11.2, -41.4, 7.6, 5.7, -0.22, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(11.4, -41.4, 7.6, 5.7, 0.22, 0, TAU); ctx.fill();
  // Hood and head.
  ctx.beginPath(); ctx.ellipse(0.8, -52.5, 9.4, 11.5, -0.08, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-7, -55); ctx.quadraticCurveTo(-6, -62, -0.6, -65); ctx.quadraticCurveTo(5, -63, 7, -57); ctx.closePath(); ctx.fill();
  // Shield arm and kite shield.
  ctx.lineWidth = 5.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10.6, -41); ctx.lineTo(-19.8, -35); ctx.lineTo(-13.4, -23.6); ctx.stroke();
  ctx.save(); ctx.translate(-21, -22.8); ctx.rotate(-0.16);
  ctx.beginPath();
  ctx.moveTo(0, -12.2); ctx.quadraticCurveTo(9.6, -9.2, 9.6, -1); ctx.quadraticCurveTo(9.4, 6.8, 0, 13.4);
  ctx.quadraticCurveTo(-9.4, 6.8, -9.6, -1); ctx.quadraticCurveTo(-9.6, -9.2, 0, -12.2); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Sword arm and blade following the aim direction.
  ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(10.4, -41.6); ctx.lineTo(15.0, -34.0); ctx.lineTo(16.4, -27.4); ctx.stroke();
  ctx.lineWidth = 4.8; ctx.beginPath(); ctx.moveTo(16.4, -27.4); ctx.lineTo(44.0, -28.2); ctx.stroke();
  ctx.restore();
}
