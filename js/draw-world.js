// Level props, chests, stairs/portal, torches and pickups.
import { TAU, clamp, lerp, hash2 } from './utils.js';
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
    // Plinth.
    fillDiamond(ctx, 0, 0, 17, 8.5, '#262a35', 'rgba(5,7,12,0.7)');
    fillDiamond(ctx, 0, -7, 17, 8.5, '#434a5d', 'rgba(5,7,12,0.7)');
    // Gradient shaft.
    const sg = ctx.createLinearGradient(-9, 0, 9, 0);
    sg.addColorStop(0, '#5b6379'); sg.addColorStop(0.42, '#3d4354'); sg.addColorStop(1, '#222632');
    ctx.fillStyle = sg; ctx.fillRect(-8.5, -H, 17, H - 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(-8.5, -H, 17, H - 6);
    // Fluting.
    ctx.strokeStyle = 'rgba(8,10,16,0.36)'; ctx.lineWidth = 1.1;
    for (const x of [-4.5, -0.5, 3.5]) { ctx.beginPath(); ctx.moveTo(x, -H + 4); ctx.lineTo(x, -7); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(-6.5, -H + 4); ctx.lineTo(-6.5, -8); ctx.stroke();
    // Moss.
    ctx.fillStyle = 'rgba(74,116,86,0.5)';
    ctx.beginPath(); ctx.ellipse(-5, -10, 5, 4, 0.2, 0, TAU); ctx.fill();
    if (broken) {
      ctx.fillStyle = '#4a5266'; ctx.strokeStyle = 'rgba(5,7,12,0.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-8.5, -H); ctx.lineTo(-4, -H - 5); ctx.lineTo(0, -H - 1); ctx.lineTo(5, -H - 6); ctx.lineTo(8.5, -H); ctx.closePath(); ctx.fill(); ctx.stroke();
      fillDiamond(ctx, 0, -H, 7, 3.5, '#2c313f', 'rgba(5,7,12,0.5)');
    } else {
      // Capital.
      fillDiamond(ctx, 0, -H, 19, 9.5, '#3b4152', 'rgba(5,7,12,0.7)');
      fillDiamond(ctx, 0, -H - 6, 18, 9, '#525a70', 'rgba(5,7,12,0.7)');
      fillDiamond(ctx, 0, -H - 9, 12, 6, '#626b84', 'rgba(5,7,12,0.6)');
    }
  } else if (prop.type === 'crate') {
    shadow(ctx, 17, 8, 0.44, 1, 2);
    const hw = 16, hh = 8, H = 24;
    const T = [0, -H - hh], R = [hw, -H], B = [0, -H + hh], L = [-hw, -H], Bg = [0, hh], Rg = [hw, 0], Lg = [-hw, 0];
    // Right face.
    let g = ctx.createLinearGradient(0, -H, hw, 0); g.addColorStop(0, '#75522c'); g.addColorStop(1, '#51361c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,4,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    // Left face.
    g = ctx.createLinearGradient(-hw, 0, 0, 0); g.addColorStop(0, '#573a1e'); g.addColorStop(1, '#3d2814');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Lid.
    g = ctx.createLinearGradient(-hw, -H - hh, hw, -H + hh); g.addColorStop(0, '#a17443'); g.addColorStop(1, '#7b562e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Planks.
    ctx.strokeStyle = 'rgba(30,16,6,0.55)'; ctx.lineWidth = 1.1;
    for (const k of [0.33, 0.66]) {
      ctx.beginPath(); ctx.moveTo(lerp(L[0], T[0], k), lerp(L[1], T[1], k)); ctx.lineTo(lerp(B[0], R[0], k), lerp(B[1], R[1], k)); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30,16,6,0.45)';
    ctx.beginPath(); ctx.moveTo(lerp(B[0], R[0], 0.5), lerp(B[1], R[1], 0.5)); ctx.lineTo(lerp(Bg[0], Rg[0], 0.5), lerp(Bg[1], Rg[1], 0.5)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lerp(L[0], B[0], 0.5), lerp(L[1], B[1], 0.5)); ctx.lineTo(lerp(Lg[0], Bg[0], 0.5), lerp(Lg[1], Bg[1], 0.5)); ctx.stroke();
    // Metal reinforcements.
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
    // Staves.
    ctx.strokeStyle = 'rgba(35,20,8,0.45)'; ctx.lineWidth = 1.1;
    for (const x of [-4.5, 0, 4.5]) { ctx.beginPath(); ctx.moveTo(x * 0.78, -30); ctx.quadraticCurveTo(x * 1.25, -16, x * 0.82, -2); ctx.stroke(); }
    // Hoops.
    ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 3;
    for (const y of [-25, -9]) { ctx.beginPath(); ctx.moveTo(-11.4, y); ctx.quadraticCurveTo(0, y + 3.2, 11.4, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
    for (const y of [-26, -10]) { ctx.beginPath(); ctx.moveTo(-10.4, y); ctx.quadraticCurveTo(0, y + 3, 10.4, y); ctx.stroke(); }
    // Lid.
    ctx.fillStyle = '#8c6238'; ctx.strokeStyle = 'rgba(18,10,4,0.75)'; ctx.beginPath(); ctx.ellipse(0, -31, 9.5, 4.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5d3f21'; ctx.beginPath(); ctx.ellipse(0, -31, 6.8, 3.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,180,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(-1, -32, 7.5, 3.5, 0, Math.PI, TAU); ctx.stroke();
  } else if (prop.type === 'bookshelf') {
    drawBookshelf(ctx, prop);
  } else if (prop.type === 'weaponrack') {
    drawWeaponRack(ctx, prop);
  } else if (prop.type === 'table') {
    drawTable(ctx, prop, time);
  } else if (prop.type === 'statue') {
    drawStatue(ctx, prop);
  } else if (prop.type === 'altar') {
    drawAltar(ctx, prop, time);
  } else if (prop.type === 'goldpile') {
    drawGoldPile(ctx, prop, time);
  }
  ctx.restore();
}

// ============================================================
// Dungeon dressing sprites (bookshelves, racks, tables, statues, altars)
// ============================================================
function drawIsoPrism(ctx, hw, hh, yBase, height, cols) {
  const T = [0, yBase - height - hh], R = [hw, yBase - height], B = [0, yBase - height + hh], L = [-hw, yBase - height];
  const Bg = [0, yBase + hh], Rg = [hw, yBase], Lg = [-hw, yBase];
  const stroke = cols.stroke || 'rgba(8,5,10,0.8)';
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = stroke;
  ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath();
  ctx.fillStyle = cols.left; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.closePath();
  ctx.fillStyle = cols.right; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]); ctx.closePath();
  ctx.fillStyle = cols.top; ctx.fill(); ctx.stroke();
  return { T, R, B, L, Bg, Rg, Lg };
}

function wallFacePoint(topA, topB, height, u, v) {
  const x = lerp(topA[0], topB[0], u);
  const yTop = lerp(topA[1], topB[1], u);
  return [x, yTop + height * v];
}

function drawWallCabinet(ctx, prop, H, hw, hh) {
  const faceX = prop.wall !== 'y';
  const T = [0, -H - hh], R = [hw, -H], B = [0, -H + hh], L = [-hw, -H];
  const Bg = [0, hh], Rg = [hw, 0], Lg = [-hw, 0];
  shadow(ctx, 20, 8.5, 0.46, 1, 2);
  const topA = faceX ? B : L, topB = faceX ? R : B;
  const botA = faceX ? Bg : Lg, botB = faceX ? Rg : Bg;
  // Side panel (the face away from the room).
  const side = faceX ? [L, B, Bg, Lg] : [B, R, Rg, Bg];
  const sg = ctx.createLinearGradient(-hw, 0, hw, 0);
  sg.addColorStop(0, '#4a301b'); sg.addColorStop(0.5, '#352314'); sg.addColorStop(1, '#27180d');
  ctx.beginPath(); ctx.moveTo(side[0][0], side[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(side[i][0], side[i][1]);
  ctx.closePath(); ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = 'rgba(10,6,3,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
  // Plank lines on the side panel.
  ctx.strokeStyle = 'rgba(15,8,4,0.4)'; ctx.lineWidth = 1;
  for (const k of [0.33, 0.66]) {
    const a = wallFacePoint(side[0], side[1], H, k, 0.1), b = wallFacePoint(side[0], side[1], H, k, 0.9);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  // Open face frame.
  ctx.beginPath(); ctx.moveTo(topA[0], topA[1]); ctx.lineTo(topB[0], topB[1]); ctx.lineTo(botB[0], botB[1]); ctx.lineTo(botA[0], botA[1]); ctx.closePath();
  const fg = ctx.createLinearGradient(topA[0], 0, topB[0], 0);
  fg.addColorStop(0, '#6a4727'); fg.addColorStop(1, '#4a301b');
  ctx.fillStyle = fg; ctx.fill(); ctx.stroke();
  // Recessed dark interior.
  const quad = (u0, v0, u1, v1, fill, stroke) => {
    const a = wallFacePoint(topA, topB, H, u0, v0), b = wallFacePoint(topA, topB, H, u1, v0);
    const c = wallFacePoint(topA, topB, H, u1, v1), d = wallFacePoint(topA, topB, H, u0, v1);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };
  quad(0.07, 0.07, 0.93, 0.88, '#1a1009', 'rgba(8,5,3,0.8)');
  // Top cap.
  const tg = ctx.createLinearGradient(-hw, -H, hw, -H);
  tg.addColorStop(0, '#8d6238'); tg.addColorStop(0.5, '#6f4a29'); tg.addColorStop(1, '#4d321a');
  ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]); ctx.closePath();
  ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = 'rgba(10,6,3,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
  fillDiamond(ctx, 0, -H, hw - 4, hh - 2, 'rgba(35,20,10,0.3)', 'rgba(255,225,180,0.13)');
  return { T, R, B, L, Bg, Rg, Lg, topA, topB, quad, faceX, H };
}

function drawBookshelf(ctx, prop) {
  const H = 56, hw = 21, hh = 10.5;
  const c = drawWallCabinet(ctx, prop, H, hw, hh);
  const { topA, topB, quad } = c;
  // Shelf boards.
  for (const v of [0.33, 0.60, 0.875]) quad(0.07, v, 0.93, v + 0.028, '#7a5430', 'rgba(12,7,3,0.7)');
  // Books.
  const colors = ['#8f3c32', '#365f7e', '#7e6c2f', '#4e6f43', '#6c4176', '#9a8462', '#40506f', '#8b5a2a', '#55777a', '#7d3d55'];
  for (let row = 0; row < 3; row++) {
    const vTop = row === 0 ? 0.105 : row === 1 ? 0.375 : 0.64;
    const vBot = row === 0 ? 0.325 : row === 1 ? 0.595 : 0.87;
    let u = 0.10, bi = 0;
    while (u < 0.87 && bi < 13) {
      const hv = hash2(prop.tx * 17 + row * 7 + bi, prop.ty * 11 + prop.variant * 13, 311);
      const bw = 0.052 + hv * 0.05;
      if (u + bw > 0.895) break;
      const missing = prop.variant === 2 && hv < 0.22;
      if (!missing) {
        const bh = (0.58 + hash2(bi + row * 5, prop.tx + prop.ty * 3, 317) * 0.38) * (vBot - vTop);
        const topV = vBot - bh;
        const col = colors[Math.floor(hash2(bi + row, prop.tx * 3 + prop.ty, 331) * colors.length) % colors.length];
        quad(u, topV, u + bw, vBot, col, 'rgba(10,6,3,0.55)');
        if (hv > 0.52) {
          quad(u, topV + (vBot - topV) * 0.22, u + bw, topV + (vBot - topV) * 0.34, 'rgba(236,205,128,0.75)', null);
        }
      }
      u += bw + (missing ? 0.01 : 0.004);
      bi++;
    }
  }
  // Leaning book for the worn variant.
  if (prop.variant === 2) {
    const a = wallFacePoint(topA, topB, H, 0.72, 0.87), b = wallFacePoint(topA, topB, H, 0.79, 0.84);
    ctx.strokeStyle = '#8f3c32'; ctx.lineWidth = 3.5; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a[0], a[1] - 6); ctx.lineTo(b[0] - 3, b[1] - 1); ctx.stroke();
  }
  // Frame outline highlight.
  const p0 = c.topA, p1 = c.topB;
  ctx.strokeStyle = 'rgba(255,224,170,0.16)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
}

function drawWeaponRack(ctx, prop) {
  const H = 52, hw = 20, hh = 10;
  const c = drawWallCabinet(ctx, prop, H, hw, hh);
  const { topA, topB, quad } = c;
  // Back board + rails.
  quad(0.08, 0.09, 0.92, 0.86, '#2b1b0e', 'rgba(10,6,3,0.8)');
  quad(0.08, 0.30, 0.92, 0.34, '#6a4727', 'rgba(10,6,3,0.6)');
  quad(0.08, 0.66, 0.92, 0.70, '#5a3b21', 'rgba(10,6,3,0.6)');
  const pt = (u, v) => wallFacePoint(topA, topB, H, u, v);
  const steel = '#c4ccd9', steelDark = '#7f899c', wood = '#6b4728', gold = '#d3a550';
  const variant = prop.variant | 0;
  const drawSword = (u) => {
    const base = pt(u, 0.82), top = pt(u, 0.15);
    ctx.strokeStyle = steel; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base[0], base[1] - 2); ctx.lineTo(top[0], top[1]); ctx.stroke();
    ctx.strokeStyle = '#eef2f8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(base[0] - 0.5, base[1] - 2); ctx.lineTo(top[0] - 0.5, top[1]); ctx.stroke();
    const g = pt(u, 0.58);
    ctx.strokeStyle = gold; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(g[0] - 4, g[1] + 1); ctx.lineTo(g[0] + 4, g[1] - 1); ctx.stroke();
    const h1 = pt(u, 0.56), h2 = pt(u, 0.76);
    ctx.strokeStyle = wood; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(h1[0], h1[1] + 2); ctx.lineTo(h2[0], h2[1]); ctx.stroke();
    dot(ctx, h2[0], h2[1], 1.7, gold);
  };
  const drawSpear = (u) => {
    const base = pt(u, 0.86), top = pt(u, 0.08);
    ctx.strokeStyle = wood; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1] + 5); ctx.stroke();
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(top[0], top[1] - 4); ctx.lineTo(top[0] + 3.2, top[1] + 4); ctx.lineTo(top[0], top[1] + 8); ctx.lineTo(top[0] - 3.2, top[1] + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = steelDark; ctx.lineWidth = 0.8; ctx.stroke();
  };
  const drawAxe = (u) => {
    const base = pt(u, 0.86), top = pt(u, 0.16);
    ctx.strokeStyle = wood; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    ctx.fillStyle = steel; ctx.strokeStyle = steelDark; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(top[0] - 1, top[1] + 1); ctx.quadraticCurveTo(top[0] - 10, top[1] + 3, top[0] - 7, top[1] + 11); ctx.lineTo(top[0] - 1, top[1] + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  const drawShield = (u) => {
    const p = pt(u, 0.45);
    const g = ctx.createLinearGradient(p[0] - 7, p[1] - 9, p[0] + 7, p[1] + 9);
    g.addColorStop(0, '#5f4a8a'); g.addColorStop(1, '#33264f');
    ctx.fillStyle = g; ctx.strokeStyle = '#b8a06a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(p[0], p[1] - 1, 7.5, 9.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,200,140,0.65)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p[0], p[1] - 9); ctx.lineTo(p[0], p[1] + 7); ctx.moveTo(p[0] - 6, p[1] - 1); ctx.lineTo(p[0] + 6, p[1] - 1); ctx.stroke();
    dot(ctx, p[0], p[1] - 1, 2, gold);
  };
  if (variant === 0) { drawSword(0.27); drawSword(0.5); drawShield(0.76); }
  else if (variant === 1) { drawSpear(0.25); drawAxe(0.52); drawSpear(0.78); }
  else { drawAxe(0.27); drawShield(0.5); drawSword(0.76); }
}

function drawSmallCandle(ctx, x, y, time, phase) {
  ctx.fillStyle = '#d8cfb4'; ctx.strokeStyle = '#4a3d28'; ctx.lineWidth = 0.8;
  rrect(ctx, x - 2, y - 7, 4, 8, 1); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f0e6c8'; ctx.beginPath(); ctx.ellipse(x, y - 7, 2, 0.9, 0, 0, TAU); ctx.fill();
  const fl = 0.7 + 0.3 * Math.sin(time * 9 + phase);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - 10, 16, '255,170,70', 0.35 * fl); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.ellipse(x, y - 10, 1.6, 2.8 + fl * 0.5, 0, 0, TAU); ctx.fill();
  dot(ctx, x, y - 9.5, 0.9, '#fff1c0');
  ctx.restore();
}

function drawChair(ctx, x, y, face, variant) {
  ctx.save();
  ctx.translate(x, y);
  const wood = variant === 1 ? '#5c3d22' : '#6b4a2a';
  const dark = '#2f1d0e', hi = '#8f663d';
  ctx.strokeStyle = dark; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(-4, 7); ctx.moveTo(4, 1); ctx.lineTo(4, 7); ctx.stroke();
  // Seat.
  ctx.fillStyle = wood; ctx.strokeStyle = 'rgba(18,9,4,0.8)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(7, 0); ctx.lineTo(0, 4); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,225,180,0.12)';
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(4.5, -1.8); ctx.lineTo(0, 0.4); ctx.lineTo(-4.5, -1.8); ctx.closePath(); ctx.fill();
  // Backrest.
  ctx.fillStyle = wood; ctx.strokeStyle = dark; ctx.lineWidth = 1.1;
  if (face === -1) {
    rrect(ctx, -11, -16, 5, 17, 1.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hi; rrect(ctx, -10, -15, 3, 6, 1.2); ctx.fill();
  } else if (face === 1) {
    rrect(ctx, 6, -16, 5, 17, 1.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hi; rrect(ctx, 7, -15, 3, 6, 1.2); ctx.fill();
  } else if (face === 0) {
    rrect(ctx, -8, -19, 16, 8, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hi; rrect(ctx, -6, -18, 12, 2.5, 1.2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(-6, -3); ctx.moveTo(6, -12); ctx.lineTo(6, -3); ctx.stroke();
  } else {
    rrect(ctx, -8, -4, 16, 12, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hi; rrect(ctx, -6, -2, 12, 2, 1); ctx.fill();
  }
  ctx.restore();
}

function drawTable(ctx, prop, time) {
  const variant = prop.variant | 0;
  const hw = 19, hh = 9.5, H = 22;
  shadow(ctx, 25, 11, 0.42, 1, 3);
  // Chairs surrounding the table (part of the table prop).
  drawChair(ctx, -hw - 5, 2, -1, variant);
  drawChair(ctx, hw + 5, 2, 1, variant);
  drawChair(ctx, 0, -H + 2, 0, variant);
  // Legs.
  ctx.strokeStyle = '#2f1d0e'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-hw + 5, -H + 7); ctx.lineTo(-hw + 5, 5);
  ctx.moveTo(hw - 5, -H + 7); ctx.lineTo(hw - 5, 2);
  ctx.moveTo(0, -H + hh); ctx.lineTo(0, hh + 1);
  ctx.stroke();
  // Tabletop slab.
  drawIsoPrism(ctx, hw, hh, -H + 5, 5, { left: '#4a301b', right: '#5c3b20', top: '#7a5330', stroke: 'rgba(12,7,3,0.85)' });
  // Plank lines on the top.
  ctx.strokeStyle = 'rgba(35,18,7,0.45)'; ctx.lineWidth = 1.1;
  for (const k of [-0.35, 0.05, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(k * hw, -H - hh + Math.abs(k) * hh);
    ctx.lineTo(k * hw, -H + hh - Math.abs(k) * hh);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,225,180,0.12)';
  ctx.beginPath(); ctx.moveTo(0, -H - hh + 2); ctx.lineTo(hw - 4, -H); ctx.lineTo(0, -H - 2); ctx.lineTo(-hw + 4, -H); ctx.closePath(); ctx.fill();
  // Items on top (different per variant).
  const topY = -H;
  if (variant === 0) {
    drawSmallCandle(ctx, -7, topY - 2, time, prop.phase);
    // Closed book.
    ctx.fillStyle = '#7b3a30'; ctx.strokeStyle = '#2c130f'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(2, topY - 6); ctx.lineTo(11, topY - 2); ctx.lineTo(9, topY + 4); ctx.lineTo(0, topY + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6dcc0'; ctx.beginPath(); ctx.moveTo(3, topY - 4); ctx.lineTo(9.5, topY - 1); ctx.lineTo(8.3, topY + 2.5); ctx.lineTo(1.8, topY - 0.5); ctx.closePath(); ctx.fill();
  } else if (variant === 1) {
    // Open book and quill.
    ctx.fillStyle = '#e8dfc4'; ctx.strokeStyle = '#5b4a30'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-10, topY - 4); ctx.lineTo(-1, topY - 1); ctx.lineTo(8, topY - 3); ctx.lineTo(9, topY + 3); ctx.lineTo(0, topY + 5); ctx.lineTo(-9, topY + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,70,45,0.7)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(0, topY - 1); ctx.lineTo(0, topY + 5); ctx.moveTo(-7, topY - 1.5); ctx.lineTo(-1, topY + 0.5); ctx.moveTo(1, topY + 0.5); ctx.lineTo(7, topY - 1.5); ctx.stroke();
    ctx.strokeStyle = '#d8cfb8'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(8, topY - 2); ctx.quadraticCurveTo(13, topY - 12, 15, topY - 15); ctx.stroke();
  } else {
    // Goblet and cheese / scroll.
    drawSmallCandle(ctx, -8, topY - 2, time, prop.phase);
    ctx.fillStyle = '#c9a24a'; ctx.strokeStyle = '#5b3f14'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(4, topY - 7); ctx.lineTo(10, topY - 5); ctx.lineTo(8, topY + 1); ctx.lineTo(5, topY + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    dot(ctx, 7, topY - 2, 1.4, '#7a2f2f');
    ctx.fillStyle = '#d9c9a0'; ctx.strokeStyle = '#6e5a36'; ctx.lineWidth = 0.8;
    rrect(ctx, 0, topY - 5, 12, 4, 1.5); ctx.fill(); ctx.stroke();
  }
  if (variant === 2) drawChair(ctx, 3, 11, 2, variant);
}

function drawStatue(ctx, prop) {
  const broken = prop.variant === 2;
  const variant = prop.variant | 0;
  shadow(ctx, 17, 8, 0.48, 1, 2);
  fillDiamond(ctx, 0, 0, 17, 8.5, '#262b36', 'rgba(5,7,12,0.75)');
  fillDiamond(ctx, 0, -5, 16, 8, '#4a5266', 'rgba(5,7,12,0.75)');
  const ped = drawIsoPrism(ctx, 13, 6.5, -4, 15, { left: '#333849', right: '#454c61', top: '#69718a', stroke: 'rgba(5,7,12,0.75)' });
  const baseY = -19;
  ctx.save();
  ctx.translate(0, baseY);
  const stone = '#5d6479', stoneLight = '#7b849c', stoneDark = '#393e50';
  const outline = 'rgba(5,7,12,0.75)';
  if (broken) {
    // Cracked lower body and rubble.
    ctx.fillStyle = stone; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, -14); ctx.lineTo(0, -9); ctx.lineTo(4, -16); ctx.lineTo(8, -6); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(-7.5, -9); ctx.lineTo(-4, -13); ctx.lineTo(-0.5, -9); ctx.lineTo(-4, -7); ctx.closePath(); ctx.fill();
    // Fallen head.
    ctx.fillStyle = stoneLight; ctx.strokeStyle = outline;
    ctx.beginPath(); ctx.ellipse(13, -3, 4.5, 4, 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = stoneDark; ctx.beginPath(); ctx.arc(14.5, -3.5, 1.1, 0, TAU); ctx.fill();
    // Rubble chunks.
    ctx.fillStyle = stoneDark;
    for (const [bx, by, br] of [[-13, -1, 2.4], [9, 1, 2], [-6, -2, 1.8]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); }
  } else if (variant === 1) {
    // Armoured knight with shield and sword.
    ctx.fillStyle = stoneDark; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-6, -17); ctx.lineTo(6, -17); ctx.lineTo(8, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    const bg = ctx.createLinearGradient(-9, -36, 9, -18);
    bg.addColorStop(0, stoneLight); bg.addColorStop(0.5, stone); bg.addColorStop(1, stoneDark);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(-8, -17); ctx.lineTo(-10, -29); ctx.lineTo(-6, -36); ctx.lineTo(0, -33); ctx.lineTo(6, -36); ctx.lineTo(10, -29); ctx.lineTo(8, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Pauldrons.
    ctx.fillStyle = stoneLight;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 10, -30, 4.2, 3.6, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    // Helmet.
    ctx.fillStyle = stone; ctx.beginPath(); ctx.ellipse(0, -39, 5.6, 6.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = stoneDark; ctx.fillRect(-4, -40, 8, 1.6);
    ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(2, -49); ctx.lineTo(-1, -48); ctx.closePath(); ctx.fill();
    // Shield on the left.
    ctx.fillStyle = '#4a5266'; ctx.strokeStyle = '#8f98b0'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(-10, -18, 6, 9, 0.1, 0, TAU); ctx.fill(); ctx.stroke();
    dot(ctx, -10, -18, 1.8, stoneLight);
    // Sword held point-down on the right.
    ctx.strokeStyle = '#aeb7cc'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(11, -24); ctx.lineTo(12, -4); ctx.stroke();
    ctx.strokeStyle = stoneLight; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(7, -25); ctx.lineTo(15, -26); ctx.stroke();
  } else {
    // Hooded mourner with clasped hands.
    const rg = ctx.createLinearGradient(-10, -32, 10, 0);
    rg.addColorStop(0, stoneLight); rg.addColorStop(0.45, stone); rg.addColorStop(1, stoneDark);
    ctx.fillStyle = rg; ctx.strokeStyle = outline; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-7, -22); ctx.lineTo(-5, -31); ctx.lineTo(0, -35); ctx.lineTo(5, -31); ctx.lineTo(7, -22); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cloak folds.
    ctx.strokeStyle = 'rgba(20,24,36,0.45)'; ctx.lineWidth = 1.1;
    for (const fx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(fx * 0.7, -24); ctx.lineTo(fx, -3); ctx.stroke(); }
    // Hood and shadowed face.
    ctx.fillStyle = stone; ctx.strokeStyle = outline;
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.quadraticCurveTo(-8, -40, -6, -30); ctx.quadraticCurveTo(0, -33, 6, -30); ctx.quadraticCurveTo(8, -40, 0, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a1d28'; ctx.beginPath(); ctx.ellipse(0, -37, 3.2, 4.4, 0, 0, TAU); ctx.fill();
    // Clasped hands.
    ctx.fillStyle = stoneLight; ctx.beginPath(); ctx.ellipse(0, -23, 3.2, 2.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // Weathering: cracks and moss.
  ctx.strokeStyle = 'rgba(15,18,28,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(1, 6); ctx.lineTo(-1, 12); ctx.stroke();
  ctx.fillStyle = 'rgba(74,116,86,0.5)';
  ctx.beginPath(); ctx.ellipse(-6, 2, 5, 2.4, 0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, -8, 3.5, 2, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawAltar(ctx, prop, time) {
  const used = !!prop.used;
  const trap = used && prop.outcome === 'trap';
  const heal = used && !trap;
  const H = 19;
  shadow(ctx, 21, 9.5, 0.5, 1, 2);
  // Aura around the top.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (!used) {
    const fl = 0.75 + 0.25 * Math.sin(time * 5 + prop.phase);
    glow(ctx, 0, -H - 7, 34, '255,185,95', 0.18 * fl);
  } else if (heal) {
    const fl = 0.7 + 0.3 * Math.sin(time * 2.4 + prop.phase);
    glow(ctx, 0, -H - 6, 30, '150,235,170', 0.13 * fl);
  }
  ctx.restore();
  // Step + block + slab.
  drawIsoPrism(ctx, 20, 10, 3, 4, { left: trap ? '#302c34' : '#343a4b', right: trap ? '#3b3640' : '#41485c', top: trap ? '#4d4854' : '#575f77' });
  const block = drawIsoPrism(ctx, 16, 8, -1, 16, {
    left: trap ? '#2e2a30' : '#3c4154', right: trap ? '#3d3641' : '#4c5369', top: trap ? '#4a4550' : '#5c647c',
  });
  drawIsoPrism(ctx, 18, 9, -15, 4, {
    left: trap ? '#40363f' : '#4b5166', right: trap ? '#4d414c' : '#5c647b', top: trap ? '#5f5663' : '#7c859f',
  });
  // Runes on the front faces.
  const runeCol = !used ? `rgba(255,196,110,${0.55 + 0.25 * Math.sin(time * 3 + prop.phase)})` : heal ? 'rgba(150,240,170,0.85)' : 'rgba(150,60,60,0.32)';
  ctx.strokeStyle = runeCol; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  const { Bg, Rg, Lg, B } = block;
  const facePt = (side, u, v) => side
    ? [lerp(Bg[0], Rg[0], u), lerp(Bg[1], Rg[1], u) - 13 + v * 11]
    : [lerp(Lg[0], Bg[0], u), lerp(Lg[1], Bg[1], u) - 13 + v * 11];
  const glyphs = [
    [0.25, 0.2, 0.25, 0.8], [0.33, 0.25, 0.4, 0.75], [0.6, 0.2, 0.6, 0.8], [0.52, 0.5, 0.68, 0.5],
    [0.75, 0.25, 0.85, 0.5, 0.75, 0.75],
  ];
  for (const side of [0, 1]) {
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const g = glyphs[(k + side * 2) % glyphs.length];
      const a = facePt(side, g[0], g[1]), b = facePt(side, g[2], g[3]);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      if (g.length > 4) { const c = facePt(side, g[4], g[5]); ctx.moveTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); }
    }
    ctx.stroke();
  }
  // Cracked runes and dark cracks after a trap.
  if (trap) {
    ctx.strokeStyle = 'rgba(10,8,12,0.75)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-12, -15); ctx.lineTo(-8, -8); ctx.lineTo(-10, -2); ctx.lineTo(-5, 1);
    ctx.moveTo(9, -14); ctx.lineTo(5, -9); ctx.lineTo(8, -3);
    ctx.stroke();
  }
  // Top of the slab.
  const topY = -19;
  fillDiamond(ctx, 0, topY, 15, 7.5, trap ? '#4c4552' : '#79829b', 'rgba(8,5,12,0.7)');
  fillDiamond(ctx, 0, topY, 11, 5.5, trap ? '#3a3440' : '#5d657d', null);
  // Bowl with embers / blessed water.
  ctx.fillStyle = trap ? '#2b2530' : heal ? '#9be6b0' : '#6b4a2a';
  ctx.strokeStyle = 'rgba(8,5,12,0.8)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, topY - 2, 5.6, 2.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = trap ? '#1b1720' : heal ? '#3fd18a' : '#ffcf7a';
  ctx.beginPath(); ctx.ellipse(0, topY - 3, 3.8, 1.6, 0, 0, TAU); ctx.fill();
  // Candles.
  const candles = [[-10, topY - 1], [10, topY - 1], [-6, topY + 3]];
  for (const [cx, cy] of candles) {
    ctx.fillStyle = trap ? '#4a4650' : '#d8cfb4'; ctx.strokeStyle = '#3a2e1f'; ctx.lineWidth = 0.8;
    ctx.save(); ctx.translate(cx, cy);
    if (trap) ctx.rotate(cx < 0 ? -0.25 : 0.2);
    rrect(ctx, -1.7, -7, 3.4, 8, 1); ctx.fill(); ctx.stroke();
    if (!trap) {
      const fl = 0.7 + 0.3 * Math.sin(time * 10 + prop.phase + cx);
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 0, -10, 12, heal ? '150,235,170' : '255,170,70', 0.38 * fl);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = heal ? '#9ff0b8' : '#ffb347';
      ctx.beginPath(); ctx.ellipse(0, -10, 1.5, 2.6 + fl * 0.5, 0, 0, TAU); ctx.fill();
      dot(ctx, 0, -9.5, 0.8, '#fff1c0');
    }
    ctx.restore();
  }
  if (trap) {
    // Wisps of smoke.
    ctx.strokeStyle = 'rgba(160,150,170,0.28)'; ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) {
      const sx = k ? 10 : -10, sy = topY - 8;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 4 + Math.sin(time * 1.5 + k) * 2, sy - 7, sx - 1, sy - 13);
      ctx.stroke();
    }
  }
}

function drawGoldPile(ctx, prop, time) {
  const v = prop.variant | 0;
  shadow(ctx, 13, 6.2, 0.34, 1, 2);
  const coinCols = ['#ffd76a', '#efb84a', '#c98e2e', '#fff0b0'];
  // Small heap of gold.
  ctx.fillStyle = '#b9822a'; ctx.strokeStyle = 'rgba(60,35,8,0.8)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.ellipse(0, -5, v === 2 ? 10 : 12, 5.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8ad3f';
  ctx.beginPath(); ctx.ellipse(-2, -6.5, 8, 3.8, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,190,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(-3, -7.6, 5, 2.1, 0.12, Math.PI, TAU); ctx.stroke();
  // Scattered coins around the heap.
  const offsets = [[-10, 1], [-6, 3], [1, 3], [7, 2], [11, 0], [-3, -1], [4, -2], [8, -3]];
  for (let k = 0; k < offsets.length; k++) {
    const [ox, oy] = offsets[k];
    ctx.fillStyle = coinCols[k % coinCols.length];
    ctx.beginPath(); ctx.ellipse(ox, oy, 3, 1.5, k % 2 ? 0.2 : -0.16, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,35,8,0.65)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  if (v === 1) {
    // A couple of gems among the coins.
    const gems = [[-6, -4, '#d64b5c'], [5, -5, '#4f9dd6'], [0, -9, '#8fd16b']];
    for (const [gx, gy, col] of gems) {
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(20,12,8,0.7)'; ctx.lineWidth = 0.8;
      diamondPath(ctx, gx, gy, 2.6, 2.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(gx - 0.8, gy - 0.7, 0.7, 0, TAU); ctx.fill();
    }
  } else if (v === 2) {
    // Small golden idol / chalice on top.
    ctx.fillStyle = '#f2c95d'; ctx.strokeStyle = 'rgba(60,35,8,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(4, -9); ctx.lineTo(2.2, -14); ctx.lineTo(-2.2, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -15, 4.8, 2.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    dot(ctx, 0, -15, 1.2, '#fff1b0');
  }
  // Animated glint.
  const glint = 0.5 + 0.5 * Math.sin(time * 3.2 + prop.phase);
  if (glint > 0.7) {
    const a = (glint - 0.7) * 2.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,244,180,${a})`; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-2, -11); ctx.lineTo(-2, -7);
    ctx.moveTo(-4, -9); ctx.lineTo(0, -9);
    ctx.stroke();
    ctx.restore();
  }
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
  // Lower box.
  const hw = 16, hh = 8, H = 13;
  const T = [0, -H - hh], R = [hw, -H], B = [0, -H + hh], L = [-hw, -H], Bg = [0, hh], Rg = [hw, 0], Lg = [-hw, 0];
  let g = ctx.createLinearGradient(0, -H, hw, 0); g.addColorStop(0, '#7b522c'); g.addColorStop(1, '#4e3219');
  ctx.fillStyle = g; ctx.strokeStyle = 'rgba(16,8,3,0.8)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  g = ctx.createLinearGradient(-hw, 0, 0, 0); g.addColorStop(0, '#5a3a1e'); g.addColorStop(1, '#3b2512');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Lit interior when open.
  if (open > 0.08) {
    ctx.save(); ctx.globalAlpha *= clamp(open * 1.5, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -15, 36, '255,200,90', 0.5); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#e8b34a'; ctx.beginPath(); ctx.ellipse(0, -15, 12, 5, 0, 0, TAU); ctx.fill();
    for (const [cx, cy, r] of [[-6, -16, 2.5], [0, -18, 3], [6, -15.5, 2.4]]) { ctx.fillStyle = '#ffe18a'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a5a1f'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }
  // Hinged lid.
  ctx.save();
  ctx.translate(0, -H - hh * 0.35);
  ctx.rotate(-open * 1.02);
  const lg = ctx.createLinearGradient(0, -17, 0, 4); lg.addColorStop(0, '#a17341'); lg.addColorStop(1, '#6b4725');
  ctx.fillStyle = lg; ctx.strokeStyle = 'rgba(16,8,3,0.85)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-hw, -4); ctx.quadraticCurveTo(-hw + 1, -17, 0, -18); ctx.quadraticCurveTo(hw - 1, -17, hw, -4); ctx.lineTo(hw, 5); ctx.lineTo(0, 12); ctx.lineTo(-hw, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Iron bands.
  ctx.fillStyle = '#6e778b'; ctx.strokeStyle = 'rgba(10,12,18,0.7)'; ctx.lineWidth = 1;
  for (const x of [-9.5, 9.5]) {
    ctx.beginPath(); ctx.moveTo(x - 2, -13); ctx.quadraticCurveTo(x - 1, -17, x, -17.5); ctx.lineTo(x + 2.5, -16.5); ctx.lineTo(x + 3, 6); ctx.lineTo(x - 1, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, -8); ctx.quadraticCurveTo(0, -17, 12, -8); ctx.stroke();
  // Lock.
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
  // Descending staircase carved into the stone.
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
  // Side posts.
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
    // Red seal while the room remains cursed.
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
  // Ground shadow.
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
    // Light beam by rarity.
    const beam = ctx.createLinearGradient(0, -6, 0, -74);
    beam.addColorStop(0, col + 'aa'); beam.addColorStop(0.45, col + '33'); beam.addColorStop(1, col + '00');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(-12, -72); ctx.lineTo(12, -72); ctx.lineTo(5, -6); ctx.closePath(); ctx.fill();
    glow(ctx, 0, -14, 28, p.item.rarity === 'rare' ? '255,200,95' : p.item.rarity === 'magic' ? '100,170,255' : '220,225,235', 0.3);
    ctx.globalCompositeOperation = 'source-over';
    // Ring on the ground.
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
  // Iron bracket and handle.
  ctx.strokeStyle = '#171a22'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(0, 2); ctx.stroke();
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, -5); ctx.stroke();
  ctx.fillStyle = '#2b2e3a'; ctx.strokeStyle = '#0b0d13'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(5, -5); ctx.lineTo(3.5, -1.5); ctx.lineTo(-3.5, -1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  // Flame.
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
  // Sparks.
  dot(ctx, fx * 2 + 5, -20 - ((time * 22 + torch.phase * 13) % 16), 0.9, 'rgba(255,190,90,0.8)');
  dot(ctx, -fx * 2 - 4, -24 - ((time * 17 + torch.phase * 7) % 14), 0.7, 'rgba(255,150,70,0.7)');
  ctx.restore();
}
