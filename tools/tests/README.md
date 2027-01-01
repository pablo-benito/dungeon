# Crypt of Shadows — tests

A lightweight Python harness to test the game in headless Chrome/Chromium over CDP, with no Node and no heavy dependencies.

| File | What it is |
| --- | --- |
| `cdp.py` | CDP client (`CDP`), static server (`start_server`) and Chrome launcher (`launch_chrome`, `stop_chrome`). |
| `smoke.py` | Full smoke test with real keyboard and mouse input (63 checks). |
| `stress.py` | Procedural generation across 15 seeds × 6 floors and a 10,080-step AI/combat simulation. |
| `mobile.py` | Touch-phone emulation test with real touch events (23 checks). |
| `shots/` | Screenshots from `smoke.py` / `mobile.py` (ignored by git). |

## Running

```bash
python3 tools/tests/smoke.py
python3 tools/tests/stress.py
python3 tools/tests/mobile.py
```

All three start their own server and their own headless Chrome; useful options:

- `--url http://127.0.0.1:8000/index.html` uses a server that is already running.
- `--cdp-port 9222` reuses a Chrome opened with `--remote-debugging-port=9222`.
- `--no-shots` / `--shots DIR` (`smoke.py` and `mobile.py`).

Requirements: `python3`, `websockets` and `google-chrome`/`chromium` (or `CHROME=/path/to/browser`).

## Writing a new test

```python
import asyncio
from cdp import CDP, start_server, launch_chrome, stop_chrome
from smoke import ROOT

async def main():
    httpd, port = start_server(ROOT)           # static server on a free port
    chrome, cdp_port, profile = launch_chrome()  # headless Chrome with CDP
    c = CDP(port=cdp_port)
    try:
        await c.connect()
        await c.navigate(f'http://127.0.0.1:{port}/index.html', wait=0.3)
        await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12)
        print(await c.eval("window.__game.state"))  # 'menu'
        await c.click(x, y)                         # real click
        await c.key('Escape', 'Escape')             # real key press
        assert not c.take_errors()                  # console errors / exceptions
    finally:
        await c.close()
        stop_chrome(chrome, profile)
        httpd.shutdown()

asyncio.run(main())
```

`CDP` exposes `eval`, `wait_for`, `navigate`, `screenshot`, `click`, `mouse_move/down/up`, `key`, `key_down/key_up`, `take_errors()` and `take_warnings()`. For touch tests it also has `set_mobile(width, height, device_scale=2, landscape=None)`, `touch_start(*points)`, `touch_move(*points)`, `touch_end()`, `tap(x, y, hold=0.05)` and `touch(type, points)` (multi-touch points are `(x, y[, id])` tuples). Console errors and uncaught exceptions accumulate in `take_errors()`; warnings go to `take_warnings()`.

## Tips for writing tests

- To keep a run deterministic, place the hero or the enemies through `__game` (for example `__game.loadFloor(5)` or by moving `__game.hero`), but send real clicks and key presses.
- Aiming uses the on-screen mouse position and the smoothed camera: wait ~0.5 s for the camera to settle (or reposition the target) before clicking.
- If you move the hero with a dash, it may end up against a wall; for combat, put it back at `__game.dungeon.spawn`.
- Killing enemies may open the level-up modal (`state === 'levelup'`): pick with `Digit1`/`Digit2`/`Digit3` or `__game.chooseUpgrade(i)`.
- Make a real click before starting runs from code so the browser allows the `AudioContext` and does not flood the console with warnings.
