// Ground attack telegraphs: cones, area circles, projectile lines and summoning runes.
import { HW, HH, TAU, clamp, isoX, isoY } from './utils.js';
import { isFloor } from './dungeon.js';

const KX = HW * Math.SQRT2, KY = HH * Math.SQRT2;

function S(origin, wx, wy) { return [origin.x + isoX(wx, wy), origin.y + isoY(wx, wy)]; }

function rayLength(d, x, y, dx, dy, maxDist) {
  for (let s = 0.3; s <= maxDist; s += 0.25) {
    const tx = Math.floor(x + dx * s), ty = Math.floor(y + dy * s);
    if (!isFloor(d, tx, ty)) return Math.max(0.4, s - 0.25);
  }
  return maxDist;
}

function drawWedge(ctx, origin, ex, ey, dirX, dirY, reach, half, alpha, rgb = '242,86,68') {
  const base = Math.atan2(dirY, dirX);
  const [sx, sy] = S(origin, ex, ey);
  ctx.beginPath(); ctx.moveTo(sx, sy);
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const a = base - half + (i / N) * half * 2;
    const [px, py] = S(origin, ex + Math.cos(a) * reach, ey + Math.sin(a) * reach);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(${rgb},${0.08 + alpha * 0.22})`; ctx.fill();
  ctx.strokeStyle = `rgba(${rgb},${0.45 + alpha * 0.45})`; ctx.lineWidth = 1.8; ctx.stroke();
  // Highlighted leading edge.
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = base - half + (i / N) * half * 2;
    const rr = reach * (0.55 + 0.45 * alpha);
    const [px, py] = S(origin, ex + Math.cos(a) * rr, ey + Math.sin(a) * rr);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = `rgba(255,180,140,${0.25 + alpha * 0.5})`; ctx.lineWidth = 2.6; ctx.stroke();
}

function drawCircleTelegraph(ctx, origin, cx, cy, radius, progress, time, rgb = '240,84,62') {
  const [sx, sy] = S(origin, cx, cy);
  const rx = radius * KX, ry = radius * KY;
  // Slight lift so it reads clearly over the floor.
  ctx.save();
  ctx.translate(sx, sy - 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  g.addColorStop(0, `rgba(${rgb},${0.26 + progress * 0.22})`);
  g.addColorStop(0.7, `rgba(${rgb},${0.16 + progress * 0.2})`);
  g.addColorStop(1, `rgba(${rgb},${0.05})`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(${rgb},0.9)`; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke();
  // Inner ring that grows with charge time.
  ctx.strokeStyle = `rgba(255,205,160,${0.55 + 0.35 * progress})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx * (0.2 + 0.8 * progress), ry * (0.2 + 0.8 * progress), 0, 0, TAU); ctx.stroke();
  // Centre mark.
  ctx.strokeStyle = `rgba(255,190,160,${0.5 + progress * 0.4})`; ctx.lineWidth = 1.6;
  const crx = 7, cry = 3.5;
  ctx.beginPath(); ctx.moveTo(-crx, 0); ctx.lineTo(crx, 0); ctx.moveTo(0, -cry); ctx.lineTo(0, cry); ctx.stroke();
  // Spinning sectors.
  ctx.setLineDash([8, 10]); ctx.lineDashOffset = -time * 22;
  ctx.strokeStyle = `rgba(${rgb},0.38)`; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, 0, rx + 4, ry + 2, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawLineTelegraph(ctx, origin, x, y, dx, dy, len, progress, time, rgb = '170,140,255', width = 2) {
  const [sx, sy] = S(origin, x, y);
  const [ex, ey] = S(origin, x + dx * len, y + dy * len);
  ctx.save();
  ctx.strokeStyle = `rgba(${rgb},${0.16 + progress * 0.16})`; ctx.lineWidth = width * 5.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb},${0.55 + progress * 0.35})`; ctx.lineWidth = width; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -time * 40;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead.
  const ang = Math.atan2(ey - sy, ex - sx);
  ctx.fillStyle = `rgba(235,220,255,${0.6 + progress * 0.35})`;
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(ang) * 9, ey + Math.sin(ang) * 9);
  ctx.lineTo(ex + Math.cos(ang + 2.5) * 8, ey + Math.sin(ang + 2.5) * 8);
  ctx.lineTo(ex + Math.cos(ang - 2.5) * 8, ey + Math.sin(ang - 2.5) * 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawTelegraphs(ctx, game, origin, time) {
  const d = game.dungeon;
  for (const e of game.enemies) {
    if (!e.alive || e.state !== 'attack' || e.windupT <= 0) continue;
    const etx = Math.floor(clamp(e.x, 0, d.width - 1)), ety = Math.floor(clamp(e.y, 0, d.height - 1));
    if (!d.lit[ety * d.width + etx]) continue;
    const p = clamp(1 - e.windupT / Math.max(0.01, e.windupTotal), 0, 1);
    if (e.type === 'goblin') {
      drawWedge(ctx, origin, e.x, e.y, e.aimDirX, e.aimDirY, 1.38, 0.62, p, '244,92,70');
    } else if (e.type === 'orc') {
      drawCircleTelegraph(ctx, origin, e.lockX, e.lockY, 1.48, p, time, '242,92,56');
    } else if (e.type === 'skeleton') {
      const len = rayLength(d, e.x, e.y, e.aimDirX, e.aimDirY, 7.4);
      drawLineTelegraph(ctx, origin, e.x, e.y, e.aimDirX, e.aimDirY, len, p, time, '176,144,255', 2.2);
      const [sx, sy] = S(origin, e.x, e.y);
      ctx.save(); ctx.strokeStyle = `rgba(190,160,255,${0.4 + 0.4 * p})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy, 15 * (0.6 + 0.4 * p), 7.5 * (0.6 + 0.4 * p), 0, 0, TAU); ctx.stroke(); ctx.restore();
    } else if (e.type === 'chaos') {
      drawWedge(ctx, origin, e.x, e.y, e.aimDirX, e.aimDirY, 1.78, 0.95, p, '255,104,44');
    } else if (e.type === 'boss') {
      if (e.attackKind === 'cleave') {
        drawCircleTelegraph(ctx, origin, e.x, e.y, 2.55, p, time, e.enraged ? '255,74,64' : '214,72,96');
      } else if (e.attackKind === 'fan') {
        const base = Math.atan2(e.aimDirY, e.aimDirX);
        // Fan cone.
        const [sx, sy] = S(origin, e.x, e.y);
        ctx.save();
        const half = 3 * 0.175;
        ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let i = 0; i <= 16; i++) { const a = base - half + (i / 16) * half * 2; const [px, py] = S(origin, e.x + Math.cos(a) * 7, e.y + Math.sin(a) * 7); ctx.lineTo(px, py); }
        ctx.closePath(); ctx.fillStyle = `rgba(190,90,245,${0.05 + p * 0.1})`; ctx.fill();
        ctx.restore();
        for (let k = -3; k <= 3; k++) {
          const a = base + k * 0.175;
          const dx = Math.cos(a), dy = Math.sin(a);
          const len = rayLength(d, e.x, e.y, dx, dy, 7.2);
          drawLineTelegraph(ctx, origin, e.x, e.y, dx, dy, len, p, time, e.enraged ? '255,120,170' : '205,130,255', 1.8);
        }
      } else if (e.attackKind === 'summon') {
        for (const pt of e.summonPts) {
          const [sx, sy] = S(origin, pt.x, pt.y);
          const rx = 0.58 * KX, ry = 0.58 * KY;
          ctx.save(); ctx.translate(sx, sy - 1);
          ctx.fillStyle = `rgba(150,74,235,${0.14 + p * 0.2})`; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = `rgba(214,150,255,${0.65 + p * 0.3})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke();
          ctx.setLineDash([6, 5]); ctx.lineDashOffset = time * 30;
          ctx.strokeStyle = 'rgba(255,210,255,0.7)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.68, ry * 0.68, 0, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = `rgba(255,220,255,${0.5 + p * 0.4})`; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.ellipse(0, 0, rx * (0.2 + 0.8 * p), ry * (0.2 + 0.8 * p), 0, 0, TAU); ctx.stroke();
          // Summoning star.
          ctx.beginPath();
          for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU * 2 / 5; const x = Math.cos(a) * rx * 0.5, y = Math.sin(a) * ry * 0.5; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
          ctx.closePath(); ctx.strokeStyle = `rgba(230,180,255,${0.35 + p * 0.5})`; ctx.lineWidth = 1.3; ctx.stroke();
          ctx.restore();
        }
      }
    }
  }
}
