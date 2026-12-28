// Procedural sprites for goblins, orcs, skeletons, Chaos Warriors and the final boss.
import { TAU, clamp, lerp } from './utils.js';
import { shadow, rrect, glow, dot } from './draw-common.js';

const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function attackAnim(e) {
  // Returns {raise, rec, ang} to animate weapons according to the attack phase.
  let raise = 0, rec = 1;
  if (e.state === 'attack' && e.windupT > 0) raise = easeOut(1 - e.windupT / Math.max(0.01, e.windupTotal));
  if (e.state === 'recover') rec = clamp(e.recoverT / Math.max(0.05, e.recover), 0, 1);
  return { raise, rec };
}

// ------------------------------------------------------------
// GOBLIN
// ------------------------------------------------------------
function drawGoblin(ctx, e, time) {
  const face = e.facing >= 0 ? 1 : -1;
  const moving = e.moving;
  const hop = moving ? Math.abs(Math.sin(e.walkPhase)) * 2 : Math.sin(e.animT * 2.4) * 0.6;
  const { raise, rec } = attackAnim(e);
  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, -hop * 0.4);
  const shake = e.state === 'attack' && e.windupT > 0 ? Math.sin(time * 70) * 1 : 0;
  ctx.translate(shake, 0);

  // Legs.
  const sw = moving ? Math.sin(e.walkPhase) * 3.2 : 0;
  ctx.strokeStyle = '#4d7e3a'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4 + sw, -1.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -8); ctx.lineTo(4 - sw, -1.5); ctx.stroke();
  ctx.strokeStyle = '#38261a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-4 + sw, -1.5); ctx.lineTo(-1 + sw, -1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 - sw, -1.5); ctx.lineTo(7 - sw, -1); ctx.stroke();

  // Hunched body.
  const bg = ctx.createLinearGradient(-9, -22, 9, -8);
  bg.addColorStop(0, '#88ba5d'); bg.addColorStop(0.6, '#5f9945'); bg.addColorStop(1, '#3f7033');
  ctx.fillStyle = bg; ctx.strokeStyle = '#1c2c16'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(0, -14, 9.5, 10, 0.1, 0, TAU); ctx.fill(); ctx.stroke();
  // Leather vest.
  ctx.fillStyle = '#4c3522'; ctx.beginPath(); ctx.ellipse(-1, -13.5, 6.8, 8.2, 0.1, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a15d'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(4, -8); ctx.stroke();
  // Loincloth.
  ctx.fillStyle = '#6b4a2e'; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(6, -4); ctx.lineTo(0, -6); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();

  // Back arm.
  ctx.strokeStyle = '#5a9241'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(-7, -18); ctx.lineTo(-12, -11); ctx.stroke();

  // Big head.
  const hy = -26.5 + Math.sin(time * 2.4 + e.animT) * 0.4;
  // Huge ears.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#6fa64c'; ctx.strokeStyle = '#1c2c16'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(s * 5.5, hy - 2); ctx.lineTo(s * 17, hy - 8 - s * 1.5); ctx.lineTo(s * 9, hy + 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(190,92,82,0.55)'; ctx.beginPath(); ctx.moveTo(s * 7.5, hy - 1.5); ctx.lineTo(s * 13.5, hy - 5); ctx.lineTo(s * 9.2, hy + 1); ctx.closePath(); ctx.fill();
  }
  const hg = ctx.createRadialGradient(-2, hy - 4, 1, 0, hy, 10);
  hg.addColorStop(0, '#9ccb6c'); hg.addColorStop(0.7, '#74ab50'); hg.addColorStop(1, '#4e8138');
  ctx.fillStyle = hg; ctx.strokeStyle = '#1c2c16'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.ellipse(1, hy, 9.4, 8.2, 0.08, 0, TAU); ctx.fill(); ctx.stroke();
  // Brow and eyes.
  ctx.strokeStyle = '#2c451f'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, hy - 2.6); ctx.lineTo(5, hy - 1); ctx.lineTo(9.5, hy - 2.4); ctx.stroke();
  const eyeGlow = e.state === 'attack' ? '#ff8c4a' : '#ffd85a';
  dot(ctx, 3.6, hy - 0.3, 1.7, eyeGlow); dot(ctx, 7.8, hy - 0.8, 1.5, eyeGlow);
  dot(ctx, 4, hy - 0.4, 0.7, '#3a1608'); dot(ctx, 8.1, hy - 0.9, 0.6, '#3a1608');
  // Nose and mouth with tusks.
  ctx.fillStyle = '#5a9340'; ctx.beginPath(); ctx.moveTo(6, hy + 1.5); ctx.lineTo(11, hy + 3.2); ctx.lineTo(6, hy + 4.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#26381c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, hy + 5.5); ctx.quadraticCurveTo(6, hy + 7, 9.5, hy + 5); ctx.stroke();
  ctx.fillStyle = '#f1e8d0'; ctx.beginPath(); ctx.moveTo(3, hy + 5.5); ctx.lineTo(4, hy + 8); ctx.lineTo(5.4, hy + 6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(7.5, hy + 6); ctx.lineTo(8.5, hy + 8.2); ctx.lineTo(9.6, hy + 5.4); ctx.closePath(); ctx.fill();

  // Right arm and dagger.
  const angleRest = -0.55, angleWind = -1.75, angleStrike = 0.85;
  let daggerAng = angleRest;
  if (e.state === 'attack' && e.windupT > 0) daggerAng = lerp(angleRest, angleWind, raise);
  else if (e.state === 'recover') daggerAng = lerp(angleStrike, angleRest, 1 - rec);
  const handX = 8 + (e.state === 'attack' && e.windupT > 0 ? raise * 2 : 0), handY = -17 - (e.state === 'attack' && e.windupT > 0 ? raise * 3 : 0);
  ctx.strokeStyle = '#5f9945'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(6, -19); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.save();
  ctx.translate(handX, handY); ctx.rotate(daggerAng);
  ctx.fillStyle = '#3c2a1c'; rrect(ctx, -3, -1.8, 6, 3.6, 1.2); ctx.fill();
  const dg = ctx.createLinearGradient(2, -2, 16, 2);
  dg.addColorStop(0, '#eef1f6'); dg.addColorStop(1, '#8e98aa');
  ctx.fillStyle = dg; ctx.strokeStyle = '#1a1f29'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(3, -2.4); ctx.lineTo(15, -1.5); ctx.lineTo(18, 0); ctx.lineTo(15, 1.6); ctx.lineTo(3, 2.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#74ab50'; ctx.beginPath(); ctx.arc(handX, handY, 2.7, 0, TAU); ctx.fill();

  if (e.state === 'attack' && e.windupT > 0) {
    dot(ctx, 11, hy - 12, 1.2 + Math.sin(time * 30) * 0.5, 'rgba(255,120,80,0.9)');
  }
  ctx.restore();
}

// ------------------------------------------------------------
// ORC
// ------------------------------------------------------------
function drawMaul(ctx, handX, handY, angle, enraged = false) {
  ctx.save();
  ctx.translate(handX, handY); ctx.rotate(angle);
  // Handle.
  ctx.strokeStyle = '#4a3120'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(30, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.2)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-6, -1.2); ctx.lineTo(26, -1.2); ctx.stroke();
  // Bindings.
  ctx.strokeStyle = '#c9a45e'; ctx.lineWidth = 1.8;
  for (const x of [4, 12, 20]) { ctx.beginPath(); ctx.moveTo(x, -3); ctx.lineTo(x + 1.5, 3); ctx.stroke(); }
  // Hammer head.
  const g = ctx.createLinearGradient(26, -11, 40, 11);
  g.addColorStop(0, enraged ? '#7a5266' : '#727a8c'); g.addColorStop(0.5, '#454c5e'); g.addColorStop(1, '#232836');
  ctx.fillStyle = g; ctx.strokeStyle = '#0e1118'; ctx.lineWidth = 1.5;
  rrect(ctx, 25, -11, 17, 22, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rrect(ctx, 28, -9, 3, 18, 1); ctx.fill();
  ctx.fillStyle = '#d7a848'; rrect(ctx, 32, -11, 3, 22, 1); ctx.fill();
  ctx.strokeStyle = '#1b1e28'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(28, -4); ctx.lineTo(39, -4); ctx.moveTo(28, 5); ctx.lineTo(39, 5); ctx.stroke();
  ctx.restore();
}

function drawOrc(ctx, e, time) {
  const face = e.facing >= 0 ? 1 : -1;
  const moving = e.moving;
  const bob = moving ? Math.abs(Math.sin(e.walkPhase)) * 1.8 : Math.sin(e.animT * 1.6) * 0.7;
  const { raise, rec } = attackAnim(e);
  const enraged = !!e.enraged;
  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, bob * 0.25);
  const shake = e.state === 'attack' && e.windupT > 0 ? Math.sin(time * 58) * 1.3 : 0;
  ctx.translate(shake, 0);
  const sw = moving ? Math.sin(e.walkPhase) * 3.4 : 0;

  // Legs.
  ctx.fillStyle = '#434b2e';
  rrect(ctx, -11 + sw * 0.5, -15, 8.5, 13, 3); ctx.fill();
  rrect(ctx, 2 - sw * 0.5, -15, 8.5, 13, 3); ctx.fill();
  ctx.fillStyle = '#2c2419'; rrect(ctx, -12.5 + sw * 0.5, -4.5, 11, 5.2, 2); ctx.fill(); rrect(ctx, 0.8 - sw * 0.5, -4.5, 11, 5.2, 2); ctx.fill();

  // Loincloth and plates.
  ctx.fillStyle = '#4d3622'; ctx.beginPath(); ctx.moveTo(-13, -20); ctx.lineTo(13, -20); ctx.lineTo(11, -10); ctx.lineTo(0, -13); ctx.lineTo(-11, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b4894e'; rrect(ctx, -13, -20.5, 26, 4, 1.8); ctx.fill();
  ctx.fillStyle = '#d9b25e'; ctx.beginPath(); ctx.arc(0, -18.5, 2.7, 0, TAU); ctx.fill();

  // Huge torso.
  const tg = ctx.createLinearGradient(-16, -44, 16, -20);
  tg.addColorStop(0, '#93a05e'); tg.addColorStop(0.55, '#727e48'); tg.addColorStop(1, '#49522f');
  ctx.fillStyle = tg; ctx.strokeStyle = '#1e2414'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, -29, 15.5, 16.5, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Chest plate.
  const pg = ctx.createLinearGradient(-12, -42, 12, -24);
  pg.addColorStop(0, enraged ? '#785261' : '#5e667a'); pg.addColorStop(1, '#2c3140');
  ctx.fillStyle = pg; ctx.strokeStyle = '#12151e'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-12, -39); ctx.quadraticCurveTo(0, -44, 12, -39); ctx.lineTo(11, -26); ctx.quadraticCurveTo(0, -21, -11, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9b25e'; for (const [x, y] of [[-8, -37], [8, -37], [-7, -28], [7, -28]]) dot(ctx, x, y, 1.1, '#d9b25e');
  // Diagonal strap.
  ctx.strokeStyle = '#4b3220'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-12, -40); ctx.lineTo(11, -25); ctx.stroke();

  // Back arm.
  ctx.strokeStyle = '#59633a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-13, -38); ctx.lineTo(-19, -27); ctx.lineTo(-16, -20); ctx.stroke();
  // Spiked pauldrons.
  for (const s of [-1, 1]) {
    const ox = s * 15, oy = -41;
    const gg = ctx.createRadialGradient(ox - 2, oy - 3, 1, ox, oy, 10);
    gg.addColorStop(0, enraged ? '#8c6575' : '#737c92'); gg.addColorStop(1, '#323747');
    ctx.fillStyle = gg; ctx.strokeStyle = '#11141c'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(ox, oy, 9, 7, s * 0.35, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c7ccd8'; ctx.beginPath(); ctx.moveTo(ox + s * 2, oy - 5); ctx.lineTo(ox + s * 11, oy - 13); ctx.lineTo(ox + s * 7, oy - 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Head.
  const hy = -49.5 + bob * 0.15;
  const hg = ctx.createLinearGradient(-8, hy - 10, 9, hy + 9);
  hg.addColorStop(0, '#9aa767'); hg.addColorStop(0.55, '#76834b'); hg.addColorStop(1, '#4d5831');
  ctx.fillStyle = hg; ctx.strokeStyle = '#1e2414'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0.5, hy, 10.8, 10.2, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Jaw.
  ctx.fillStyle = '#667442'; ctx.beginPath(); ctx.ellipse(4, hy + 6.5, 8.5, 5.2, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Ears.
  ctx.fillStyle = '#76834b'; ctx.beginPath(); ctx.moveTo(-8, hy - 2); ctx.lineTo(-15, hy - 7); ctx.lineTo(-9, hy + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Brow, eyes and nose.
  ctx.strokeStyle = '#28301a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, hy - 3.2); ctx.lineTo(2, hy - 1.2); ctx.lineTo(9, hy - 3.5); ctx.stroke();
  const eg = e.state === 'attack' ? '#ff7d4d' : '#ffd35c';
  dot(ctx, 2.2, hy - 0.4, 1.8, eg); dot(ctx, 8.6, hy - 0.9, 1.7, eg);
  dot(ctx, 2.6, hy - 0.3, 0.7, '#341208'); dot(ctx, 8.9, hy - 0.9, 0.7, '#341208');
  ctx.fillStyle = '#5d6a3c'; ctx.beginPath(); ctx.moveTo(4, hy + 2); ctx.lineTo(8, hy + 4); ctx.lineTo(4, hy + 4.6); ctx.closePath(); ctx.fill();
  // Tusks.
  ctx.fillStyle = '#f2e8d2'; ctx.strokeStyle = '#6b6252'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(0.5, hy + 7.5); ctx.lineTo(1.5, hy + 13.5); ctx.lineTo(4.2, hy + 8.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7.5, hy + 8.2); ctx.lineTo(9.3, hy + 14); ctx.lineTo(10.8, hy + 7.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#2a331c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, hy + 7.8); ctx.lineTo(8.5, hy + 8.2); ctx.stroke();

  // Right arm and mace.
  const rest = -0.78, wind = -2.2, strike = 0.58;
  let ang = rest;
  if (e.state === 'attack' && e.windupT > 0) ang = lerp(rest, wind, raise);
  else if (e.state === 'recover') ang = lerp(strike, rest, 1 - rec);
  const hx = 17, hy2 = -31 - (e.state === 'attack' && e.windupT > 0 ? raise * 5 : 0);
  ctx.strokeStyle = '#76834b'; ctx.lineWidth = 8.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(12, -40); ctx.lineTo(hx, hy2); ctx.stroke();
  ctx.strokeStyle = '#4b5430'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(13, -37); ctx.lineTo(hx, hy2); ctx.stroke();
  drawMaul(ctx, hx, hy2, ang, enraged);
  ctx.fillStyle = '#8a9759'; ctx.beginPath(); ctx.arc(hx, hy2, 4.3, 0, TAU); ctx.fill();

  // Charged-strike glow.
  if (e.state === 'attack' && e.windupT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 31 * Math.cos(ang) + hx, 31 * Math.sin(ang) + hy2, 22, '255,110,70', 0.25 + raise * 0.3);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

// ------------------------------------------------------------
// SKELETON
// ------------------------------------------------------------
function drawSkeleton(ctx, e, time) {
  const face = e.facing >= 0 ? 1 : -1;
  const moving = e.moving;
  const bob = moving ? Math.abs(Math.sin(e.walkPhase)) * 1.6 : Math.sin(e.animT * 2) * 0.6;
  const { raise, rec } = attackAnim(e);
  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, bob * 0.2);
  const sw = moving ? Math.sin(e.walkPhase) * 3 : 0;

  // Tattered robe.
  const wave = Math.sin(time * 4 + e.animT) * 2 + (moving ? 2 : 0);
  const cg = ctx.createLinearGradient(-14, -36, 4, -4);
  cg.addColorStop(0, '#493a6e'); cg.addColorStop(0.6, '#30264c'); cg.addColorStop(1, '#1d1731');
  ctx.fillStyle = cg; ctx.strokeStyle = '#120d20'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-6, -36); ctx.quadraticCurveTo(-16, -28, -16 - wave, -6);
  ctx.lineTo(-12 - wave * 0.6, -9); ctx.lineTo(-8, -5); ctx.lineTo(-4, -9); ctx.lineTo(1, -6); ctx.lineTo(4, -12);
  ctx.quadraticCurveTo(2, -24, 4, -34); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Bone legs.
  ctx.strokeStyle = '#d9d3c2'; ctx.lineCap = 'round'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-4, -19); ctx.lineTo(-4 + sw, -10); ctx.lineTo(-5 + sw * 1.5, -1.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -19); ctx.lineTo(4 - sw, -10); ctx.lineTo(5 - sw * 1.5, -1.5); ctx.stroke();
  ctx.strokeStyle = '#8f8a7d'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(-4 + sw, -10, 1.8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(4 - sw, -10, 1.8, 0, TAU); ctx.stroke();

  // Pelvis and spine.
  ctx.fillStyle = '#d9d3c2'; rrect(ctx, -6, -22, 12, 5, 2.2); ctx.fill();
  ctx.strokeStyle = '#e3ddcb'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(0.5, -36); ctx.stroke();

  // Ribs.
  ctx.strokeStyle = '#e6e0ce'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const y = -35 + i * 3.6;
    ctx.beginPath(); ctx.moveTo(-7.8 + i * 0.3, y + 1); ctx.quadraticCurveTo(0, y - 2.2, 7.8 - i * 0.3, y + 1); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(80,75,64,0.6)'; ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) { const y = -35 + i * 3.6; ctx.beginPath(); ctx.moveTo(-7.6, y + 1.2); ctx.quadraticCurveTo(0, y - 1.8, 7.6, y + 1.2); ctx.stroke(); }

  // Back arm.
  ctx.strokeStyle = '#cfc9b8'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-7, -35); ctx.lineTo(-11, -27); ctx.lineTo(-8, -21); ctx.stroke();

  // Skull.
  const hy = -44.5 + bob * 0.15;
  const hg = ctx.createRadialGradient(-2, hy - 3, 1, 0, hy, 10);
  hg.addColorStop(0, '#fffaf0'); hg.addColorStop(0.65, '#e2dcc9'); hg.addColorStop(1, '#a8a18f');
  ctx.fillStyle = hg; ctx.strokeStyle = '#3d392f'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.ellipse(0.5, hy, 8.6, 8.2, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5, hy + 4); ctx.lineTo(-4, hy + 10); ctx.lineTo(5, hy + 10); ctx.lineTo(6, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Eye sockets.
  ctx.fillStyle = '#17131c';
  ctx.beginPath(); ctx.ellipse(3.2, hy - 0.6, 2.6, 3, 0.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, hy - 0.6, 2.1, 2.7, -0.1, 0, TAU); ctx.fill();
  const eyeC = e.state === 'attack' ? '#ff8cff' : '#7fe8ff';
  dot(ctx, 3.6, hy - 0.5, 1.55, eyeC); dot(ctx, 8.2, hy - 0.5, 1.35, eyeC);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 5.5, hy - 0.5, 11, '120,225,255', 0.25); ctx.globalCompositeOperation = 'source-over';
  // Nose and teeth.
  ctx.fillStyle = '#2a251e'; ctx.beginPath(); ctx.moveTo(5.5, hy + 2); ctx.lineTo(7, hy + 4.8); ctx.lineTo(4.2, hy + 4.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a4438'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-2.5, hy + 7.6); ctx.lineTo(4, hy + 7.6); ctx.stroke();
  for (let i = -2; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 1.5 + 0.7, hy + 5.2); ctx.lineTo(i * 1.5 + 0.7, hy + 9.8); ctx.stroke(); }

  // Bone staff.
  const rest = -0.55, wind = -1.5, strike = 0.12;
  let ang = rest;
  if (e.state === 'attack' && e.windupT > 0) ang = lerp(rest, wind, raise);
  else if (e.state === 'recover') ang = lerp(strike, rest, 1 - rec);
  const hx = 10, hy2 = -29 - (e.state === 'attack' && e.windupT > 0 ? raise * 3 : 0);
  ctx.strokeStyle = '#d5cfbd'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(7, -35); ctx.lineTo(10, -31); ctx.lineTo(hx, hy2); ctx.stroke();
  ctx.save();
  ctx.translate(hx, hy2); ctx.rotate(ang);
  ctx.strokeStyle = '#6f6553'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(30, 0); ctx.stroke();
  ctx.strokeStyle = '#cfc6ae'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(27, 0); ctx.stroke();
  // Small skull and orb.
  ctx.fillStyle = '#ded7c2'; ctx.strokeStyle = '#3d392f'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(28, -2, 3.6, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, 28, -2, 1.3, '#1c1820');
  const orbP = 0.65 + 0.35 * Math.sin(time * 6 + e.animT);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 35, 0, 11 + (e.state === 'attack' ? 5 : 0), '150,120,255', 0.5 * orbP);
  ctx.globalCompositeOperation = 'source-over';
  dot(ctx, 35, 0, 2.8, '#cdb8ff'); dot(ctx, 35, 0, 1.5, '#ffffff');
  ctx.restore();
  ctx.fillStyle = '#e2dcc9'; ctx.beginPath(); ctx.arc(hx, hy2, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------
// CHAOS WARRIOR
// ------------------------------------------------------------
function drawChaosAxe(ctx, handX, handY, angle, time, charging) {
  ctx.save();
  ctx.translate(handX, handY); ctx.rotate(angle);
  // Heavy haft and leather wraps.
  ctx.strokeStyle = '#2a211d'; ctx.lineWidth = 5.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(42, 0); ctx.stroke();
  ctx.strokeStyle = '#7a6248'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -1.4); ctx.lineTo(38, -1.4); ctx.stroke();
  ctx.strokeStyle = '#8f2f27'; ctx.lineWidth = 2.4;
  for (const x of [-11, -7, -3]) { ctx.beginPath(); ctx.moveTo(x, -2.8); ctx.lineTo(x + 1.6, 2.8); ctx.stroke(); }
  // Brass collar where the blade joins the haft.
  ctx.fillStyle = '#d9a73f'; ctx.strokeStyle = '#3a2608'; ctx.lineWidth = 1;
  rrect(ctx, 28, -5.2, 5.5, 10.4, 1.6); ctx.fill(); ctx.stroke();
  // Huge double-bladed war axe.
  const g = ctx.createLinearGradient(34, -24, 60, 24);
  g.addColorStop(0, '#b3bdd2'); g.addColorStop(0.42, '#68738c'); g.addColorStop(0.72, '#3b4255'); g.addColorStop(1, '#1b1f2b');
  for (const s of [-1, 1]) {
    ctx.fillStyle = g; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(34, s * 2.5); ctx.lineTo(37, s * 11);
    ctx.quadraticCurveTo(45, s * 23, 59, s * 17); ctx.quadraticCurveTo(54, s * 9, 57, s * 2.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Sharpened edge.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(40, s * 12); ctx.quadraticCurveTo(47, s * 21, 57, s * 17); ctx.stroke();
    // Brass inlay.
    ctx.strokeStyle = '#d9a73f'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(36, s * 7); ctx.quadraticCurveTo(42, s * 14, 48, s * 14); ctx.stroke();
  }
  // Glowing chaos rune on the hub.
  const pulse = 0.7 + 0.3 * Math.sin(time * 6);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 40, 0, (charging ? 22 : 15) * pulse, '255,90,45', charging ? 0.85 : 0.5);
  ctx.globalCompositeOperation = 'source-over';
  dot(ctx, 40, 0, 4.2, '#2b1410'); dot(ctx, 40, 0, 2.6, '#ff7a3c');
  ctx.strokeStyle = '#ffb35e'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + time * 0.8;
    ctx.beginPath(); ctx.moveTo(40 - Math.cos(a) * 5, -Math.sin(a) * 5); ctx.lineTo(40 + Math.cos(a) * 5, Math.sin(a) * 5); ctx.stroke();
  }
  ctx.restore();
}

function drawChaosWarrior(ctx, e, time) {
  const face = e.facing >= 0 ? 1 : -1;
  const moving = e.moving;
  const bob = moving ? Math.abs(Math.sin(e.walkPhase)) * 2 : Math.sin(e.animT * 1.5) * 0.8;
  const { raise, rec } = attackAnim(e);
  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, bob * 0.2);
  const charging = e.state === 'attack' && e.windupT > 0;
  const shake = charging ? Math.sin(time * 52) * 1.4 : 0;
  ctx.translate(shake, 0);
  const sw = moving ? Math.sin(e.walkPhase) * 4 : 0;

  // Weapon pose: raised high on windup, driven down on the strike.
  const rest = -0.7, wind = -2.15, strike = 0.72;
  let ang = rest;
  if (charging) ang = lerp(rest, wind, raise);
  else if (e.state === 'recover') ang = lerp(strike, rest, 1 - rec);
  const hx = 20, hy2 = -42 - (charging ? raise * 7 : 0);
  const bx = hx + Math.cos(ang) * 7, by = hy2 + Math.sin(ang) * 7;

  // Tattered crimson cape behind the armour.
  const wave = Math.sin(time * 3.6 + e.animT) * 2.5 + (moving ? 2.5 : 0);
  const cg = ctx.createLinearGradient(-24, -58, 2, -8);
  cg.addColorStop(0, '#8e2c2b'); cg.addColorStop(0.55, '#5f1d22'); cg.addColorStop(1, '#2e1014');
  ctx.fillStyle = cg; ctx.strokeStyle = '#180809'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-10, -56); ctx.quadraticCurveTo(-27, -44, -27 - wave, -10);
  ctx.lineTo(-21 - wave * 0.6, -16); ctx.lineTo(-16 - wave * 0.3, -8); ctx.lineTo(-10, -15); ctx.lineTo(-4, -9); ctx.lineTo(0, -14);
  ctx.quadraticCurveTo(-4, -36, 2, -52); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Back arm reaching across to grip the haft.
  ctx.strokeStyle = '#333a4b'; ctx.lineWidth = 8.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -48); ctx.lineTo(-2, -42); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.moveTo(-13, -48); ctx.lineTo(-2, -42.5); ctx.lineTo(bx, by); ctx.stroke();

  // Armoured legs: cuisses, knee cops and sabatons.
  ctx.fillStyle = '#2c3140';
  rrect(ctx, -14 + sw * 0.55, -22, 10.5, 19, 3.5); ctx.fill();
  rrect(ctx, 2.5 - sw * 0.55, -22, 10.5, 19, 3.5); ctx.fill();
  ctx.fillStyle = '#3e4559'; rrect(ctx, -14.5 + sw * 0.55, -18, 11.5, 6, 2); ctx.fill(); rrect(ctx, 2 - sw * 0.55, -18, 11.5, 6, 2); ctx.fill();
  ctx.fillStyle = '#59637a'; ctx.strokeStyle = '#11141c'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(-8.8 + sw * 0.55, -13.5, 5.2, 4.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(8.8 - sw * 0.55, -13.5, 5.2, 4.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, -8.8 + sw * 0.55, -13.5, 1.4, '#d9a73f'); dot(ctx, 8.8 - sw * 0.55, -13.5, 1.4, '#d9a73f');
  ctx.fillStyle = '#1a1d27'; ctx.strokeStyle = '#0b0d13'; ctx.lineWidth = 1.2;
  rrect(ctx, -15.5 + sw * 0.55, -6, 13, 6.2, 2.5); ctx.fill(); ctx.stroke();
  rrect(ctx, 1.5 - sw * 0.55, -6, 13, 6.2, 2.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4d566d'; rrect(ctx, -14.5 + sw * 0.55, -5.4, 11, 1.8, 1); ctx.fill(); rrect(ctx, 2.5 - sw * 0.55, -5.4, 11, 1.8, 1); ctx.fill();

  // Plate tassets with a crimson tabard between them.
  ctx.fillStyle = '#2f3444'; ctx.strokeStyle = '#0e1118'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-16, -30); ctx.lineTo(16, -30); ctx.lineTo(19, -17); ctx.lineTo(10, -21); ctx.lineTo(4, -15); ctx.lineTo(-3, -21); ctx.lineTo(-11, -15); ctx.lineTo(-19, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#d9a73f'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-10, -28); ctx.lineTo(-13, -20); ctx.moveTo(0, -29); ctx.lineTo(-1, -20); ctx.moveTo(10, -28); ctx.lineTo(13, -20); ctx.stroke();
  ctx.fillStyle = '#7d2627'; ctx.beginPath(); ctx.moveTo(-4, -28); ctx.lineTo(5, -28); ctx.lineTo(2, -12); ctx.lineTo(-1, -16); ctx.lineTo(-4, -11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a73f'; ctx.beginPath(); ctx.arc(0.5, -24, 1.5, 0, TAU); ctx.fill();

  // Waist belt and buckle.
  ctx.fillStyle = '#2b2018'; rrect(ctx, -17, -32, 34, 5.5, 2); ctx.fill();
  ctx.fillStyle = '#d9a73f'; rrect(ctx, -3.5, -32.5, 7, 6.5, 1.5); ctx.fill();
  ctx.fillStyle = '#5a1a1a'; ctx.beginPath(); ctx.arc(0, -29.2, 1.8, 0, TAU); ctx.fill();

  // Broad cuirass with abdominal lames and brass trim.
  const tg = ctx.createLinearGradient(-18, -56, 18, -30);
  tg.addColorStop(0, '#7c879f'); tg.addColorStop(0.35, '#535c72'); tg.addColorStop(0.75, '#353b4d'); tg.addColorStop(1, '#1f2331');
  ctx.fillStyle = tg; ctx.strokeStyle = '#0c0e15'; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(-17, -53); ctx.quadraticCurveTo(0, -59, 17, -53); ctx.lineTo(15, -34); ctx.quadraticCurveTo(0, -29, -15, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,238,255,0.25)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -55); ctx.lineTo(0, -33); ctx.stroke();
  ctx.strokeStyle = 'rgba(10,12,18,0.65)'; ctx.lineWidth = 1.2;
  for (const y of [-42, -37]) { ctx.beginPath(); ctx.moveTo(-14, y); ctx.quadraticCurveTo(0, y - 3, 14, y); ctx.stroke(); }
  ctx.strokeStyle = '#d9a73f'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-15, -52); ctx.quadraticCurveTo(0, -57.5, 15, -52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-13, -47); ctx.lineTo(-13, -35); ctx.moveTo(13, -47); ctx.lineTo(13, -35); ctx.stroke();

  // Glowing chaos star on the breastplate.
  const pulse = 0.7 + 0.3 * Math.sin(time * 5 + e.animT);
  ctx.save(); ctx.translate(0.5, -47.5); ctx.rotate(time * 0.5);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 12, '255,96,48', 0.45 * pulse); ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#ff9a4e'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 4.4, -Math.sin(a) * 4.4); ctx.lineTo(Math.cos(a) * 4.4, Math.sin(a) * 4.4); ctx.stroke(); }
  ctx.restore();
  dot(ctx, 0.5, -47.5, 1.6, '#ffd58a');

  // Asymmetric spiked pauldrons.
  for (const s of [-1, 1]) {
    const ox = s * 19, oy = -53;
    const gg = ctx.createRadialGradient(ox - s * 2, oy - 4, 2, ox, oy, 13);
    gg.addColorStop(0, '#8f9ab2'); gg.addColorStop(0.55, '#505a70'); gg.addColorStop(1, '#232838');
    ctx.fillStyle = gg; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(ox, oy, s > 0 ? 11.5 : 12.5, 9.2, s * 0.25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3c4357'; ctx.beginPath(); ctx.ellipse(ox + s * 1, oy + 4.5, 9, 4.2, s * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d9a73f'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(ox, oy, s > 0 ? 9.5 : 10.5, 7.2, s * 0.25, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    ctx.fillStyle = '#c3ccde'; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.1;
    const spikeLen = s > 0 ? 12 : 15;
    ctx.beginPath(); ctx.moveTo(ox + s * 3, oy - 6); ctx.lineTo(ox + s * (spikeLen + 1), oy - 13); ctx.lineTo(ox + s * 8, oy - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (s < 0) { ctx.beginPath(); ctx.moveTo(ox - 4, oy - 4); ctx.lineTo(ox - 8, oy - 15); ctx.lineTo(ox + 2, oy - 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    dot(ctx, ox - s * 6, oy + 2, 1.8, '#d9a73f');
  }

  // Gorget and mail under the helm.
  ctx.fillStyle = '#343a4b'; ctx.beginPath(); ctx.ellipse(0.5, -57, 10.5, 4.8, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#141823'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#1d212c'; ctx.beginPath(); ctx.ellipse(1, -58.5, 8.2, 3.2, 0, 0, TAU); ctx.fill();

  // Menacing chaotic helm: jagged horns, spiked crest and burning T-visor.
  const hy = -63 + bob * 0.15;
  const hornGrad = ctx.createLinearGradient(-20, hy - 14, 16, hy + 2);
  hornGrad.addColorStop(0, '#e3d9c4'); hornGrad.addColorStop(0.5, '#9b9586'); hornGrad.addColorStop(1, '#4d4a44');
  ctx.fillStyle = hornGrad; ctx.strokeStyle = '#1a1712'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-6, hy - 4); ctx.quadraticCurveTo(-16, hy - 8, -19, hy - 18); ctx.quadraticCurveTo(-12, hy - 14, -9, hy - 11);
  ctx.lineTo(-11, hy - 9); ctx.quadraticCurveTo(-7, hy - 6, -4, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7, hy - 4); ctx.quadraticCurveTo(17, hy - 7, 21, hy - 17); ctx.lineTo(17, hy - 11); ctx.lineTo(18.5, hy - 9);
  ctx.quadraticCurveTo(12, hy - 4, 7, hy + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  const hg = ctx.createLinearGradient(-11, hy - 11, 11, hy + 10);
  hg.addColorStop(0, '#98a5be'); hg.addColorStop(0.35, '#5d6880'); hg.addColorStop(0.75, '#353c50'); hg.addColorStop(1, '#1c2030');
  ctx.fillStyle = hg; ctx.strokeStyle = '#0a0c13'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-10, hy + 2); ctx.quadraticCurveTo(-11, hy - 11, 1, hy - 13); ctx.quadraticCurveTo(13, hy - 10, 11, hy + 3);
  ctx.lineTo(8, hy + 9); ctx.lineTo(-7, hy + 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Skull-like faceplate.
  const fg = ctx.createLinearGradient(-9, hy - 1, 9, hy + 10);
  fg.addColorStop(0, '#6d7890'); fg.addColorStop(0.6, '#444d62'); fg.addColorStop(1, '#262b3a');
  ctx.fillStyle = fg; ctx.strokeStyle = '#0a0c13'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-8, hy - 1); ctx.lineTo(8.5, hy - 2); ctx.lineTo(8, hy + 6); ctx.quadraticCurveTo(4, hy + 11, 0, hy + 11.5);
  ctx.quadraticCurveTo(-4, hy + 10, -7.5, hy + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Brass brow band and central crest spike.
  ctx.strokeStyle = '#d9a73f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-9, hy - 2); ctx.quadraticCurveTo(0, hy - 4.5, 9.5, hy - 2.6); ctx.stroke();
  ctx.fillStyle = '#c7d0e1'; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-2, hy - 11); ctx.lineTo(1, hy - 19); ctx.lineTo(4, hy - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Dark T-visor with ember glow.
  ctx.fillStyle = '#120c0b';
  ctx.beginPath(); ctx.moveTo(-7, hy + 1.5); ctx.lineTo(7.5, hy + 0.5); ctx.lineTo(7, hy + 3.4); ctx.lineTo(2, hy + 3.9);
  ctx.lineTo(2, hy + 8.6); ctx.lineTo(-1.5, hy + 8.6); ctx.lineTo(-1.5, hy + 4.2); ctx.lineTo(-7.5, hy + 4.0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = charging ? '#ff5a2a' : '#ff7a36';
  ctx.fillRect(-6.4, hy + 2.1, 4.4, 1.5); ctx.fillRect(3, hy + 1.5, 3.8, 1.5); ctx.fillRect(0.2, hy + 4.2, 1.4, 4);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 1, hy + 3, 14 + (charging ? 5 : 0), '255,92,42', 0.55); ctx.globalCompositeOperation = 'source-over';
  // Breathing grille slots and rivets.
  ctx.strokeStyle = '#141823'; ctx.lineWidth = 1;
  for (const x of [-5, -3, 4.5, 6.2]) { ctx.beginPath(); ctx.moveTo(x, hy + 7); ctx.lineTo(x + 0.5, hy + 9.5); ctx.stroke(); }
  dot(ctx, -7.6, hy - 0.2, 1.0, '#d9a73f'); dot(ctx, 8.4, hy - 0.6, 1.0, '#d9a73f');

  // Front arm, great war axe and both gauntlets on the haft.
  ctx.strokeStyle = '#3a4154'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(15, -50); ctx.lineTo(hx + 1, hy2 - 2); ctx.stroke();
  ctx.strokeStyle = '#6b7790'; ctx.lineWidth = 5.6;
  ctx.beginPath(); ctx.moveTo(15.5, -50); ctx.lineTo(hx, hy2 - 2); ctx.stroke();
  ctx.fillStyle = '#808ca4'; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(17.5, -47, 4.6, 4.2, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
  drawChaosAxe(ctx, hx, hy2, ang, time, charging);
  ctx.fillStyle = '#59637a'; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(hx, hy2, 4.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(bx, by, 3.8, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, hx, hy2, 1.7, '#d9a73f'); dot(ctx, bx, by, 1.5, '#d9a73f');

  ctx.restore();
}

// ------------------------------------------------------------
// BOSS: Morgrath, Orc Necromancer King
// ------------------------------------------------------------
function drawBossWeapon(ctx, handX, handY, angle, time, enraged) {
  ctx.save();
  ctx.translate(handX, handY); ctx.rotate(angle);
  // Shaft.
  ctx.strokeStyle = '#2a2136'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(46, 0); ctx.stroke();
  ctx.strokeStyle = '#6f5a8f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -1.6); ctx.lineTo(42, -1.6); ctx.stroke();
  ctx.strokeStyle = '#e0b24e'; ctx.lineWidth = 2.4;
  for (const x of [-8, 6, 20]) { ctx.beginPath(); ctx.moveTo(x, -3.6); ctx.lineTo(x + 2, 3.6); ctx.stroke(); }
  // Giant executioner blade.
  const bg = ctx.createLinearGradient(38, -18, 68, 18);
  bg.addColorStop(0, enraged ? '#ff9b7a' : '#b39ad8'); bg.addColorStop(0.45, '#5b4a76'); bg.addColorStop(1, '#241b33');
  ctx.fillStyle = bg; ctx.strokeStyle = '#120c1c'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(36, -12); ctx.lineTo(58, -20); ctx.quadraticCurveTo(72, -8, 68, 4);
  ctx.quadraticCurveTo(62, 16, 44, 14); ctx.lineTo(36, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(41, -8); ctx.quadraticCurveTo(56, -14, 63, -5); ctx.stroke();
  ctx.strokeStyle = 'rgba(18,10,28,0.7)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(45, 8); ctx.lineTo(59, 9); ctx.moveTo(50, -15); ctx.lineTo(55, -11); ctx.stroke();
  // Necromantic orb at the base of the blade.
  const pulse = 0.75 + 0.25 * Math.sin(time * 7);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 36, 0, 17 * pulse, enraged ? '255,95,80' : '175,95,255', 0.75);
  ctx.globalCompositeOperation = 'source-over';
  dot(ctx, 36, 0, 4.3, enraged ? '#ff8e76' : '#a865ff'); dot(ctx, 36, 0, 2.1, '#eadcff');
  ctx.restore();
}

function drawBoss(ctx, e, time) {
  const face = e.facing >= 0 ? 1 : -1;
  const moving = e.moving;
  const bob = moving ? Math.abs(Math.sin(e.walkPhase)) * 2 : Math.sin(e.animT * 1.4) * 1.1;
  const { raise, rec } = attackAnim(e);
  const enraged = !!e.enraged;
  ctx.save();
  ctx.scale(face, 1);
  ctx.translate(0, bob * 0.2);
  const shake = e.state === 'attack' && e.windupT > 0 ? Math.sin(time * 46) * 1.8 : 0;
  ctx.translate(shake, 0);
  const sw = moving ? Math.sin(e.walkPhase) * 5 : 0;

  // Tattered purple cape.
  const wave = Math.sin(time * 3.2 + e.animT) * 3 + (moving ? 3 : 0);
  const cg = ctx.createLinearGradient(-34, -72, 6, -6);
  cg.addColorStop(0, '#4f2f78'); cg.addColorStop(0.55, '#32204f'); cg.addColorStop(1, '#1c1230');
  ctx.fillStyle = cg; ctx.strokeStyle = '#0e0918'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-12, -72); ctx.quadraticCurveTo(-38, -58, -38 - wave, -10);
  ctx.lineTo(-31 - wave * 0.6, -17); ctx.lineTo(-24 - wave * 0.4, -8); ctx.lineTo(-17, -16); ctx.lineTo(-10, -7); ctx.lineTo(-2, -13);
  ctx.quadraticCurveTo(-6, -42, 4, -66); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(224,178,78,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-14, -64); ctx.quadraticCurveTo(-32, -52, -35 - wave * 0.7, -16); ctx.stroke();

  // Armoured legs.
  ctx.fillStyle = '#262835';
  rrect(ctx, -20 + sw * 0.6, -28, 15, 25, 4); ctx.fill();
  rrect(ctx, 5 - sw * 0.6, -28, 15, 25, 4); ctx.fill();
  ctx.fillStyle = '#3d4256'; rrect(ctx, -21 + sw * 0.6, -24, 16, 6, 2); ctx.fill(); rrect(ctx, 5 - sw * 0.6, -24, 16, 6, 2); ctx.fill();
  ctx.fillStyle = '#e0b24e'; for (const x of [-14 + sw * 0.6, 12 - sw * 0.6]) dot(ctx, x, -21, 1.4, '#e0b24e');
  ctx.fillStyle = '#171922'; rrect(ctx, -23 + sw * 0.6, -8, 20, 9, 3); ctx.fill(); rrect(ctx, 3 - sw * 0.6, -8, 20, 9, 3); ctx.fill();

  // Plate tassets.
  ctx.fillStyle = '#2d3040'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-24, -36); ctx.lineTo(24, -36); ctx.lineTo(28, -20); ctx.lineTo(15, -25); ctx.lineTo(6, -17); ctx.lineTo(-4, -24); ctx.lineTo(-14, -17); ctx.lineTo(-27, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(197,123,255,0.55)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-12, -33); ctx.lineTo(-16, -23); ctx.moveTo(0, -34); ctx.lineTo(-1, -23); ctx.moveTo(12, -33); ctx.lineTo(17, -23); ctx.stroke();

  // Colossal torso.
  const tg = ctx.createLinearGradient(-28, -72, 26, -32);
  tg.addColorStop(0, enraged ? '#6b4053' : '#565b74'); tg.addColorStop(0.5, enraged ? '#432c3a' : '#363a4e'); tg.addColorStop(1, '#20222f');
  ctx.fillStyle = tg; ctx.strokeStyle = '#0c0e15'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-27, -66); ctx.quadraticCurveTo(0, -78, 26, -66); ctx.lineTo(23, -42); ctx.quadraticCurveTo(0, -31, -24, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Runes and chest plates.
  ctx.strokeStyle = enraged ? 'rgba(255,120,100,0.85)' : 'rgba(197,123,255,0.8)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-8, -65); ctx.lineTo(-4, -55); ctx.lineTo(-9, -46); ctx.moveTo(8, -65); ctx.lineTo(4, -55); ctx.lineTo(9, -46); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-22, -64); ctx.quadraticCurveTo(0, -73, 21, -64); ctx.stroke();
  // Belt with skulls.
  ctx.fillStyle = '#3d2a1a'; rrect(ctx, -25, -43, 50, 7.5, 2.4); ctx.fill();
  for (const x of [-13, 0, 13]) {
    ctx.fillStyle = '#e3dbc6'; ctx.strokeStyle = '#2f2a22'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, -39.2, 4, 0, TAU); ctx.fill(); ctx.stroke();
    dot(ctx, x - 1.3, -39.6, 0.9, '#1b1510'); dot(ctx, x + 1.3, -39.6, 0.9, '#1b1510');
  }

  // Back arm.
  ctx.strokeStyle = '#3a3e52'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -63); ctx.lineTo(-34, -47); ctx.lineTo(-29, -34); ctx.stroke();
  ctx.fillStyle = '#5b6a43'; ctx.beginPath(); ctx.arc(-29, -33, 6, 0, TAU); ctx.fill();

  // Giant spiked pauldrons.
  for (const s of [-1, 1]) {
    const ox = s * 28, oy = -67;
    const gg = ctx.createRadialGradient(ox - 3, oy - 5, 2, ox, oy, 17);
    gg.addColorStop(0, enraged ? '#8d5c6e' : '#787f99'); gg.addColorStop(1, '#2a2d3e');
    ctx.fillStyle = gg; ctx.strokeStyle = '#0c0e15'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(ox, oy, 14.5, 11.5, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cbd0dd'; ctx.strokeStyle = '#0c0e15'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 2; k++) {
      const sx = ox + s * (3 + k * 6), sy = oy - 6 + k * 2;
      ctx.beginPath(); ctx.moveTo(sx - 4, sy + 1); ctx.lineTo(sx + s * (5 + k * 3), sy - 13 + k * 4); ctx.lineTo(sx + 5, sy + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    dot(ctx, ox - s * 7, oy + 1, 2.2, '#e0b24e');
  }

  // Crowned head.
  const hy = -84 + bob * 0.15;
  const hg = ctx.createLinearGradient(-14, hy - 14, 14, hy + 14);
  hg.addColorStop(0, '#8d9c68'); hg.addColorStop(0.5, '#68764c'); hg.addColorStop(1, '#3d4730');
  ctx.fillStyle = hg; ctx.strokeStyle = '#182010'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(1, hy, 16.5, 15.5, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Jaw.
  ctx.fillStyle = '#56633e'; ctx.beginPath(); ctx.ellipse(6, hy + 10, 12, 7.5, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Pointed ear.
  ctx.fillStyle = '#68764c'; ctx.beginPath(); ctx.moveTo(-13, hy - 3); ctx.lineTo(-24, hy - 11); ctx.lineTo(-15, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Brow and eyes.
  ctx.strokeStyle = '#222b15'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-8, hy - 5); ctx.lineTo(3, hy - 2.2); ctx.lineTo(14, hy - 5.5); ctx.stroke();
  const eg = enraged ? '#ff6a5a' : '#ff7ae0';
  dot(ctx, 3.2, hy - 0.6, 3.0, eg); dot(ctx, 13.2, hy - 1.2, 2.8, eg);
  dot(ctx, 3.4, hy - 0.6, 1.2, '#2a0714'); dot(ctx, 13.4, hy - 1.2, 1.2, '#2a0714');
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 8, hy - 1, 24, enraged ? '255,90,80' : '255,100,235', 0.32); ctx.globalCompositeOperation = 'source-over';
  // Nose and tusks.
  ctx.fillStyle = '#4c5836'; ctx.beginPath(); ctx.moveTo(6, hy + 2); ctx.lineTo(12, hy + 5.2); ctx.lineTo(6, hy + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3ead6'; ctx.strokeStyle = '#6b6250'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-1, hy + 10); ctx.lineTo(0.5, hy + 19.5); ctx.lineTo(5, hy + 12.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10.5, hy + 12); ctx.lineTo(13.5, hy + 20.5); ctx.lineTo(16.5, hy + 10.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#26301a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, hy + 12); ctx.lineTo(12, hy + 12.5); ctx.stroke();
  // Iron and gold crown.
  ctx.fillStyle = '#d9a73f'; ctx.strokeStyle = '#4b300c'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-14, hy - 9); ctx.lineTo(-15, hy - 22); ctx.lineTo(-8, hy - 15); ctx.lineTo(-3, hy - 26); ctx.lineTo(3, hy - 16);
  ctx.lineTo(10, hy - 27); ctx.lineTo(13, hy - 15); ctx.lineTo(19, hy - 22); ctx.lineTo(17, hy - 8);
  ctx.quadraticCurveTo(1, hy - 12, -14, hy - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,200,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-12, hy - 12); ctx.quadraticCurveTo(1, hy - 15, 16, hy - 11); ctx.stroke();
  dot(ctx, -4, hy - 12, 1.8, enraged ? '#ff6a5a' : '#b56bff'); dot(ctx, 10, hy - 12, 2.1, enraged ? '#ff6a5a' : '#b56bff'); dot(ctx, 2, hy - 22, 1.8, '#ffe9a8');

  // Right arm and weapon.
  const anim = { cleave: [-0.78, -2.4, 0.55], fan: [-0.78, -1.45, -0.2], summon: [-0.78, -2.85, -2.6] }[e.attackKind] || [-0.78, -2.3, 0.5];
  let ang = anim[0];
  if (e.state === 'attack' && e.windupT > 0) ang = lerp(anim[0], anim[1], raise);
  else if (e.state === 'recover') ang = lerp(anim[2], anim[0], 1 - rec);
  const hx = 33, hy2 = -54 - (e.state === 'attack' && e.windupT > 0 ? raise * 8 : 0);
  ctx.strokeStyle = '#3d4156'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, -67); ctx.lineTo(hx, hy2); ctx.stroke();
  ctx.strokeStyle = '#5f6e45'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(23, -64); ctx.lineTo(hx, hy2); ctx.stroke();
  drawBossWeapon(ctx, hx, hy2, ang, time, enraged);
  ctx.fillStyle = '#77875a'; ctx.beginPath(); ctx.arc(hx, hy2, 6.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#1c2414'; ctx.lineWidth = 1.3; ctx.stroke();

  ctx.restore();
}

// ------------------------------------------------------------
// Public API
// ------------------------------------------------------------
export function enemyHeight(type) {
  return type === 'boss' ? 96 : type === 'chaos' ? 80 : type === 'orc' ? 58 : type === 'skeleton' ? 52 : 36;
}

export function drawEnemySprite(ctx, gx, gy, e, time) {
  const deadK = e.state === 'dead' ? clamp(e.deadT / 0.62, 0, 1) : 0;
  const shadowR = e.type === 'boss' ? [32, 15] : e.type === 'chaos' ? [21, 10] : e.type === 'orc' ? [17, 8] : [12, 5.5];
  ctx.save();
  if (e.state === 'dead') {
    if (deadK >= 1) { ctx.restore(); return; }
    ctx.globalAlpha = 1 - deadK;
  }
  ctx.translate(gx, gy + deadK * 5);
  if (deadK > 0) ctx.scale(1, Math.max(0.2, 1 - deadK * 0.55));
  shadow(ctx, shadowR[0], shadowR[1], 0.46 * (1 - deadK * 0.6));
  if (e.type === 'boss') {
    // Necromantic aura under the boss.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.55 + 0.25 * Math.sin(time * 3.2);
    glow(ctx, 0, 0, 70 * pulse + 25, e.enraged ? '255,80,70' : '150,70,255', 0.22);
    ctx.strokeStyle = e.enraged ? 'rgba(255,110,90,0.4)' : 'rgba(190,120,255,0.36)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 2, 38, 19, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([8, 9]); ctx.lineDashOffset = time * 18;
    ctx.beginPath(); ctx.ellipse(0, 2, 31, 15.5, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // The hit flash is done with an additive overlay (ctx.filter is very slow under software rasterization).
  if (e.type === 'goblin') drawGoblin(ctx, e, time);
  else if (e.type === 'orc') drawOrc(ctx, e, time);
  else if (e.type === 'skeleton') drawSkeleton(ctx, e, time);
  else if (e.type === 'chaos') drawChaosWarrior(ctx, e, time);
  else drawBoss(ctx, e, time);
  if (e.flash > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= Math.min(0.7, e.flash * 1.5);
    ctx.fillStyle = 'rgba(255,238,215,0.6)';
    ctx.beginPath(); ctx.ellipse(0, -enemyHeight(e.type) * 0.5, e.radius * 30, enemyHeight(e.type) * 0.5, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // Local health bar and alert marker (unflipped space).
  if (e.state !== 'dead' && !e.isBoss && e.hp < e.maxHp) {
    const w = e.type === 'chaos' ? 42 : e.type === 'orc' ? 38 : 30;
    const y = gy - enemyHeight(e.type) - 8;
    ctx.fillStyle = 'rgba(4,6,10,0.82)'; rrect(ctx, gx - w / 2 - 1, y - 1, w + 2, 6, 2.5); ctx.fill();
    ctx.fillStyle = e.enraged ? '#ff6c5c' : '#d94a44';
    rrect(ctx, gx - w / 2, y, Math.max(2, w * clamp(e.hp / e.maxHp, 0, 1)), 4, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; rrect(ctx, gx - w / 2, y, Math.max(2, w * clamp(e.hp / e.maxHp, 0, 1)), 1.6, 1); ctx.fill();
  }
  if (e.state === 'alert') {
    const y = gy - enemyHeight(e.type) - (e.isBoss ? 16 : 18) + Math.sin(time * 12) * 1.5;
    ctx.fillStyle = 'rgba(20,14,8,0.9)'; ctx.strokeStyle = '#f3c25c'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(gx, y, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd66e'; ctx.font = '900 13px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', gx, y + 0.5);
  }
  if (e.isBoss && e.state !== 'dead' && e.state !== 'alert') {
    // Small label under the boss.
    ctx.save();
    ctx.font = '700 10px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(ctx, gx - 58, gy + 14, 116, 15, 4); ctx.fill();
    ctx.fillStyle = '#f2d8c2'; ctx.fillText(e.enraged ? 'ENRAGED!' : 'ORC NECROMANCER KING', gx, gy + 22);
    ctx.restore();
  }
}

export function drawProjectileSprite(ctx, sx, sy, p, time) {
  ctx.save();
  ctx.translate(sx, sy);
  if (p.kind === 'bossbone') {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 26, '220,90,255', 0.55);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.rotate(p.spin * 2.2);
    ctx.fillStyle = '#2a1638'; ctx.strokeStyle = '#e3b5ff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a + 0.5) * 5, Math.sin(a + 0.5) * 5); ctx.closePath(); ctx.fillStyle = '#b86bff'; ctx.fill();
    }
    dot(ctx, 0, 0, 3, '#f4ddff');
    ctx.restore();
  } else {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 19, '160,130,255', 0.55);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.rotate(p.spin);
    ctx.strokeStyle = '#f1ecdd'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
    ctx.fillStyle = '#f7f2e4'; ctx.strokeStyle = '#6e6657'; ctx.lineWidth = 1;
    for (const sx2 of [-8, 8]) {
      ctx.beginPath(); ctx.arc(sx2, -2.6, 2.6, 0, TAU); ctx.arc(sx2, 2.6, 2.6, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    dot(ctx, 0, 0, 2.4, 'rgba(200,170,255,0.9)');
  }
  ctx.restore();
}
