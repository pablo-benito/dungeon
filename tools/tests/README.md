# Pruebas de Cripta de las Sombras

Arnés ligero en Python para probar el juego en Chrome/Chromium headless mediante CDP, sin Node ni dependencias pesadas.

| Archivo | Qué es |
| --- | --- |
| `cdp.py` | Cliente CDP (`CDP`), servidor estático (`start_server`) y lanzador de Chrome (`launch_chrome`, `stop_chrome`). |
| `smoke.py` | Prueba de humo completa con entradas reales de teclado y ratón (44 comprobaciones). |
| `stress.py` | Generación procedural en 15 semillas y simulación de IA/combate de 5.040 pasos. |
| `shots/` | Capturas de `smoke.py` (ignorada por git). |

## Ejecutar

```bash
python3 tools/tests/smoke.py
python3 tools/tests/stress.py
```

Ambos arrancan su propio servidor y su propio Chrome headless; opciones útiles:

- `--url http://127.0.0.1:8000/index.html` usa un servidor ya levantado.
- `--cdp-port 9222` reutiliza un Chrome abierto con `--remote-debugging-port=9222`.
- `--no-shots` / `--shots DIR` (solo `smoke.py`).

Requisitos: `python3`, `websockets` y `google-chrome`/`chromium` (o `CHROME=/ruta`).

## Escribir una prueba nueva

```python
import asyncio
from cdp import CDP, start_server, launch_chrome, stop_chrome
from smoke import ROOT

async def main():
    httpd, port = start_server(ROOT)           # servidor estático en un puerto libre
    chrome, cdp_port, profile = launch_chrome()  # Chrome headless con CDP
    c = CDP(port=cdp_port)
    try:
        await c.connect()
        await c.navigate(f'http://127.0.0.1:{port}/index.html', wait=0.3)
        await c.wait_for("window.__game && window.__game.state === 'menu'", timeout=12)
        print(await c.eval("window.__game.state"))  # 'menu'
        await c.click(x, y)                         # clic real
        await c.key('Escape', 'Escape')             # pulsación real
        assert not c.take_errors()                  # errores de consola/excepciones
    finally:
        await c.close()
        stop_chrome(chrome, profile)
        httpd.shutdown()

asyncio.run(main())
```

`CDP` expone `eval`, `wait_for`, `navigate`, `screenshot`, `click`, `mouse_move/down/up`, `key`, `key_down/key_up`, `take_errors()` y `take_warnings()`. Los errores de consola y las excepciones no capturadas se acumulan en `take_errors()`; los avisos, en `take_warnings()`.

## Consejos al escribir pruebas

- Para que la ejecución sea determinista, coloca al héroe o a los enemigos con `__game` (por ejemplo `__game.loadFloor(2)` o mover `__game.hero`), pero envía clics y teclas reales.
- El apuntado usa la posición del ratón en pantalla y la cámara con suavizado: deja ~0,5 s para que la cámara se asiente (o recoloca el objetivo) antes de hacer clic.
- Si mueves al héroe con una esquiva, puede acabar contra un muro; para combatir, vuelve a colocarlo en `__game.dungeon.spawn`.
- Al matar enemigos puede abrirse el modal de subida de nivel (`state === 'levelup'`): elige con `Digit1`/`Digit2`/`Digit3` o `__game.chooseUpgrade(i)`.
- Haz un clic real antes de iniciar partidas por código para que el navegador permita el `AudioContext` y no llene la consola de avisos.
