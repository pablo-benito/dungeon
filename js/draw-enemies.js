// Sprites procedurales de goblins, orcos, esqueletos y el jefe final.
import { TAU, clamp, lerp } from './utils.js';
import { shadow, rrect, glow, dot } from './draw-common.js';

const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function attackAnim(e) {
  // Devuelve {raise, rec, ang} para animar armas según la fase de ataque.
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

  // Piernas.
  const sw = moving ? Math.sin(e.walkPhase) * 3.2 : 0;
  ctx.strokeStyle = '#4d7e3a'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4 + sw, -1.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -8); ctx.lineTo(4 - sw, -1.5); ctx.stroke();
  ctx.strokeStyle = '#38261a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-4 + sw, -1.5); ctx.lineTo(-1 + sw, -1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 - sw, -1.5); ctx.lineTo(7 - sw, -1); ctx.stroke();

  // Cuerpo encorvado.
  const bg = ctx.createLinearGradient(-9, -22, 9, -8);
  bg.addColorStop(0, '#88ba5d'); bg.addColorStop(0.6, '#5f9945'); bg.addColorStop(1, '#3f7033');
  ctx.fillStyle = bg; ctx.strokeStyle = '#1c2c16'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(0, -14, 9.5, 10, 0.1, 0, TAU); ctx.fill(); ctx.stroke();
  // Chaleco de cuero.
  ctx.fillStyle = '#4c3522'; ctx.beginPath(); ctx.ellipse(-1, -13.5, 6.8, 8.2, 0.1, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a15d'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(4, -8); ctx.stroke();
  // Taparrabos.
  ctx.fillStyle = '#6b4a2e'; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(6, -4); ctx.lineTo(0, -6); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();

  // Brazo trasero.
  ctx.strokeStyle = '#5a9241'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(-7, -18); ctx.lineTo(-12, -11); ctx.stroke();

  // Cabeza grande.
  const hy = -26.5 + Math.sin(time * 2.4 + e.animT) * 0.4;
  // Orejas enormes.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#6fa64c'; ctx.strokeStyle = '#1c2c16'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(s * 5.5, hy - 2); ctx.lineTo(s * 17, hy - 8 - s * 1.5); ctx.lineTo(s * 9, hy + 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(190,92,82,0.55)'; ctx.beginPath(); ctx.moveTo(s * 7.5, hy - 1.5); ctx.lineTo(s * 13.5, hy - 5); ctx.lineTo(s * 9.2, hy + 1); ctx.closePath(); ctx.fill();
  }
  const hg = ctx.createRadialGradient(-2, hy - 4, 1, 0, hy, 10);
  hg.addColorStop(0, '#9ccb6c'); hg.addColorStop(0.7, '#74ab50'); hg.addColorStop(1, '#4e8138');
  ctx.fillStyle = hg; ctx.strokeStyle = '#1c2c16'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.ellipse(1, hy, 9.4, 8.2, 0.08, 0, TAU); ctx.fill(); ctx.stroke();
  // Ceño y ojos.
  ctx.strokeStyle = '#2c451f'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, hy - 2.6); ctx.lineTo(5, hy - 1); ctx.lineTo(9.5, hy - 2.4); ctx.stroke();
  const eyeGlow = e.state === 'attack' ? '#ff8c4a' : '#ffd85a';
  dot(ctx, 3.6, hy - 0.3, 1.7, eyeGlow); dot(ctx, 7.8, hy - 0.8, 1.5, eyeGlow);
  dot(ctx, 4, hy - 0.4, 0.7, '#3a1608'); dot(ctx, 8.1, hy - 0.9, 0.6, '#3a1608');
  // Nariz y boca con colmillos.
  ctx.fillStyle = '#5a9340'; ctx.beginPath(); ctx.moveTo(6, hy + 1.5); ctx.lineTo(11, hy + 3.2); ctx.lineTo(6, hy + 4.2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#26381c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, hy + 5.5); ctx.quadraticCurveTo(6, hy + 7, 9.5, hy + 5); ctx.stroke();
  ctx.fillStyle = '#f1e8d0'; ctx.beginPath(); ctx.moveTo(3, hy + 5.5); ctx.lineTo(4, hy + 8); ctx.lineTo(5.4, hy + 6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(7.5, hy + 6); ctx.lineTo(8.5, hy + 8.2); ctx.lineTo(9.6, hy + 5.4); ctx.closePath(); ctx.fill();

  // Brazo derecho y daga.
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
// ORCO
// ------------------------------------------------------------
function drawMaul(ctx, handX, handY, angle, enraged = false) {
  ctx.save();
  ctx.translate(handX, handY); ctx.rotate(angle);
  // Mango.
  ctx.strokeStyle = '#4a3120'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(30, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.2)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-6, -1.2); ctx.lineTo(26, -1.2); ctx.stroke();
  // Ataduras.
  ctx.strokeStyle = '#c9a45e'; ctx.lineWidth = 1.8;
  for (const x of [4, 12, 20]) { ctx.beginPath(); ctx.moveTo(x, -3); ctx.lineTo(x + 1.5, 3); ctx.stroke(); }
  // Cabeza de martillo.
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

  // Piernas.
  ctx.fillStyle = '#434b2e';
  rrect(ctx, -11 + sw * 0.5, -15, 8.5, 13, 3); ctx.fill();
  rrect(ctx, 2 - sw * 0.5, -15, 8.5, 13, 3); ctx.fill();
  ctx.fillStyle = '#2c2419'; rrect(ctx, -12.5 + sw * 0.5, -4.5, 11, 5.2, 2); ctx.fill(); rrect(ctx, 0.8 - sw * 0.5, -4.5, 11, 5.2, 2); ctx.fill();

  // Taparrabos y placas.
  ctx.fillStyle = '#4d3622'; ctx.beginPath(); ctx.moveTo(-13, -20); ctx.lineTo(13, -20); ctx.lineTo(11, -10); ctx.lineTo(0, -13); ctx.lineTo(-11, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b4894e'; rrect(ctx, -13, -20.5, 26, 4, 1.8); ctx.fill();
  ctx.fillStyle = '#d9b25e'; ctx.beginPath(); ctx.arc(0, -18.5, 2.7, 0, TAU); ctx.fill();

  // Torso enorme.
  const tg = ctx.createLinearGradient(-16, -44, 16, -20);
  tg.addColorStop(0, '#93a05e'); tg.addColorStop(0.55, '#727e48'); tg.addColorStop(1, '#49522f');
  ctx.fillStyle = tg; ctx.strokeStyle = '#1e2414'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, -29, 15.5, 16.5, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Coraza pectoral.
  const pg = ctx.createLinearGradient(-12, -42, 12, -24);
  pg.addColorStop(0, enraged ? '#785261' : '#5e667a'); pg.addColorStop(1, '#2c3140');
  ctx.fillStyle = pg; ctx.strokeStyle = '#12151e'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-12, -39); ctx.quadraticCurveTo(0, -44, 12, -39); ctx.lineTo(11, -26); ctx.quadraticCurveTo(0, -21, -11, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9b25e'; for (const [x, y] of [[-8, -37], [8, -37], [-7, -28], [7, -28]]) dot(ctx, x, y, 1.1, '#d9b25e');
  // Correa diagonal.
  ctx.strokeStyle = '#4b3220'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-12, -40); ctx.lineTo(11, -25); ctx.stroke();

  // Brazo trasero.
  ctx.strokeStyle = '#59633a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-13, -38); ctx.lineTo(-19, -27); ctx.lineTo(-16, -20); ctx.stroke();
  // Hombreras con pinchos.
  for (const s of [-1, 1]) {
    const ox = s * 15, oy = -41;
    const gg = ctx.createRadialGradient(ox - 2, oy - 3, 1, ox, oy, 10);
    gg.addColorStop(0, enraged ? '#8c6575' : '#737c92'); gg.addColorStop(1, '#323747');
    ctx.fillStyle = gg; ctx.strokeStyle = '#11141c'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(ox, oy, 9, 7, s * 0.35, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c7ccd8'; ctx.beginPath(); ctx.moveTo(ox + s * 2, oy - 5); ctx.lineTo(ox + s * 11, oy - 13); ctx.lineTo(ox + s * 7, oy - 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Cabeza.
  const hy = -49.5 + bob * 0.15;
  const hg = ctx.createLinearGradient(-8, hy - 10, 9, hy + 9);
  hg.addColorStop(0, '#9aa767'); hg.addColorStop(0.55, '#76834b'); hg.addColorStop(1, '#4d5831');
  ctx.fillStyle = hg; ctx.strokeStyle = '#1e2414'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0.5, hy, 10.8, 10.2, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Mandíbula.
  ctx.fillStyle = '#667442'; ctx.beginPath(); ctx.ellipse(4, hy + 6.5, 8.5, 5.2, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Orejas.
  ctx.fillStyle = '#76834b'; ctx.beginPath(); ctx.moveTo(-8, hy - 2); ctx.lineTo(-15, hy - 7); ctx.lineTo(-9, hy + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Ceño, ojos y nariz.
  ctx.strokeStyle = '#28301a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, hy - 3.2); ctx.lineTo(2, hy - 1.2); ctx.lineTo(9, hy - 3.5); ctx.stroke();
  const eg = e.state === 'attack' ? '#ff7d4d' : '#ffd35c';
  dot(ctx, 2.2, hy - 0.4, 1.8, eg); dot(ctx, 8.6, hy - 0.9, 1.7, eg);
  dot(ctx, 2.6, hy - 0.3, 0.7, '#341208'); dot(ctx, 8.9, hy - 0.9, 0.7, '#341208');
  ctx.fillStyle = '#5d6a3c'; ctx.beginPath(); ctx.moveTo(4, hy + 2); ctx.lineTo(8, hy + 4); ctx.lineTo(4, hy + 4.6); ctx.closePath(); ctx.fill();
  // Colmillos.
  ctx.fillStyle = '#f2e8d2'; ctx.strokeStyle = '#6b6252'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(0.5, hy + 7.5); ctx.lineTo(1.5, hy + 13.5); ctx.lineTo(4.2, hy + 8.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7.5, hy + 8.2); ctx.lineTo(9.3, hy + 14); ctx.lineTo(10.8, hy + 7.2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#2a331c'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, hy + 7.8); ctx.lineTo(8.5, hy + 8.2); ctx.stroke();

  // Brazo derecho y maza.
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

  // Brillo de carga del golpe.
  if (e.state === 'attack' && e.windupT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 31 * Math.cos(ang) + hx, 31 * Math.sin(ang) + hy2, 22, '255,110,70', 0.25 + raise * 0.3);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

// ------------------------------------------------------------
// ESQUELETO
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

  // Manto andrajoso.
  const wave = Math.sin(time * 4 + e.animT) * 2 + (moving ? 2 : 0);
  const cg = ctx.createLinearGradient(-14, -36, 4, -4);
  cg.addColorStop(0, '#493a6e'); cg.addColorStop(0.6, '#30264c'); cg.addColorStop(1, '#1d1731');
  ctx.fillStyle = cg; ctx.strokeStyle = '#120d20'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-6, -36); ctx.quadraticCurveTo(-16, -28, -16 - wave, -6);
  ctx.lineTo(-12 - wave * 0.6, -9); ctx.lineTo(-8, -5); ctx.lineTo(-4, -9); ctx.lineTo(1, -6); ctx.lineTo(4, -12);
  ctx.quadraticCurveTo(2, -24, 4, -34); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Piernas de hueso.
  ctx.strokeStyle = '#d9d3c2'; ctx.lineCap = 'round'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-4, -19); ctx.lineTo(-4 + sw, -10); ctx.lineTo(-5 + sw * 1.5, -1.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -19); ctx.lineTo(4 - sw, -10); ctx.lineTo(5 - sw * 1.5, -1.5); ctx.stroke();
  ctx.strokeStyle = '#8f8a7d'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(-4 + sw, -10, 1.8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(4 - sw, -10, 1.8, 0, TAU); ctx.stroke();

  // Pelvis y columna.
  ctx.fillStyle = '#d9d3c2'; rrect(ctx, -6, -22, 12, 5, 2.2); ctx.fill();
  ctx.strokeStyle = '#e3ddcb'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(0.5, -36); ctx.stroke();

  // Costillas.
  ctx.strokeStyle = '#e6e0ce'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const y = -35 + i * 3.6;
    ctx.beginPath(); ctx.moveTo(-7.8 + i * 0.3, y + 1); ctx.quadraticCurveTo(0, y - 2.2, 7.8 - i * 0.3, y + 1); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(80,75,64,0.6)'; ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) { const y = -35 + i * 3.6; ctx.beginPath(); ctx.moveTo(-7.6, y + 1.2); ctx.quadraticCurveTo(0, y - 1.8, 7.6, y + 1.2); ctx.stroke(); }

  // Brazo trasero.
  ctx.strokeStyle = '#cfc9b8'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-7, -35); ctx.lineTo(-11, -27); ctx.lineTo(-8, -21); ctx.stroke();

  // Cráneo.
  const hy = -44.5 + bob * 0.15;
  const hg = ctx.createRadialGradient(-2, hy - 3, 1, 0, hy, 10);
  hg.addColorStop(0, '#fffaf0'); hg.addColorStop(0.65, '#e2dcc9'); hg.addColorStop(1, '#a8a18f');
  ctx.fillStyle = hg; ctx.strokeStyle = '#3d392f'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.ellipse(0.5, hy, 8.6, 8.2, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5, hy + 4); ctx.lineTo(-4, hy + 10); ctx.lineTo(5, hy + 10); ctx.lineTo(6, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Cuencas.
  ctx.fillStyle = '#17131c';
  ctx.beginPath(); ctx.ellipse(3.2, hy - 0.6, 2.6, 3, 0.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, hy - 0.6, 2.1, 2.7, -0.1, 0, TAU); ctx.fill();
  const eyeC = e.state === 'attack' ? '#ff8cff' : '#7fe8ff';
  dot(ctx, 3.6, hy - 0.5, 1.55, eyeC); dot(ctx, 8.2, hy - 0.5, 1.35, eyeC);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 5.5, hy - 0.5, 11, '120,225,255', 0.25); ctx.globalCompositeOperation = 'source-over';
  // Nariz y dientes.
  ctx.fillStyle = '#2a251e'; ctx.beginPath(); ctx.moveTo(5.5, hy + 2); ctx.lineTo(7, hy + 4.8); ctx.lineTo(4.2, hy + 4.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a4438'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-2.5, hy + 7.6); ctx.lineTo(4, hy + 7.6); ctx.stroke();
  for (let i = -2; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 1.5 + 0.7, hy + 5.2); ctx.lineTo(i * 1.5 + 0.7, hy + 9.8); ctx.stroke(); }

  // Bastón de hueso.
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
  // Calavera pequeña y orbe.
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
// JEFE: Morgrath, Rey Orco Nigromante
// ------------------------------------------------------------
function drawBossWeapon(ctx, handX, handY, angle, time, enraged) {
  ctx.save();
  ctx.translate(handX, handY); ctx.rotate(angle);
  // Hasta.
  ctx.strokeStyle = '#2a2136'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(46, 0); ctx.stroke();
  ctx.strokeStyle = '#6f5a8f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, -1.6); ctx.lineTo(42, -1.6); ctx.stroke();
  ctx.strokeStyle = '#e0b24e'; ctx.lineWidth = 2.4;
  for (const x of [-8, 6, 20]) { ctx.beginPath(); ctx.moveTo(x, -3.6); ctx.lineTo(x + 2, 3.6); ctx.stroke(); }
  // Hoja gigante de verdugo.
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
  // Orbe necromántico en la base de la hoja.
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

  // Capa púrpura rasgada.
  const wave = Math.sin(time * 3.2 + e.animT) * 3 + (moving ? 3 : 0);
  const cg = ctx.createLinearGradient(-34, -72, 6, -6);
  cg.addColorStop(0, '#4f2f78'); cg.addColorStop(0.55, '#32204f'); cg.addColorStop(1, '#1c1230');
  ctx.fillStyle = cg; ctx.strokeStyle = '#0e0918'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-12, -72); ctx.quadraticCurveTo(-38, -58, -38 - wave, -10);
  ctx.lineTo(-31 - wave * 0.6, -17); ctx.lineTo(-24 - wave * 0.4, -8); ctx.lineTo(-17, -16); ctx.lineTo(-10, -7); ctx.lineTo(-2, -13);
  ctx.quadraticCurveTo(-6, -42, 4, -66); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(224,178,78,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-14, -64); ctx.quadraticCurveTo(-32, -52, -35 - wave * 0.7, -16); ctx.stroke();

  // Piernas acorazadas.
  ctx.fillStyle = '#262835';
  rrect(ctx, -20 + sw * 0.6, -28, 15, 25, 4); ctx.fill();
  rrect(ctx, 5 - sw * 0.6, -28, 15, 25, 4); ctx.fill();
  ctx.fillStyle = '#3d4256'; rrect(ctx, -21 + sw * 0.6, -24, 16, 6, 2); ctx.fill(); rrect(ctx, 5 - sw * 0.6, -24, 16, 6, 2); ctx.fill();
  ctx.fillStyle = '#e0b24e'; for (const x of [-14 + sw * 0.6, 12 - sw * 0.6]) dot(ctx, x, -21, 1.4, '#e0b24e');
  ctx.fillStyle = '#171922'; rrect(ctx, -23 + sw * 0.6, -8, 20, 9, 3); ctx.fill(); rrect(ctx, 3 - sw * 0.6, -8, 20, 9, 3); ctx.fill();

  // Faldar de placas.
  ctx.fillStyle = '#2d3040'; ctx.strokeStyle = '#10121a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-24, -36); ctx.lineTo(24, -36); ctx.lineTo(28, -20); ctx.lineTo(15, -25); ctx.lineTo(6, -17); ctx.lineTo(-4, -24); ctx.lineTo(-14, -17); ctx.lineTo(-27, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(197,123,255,0.55)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-12, -33); ctx.lineTo(-16, -23); ctx.moveTo(0, -34); ctx.lineTo(-1, -23); ctx.moveTo(12, -33); ctx.lineTo(17, -23); ctx.stroke();

  // Torso colosal.
  const tg = ctx.createLinearGradient(-28, -72, 26, -32);
  tg.addColorStop(0, enraged ? '#6b4053' : '#565b74'); tg.addColorStop(0.5, enraged ? '#432c3a' : '#363a4e'); tg.addColorStop(1, '#20222f');
  ctx.fillStyle = tg; ctx.strokeStyle = '#0c0e15'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-27, -66); ctx.quadraticCurveTo(0, -78, 26, -66); ctx.lineTo(23, -42); ctx.quadraticCurveTo(0, -31, -24, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Runas y placas pectorales.
  ctx.strokeStyle = enraged ? 'rgba(255,120,100,0.85)' : 'rgba(197,123,255,0.8)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-8, -65); ctx.lineTo(-4, -55); ctx.lineTo(-9, -46); ctx.moveTo(8, -65); ctx.lineTo(4, -55); ctx.lineTo(9, -46); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-22, -64); ctx.quadraticCurveTo(0, -73, 21, -64); ctx.stroke();
  // Cinturón con calaveras.
  ctx.fillStyle = '#3d2a1a'; rrect(ctx, -25, -43, 50, 7.5, 2.4); ctx.fill();
  for (const x of [-13, 0, 13]) {
    ctx.fillStyle = '#e3dbc6'; ctx.strokeStyle = '#2f2a22'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, -39.2, 4, 0, TAU); ctx.fill(); ctx.stroke();
    dot(ctx, x - 1.3, -39.6, 0.9, '#1b1510'); dot(ctx, x + 1.3, -39.6, 0.9, '#1b1510');
  }

  // Brazo trasero.
  ctx.strokeStyle = '#3a3e52'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -63); ctx.lineTo(-34, -47); ctx.lineTo(-29, -34); ctx.stroke();
  ctx.fillStyle = '#5b6a43'; ctx.beginPath(); ctx.arc(-29, -33, 6, 0, TAU); ctx.fill();

  // Hombreras gigantes con pinchos.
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

  // Cabeza coronada.
  const hy = -84 + bob * 0.15;
  const hg = ctx.createLinearGradient(-14, hy - 14, 14, hy + 14);
  hg.addColorStop(0, '#8d9c68'); hg.addColorStop(0.5, '#68764c'); hg.addColorStop(1, '#3d4730');
  ctx.fillStyle = hg; ctx.strokeStyle = '#182010'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(1, hy, 16.5, 15.5, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Mandíbula.
  ctx.fillStyle = '#56633e'; ctx.beginPath(); ctx.ellipse(6, hy + 10, 12, 7.5, 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  // Oreja puntiaguda.
  ctx.fillStyle = '#68764c'; ctx.beginPath(); ctx.moveTo(-13, hy - 3); ctx.lineTo(-24, hy - 11); ctx.lineTo(-15, hy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Ceño y ojos.
  ctx.strokeStyle = '#222b15'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-8, hy - 5); ctx.lineTo(3, hy - 2.2); ctx.lineTo(14, hy - 5.5); ctx.stroke();
  const eg = enraged ? '#ff6a5a' : '#ff7ae0';
  dot(ctx, 3.2, hy - 0.6, 3.0, eg); dot(ctx, 13.2, hy - 1.2, 2.8, eg);
  dot(ctx, 3.4, hy - 0.6, 1.2, '#2a0714'); dot(ctx, 13.4, hy - 1.2, 1.2, '#2a0714');
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 8, hy - 1, 24, enraged ? '255,90,80' : '255,100,235', 0.32); ctx.globalCompositeOperation = 'source-over';
  // Nariz y colmillos.
  ctx.fillStyle = '#4c5836'; ctx.beginPath(); ctx.moveTo(6, hy + 2); ctx.lineTo(12, hy + 5.2); ctx.lineTo(6, hy + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3ead6'; ctx.strokeStyle = '#6b6250'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-1, hy + 10); ctx.lineTo(0.5, hy + 19.5); ctx.lineTo(5, hy + 12.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10.5, hy + 12); ctx.lineTo(13.5, hy + 20.5); ctx.lineTo(16.5, hy + 10.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#26301a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, hy + 12); ctx.lineTo(12, hy + 12.5); ctx.stroke();
  // Corona de hierro y oro.
  ctx.fillStyle = '#d9a73f'; ctx.strokeStyle = '#4b300c'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-14, hy - 9); ctx.lineTo(-15, hy - 22); ctx.lineTo(-8, hy - 15); ctx.lineTo(-3, hy - 26); ctx.lineTo(3, hy - 16);
  ctx.lineTo(10, hy - 27); ctx.lineTo(13, hy - 15); ctx.lineTo(19, hy - 22); ctx.lineTo(17, hy - 8);
  ctx.quadraticCurveTo(1, hy - 12, -14, hy - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,200,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-12, hy - 12); ctx.quadraticCurveTo(1, hy - 15, 16, hy - 11); ctx.stroke();
  dot(ctx, -4, hy - 12, 1.8, enraged ? '#ff6a5a' : '#b56bff'); dot(ctx, 10, hy - 12, 2.1, enraged ? '#ff6a5a' : '#b56bff'); dot(ctx, 2, hy - 22, 1.8, '#ffe9a8');

  // Brazo derecho y arma.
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
// API pública
// ------------------------------------------------------------
export function enemyHeight(type) {
  return type === 'boss' ? 96 : type === 'orc' ? 58 : type === 'skeleton' ? 52 : 36;
}

export function drawEnemySprite(ctx, gx, gy, e, time) {
  const deadK = e.state === 'dead' ? clamp(e.deadT / 0.62, 0, 1) : 0;
  const shadowR = e.type === 'boss' ? [32, 15] : e.type === 'orc' ? [17, 8] : [12, 5.5];
  ctx.save();
  if (e.state === 'dead') {
    if (deadK >= 1) { ctx.restore(); return; }
    ctx.globalAlpha = 1 - deadK;
  }
  ctx.translate(gx, gy + deadK * 5);
  if (deadK > 0) ctx.scale(1, Math.max(0.2, 1 - deadK * 0.55));
  shadow(ctx, shadowR[0], shadowR[1], 0.46 * (1 - deadK * 0.6));
  if (e.type === 'boss') {
    // Aura necromántica bajo el jefe.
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
  // El destello de golpe se hace con una superposición aditiva (ctx.filter es muy lento en rasterizado por software).
  if (e.type === 'goblin') drawGoblin(ctx, e, time);
  else if (e.type === 'orc') drawOrc(ctx, e, time);
  else if (e.type === 'skeleton') drawSkeleton(ctx, e, time);
  else drawBoss(ctx, e, time);
  if (e.flash > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= Math.min(0.7, e.flash * 1.5);
    ctx.fillStyle = 'rgba(255,238,215,0.6)';
    ctx.beginPath(); ctx.ellipse(0, -enemyHeight(e.type) * 0.5, e.radius * 30, enemyHeight(e.type) * 0.5, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // Barra de vida local y aviso de alerta (espacio sin voltear).
  if (e.state !== 'dead' && !e.isBoss && e.hp < e.maxHp) {
    const w = e.type === 'orc' ? 38 : 30;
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
    // Pequeño rótulo bajo el jefe.
    ctx.save();
    ctx.font = '700 10px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(ctx, gx - 58, gy + 14, 116, 15, 4); ctx.fill();
    ctx.fillStyle = '#f2d8c2'; ctx.fillText(e.enraged ? '¡ENFURECIDO!' : 'REY ORCO NIGROMANTE', gx, gy + 22);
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
