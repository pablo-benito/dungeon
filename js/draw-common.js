// Utilidades de dibujo compartidas por los sprites procedurales.
import { TAU, clamp } from './utils.js';

export function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

export function shadow(ctx, rx, ry, alpha = 0.45, x = 0, y = 2) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
}

export function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

export function glow(ctx, x, y, r, rgb, alpha = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.45, `rgba(${rgb},${alpha * 0.38})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

export function drawHealthBar(ctx, x, y, w, h, ratio, color, bg = 'rgba(5,7,11,0.82)') {
  ctx.fillStyle = bg;
  rrect(ctx, x - w / 2 - 1, y - 1, w + 2, h + 2, 3); ctx.fill();
  if (ratio > 0) {
    ctx.fillStyle = color;
    rrect(ctx, x - w / 2, y, Math.max(2, w * clamp(ratio, 0, 1)), h, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    rrect(ctx, x - w / 2, y, Math.max(2, w * clamp(ratio, 0, 1)), Math.max(1, h * 0.4), 2); ctx.fill();
  }
}

export function drawItemIcon(ctx, slot, x, y, s, color = '#f2c15c') {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (slot === 'weapon') {
    ctx.rotate(-Math.PI / 4);
    ctx.strokeStyle = '#e4e8f0'; ctx.lineWidth = s * 0.16;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.55); ctx.lineTo(0, s * 0.2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = s * 0.15;
    ctx.beginPath(); ctx.moveTo(-s * 0.24, s * 0.18); ctx.lineTo(s * 0.24, s * 0.18); ctx.stroke();
    ctx.strokeStyle = '#7a4e2a'; ctx.lineWidth = s * 0.13;
    ctx.beginPath(); ctx.moveTo(0, s * 0.2); ctx.lineTo(0, s * 0.52); ctx.stroke();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, s * 0.58, s * 0.09, 0, TAU); ctx.fill();
  } else if (slot === 'armor') {
    ctx.fillStyle = '#8f9bb3'; ctx.strokeStyle = '#dfe5ef'; ctx.lineWidth = s * 0.07;
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.42); ctx.lineTo(-s * 0.15, -s * 0.5); ctx.lineTo(0, -s * 0.38);
    ctx.lineTo(s * 0.15, -s * 0.5); ctx.lineTo(s * 0.36, -s * 0.42); ctx.lineTo(s * 0.44, -s * 0.12);
    ctx.lineTo(s * 0.28, -s * 0.05); ctx.lineTo(s * 0.27, s * 0.46); ctx.lineTo(-s * 0.27, s * 0.46);
    ctx.lineTo(-s * 0.28, -s * 0.05); ctx.lineTo(-s * 0.44, -s * 0.12); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = s * 0.11;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.36); ctx.moveTo(-s * 0.15, -s * 0.08); ctx.lineTo(s * 0.15, -s * 0.08); ctx.stroke();
  } else {
    ctx.strokeStyle = color; ctx.lineWidth = s * 0.13;
    ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.3, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#9be7ff';
    ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.2, -s * 0.28); ctx.lineTo(0, -s * 0.02); ctx.lineTo(-s * 0.2, -s * 0.28); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9f4ff'; ctx.lineWidth = s * 0.05; ctx.stroke();
  }
  ctx.restore();
}

export function starBurst(ctx, x, y, r, points, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.42;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}
