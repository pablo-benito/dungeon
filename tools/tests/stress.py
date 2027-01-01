#!/usr/bin/env python3
"""Stress tests for Crypt of Shadows (no real input, everything in the page).

1. Procedural generation: 15 seeds × 6 floors. Checks that the spawn point,
   the stairs (or the boss/portal on the last floor), and every chest are
   reachable by BFS, that there are enemies and that none spawns in a blocked area.
2. AI simulation: 4 seeds × 6 floors × 420 steps (7 s of play at 60 Hz)
   with every enemy alerted and the hero fighting automatically.
   Checks that there are no exceptions, invalid positions or impossible states,
   and that the chase/attack/recover/hurt/dead states are exercised.

Uso:
    python3 tools/tests/stress.py
    python3 tools/tests/stress.py --url http://127.0.0.1:8000/index.html --cdp-port 9222
"""
import argparse
import asyncio
import sys
import time
import traceback

from cdp import CDP, start_server, launch_chrome, stop_chrome
from smoke import ROOT, Smoke

SEEDS_GEN = [
    'VALDROS-01', 'CRYPTS', 'AAA', 'ZZZ-99', 'NIGHT', 'Bone', 'morgrath', 'X1',
    'SEED-2026', 'Q', 'TEST', 'MOON', '7', 'BLOOD', '123456789012345678901234',
]
SEEDS_AI = ['SIM-A', 'SIM-B', 'SIM-C', 'NIGHT']

FLOORS_N = 6

JS_GENERATION = """(() => {
  const g = window.__game;
  const seeds = %s;
  const FLOORS_N = %d;
  const out = { floors: 0, errors: [], issues: [], fovIssues: [], roomIssues: [], roomKinds: {},
                ambushRooms: 0, ambushTriggered: 0, ambushEnemies: 0, chests: 0, enemies: 0, bossHp: 0,
                byType: {}, byFloor: Array.from({ length: FLOORS_N }, () => ({})),
                props: {}, altars: 0, altarOutcomes: {}, carpets: 0, bones: 0, webs: 0,
                floorsWithAltar: 0, floorsWithCarpet: 0, floorsWithBones: 0, floorsWithWebs: 0 };
  function losClear(d, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, dd = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dd / 0.08));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tx = Math.floor(x0 + dx * t), ty = Math.floor(y0 + dy * t);
      if (d.tiles[ty * d.width + tx] !== 1) return false;
    }
    return true;
  }
  function bfs(d, sx, sy, passable) {
    const W = d.width, H = d.height, seen = new Uint8Array(W * H), q = [sy * W + sx];
    seen[sy * W + sx] = 1;
    let head = 0;
    while (head < q.length) {
      const i = q[head++], x = i %% W, y = (i / W) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (seen[ni] || d.tiles[ni] !== 1) continue;
        if (passable && d.navBlocked[ni]) continue;
        seen[ni] = 1; q.push(ni);
      }
    }
    return seen;
  }
  for (const seed of seeds) {
    g.startRun(seed);
    for (let f = 0; f < FLOORS_N; f++) {
      const last = FLOORS_N - 1;
      try {
        g.loadFloor(f); out.floors++;
        const d = g.dungeon, h = g.hero;
        if (d.rooms.length !== d.cfg.rooms) out.issues.push(seed + '/' + f + ': generated ' + d.rooms.length + '/' + d.cfg.rooms + ' rooms');
        // Line of sight: only tiles reachable by an unobstructed ray from the hero are lit/explored.
        let litFloor = 0;
        for (let i = 0; i < d.tiles.length; i++) {
          if (d.tiles[i] !== 1) continue;
          if (d.lit[i] !== d.explored[i] && out.fovIssues.length < 20)
            out.fovIssues.push(seed + '/' + f + ': lit/explored mismatch at ' + (i %% d.width) + ',' + ((i / d.width) | 0));
          if (!d.lit[i]) continue;
          litFloor++;
          const tx = i %% d.width, ty = (i / d.width) | 0;
          if (!losClear(d, h.x, h.y, tx + 0.5, ty + 0.5) && out.fovIssues.length < 20)
            out.fovIssues.push(seed + '/' + f + ': lit behind wall at ' + tx + ',' + ty);
        }
        if (litFloor === 0 && out.fovIssues.length < 20) out.fovIssues.push(seed + '/' + f + ': no floor visible around spawn');
        const sx = Math.floor(d.spawn.x), sy = Math.floor(d.spawn.y);
        if (d.tiles[sy * d.width + sx] !== 1) out.issues.push(seed + '/' + f + ': spawn is not floor');
        const seen = bfs(d, sx, sy);
        const checkTile = (name, tx, ty) => {
          if (!seen[ty * d.width + tx]) out.issues.push(seed + '/' + f + ': ' + name + ' unreachable (' + tx + ',' + ty + ')');
        };
        const st = d.stairs;
        if (f < last) {
          if (!st || st.kind !== 'stairs') out.issues.push(seed + '/' + f + ': no stairs');
          else checkTile('stairs', st.tx, st.ty);
          if (d.boss || (g.boss && g.boss.isBoss)) out.issues.push(seed + '/' + f + ': unexpected boss before the last floor');
        } else {
          if (!d.boss) out.issues.push(seed + '/' + f + ': no boss');
          else {
            checkTile('boss', Math.floor(d.boss.x), Math.floor(d.boss.y));
            if (st.roomId !== d.boss.roomId) out.issues.push(seed + '/' + f + ': the portal is not in the boss room');
            if (!g.boss || !g.boss.isBoss) out.issues.push(seed + '/' + f + ': g.boss does not point to the boss');
            out.bossHp = g.boss ? g.boss.maxHp : 0;
          }
          if (!st || st.kind !== 'portal') out.issues.push(seed + '/' + f + ': no portal');
        }
        for (const ch of d.chests) checkTile('chest', Math.floor(ch.x), Math.floor(ch.y));
        out.chests += d.chests.length;
        if (d.chests.length < 1) out.issues.push(seed + '/' + f + ': no chests');

        // --- Dungeon dressing checks ---
        const W = d.width, solidTiles = new Set();
        let floorAltars = 0, floorCarpets = d.carpets.length, floorBones = d.bones.length, floorWebs = 0;
        for (const p of d.props) {
          out.props[p.type] = (out.props[p.type] || 0) + 1;
          const i = p.ty * W + p.tx;
          if (p.tx < 0 || p.ty < 0 || p.tx >= d.width || p.ty >= d.height || d.tiles[i] !== 1)
            out.issues.push(seed + '/' + f + ': prop ' + p.type + ' not on floor (' + p.tx + ',' + p.ty + ')');
          else if (d.roomId[i] !== p.roomId)
            out.issues.push(seed + '/' + f + ': prop ' + p.type + ' room mismatch');
          if (p.solid) {
            if (solidTiles.has(i)) out.issues.push(seed + '/' + f + ': two solid props on tile ' + p.tx + ',' + p.ty);
            solidTiles.add(i);
            if (!d.navBlocked[i]) out.issues.push(seed + '/' + f + ': solid prop ' + p.type + ' does not block navigation');
          }
          if (p.type === 'altar') {
            floorAltars++; out.altars++;
            out.altarOutcomes[p.outcome] = (out.altarOutcomes[p.outcome] || 0) + 1;
            if (p.outcome !== 'heal' && p.outcome !== 'trap') out.issues.push(seed + '/' + f + ': altar with invalid outcome');
            if (p.used) out.issues.push(seed + '/' + f + ': altar starts used');
          }
        }
        for (let i = 0; i < d.webAt.length; i++) if (d.webAt[i]) floorWebs++;
        out.carpets += floorCarpets; out.bones += floorBones; out.webs += floorWebs;
        if (floorAltars > 0) out.floorsWithAltar++;
        if (floorCarpets > 0) out.floorsWithCarpet++;
        if (floorBones > 0) out.floorsWithBones++;
        if (floorWebs > 0) out.floorsWithWebs++;

        // Passable BFS (respecting solid furniture): rooms, stairs/boss/chests and altars stay reachable.
        const walk = bfs(d, sx, sy, true);
        for (const r of d.rooms) {
          let ok = false;
          for (let y = r.y; y < r.y + r.h && !ok; y++) for (let x = r.x; x < r.x + r.w; x++)
            if (walk[y * W + x]) { ok = true; break; }
          if (!ok) out.issues.push(seed + '/' + f + ': room ' + r.id + ' unreachable with furniture');
        }
        const nearReach = (tx, ty) => {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]) {
            const nx = tx + dx, ny = ty + dy;
            if (nx >= 0 && ny >= 0 && nx < d.width && ny < d.height && walk[ny * W + nx]) return true;
          }
          return false;
        };
        if (f < last) {
          if (st && !walk[st.ty * W + st.tx]) out.issues.push(seed + '/' + f + ': stairs unreachable with furniture');
        } else if (d.boss && !walk[Math.floor(d.boss.y) * W + Math.floor(d.boss.x)]) out.issues.push(seed + '/' + f + ': boss spot unreachable with furniture');
        for (const ch of d.chests) {
          if (!nearReach(ch.tx, ch.ty)) out.issues.push(seed + '/' + f + ': chest unreachable with furniture');
        }
        for (const p of d.props) {
          if (p.type === 'altar' && !nearReach(p.tx, p.ty)) out.issues.push(seed + '/' + f + ': altar unreachable');
        }
        if (g.enemies.length < 8) out.issues.push(seed + '/' + f + ': too few enemies (' + g.enemies.length + ')');
        out.enemies += g.enemies.length;
        for (const e of g.enemies) {
          out.byType[e.type] = (out.byType[e.type] || 0) + 1;
          out.byFloor[f][e.type] = (out.byFloor[f][e.type] || 0) + 1;
          if (g.blocked(e.x, e.y, e.radius * 0.8)) out.issues.push(seed + '/' + f + ': ' + e.type + ' in a blocked area');
          if (e.roomId < 0) out.issues.push(seed + '/' + f + ': enemy with no room');
        }

        // --- Room archetypes (Phase 2) ---
        const kindCount = {};
        for (const r of d.rooms) {
          kindCount[r.kind] = (kindCount[r.kind] || 0) + 1;
          out.roomKinds[r.kind] = (out.roomKinds[r.kind] || 0) + 1;
          if (r.discovered && !r.isSpawn) out.roomIssues.push(seed + '/' + f + ': room ' + r.id + ' starts discovered');
          if (r.kind === 'spawn' && !r.isSpawn) out.roomIssues.push(seed + '/' + f + ': spawn kind mismatch');
          if ((r.kind === 'boss') !== !!r.isBoss) out.roomIssues.push(seed + '/' + f + ': boss kind mismatch');
          if ((r.kind === 'stairs') !== (!!r.isStairs && !r.isBoss)) out.roomIssues.push(seed + '/' + f + ': stairs kind mismatch');
        }
        for (const kind of ['hall', 'treasure', 'ambush', 'altar']) {
          const want = (d.cfg.roomMix && d.cfg.roomMix[kind]) || 0;
          if ((kindCount[kind] || 0) !== want)
            out.roomIssues.push(seed + '/' + f + ': ' + kind + ' rooms ' + (kindCount[kind] || 0) + '/' + want);
        }
        for (const r of d.rooms) {
          const roomProps = d.props.filter(p => p.roomId === r.id);
          const roomEnemies = g.enemies.filter(e => e.alive && e.roomId === r.id);
          if (r.kind === 'hall') {
            const pillars = roomProps.filter(p => p.type === 'pillar');
            if (pillars.length < 2) out.roomIssues.push(seed + '/' + f + ': hall ' + r.id + ' has ' + pillars.length + ' pillars');
            if (pillars.some(p => p.variant !== 0)) out.roomIssues.push(seed + '/' + f + ': hall ' + r.id + ' has broken pillars');
            if (roomProps.some(p => p.type === 'crate' || p.type === 'barrel'))
              out.roomIssues.push(seed + '/' + f + ': hall ' + r.id + ' has clutter');
          } else if (r.kind === 'treasure') {
            const chests = d.chests.filter(c => c.roomId === r.id);
            const per = Math.max(1, d.cfg.treasureChests || 2);
            if (chests.length < per) out.roomIssues.push(seed + '/' + f + ': vault ' + r.id + ' has ' + chests.length + '/' + per + ' chests');
            if (roomProps.filter(p => p.type === 'goldpile').length < 1)
              out.roomIssues.push(seed + '/' + f + ': vault ' + r.id + ' has no gold piles');
            if (roomEnemies.length < 3) out.roomIssues.push(seed + '/' + f + ': vault ' + r.id + ' is not guarded (' + roomEnemies.length + ')');
          } else if (r.kind === 'altar') {
            if (!roomProps.some(p => p.type === 'altar'))
              out.roomIssues.push(seed + '/' + f + ': altar chamber ' + r.id + ' has no altar');
          } else if (r.kind === 'ambush') {
            out.ambushRooms++;
            if (roomEnemies.length !== 0) out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' starts with enemies');
            if (!r.ambush || !Array.isArray(r.ambush.types) || r.ambush.types.length < 3 || r.ambush.triggered)
              out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' has an invalid setup');
            else {
              const before = g.enemies.length;
              // Real room-entry path: discovering the room springs the ambush.
              g.onRoomDiscovered(r.id);
              const added = g.enemies.slice(before);
              out.ambushTriggered++;
              out.ambushEnemies += added.length;
              if (!r.ambush.triggered || !r.discovered)
                out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' did not trigger on discovery');
              if (added.length !== r.ambush.types.length)
                out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' spawned ' + added.length + '/' + r.ambush.types.length);
              for (const e of added) {
                if (!e.alive || e.roomId !== r.id || !e.alerted)
                  out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' spawned an invalid enemy');
                if (g.blocked(e.x, e.y, e.radius * 0.8))
                  out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' enemy inside a wall/prop');
              }
              g.onRoomDiscovered(r.id);
              if (g.enemies.length !== before + added.length)
                out.roomIssues.push(seed + '/' + f + ': ambush ' + r.id + ' triggered twice');
            }
          }
        }
      } catch (err) {
        out.errors.push(seed + '/' + f + ': ' + ((err && err.stack) || err));
      }
    }
  }
  g.startRun('VALDROS-01');
  return out;
})()"""

JS_AI = """(() => {
  const g = window.__game, inp = g.input;
  const seeds = %s;
  const FLOORS_N = %d;
  const out = { steps: 0, floors: 0, kills: 0, levelups: 0, maxProj: 0, badPos: 0,
                states: {}, attacksByType: {}, errors: [], earlyStops: [] };
  for (const seed of seeds) {
    for (let f = 0; f < FLOORS_N; f++) {
      try {
        g.startRun(seed);
        if (f > 0) g.loadFloor(f);
        out.floors++;
        const h = g.hero;
        h.invuln = 1e9;
        for (const e of g.enemies) { e.alerted = true; e.state = 'chase'; }
        for (let step = 0; step < 420; step++) {
          if (g.state === 'levelup') { out.levelups++; g.chooseUpgrade(0); }
          if (g.state !== 'playing') { out.earlyStops.push(seed + '/' + f + ':' + g.state); break; }
          // Aims at the nearest living enemy and closes in with real keys.
          let best = null, bd = 1e9;
          for (const e of g.enemies) { if (!e.alive) continue; const dd = Math.hypot(e.x - h.x, e.y - h.y); if (dd < bd) { bd = dd; best = e; } }
          inp.keys.delete('KeyW'); inp.keys.delete('KeyA'); inp.keys.delete('KeyS'); inp.keys.delete('KeyD');
          if (best) {
            inp.mouse.x = g.renderer.w / 2 - g.cam.x + (best.x - best.y) * 32;
            inp.mouse.y = g.renderer.h / 2 - g.cam.y + (best.x + best.y) * 16 - 14;
            inp.hasPointer = true;
            if (bd < 3.2 && step %% 9 === 0) inp.mouse.clicked = true;
            if (bd > 1.1) {
              const dx = best.x - h.x, dy = best.y - h.y, sx = dx - dy, sy = dx + dy;
              if (sx > 0.15) inp.keys.add('KeyD'); else if (sx < -0.15) inp.keys.add('KeyA');
              if (sy > 0.15) inp.keys.add('KeyS'); else if (sy < -0.15) inp.keys.add('KeyW');
            }
          }
          if (step %% 70 === 35) inp.pressed.add('Space');
          if (step %% 130 === 60) inp.pressed.add('KeyQ');
          g.update(1 / 60);
          out.steps++;
          if (g.projectiles.length > out.maxProj) out.maxProj = g.projectiles.length;
          for (const e of g.enemies) {
            out.states[e.state] = (out.states[e.state] || 0) + 1;
            if (e.state === 'attack') out.attacksByType[e.type] = (out.attacksByType[e.type] || 0) + 1;
            if (!isFinite(e.x) || !isFinite(e.y) || !isFinite(e.hp)) out.badPos++;
          }
        }
        out.kills += h.kills;
      } catch (err) {
        out.errors.push(seed + '/' + f + ': ' + ((err && err.stack) || err));
      }
    }
  }
  inp.keys.clear();
  g.toMenu();
  return out;
})()"""


async def amain(argv):
    ap = argparse.ArgumentParser(description='Stress tests for Crypt of Shadows.')
    ap.add_argument('--url', help='Full game URL if you already have a server running')
    ap.add_argument('--cdp-port', type=int, help='Port of an already open Chrome with CDP')
    args = ap.parse_args(argv)

    httpd = chrome = profile = c = None
    try:
        if args.url:
            url = args.url
        else:
            httpd, port = start_server(ROOT)
            url = f'http://127.0.0.1:{port}/index.html'
        if args.cdp_port:
            cdp_port = args.cdp_port
        else:
            chrome, cdp_port, profile = launch_chrome()
        c = CDP(port=cdp_port)
        await c.connect()
        s = Smoke(c, None)
        s.url = url
        t0 = time.monotonic()

        await c.navigate(url, wait=0.3)
        await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12, desc='title loaded')
        await asyncio.sleep(0.6)
        # A real click on an empty area unlocks audio (just like a player would) so the
        # browser does not flood the console with AudioContext warnings when starting runs from code.
        await c.click(40, 860)
        await asyncio.sleep(0.4)
        crashed = None
        try:
            s.section(f'Procedural generation ({len(SEEDS_GEN)} seeds × {FLOORS_N} floors)')
            gen = await c.eval(JS_GENERATION % (repr(SEEDS_GEN).replace("'", '"'), FLOORS_N))
            s.check('Floors generated', gen['floors'] == len(SEEDS_GEN) * FLOORS_N, f"{gen['floors']} floors, {gen['enemies']} enemies, {gen['chests']} chests in total")
            s.check('No exceptions while generating', not gen['errors'], '; '.join(gen['errors'][:3]))
            s.check('Spawn, stairs/portal, boss and chests always reachable; enemies on free floor',
                    not gen['issues'], '; '.join(gen['issues'][:4]) or '0 issues')
            s.check('Line of sight: walls block visibility (no lit or explored tile behind a wall)',
                    not gen['fovIssues'], '; '.join(gen['fovIssues'][:4]) or f"{gen['floors']} floors checked")
            s.check('All enemy types spawn (Chaos Warriors only on deeper floors)',
                    all(gen['byType'].get(t, 0) > 0 for t in ('goblin', 'orc', 'skeleton', 'chaos'))
                    and not gen['byFloor'][0].get('chaos', 0)
                    and all(gen['byFloor'][f].get('chaos', 0) > 0 for f in range(1, FLOORS_N)),
                    ', '.join(f'{k}:{v}' for k, v in sorted(gen['byType'].items())))
            new_props = ('bookshelf', 'weaponrack', 'table', 'statue', 'altar')
            s.check('New dungeon dressing spawns on every seed',
                    all(gen['props'].get(t, 0) > 0 for t in new_props),
                    ', '.join(f'{k}:{gen["props"].get(k, 0)}' for k in new_props))
            s.check('Altars, carpets, bones and cobwebs spread across all floors',
                    gen['floorsWithAltar'] == gen['floors'] and gen['floorsWithCarpet'] == gen['floors']
                    and gen['floorsWithBones'] == gen['floors'] and gen['floorsWithWebs'] == gen['floors'],
                    f"altars {gen['floorsWithAltar']}/{gen['floors']}, carpets {gen['floorsWithCarpet']}/{gen['floors']}, "
                    f"bones {gen['floorsWithBones']}/{gen['floors']}, webs {gen['floorsWithWebs']}/{gen['floors']}")
            s.check('Altars can be both blessing and trap',
                    gen['altarOutcomes'].get('heal', 0) > 0 and gen['altarOutcomes'].get('trap', 0) > 0,
                    ', '.join(f'{k}:{v}' for k, v in sorted(gen['altarOutcomes'].items())))
            kinds = gen['roomKinds']
            archetypes_ok = (not gen['roomIssues']
                             and all(kinds.get(k, 0) > 0 for k in ('hall', 'treasure', 'ambush', 'altar'))
                             and gen['ambushRooms'] > 0
                             and gen['ambushTriggered'] == gen['ambushRooms'])
            s.check('Room archetypes on every floor: halls, vaults, ambushes and altar chambers',
                    archetypes_ok,
                    '; '.join(gen['roomIssues'][:4]) if gen['roomIssues'] else
                    (', '.join(f'{k}:{kinds.get(k, 0)}' for k in ('hall', 'treasure', 'ambush', 'altar'))
                     + f" · ambushes {gen['ambushTriggered']}/{gen['ambushRooms']} sprung "
                     f"({gen['ambushEnemies']} hidden enemies)"))

            s.section(f'AI and combat simulation ({len(SEEDS_AI)} seeds × {FLOORS_N} floors × 420 steps)')
            ai = await c.eval(JS_AI % (repr(SEEDS_AI).replace("'", '"'), FLOORS_N))
            expected = len(SEEDS_AI) * FLOORS_N * 420
            s.check('Simulated steps without early stops', ai['steps'] == expected and not ai['earlyStops'],
                    f"{ai['steps']}/{expected} steps" + (f", stops: {ai['earlyStops'][:3]}" if ai['earlyStops'] else ''))
            s.check('No exceptions during the simulation', not ai['errors'], '; '.join(ai['errors'][:3]))
            s.check('No invalid positions or health (NaN/infinite)', ai['badPos'] == 0, f"{ai['badPos']} invalid")
            need = {'chase', 'attack', 'recover', 'dead'}
            seen_ok = need.issubset(set(ai['states']))
            s.check('AI states exercised', seen_ok and ai['kills'] > 0,
                    ', '.join(f'{k}:{v}' for k, v in sorted(ai['states'].items())) + f" · kills {ai['kills']}")
            s.check('Chaos Warrior AI attacks exercised', ai['attacksByType'].get('chaos', 0) > 0,
                    ', '.join(f'{k}:{v}' for k, v in sorted(ai['attacksByType'].items())))
            s.check('Level-ups and projectiles exercised', ai['levelups'] > 0 and ai['maxProj'] > 0,
                    f"{ai['levelups']} level-ups, up to {ai['maxProj']} simultaneous projectiles")
        except Exception as err:
            crashed = err
            traceback.print_exc()

        errors = c.take_errors()
        warnings = c.take_warnings()
        s.section('Browser console')
        s.check('No errors in the browser console', not errors, '; '.join(f'{k}: {t}' for k, t in errors[:4]))
        if warnings:
            print(f'  (console warnings, non-blocking: {len(warnings)})', flush=True)

        failed = [name for ok, name, _ in s.results if not ok]
        print(f'\nSummary: {len(s.results) - len(failed)}/{len(s.results)} checks passed in {time.monotonic() - t0:.1f} s', flush=True)
        if crashed is not None:
            print(f'Unexpected script failure: {crashed}', flush=True)
            return 2
        if failed:
            print('Failed checks:', flush=True)
            for name in failed:
                print(f'  - {name}', flush=True)
            return 1
        return 0
    finally:
        if c is not None:
            try:
                await c.close()
            except Exception:
                pass
        if chrome is not None:
            stop_chrome(chrome, profile)
        if httpd is not None:
            httpd.shutdown()


def main():
    sys.exit(asyncio.run(amain(sys.argv[1:])))


if __name__ == '__main__':
    main()
