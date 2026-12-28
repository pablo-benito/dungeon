// Props del escenario, cofres, escaleras/portal, antorchas y objetos recogibles.
import { TAU, clamp, lerp } from './utils.js';
import { shadow, rrect, glow, dot, drawItemIcon, starBurst } from './draw-common.js';

function diamondPath(ctx, cx, cy, w, h) {
  ctx.beginPath(); ctx.moveTo(cx, cy - h); ctx.lineTo(cx + w, cy); ctx.lineTo(cx, cy + h); ctx.lineTo(cx - w, cy); ctx.closePath();
}
function fillDiamond(ctx, cx, cy, w, h, fill, stroke) {
  diamondPath(ctx, cx, cy, w, h); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
}

export function drawPropSprite(ctx, gx, gy, prop, time) {
  ctx.save();
  ctx.translate(gx, gy);
  if (prop.type === 'pillar') {
    shadow(ctx, 17, 8.5, 0.46, 2, 2);
    const broken = prop.variant === 2;
    const H = broken ? 42 : 64;
    // Plinto.
    fillDiamond(ctx, 0, 0, 17, 8.5, '#262a35', 'rgba(5,7,12,0.7)');
    fillDiamond(ctx, 0, -7, 17, 8.5, '#434a5d', 'rgba(5,7,12,0.7)');
    // Fuste con gradiente.
    const sg = ctx.createLinearGradient(-9, 0, 9, 0);
    sg.addColorStop(0, '#5b6379'); sg.addColorStop(0.42, '#3d4354'); sg.addColorStop(1, '#222632');
    ctx.fillStyle = sg; ctx.fillRect(-8.5, -H, 17, H - 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(-8.5, -H, 17, H - 6);
    // Estrías.
    ctx.strokeStyle = 'rgba(8,10,16,0.36)'; ctx.lineWidth = 1.1;
    for (const x of [-4.5, -0.5, 3.5]) { ctx.beginPath(); ctx.moveTo(x, -H + 4); ctx.lineTo(x, -7); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(-6.5, -H + 4); ctx.lineTo(-6.5, -8); ctx.stroke();
    // Musgo.
    ctx.fillStyle = 'rgba(74,116,86,0.5)';
    ctx.beginPath(); ctx.ellipse(-5, -10, 5, 4, 0.2, 0, TAU); ctx.fill();
    if (broken) {
      ctx.fillStyle = '#4a5266'; ctx.strokeStyle = 'rgba(5,7,12,0.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-8.5, -H); ctx.lineTo(-4, -H - 5); ctx.lineTo(0, -H - 1); ctx.lineTo(5, -H - 6); ctx.lineTo(8.5, -H); ctx.closePath(); ctx.fill(); ctx.stroke();
      fillDiamond(ctx, 0, -H, 7, 3.5, '#2c313f', 'rgba(5,7,12,0.5)');
    } else {
      // Capitel.
      fillDiamond(ctx, 0, -H, 19, 9.5, '#3b4152', 'rgba(5,7,12,0.7)');
      fillDiamond(ctx, 0, -H - 6, 18, 9, '#525a70', 'rgba(5,7,12,0.7)');
      fillDiamond(ctx, 0, -H - 9, 12, 6, '#626b84', 'rgba(5,7,12,0.6)');
    }
  } else if (prop.type === 'crate') {
    shadow(ctx, 17, 8, 0.44, 1, 2);
    const hw = 16, hh = 8, H = 24;
    const T = [0, -H - hh], R = [hw, -H], B = [0, -H + hh], L = [-hw, -H], Bg = [0, hh], Rg = [hw, 0], Lg = [-hw, 0];
    // Cara derecha.
    let g = ctx.createLinearGradient(0, -H, hw, 0); g.addColorStop(0, '#75522c'); g.addColorStop(1, '#51361c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,4,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    // Cara izquierda.
    g = ctx.createLinearGradient(-hw, 0, 0, 0); g.addColorStop(0, '#573a1e'); g.addColorStop(1, '#3d2814');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Tapa.
    g = ctx.createLinearGradient(-hw, -H - hh, hw, -H + hh); g.addColorStop(0, '#a17443'); g.addColorStop(1, '#7b562e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Tablas.
    ctx.strokeStyle = 'rgba(30,16,6,0.55)'; ctx.lineWidth = 1.1;
    for (const k of [0.33, 0.66]) {
      ctx.beginPath(); ctx.moveTo(lerp(L[0], T[0], k), lerp(L[1], T[1], k)); ctx.lineTo(lerp(B[0], R[0], k), lerp(B[1], R[1], k)); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30,16,6,0.45)';
    ctx.beginPath(); ctx.moveTo(lerp(B[0], R[0], 0.5), lerp(B[1], R[1], 0.5)); ctx.lineTo(lerp(Bg[0], Rg[0], 0.5), lerp(Bg[1], Rg[1], 0.5)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lerp(L[0], B[0], 0.5), lerp(L[1], B[1], 0.5)); ctx.lineTo(lerp(Lg[0], Bg[0], 0.5), lerp(Lg[1], Bg[1], 0.5)); ctx.stroke();
    // Refuerzos metálicos.
    ctx.strokeStyle = '#8a94a8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L[0] + 2, L[1] + 2); ctx.lineTo(B[0], B[1] + 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(R[0] - 2, R[1] + 2); ctx.lineTo(B[0] + 2, B[1] + 8); ctx.stroke();
    dot(ctx, T[0], T[1] + 2, 1.5, '#b9c0cc'); dot(ctx, R[0] - 3, R[1] + 2, 1.4, '#b9c0cc'); dot(ctx, L[0] + 3, L[1] + 2, 1.4, '#b9c0cc');
  } else if (prop.type === 'barrel') {
    shadow(ctx, 14, 6.5, 0.44, 1, 2);
    const g = ctx.createLinearGradient(-12, 0, 12, 0);
    g.addColorStop(0, '#6f4c2a'); g.addColorStop(0.38, '#9a6e3f'); g.addColorStop(1, '#4a311a');
    ctx.fillStyle = g; ctx.strokeStyle = 'rgba(18,10,4,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-9, -2); ctx.quadraticCurveTo(-14, -16, -9.5, -31); ctx.lineTo(9.5, -31); ctx.quadraticCurveTo(14, -16, 9, -2); ctx.quadraticCurveTo(0, 2, -9, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Duellas.
    ctx.strokeStyle = 'rgba(35,20,8,0.45)'; ctx.lineWidth = 1.1;
    for (const x of [-4.5, 0, 4.5]) { ctx.beginPath(); ctx.moveTo(x * 0.78, -30); ctx.quadraticCurveTo(x * 1.25, -16, x * 0.82, -2); ctx.stroke(); }
    // Aros.
    ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 3;
    for (const y of [-25, -9]) { ctx.beginPath(); ctx.moveTo(-11.4, y); ctx.quadraticCurveTo(0, y + 3.2, 11.4, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
    for (const y of [-26, -10]) { ctx.beginPath(); ctx.moveTo(-10.4, y); ctx.quadraticCurveTo(0, y + 3, 10.4, y); ctx.stroke(); }
    // Tapa.
    ctx.fillStyle = '#8c6238'; ctx.strokeStyle = 'rgba(18,10,4,0.75)'; ctx.beginPath(); ctx.ellipse(0, -31, 9.5, 4.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5d3f21'; ctx.beginPath(); ctx.ellipse(0, -31, 6.8, 3.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,180,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(-1, -32, 7.5, 3.5, 0, Math.PI, TAU); ctx.stroke();
  }
  ctx.restore();
}

export function drawChestSprite(ctx, gx, gy, chest, time) {
  const open = chest.opened ? clamp(chest.openT, 0, 1) : 0;
  const sw = Math.sin(time * 2 + chest.x) * 0.4;
  ctx.save();
  ctx.translate(gx, gy);
  shadow(ctx, 17, 8, 0.46, 1, 2);
  if (!chest.opened) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, -14, 28 + sw * 4, '255,190,80', 0.12 + 0.04 * Math.sin(time * 3 + chest.x));
    ctx.globalCompositeOperation = 'source-over';
  }
  // Caja inferior.
  const hw = 16, hh = 8, H = 13;
  const T = [0, -H - hh], R = [hw, -H], B = [0, -H + hh], L = [-hw, -H], Bg = [0, hh], Rg = [hw, 0], Lg = [-hw, 0];
  let g = ctx.createLinearGradient(0, -H, hw, 0); g.addColorStop(0, '#7b522c'); g.addColorStop(1, '#4e3219');
  ctx.fillStyle = g; ctx.strokeStyle = 'rgba(16,8,3,0.8)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  g = ctx.createLinearGradient(-hw, 0, 0, 0); g.addColorStop(0, '#5a3a1e'); g.addColorStop(1, '#3b2512');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Interior encendido si está abierto.
  if (open > 0.08) {
    ctx.save(); ctx.globalAlpha *= clamp(open * 1.5, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -15, 36, '255,200,90', 0.5); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#e8b34a'; ctx.beginPath(); ctx.ellipse(0, -15, 12, 5, 0, 0, TAU); ctx.fill();
    for (const [cx, cy, r] of [[-6, -16, 2.5], [0, -18, 3], [6, -15.5, 2.4]]) { ctx.fillStyle = '#ffe18a'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a5a1f'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }
  // Tapa abatible.
  ctx.save();
  ctx.translate(0, -H - hh * 0.35);
  ctx.rotate(-open * 1.02);
  const lg = ctx.createLinearGradient(0, -17, 0, 4); lg.addColorStop(0, '#a17341'); lg.addColorStop(1, '#6b4725');
  ctx.fillStyle = lg; ctx.strokeStyle = 'rgba(16,8,3,0.85)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-hw, -4); ctx.quadraticCurveTo(-hw + 1, -17, 0, -18); ctx.quadraticCurveTo(hw - 1, -17, hw, -4); ctx.lineTo(hw, 5); ctx.lineTo(0, 12); ctx.lineTo(-hw, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Bandas de hierro.
  ctx.fillStyle = '#6e778b'; ctx.strokeStyle = 'rgba(10,12,18,0.7)'; ctx.lineWidth = 1;
  for (const x of [-9.5, 9.5]) {
    ctx.beginPath(); ctx.moveTo(x - 2, -13); ctx.quadraticCurveTo(x - 1, -17, x, -17.5); ctx.lineTo(x + 2.5, -16.5); ctx.lineTo(x + 3, 6); ctx.lineTo(x - 1, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, -8); ctx.quadraticCurveTo(0, -17, 12, -8); ctx.stroke();
  // Cerradura.
  ctx.fillStyle = '#e6b34c'; ctx.strokeStyle = '#5b3a10'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(0, 3, 4.2, 0, TAU); ctx.fill(); ctx.stroke();
  dot(ctx, 0, 3, 1.5, '#4a2c0a');
  ctx.restore();
  ctx.restore();
}

export function drawStairsSprite(ctx, gx, gy, stairs, time) {
  const active = stairs.active;
  const isPortal = stairs.kind === 'portal';
  ctx.save();
  ctx.translate(gx, gy);
  if (isPortal) {
    if (!active) { ctx.restore(); return; }
    const pulse = 0.75 + 0.25 * Math.sin(time * 3);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 58 * pulse, '140,80,255', 0.42);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0d0a18'; ctx.beginPath(); ctx.ellipse(0, 0, 28, 14, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c58bff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 0, 28, 14, 0, 0, TAU); ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const a0 = time * (1.3 + k * 0.5) + k * 2.1, a1 = a0 + 1.7 + k * 0.4;
      ctx.strokeStyle = `rgba(${180 + k * 20},${100 + k * 35},255,${0.75 - k * 0.16})`; ctx.lineWidth = 2.6 - k * 0.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 23 - k * 5, 11.5 - k * 2.5, 0, a0, a1); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 23 - k * 5, 11.5 - k * 2.5, 0, a0 + Math.PI, a1 + Math.PI); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(230,205,255,0.65)'; ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.5, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = time * 1.4 + i * 1.26, rr = 12 + (i % 3) * 5;
      dot(ctx, Math.cos(a) * rr, Math.sin(a) * rr * 0.5 - 3 - (i % 2) * 4, 1.6, 'rgba(230,190,255,0.8)');
    }
    ctx.restore();
    return;
  }
  // Escalera descendente tallada en la piedra.
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 3, 33, 16, 0, 0, TAU); ctx.fill();
  fillDiamond(ctx, 0, 0, 30, 15, '#0f121a', 'rgba(6,8,13,0.9)');
  const cols = ['#4a5267', '#363c4e', '#272c3a', '#1b1f2b', '#11131c'];
  for (let i = 0; i < 5; i++) {
    const w = 26 - i * 4.2, h = 13 - i * 2.1, cy = i * 2.1;
    fillDiamond(ctx, 0, cy, w, h, cols[i], null);
    ctx.strokeStyle = 'rgba(200,210,235,0.2)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-w, cy); ctx.lineTo(0, cy - h); ctx.lineTo(w, cy); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.moveTo(-w, cy + 1); ctx.lineTo(0, cy + h + 1); ctx.lineTo(w, cy + 1); ctx.stroke();
  }
  // Postes laterales.
  for (const s of [-1, 1]) {
    const px = s * 26, py = -2;
    ctx.fillStyle = '#3e4455'; ctx.strokeStyle = '#0b0e15'; ctx.lineWidth = 1.2;
    rrect(ctx, px - 3, py - 18, 6, 21, 1.5); ctx.fill(); ctx.stroke();
    fillDiamond(ctx, px, py - 19, 5.5, 3, '#59627a', '#0b0e15');
    if (active) {
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, py - 26, 14, '255,170,70', 0.5 + 0.15 * Math.sin(time * 6 + s)); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffb24d'; ctx.beginPath(); ctx.ellipse(px, py - 26, 2.6, 4.6 + Math.sin(time * 11 + s) * 0.8, 0, 0, TAU); ctx.fill();
      dot(ctx, px, py - 25, 1.4, '#fff1c0');
    }
  }
  if (active) {
    const p = 0.6 + 0.4 * Math.sin(time * 4.5);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 2, 32, '255,185,80', 0.3 * p); ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const a = clamp(p - i * 0.22, 0, 1);
      ctx.strokeStyle = `rgba(255,210,120,${0.85 * a})`; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, 15 + i * 5); ctx.lineTo(0, 21 + i * 5); ctx.lineTo(8, 15 + i * 5); ctx.stroke();
    }
  } else {
    // Sello rojo mientras la sala siga maldita.
    const p = 0.55 + 0.2 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(230,95,82,${p})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 2, 17, 8.5, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -1); ctx.lineTo(8, 5); ctx.moveTo(8, -1); ctx.lineTo(-8, 5); ctx.stroke();
    dot(ctx, 0, 2, 2.6, `rgba(255,130,110,${p})`);
  }
  ctx.restore();
}

export function drawPickupSprite(ctx, gx, gy, p, time) {
  const z = p.z || 0;
  const bob = Math.sin(time * 3.4 + p.bob) * 1.4;
  const fade = p.life < 6 ? (0.45 + 0.55 * Math.abs(Math.sin(time * 8))) : 1;
  ctx.save();
  ctx.globalAlpha *= fade;
  // Sombra en el suelo.
  ctx.save();
  ctx.translate(gx, gy + 2);
  const sc = 1 / (1 + z * 0.06);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * sc})`; ctx.beginPath(); ctx.ellipse(0, 0, (p.kind === 'item' ? 12 : 7) * sc, (p.kind === 'item' ? 5.5 : 3.4) * sc, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.translate(gx, gy - z - 6 - bob);

  if (p.kind === 'coin') {
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 16, '255,195,80', 0.3); ctx.globalCompositeOperation = 'source-over';
    const sx = 0.35 + Math.abs(Math.cos(time * 5 + p.bob)) * 0.65;
    ctx.save(); ctx.scale(sx, 1);
    const g = ctx.createLinearGradient(-6, -6, 6, 6); g.addColorStop(0, '#fff0a8'); g.addColorStop(0.5, '#f0b83e'); g.addColorStop(1, '#9e651a');
    ctx.fillStyle = g; ctx.strokeStyle = '#5b370c'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,245,190,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, TAU); ctx.stroke();
    ctx.restore();
  } else if (p.kind === 'potion') {
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -2, 22, '110,240,160', 0.34); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#1c2b24'; ctx.lineWidth = 1.2;
    ctx.fillStyle = '#d8e2da'; rrect(ctx, -3, -11, 6, 5, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7c5a35'; rrect(ctx, -3.5, -13.5, 7, 3.2, 1); ctx.fill(); ctx.stroke();
    const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, 8); g.addColorStop(0, '#c6ffd9'); g.addColorStop(0.45, '#4fd18a'); g.addColorStop(1, '#1b7a50');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-3.2, -7); ctx.quadraticCurveTo(-9, 0, -6.5, 5); ctx.quadraticCurveTo(0, 9.5, 6.5, 5); ctx.quadraticCurveTo(9, 0, 3.2, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-3.2, -1, 1.5, 3.2, 0.4, 0, TAU); ctx.fill();
  } else if (p.item) {
    const col = p.item.color;
    // Haz de luz según rareza.
    const beam = ctx.createLinearGradient(0, -6, 0, -74);
    beam.addColorStop(0, col + 'aa'); beam.addColorStop(0.45, col + '33'); beam.addColorStop(1, col + '00');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(-12, -72); ctx.lineTo(12, -72); ctx.lineTo(5, -6); ctx.closePath(); ctx.fill();
    glow(ctx, 0, -14, 28, p.item.rarity === 'rare' ? '255,200,95' : p.item.rarity === 'magic' ? '100,170,255' : '220,225,235', 0.3);
    ctx.globalCompositeOperation = 'source-over';
    // Aro en el suelo.
    ctx.strokeStyle = col; ctx.globalAlpha *= 0.55; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 8, 13, 6, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(10,12,18,0.85)'; ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -17, 13, 0, TAU); ctx.fill(); ctx.stroke();
    drawItemIcon(ctx, p.item.slot, 0, -17, 19, col);
    if (p.item.rarity === 'rare') starBurst(ctx, 10, -28, 4 + Math.sin(time * 5 + p.bob) * 1.2, 4, 'rgba(255,226,150,0.9)');
  }
  ctx.restore();
}

export function drawTorchSprite(ctx, x, y, torch, time) {
  const f1 = Math.sin(time * 11 + torch.phase) * 0.5 + Math.sin(time * 17 + torch.phase * 2) * 0.5;
  const f2 = Math.sin(time * 7.3 + torch.phase * 1.7);
  ctx.save();
  ctx.translate(x, y);
  // Soporte de hierro y mango.
  ctx.strokeStyle = '#171a22'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(0, 2); ctx.stroke();
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, -5); ctx.stroke();
  ctx.fillStyle = '#2b2e3a'; ctx.strokeStyle = '#0b0d13'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(5, -5); ctx.lineTo(3.5, -1.5); ctx.lineTo(-3.5, -1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Llama.
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, f1 * 1.5, -16, 36 + f2 * 5, '255,145,55', 0.34 + f1 * 0.05);
  ctx.globalCompositeOperation = 'source-over';
  const fx = f1 * 1.6, fy = f2 * 1.5;
  ctx.fillStyle = '#ff7b24';
  ctx.beginPath(); ctx.moveTo(-4.5, -6); ctx.quadraticCurveTo(-7 + fx, -13, fx * 0.8, -22 - fy); ctx.quadraticCurveTo(7 + fx, -13, 4.5, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffbe45';
  ctx.beginPath(); ctx.moveTo(-3, -6); ctx.quadraticCurveTo(-4.2 + fx * 0.7, -12, fx * 0.6, -18 - fy * 0.7); ctx.quadraticCurveTo(4.2 + fx * 0.7, -12, 3, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff2c0';
  ctx.beginPath(); ctx.ellipse(fx * 0.4, -9.5, 1.8, 3.2 + f2 * 0.4, 0, 0, TAU); ctx.fill();
  // Chispas.
  dot(ctx, fx * 2 + 5, -20 - ((time * 22 + torch.phase * 13) % 16), 0.9, 'rgba(255,190,90,0.8)');
  dot(ctx, -fx * 2 - 4, -24 - ((time * 17 + torch.phase * 7) % 14), 0.7, 'rgba(255,150,70,0.7)');
  ctx.restore();
}
