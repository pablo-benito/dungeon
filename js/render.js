// Main renderer: fog-mask compositing, depth sorting, effects and minimap.
import { HW, HH, TW, TH, WALL_H, SLAB, TAU, clamp, isoX, isoY, invIsoX, invIsoY } from './utils.js';
import { T_FLOOR, T_WALL, isDrawableWall, isFloor } from './dungeon.js';
import { drawHeroSprite, drawHeroGhost } from './draw-hero.js';
import { drawEnemySprite, drawProjectileSprite } from './draw-enemies.js';
import { drawPropSprite, drawChestSprite, drawStairsSprite, drawPickupSprite, drawTorchSprite } from './draw-world.js';
import { drawTelegraphs } from './draw-telegraphs.js';
import { glow, dot } from './draw-common.js';

const KX = HW * Math.SQRT2, KY = HH * Math.SQRT2;
const ROOM_MINI = ['#5a6680', '#82725f', '#4f7c70', '#75598c'];
const ROOM_KIND_MINI = { hall: '#6f7f95', treasure: '#9c7a33', ambush: '#7d3b40', altar: '#7a5296' };

// True when a world position is inside the current line-of-sight field.
function litAt(d, x, y) {
  const tx = clamp(Math.floor(x), 0, d.width - 1), ty = clamp(Math.floor(y), 0, d.height - 1);
  return d.lit[ty * d.width + tx] === 1;
}

export class Renderer {
  constructor(canvas, minimap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimap;
    this.mctx = minimap ? minimap.getContext('2d') : null;
    this.world = document.createElement('canvas');
    this.wctx = this.world.getContext('2d');
    this.mask = document.createElement('canvas');
    this.mctxMask = this.mask.getContext('2d');
    this.w = 0; this.h = 0; this.dpr = 1;
    this._lastMini = 0;
  }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.world.width = this.canvas.width; this.world.height = this.canvas.height;
    this.mask.width = this.canvas.width; this.mask.height = this.canvas.height;
  }

  _buildMap(game, view) {
    const { ox, oy, w, h } = view;
    const ctx = this.ctx, d = game.dungeon, W = d.width, H = d.height;
    const wc = this.wctx, mc = this.mctxMask;
    wc.setTransform(1, 0, 0, 1, 0, 0); wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1;
    wc.clearRect(0, 0, this.world.width, this.world.height);
    mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, this.mask.width, this.mask.height);
    wc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    mc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Visible rectangle in tile coordinates.
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [px, py] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const sx = px - ox, sy = py - oy - HH;
      const tx = invIsoX(sx, sy), ty = invIsoY(sx, sy);
      if (tx < minX) minX = tx; if (tx > maxX) maxX = tx;
      if (ty < minY) minY = ty; if (ty > maxY) maxY = ty;
    }
    const x0 = clamp(Math.floor(minX) - 3, 0, W - 1), x1 = clamp(Math.ceil(maxX) + 3, 0, W - 1);
    const y0 = clamp(Math.floor(minY) - 3, 0, H - 1), y1 = clamp(Math.ceil(maxY) + 3, 0, H - 1);

    const dim = [];
    mc.fillStyle = '#ffffff';
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const i = ty * W + tx;
        if (!d.explored[i]) continue;
        const t = d.tiles[i];
        if (t === T_FLOOR) {
          const cx = ox + isoX(tx, ty), cyd = oy + isoY(tx, ty) + HH;
          mc.beginPath();
          mc.moveTo(cx, cyd - HH); mc.lineTo(cx + HW, cyd); mc.lineTo(cx, cyd + HH); mc.lineTo(cx - HW, cyd); mc.closePath(); mc.fill();
          const slabR = !isFloor(d, tx + 1, ty), slabL = !isFloor(d, tx, ty + 1);
          if (slabR) { mc.beginPath(); mc.moveTo(cx + HW, cyd); mc.lineTo(cx, cyd + HH); mc.lineTo(cx, cyd + HH + SLAB); mc.lineTo(cx + HW, cyd + SLAB); mc.closePath(); mc.fill(); }
          if (slabL) { mc.beginPath(); mc.moveTo(cx - HW, cyd); mc.lineTo(cx, cyd + HH); mc.lineTo(cx, cyd + HH + SLAB); mc.lineTo(cx - HW, cyd + SLAB); mc.closePath(); mc.fill(); }
          if (!d.lit[i]) dim.push([0, tx, ty, slabR, slabL]);
        } else if (t === T_WALL && isDrawableWall(d, tx, ty)) {
          const cx = ox + isoX(tx, ty), cy = oy + isoY(tx, ty);
          const T = [cx, cy - WALL_H], R = [cx + HW, cy + HH - WALL_H], B = [cx, cy + TH - WALL_H], L = [cx - HW, cy + HH - WALL_H];
          const Rg = [cx + HW, cy + HH], Bg = [cx, cy + TH], Lg = [cx - HW, cy + HH];
          mc.beginPath(); mc.moveTo(T[0], T[1]); mc.lineTo(R[0], R[1]); mc.lineTo(Rg[0], Rg[1]); mc.lineTo(Bg[0], Bg[1]); mc.lineTo(Lg[0], Lg[1]); mc.lineTo(L[0], L[1]); mc.closePath(); mc.fill();
          if (!d.lit[i]) dim.push([1, tx, ty, cx, cy]);
        }
      }
    }

    // Compositing: full level -> explored mask.
    wc.drawImage(d.cache, ox - d.cacheOriginX, oy - d.cacheOriginY);
    wc.setTransform(1, 0, 0, 1, 0, 0);
    wc.globalCompositeOperation = 'destination-in';
    wc.drawImage(this.mask, 0, 0);
    wc.globalCompositeOperation = 'source-over';

    ctx.drawImage(this.world, 0, 0, w, h);

    // Darkens explored corridors that are outside the current light.
    if (dim.length) {
      ctx.save();
      ctx.beginPath();
      for (const item of dim) {
        if (item[0] === 0) {
          const [, tx, ty, slabR, slabL] = item;
          const cx = ox + isoX(tx, ty), cyd = oy + isoY(tx, ty) + HH;
          ctx.moveTo(cx, cyd - HH); ctx.lineTo(cx + HW, cyd); ctx.lineTo(cx, cyd + HH); ctx.lineTo(cx - HW, cyd); ctx.closePath();
          if (slabR) { ctx.moveTo(cx + HW, cyd); ctx.lineTo(cx, cyd + HH); ctx.lineTo(cx, cyd + HH + SLAB); ctx.lineTo(cx + HW, cyd + SLAB); ctx.closePath(); }
          if (slabL) { ctx.moveTo(cx - HW, cyd); ctx.lineTo(cx, cyd + HH); ctx.lineTo(cx, cyd + HH + SLAB); ctx.lineTo(cx - HW, cyd + SLAB); ctx.closePath(); }
        } else {
          const [, tx, ty, cx, cy] = item;
          const T = [cx, cy - WALL_H], R = [cx + HW, cy + HH - WALL_H], B = [cx, cy + TH - WALL_H], L = [cx - HW, cy + HH - WALL_H];
          const Rg = [cx + HW, cy + HH], Bg = [cx, cy + TH], Lg = [cx - HW, cy + HH];
          ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Rg[0], Rg[1]); ctx.lineTo(Bg[0], Bg[1]); ctx.lineTo(Lg[0], Lg[1]); ctx.lineTo(L[0], L[1]); ctx.closePath();
        }
      }
      ctx.fillStyle = 'rgba(5,8,16,0.56)';
      ctx.fill('nonzero');
      ctx.restore();
    }
  }

  _torchVisibleLIT(game, torch) {
    const d = game.dungeon, i = torch.ty * d.width + torch.tx;
    return d.lit[i] ? 1 : 0;
  }

  _drawSlash(ctx, origin, hero) {
    if (hero.swingT <= 0) return;
    const raw = 1 - hero.swingT / hero.swingDur;
    const p = clamp(raw, 0, 1);
    const eased = 1 - Math.pow(1 - p, 2.4);
    const fade = Math.sin(clamp(p, 0, 1) * Math.PI * 0.94) * 0.95 + 0.05;
    const arc = hero.swingArc, reach = hero.swingReach, aim = hero.swingAim, sign = hero.swingSign || 1;
    const cur = aim - sign * arc * 0.5 + sign * arc * eased;
    const trail = Math.max(0.34, arc * 0.48);
    const a0 = cur - sign * trail, a1 = cur;
    const gx = origin.x + isoX(hero.x, hero.y), gy = origin.y + isoY(hero.x, hero.y) - 14;
    const N = 16;
    // Sweep sector.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    for (let i = 0; i <= N; i++) {
      const a = a0 + (a1 - a0) * (i / N), r = reach + 0.08 * Math.sin((i / N) * Math.PI);
      ctx.lineTo(gx + (Math.cos(a) - Math.sin(a)) * HW * r, gy + (Math.cos(a) + Math.sin(a)) * HH * r);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255,226,170,${0.2 * fade})`;
    ctx.fill();
    // Bright outer edge.
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = a0 + (a1 - a0) * (i / N), r = reach + 0.08 * Math.sin((i / N) * Math.PI);
      const x = gx + (Math.cos(a) - Math.sin(a)) * HW * r, y = gy + (Math.cos(a) + Math.sin(a)) * HH * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(255,245,215,${0.85 * fade})`; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.stroke();
    // Inner edge.
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = a0 + (a1 - a0) * (i / N), r = reach * 0.62;
      const x = gx + (Math.cos(a) - Math.sin(a)) * HW * r, y = gy + (Math.cos(a) + Math.sin(a)) * HH * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(255,205,120,${0.36 * fade})`; ctx.lineWidth = 2; ctx.stroke();
    // Flash along the attack edge.
    const ax = gx + (Math.cos(cur) - Math.sin(cur)) * HW * reach, ay = gy + (Math.cos(cur) + Math.sin(cur)) * HH * reach;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, ax, ay, 22, '255,228,170', 0.45 * fade);
    ctx.restore();
  }

  render(game) {
    const { ctx, w, h, dpr } = this;
    const g = game, d = g.dungeon, cam = g.cam, hero = g.hero, time = g.time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#06070b'; ctx.fillRect(0, 0, w, h);
    if (!d) return;

    let shx = 0, shy = 0;
    if (cam.shake > 0.05) { const s = cam.shake; shx = (Math.random() * 2 - 1) * s; shy = (Math.random() * 2 - 1) * s; }
    const ox = w / 2 - cam.x + shx, oy = h / 2 - cam.y + shy;
    const origin = { x: ox, y: oy };
    const view = { ox, oy, shx, shy, w, h, dpr };

    this._buildMap(game, view);

    const W = d.width;
    const heroGX = ox + isoX(hero.x, hero.y), heroGY = oy + isoY(hero.x, hero.y);
    const onScreen = (x, y, m = 130) => x > -m && x < w + m && y > -m - 40 && y < h + m;

    // Ambient and torch lights (above the floor, below the entities).
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (!hero.dead || g.state === 'menu') {
      glow(ctx, heroGX, heroGY - 12, 190, '120,150,215', g.state === 'menu' ? 0.09 : 0.15);
    }
    for (const torch of d.torches) {
      if (!this._torchVisibleLIT(g, torch)) continue;
      const tx = ox + torch.x, ty = oy + torch.y - 14;
      if (!onScreen(tx, ty, 170)) continue;
      const fl = 0.8 + 0.2 * Math.sin(time * 9 + torch.phase) + 0.08 * Math.sin(time * 23 + torch.phase * 3);
      glow(ctx, tx, ty, 150 * (0.94 + fl * 0.08), '255,142,56', 0.26 * fl);
      glow(ctx, tx, ty, 58, '255,190,95', 0.2 * fl);
    }
    ctx.restore();

    // Enemy attack telegraphs on the ground.
    if (g.state !== 'menu') drawTelegraphs(ctx, g, origin, time);

    // Dash afterimages.
    for (const tr of hero.trail || []) {
      const a = clamp(tr.life / tr.max, 0, 1) * 0.42;
      drawHeroGhost(ctx, ox + isoX(tr.x, tr.y), oy + isoY(tr.x, tr.y), a, tr.face || 1);
    }

    // List sorted by depth (y-sorting).
    const list = [];
    for (const p of d.props) if (d.lit[p.ty * W + p.tx]) list.push({ d: p.x + p.y, kind: 'prop', o: p });
    for (const c of d.chests) if (d.lit[c.ty * W + c.tx]) list.push({ d: c.x + c.y, kind: 'chest', o: c });
    if (d.stairs) {
      const st = d.stairs;
      const visible = d.lit[st.ty * W + st.tx] && (st.kind !== 'portal' || st.active);
      if (visible) list.push({ d: st.x + st.y - 0.15, kind: 'stairs', o: st });
    }
    for (const torch of d.torches) {
      if (!this._torchVisibleLIT(g, torch)) continue;
      list.push({ d: torch.tx + torch.ty + 0.55, kind: 'torch', o: torch });
    }
    for (const p of g.pickups) if (p.alive && litAt(d, p.x, p.y)) list.push({ d: p.x + p.y, kind: 'pickup', o: p });
    for (const e of g.enemies) {
      if (!litAt(d, e.x, e.y)) continue;
      if (e.state === 'dead' && e.deadT >= 0.62) continue;
      list.push({ d: e.x + e.y, kind: 'enemy', o: e });
    }
    if (g.state === 'menu' || !hero.dead || hero.deathT < 1.0) list.push({ d: hero.x + hero.y + 0.02, kind: 'hero', o: hero });
    list.sort((a, b) => a.d - b.d);

    for (const it of list) {
      const o = it.o;
      let gx, gy;
      if (it.kind === 'torch') { gx = ox + o.x; gy = oy + o.y; }
      else { gx = ox + isoX(o.x, o.y); gy = oy + isoY(o.x, o.y); }
      if (!onScreen(gx, gy)) continue;
      if (it.kind === 'prop') drawPropSprite(ctx, gx, gy, o, time);
      else if (it.kind === 'chest') drawChestSprite(ctx, gx, gy, o, time);
      else if (it.kind === 'stairs') drawStairsSprite(ctx, gx, gy, o, time);
      else if (it.kind === 'torch') drawTorchSprite(ctx, gx, gy, o, time);
      else if (it.kind === 'pickup') drawPickupSprite(ctx, gx, gy, o, time);
      else if (it.kind === 'enemy') drawEnemySprite(ctx, gx, gy, o, time);
      else if (it.kind === 'hero') drawHeroSprite(ctx, gx, gy, hero, time);
    }

    // Projectiles.
    for (const p of g.projectiles) {
      if (!p.alive || !litAt(d, p.x, p.y)) continue;
      const gx = ox + isoX(p.x, p.y), gy = oy + isoY(p.x, p.y) - 14;
      if (onScreen(gx, gy)) drawProjectileSprite(ctx, gx, gy, p, time);
    }

    // Hero slash.
    if (g.state !== 'menu') this._drawSlash(ctx, origin, hero);

    // Particles.
    for (const p of g.particles) {
      if (!litAt(d, p.x, p.y)) continue;
      const k = clamp(p.life / p.max, 0, 1);
      const gx = ox + isoX(p.x, p.y), gy = oy + isoY(p.x, p.y) - (p.z || 0);
      if (!onScreen(gx, gy, 60)) continue;
      if (p.shape === 'ring') {
        const pr = 1 - k;
        ctx.save();
        ctx.globalAlpha = k * (p.alpha || 0.8);
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.35 + 1;
        const rx = (p.size + (p.grow || 2) * pr) * KX, ry = (p.size + (p.grow || 2) * pr) * KY;
        ctx.beginPath(); ctx.ellipse(gx, gy, rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      } else if (p.shape === 'spark') {
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - (p.vx || 0) * 4, gy - (p.vy || 0) * 2 - (p.vz || 0) * 1.2); ctx.stroke();
        ctx.restore();
      } else {
        ctx.globalAlpha = k * (p.alpha || 1);
        if (p.glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, gx, gy, p.size * 3.4, p.rgb || '255,200,120', 0.55 * k); ctx.restore(); }
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(gx, gy, p.size * (0.4 + 0.6 * k), 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Floating damage and healing numbers.
    for (const n of g.numbers) {
      if (!litAt(d, n.x, n.y)) continue;
      const k = clamp(n.age / n.life, 0, 1);
      const rise = 34 * (1 - Math.pow(1 - k, 2));
      const gx = ox + isoX(n.x, n.y), gy = oy + isoY(n.x, n.y) - (n.z || 26) - rise;
      const pop = n.age < 0.12 ? 1.35 - (n.age / 0.12) * 0.35 : 1;
      ctx.save();
      ctx.globalAlpha = k > 0.72 ? (1 - k) / 0.28 : 1;
      ctx.translate(gx, gy); ctx.scale(pop, pop);
      ctx.font = `800 ${n.size}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, n.size * 0.24); ctx.strokeStyle = 'rgba(8,6,8,0.9)'; ctx.lineJoin = 'round';
      ctx.strokeText(n.text, 0, 0);
      ctx.fillStyle = n.color; ctx.fillText(n.text, 0, 0);
      ctx.restore();
    }

    // Red vignette for damage or low health.
    if (g.state !== 'menu') {
      const hpRatio = hero.stats ? hero.hp / hero.stats.maxHp : 1;
      let red = hero.hurtFlash > 0 ? hero.hurtFlash * 1.1 : 0;
      if (!hero.dead && hpRatio < 0.32) red = Math.max(red, (0.32 - hpRatio) * 1.4 * (0.72 + 0.28 * Math.sin(time * 4.5)));
      if (hero.dead) red = Math.max(red, 0.5);
      if (red > 0.01) {
        const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
        vg.addColorStop(0, 'rgba(160,20,24,0)'); vg.addColorStop(0.72, `rgba(150,18,22,${0.22 * clamp(red, 0, 1.3)})`); vg.addColorStop(1, `rgba(120,8,14,${0.62 * clamp(red, 0, 1.3)})`);
        ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      }
    }

    // Aim reticle: mouse position on desktop, or a point in front of the hero along the aim direction on touch.
    if (g.state === 'playing' && g.input) {
      let rx = null, ry = null;
      if (g.input.hasPointer) {
        rx = g.input.mouse.x; ry = g.input.mouse.y;
      } else if (g.input.touchMode && !hero.dead) {
        const ax = isoX(hero.aimX, hero.aimY), ay = isoY(hero.aimX, hero.aimY);
        const al = Math.hypot(ax, ay) || 1;
        rx = heroGX + (ax / al) * 68;
        ry = heroGY - 12 + (ay / al) * 68;
      }
      if (rx !== null) {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.globalAlpha = 0.86;
        ctx.strokeStyle = 'rgba(255,225,160,0.9)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 0, 9.6, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,225,160,0.9)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-13, 0); ctx.lineTo(-5, 0); ctx.moveTo(13, 0); ctx.lineTo(5, 0); ctx.moveTo(0, -13); ctx.lineTo(0, -5); ctx.moveTo(0, 13); ctx.lineTo(0, 5);
        ctx.stroke();
        dot(ctx, 0, 0, 1.7, '#fff2cf');
        ctx.restore();
      }
    }
  }

  renderMinimap(game) {
    const ctx = this.mctx;
    if (!ctx || !game.dungeon) return;
    const d = game.dungeon, W = d.width, H = d.height;
    const size = this.minimap.width;
    ctx.clearRect(0, 0, size, size);
    const bg = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size * 0.72);
    bg.addColorStop(0, '#121724'); bg.addColorStop(1, '#06080d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
    const pad = 12;
    const sc = Math.min((size - pad * 2) / W, (size - pad * 2) / H);
    const offX = (size - W * sc) / 2, offY = (size - H * sc) / 2;
    // Explored floor.
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const i = ty * W + tx;
      if (!d.explored[i] || d.tiles[i] !== T_FLOOR) continue;
      const rid = d.roomId[i];
      let col;
      if (rid >= 0) {
        const room = d.rooms[rid];
        col = ROOM_KIND_MINI[room.kind] || ROOM_MINI[room.style] || ROOM_MINI[0];
      } else col = '#2e3546';
      ctx.globalAlpha = (rid < 0 && !d.lit[i]) ? 0.5 : 0.92;
      ctx.fillStyle = col;
      ctx.fillRect(offX + tx * sc - 0.25, offY + ty * sc - 0.25, sc + 0.7, sc + 0.7);
    }
    ctx.globalAlpha = 1;
    // Chests in discovered rooms.
    for (const c of d.chests) {
      if (!c.opened && d.explored[c.ty * W + c.tx]) {
        ctx.fillStyle = '#e1ab50'; ctx.fillRect(offX + c.x * sc - 1.8, offY + c.y * sc - 1.8, 3.6, 3.6);
      }
    }
    // Stairs / portal.
    if (d.stairs) {
      const st = d.stairs;
      if (d.explored[st.ty * W + st.tx] && (st.kind !== 'portal' || st.active)) {
        const x = offX + st.x * sc, y = offY + st.y * sc;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = st.active ? '#ffd166' : '#d7605a'; ctx.strokeStyle = '#1a1206'; ctx.lineWidth = 1.2;
        const sz = st.kind === 'portal' ? 4.5 : 3.6;
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.strokeRect(-sz, -sz, sz * 2, sz * 2);
        ctx.restore();
      }
    }
    // Alerted enemies in current line of sight.
    for (const e of game.enemies) {
      if (!e.alive || !e.alerted) continue;
      if (!litAt(d, e.x, e.y)) continue;
      const x = offX + e.x * sc, y = offY + e.y * sc;
      const pulse = 0.7 + 0.3 * Math.sin(game.time * 8 + e.id);
      ctx.fillStyle = e.isBoss ? '#e35bff' : '#ff5c52';
      ctx.beginPath(); ctx.arc(x, y, (e.isBoss ? 3.8 : 1.9) * pulse + 0.4, 0, TAU); ctx.fill();
      if (e.isBoss) { ctx.strokeStyle = '#ffd0ff'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    // Player.
    const hero = game.hero;
    const px = offX + hero.x * sc, py = offY + hero.y * sc;
    const ang = Math.atan2(hero.aimY, hero.aimX);
    ctx.save();
    ctx.translate(px, py); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255,225,150,0.28)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 10, -0.55, 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3d0'; ctx.strokeStyle = '#3a2409'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(5.4, 0); ctx.lineTo(-3.2, -3.4); ctx.lineTo(-1.4, 0); ctx.lineTo(-3.2, 3.4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Frame.
    ctx.strokeStyle = 'rgba(229,169,68,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  }
}
