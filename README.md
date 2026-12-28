# Cripta de las Sombras

ARPG de mazmorras isométrico hecho con **HTML5 + CSS + JavaScript moderno (ES modules) + Canvas 2D**, sin frameworks, sin dependencias y sin ningún recurso externo: todos los gráficos, animaciones, efectos y sonidos se generan por código en el propio navegador.

Desciende por tres plantas procedurales de la cripta de Valdros, enfréntate a goblins, orcos y esqueletos, recoge botín, elige bendiciones al subir de nivel y derrota a **Morgrath, el Rey Orco Nigromante**.

## Cómo ejecutarlo

Solo necesitas un servidor estático (los módulos ES no funcionan abriendo el archivo con `file://`):

```bash
cd test_game
python3 -m http.server 8000
```

Abre `http://localhost:8000` en un navegador moderno (Chrome, Firefox o Edge). Haz clic en **Descender a la cripta** para empezar; el audio se activa con esa primera interacción.

## Controles

| Acción | Tecla / ratón |
| --- | --- |
| Moverse | `W` `A` `S` `D` o flechas |
| Apuntar | Ratón |
| Atacar (tajo en arco) | Clic izquierdo (mantén pulsado para atacar en cuanto recargue) |
| Esquivar (invulnerable) | `Espacio` |
| Beber poción | `Q` |
| Interactuar / abrir cofre / descender | `E` |
| Pausa | `Esc` o `P` |
| Silenciar / activar audio | `M` o el botón del altavoz |

En las pantallas de mejora también puedes elegir con las teclas `1`, `2` y `3`.

## Características

- **Mazmorra procedural por semilla**: 3 plantas (Las Catacumbas, Las Galerías Ahogadas y El Trono de Huesos) con salas, pasillos, pilares, antorchas, cofres y enemigos colocados de forma determinista. La misma semilla genera siempre la misma cripta; escribe otra o pulsa **Aleatoria** en el título para cambiar de mazmorra.
- **Cámara isométrica 2:1** con ordenación en profundidad (y-sorting), luces de antorcha, niebla de guerra, minimapa y exploración por salas: los enemigos de una sala despiertan cuando entras en ella.
- **Héroe**: movimiento en 8 direcciones relativo a la pantalla, ataque en arco con críticos, retroceso y robo de vida, esquiva con invulnerabilidad y estela, pociones y curación.
- **Enemigos con IA por estados** (`idle`, `alert`, `chase`, `attack`, `recover`, `hurt`, `dead`), campo de flujo (BFS) para rodear muros y separación entre unidades:
  - **Goblins veloces**: cuerpo a cuerpo, rodean y golpean en arco.
  - **Orcos brutales**: golpe sísmico en área con aviso en el suelo.
  - **Esqueletos arcanos**: mantienen la distancia y disparan huesos.
  - **Morgrath** (jefe final): abanico de proyectiles, tajo sísmico, invocación de esqueletos y fase de **furia final** por debajo del 35 % de vida.
- **Progresión**: experiencia y subidas de nivel que ofrecen 3 bendiciones pasivas entre 11 mejoras acumulables (daño, vida, crítico, velocidad, robo de vida, alcance, esquiva, pociones, imán de botín…).
- **Botín**: monedas, pociones y objetos con rarezas (común, mágico y raro) que se equipan automáticamente si mejoran la ranura o se funden en monedas. Los cofres dan equipo garantizado.
- **HUD completo**: vida, experiencia, nivel, estadísticas, planta y objetivo, barra del jefe, minimapa con niebla de guerra, monedas, pociones, ranuras con recargas, avisos y cartel de sala.
- **Pantallas**: título con escena animada, pausa con estadísticas, subida de nivel, derrota y victoria con resumen de botín.
- **Audio procedural WebAudio**: música y ambiente por escenas (menú, exploración, jefe), efectos de combate, botín, interfaz, etc. Se inicializa tras el primer gesto del usuario y todos los errores de audio quedan silenciados para no romper nunca el juego.

## Estructura del proyecto

```
index.html          Estructura del HUD y las pantallas
css/style.css       Estilos de la interfaz
js/main.js          Arranque, bucle principal (requestAnimationFrame) y conexión con la UI
js/game.js          Núcleo: construcción, escena de título, bucle principal, cámara y mundo
js/run.js           Ciclo de partida: inicio, plantas, objetivo, pausa, victoria/derrota, niveles
js/combat.js        Combate del héroe, daño, muerte de enemigos, pociones y proyectiles
js/loot.js          Objetos recogibles (monedas, pociones, reliquias) y cofres
js/rooms.js         Interacción, descenso de planta, salas, jefe y transiciones
js/ai.js            IA de enemigos, jefe, campo de flujo y separación
js/dungeon.js       Generación procedural, salas, colisiones y niebla de guerra
js/entities.js      Fábricas de héroe, enemigos, proyectiles y recogibles
js/progression.js   Mejoras, estadísticas, objetos y rarezas
js/input.js         Teclado y ratón
js/audio.js         Motor de audio procedural
js/render.js        Renderizado del mundo, partículas, luces y minimapa
js/draw-*.js        Sprites procedurales (héroe, enemigos, props, telegraphs…)
js/ui.js            HUD, avisos, banners y pantallas modales
js/utils.js         Constantes, proyección isométrica y utilidades
tools/tests/        Arnés de pruebas (Python + Chrome headless por CDP)
```

## Pruebas

No hay `node` ni `npm`: las pruebas se ejecutan con **Python 3** y **Chrome/Chromium** usando el protocolo DevTools (CDP). Requisitos: `python3`, el paquete `websockets` (paquete del sistema `python3-websockets` o `pip install websockets`) y `google-chrome`/`chromium` en el `PATH` (o `CHROME=/ruta/al/navegador`).

```bash
python3 tools/tests/smoke.py     # prueba de humo completa (~35 s)
python3 tools/tests/stress.py    # generación procedural + simulación de IA (~3 s)
```

Ambos scripts arrancan **su propio servidor estático y su propio Chrome headless**, así que no hace falta tener nada levantado; salen con código 0 si todo pasa.

- **`smoke.py`** (44 comprobaciones): recorre una partida con entradas reales de teclado y ratón. Verifica la carga sin errores ni recursos fallidos, el título, el inicio con clic, el movimiento WASD y flechas, la esquiva con invulnerabilidad, el combate con clic real y el botín, la poción (`Q`), el cofre (`E`), la pausa (`Esc`), el silencio (`M`), el descenso de planta con `E` (incluida una subida de nivel resuelta con la tecla `1`), la alerta del jefe, sus patrones de ataque, la furia final, la victoria, la derrota y todos los botones de las pantallas modales. Las capturas quedan en `tools/tests/shots/` (ignorada por git).
- **`stress.py`**: genera 45 mazmorras (15 semillas × 3 plantas) y comprueba por BFS que la aparición, las escaleras/portal, el jefe y todos los cofres son alcanzables y que ningún enemigo nace en zona bloqueada. Después simula 5.040 pasos de juego (4 semillas × 3 plantas × 7 s a 60 Hz) con todos los enemigos alertados y el héroe combatiendo en automático, buscando excepciones, posiciones inválidas o estados imposibles.

Opciones comunes (ver `--help`):

```bash
# contra un servidor y un Chrome que ya tengas abiertos
python3 tools/tests/smoke.py --url http://127.0.0.1:8000/index.html --cdp-port 9222 --no-shots

# otro directorio de capturas
python3 tools/tests/smoke.py --shots /tmp/mis-capturas
```

Para abrir el Chrome de pruebas a mano (por ejemplo, para reutilizarlo entre ejecuciones):

```bash
google-chrome --headless=new --no-sandbox --disable-gpu --remote-debugging-port=9222 \
  --user-data-dir=/tmp/cripta-cdp-profile --window-size=1440,900 about:blank &
```

`tools/tests/cdp.py` es el cliente reutilizable (`CDP`, `start_server`, `launch_chrome`, `stop_chrome`) por si quieres escribir pruebas nuevas; en `tools/tests/README.md` hay una nota breve.

### Depuración desde la consola del navegador

La instancia del juego está expuesta como `window.__game`:

```js
__game.state            // 'menu' | 'playing' | 'paused' | 'levelup' | 'dead' | 'victory' | 'transition'
__game.seed, __game.floorIdx, __game.time
__game.hero             // posición, vida, XP, botín equipado, mejoras…
__game.enemies, __game.boss, __game.dungeon, __game.audio
__game.loadFloor(2)     // carga directamente la planta del jefe (0, 1 o 2)
__game.hitEnemy(enemigo, 1, 0)   // aplica un golpe real (XP, botín, muerte…)
__game.damageHero(50, x, y)      // daña al héroe (respeta invulnerabilidad)
```

Las pruebas usan `__game` para colocar al héroe o a un enemigo y que la ejecución sea determinista, pero los clics, el teclado y el ratón son eventos reales enviados por CDP.

## Notas técnicas

- Renderizado en un único `<canvas>` 2D con caché prerrenderizada de la planta, delta time limitado para evitar saltos tras un parón y sombreado por luces aditivas.
- Sin imágenes, fuentes, sonidos ni peticiones de red: todo es local.
- El progreso de una partida vive en memoria; solo se guardan en `localStorage` (si el navegador lo permite) el estado de silencio y el número de victorias.
- En pausa o en pantallas modales el mundo deja de redibujarse para ahorrar trabajo de composición. Si añades un estado modal nuevo, inclúyelo en `STILL_STATES` de `js/main.js`.
- Evita `ctx.filter` y sombras difuminadas sobre el canvas animado: en rasterizado por software (sin GPU) hunden los FPS. Para destellos usa superposiciones con `globalCompositeOperation = 'lighter'`.
- Los modales no usan `backdrop-filter: blur()`: al abrirse, `ui.js` reduce el último fotograma del canvas a una miniatura desenfocada (64 px de ancho) que CSS estira como fondo (`--modal-bg`). Con `backdrop-filter`, los rayos giratorios del modal de subida de nivel obligaban a redifuminar el canvas entero en cada fotograma (~37 ms/fotograma en software; ahora ~17 ms).
- `Game` se reparte en `game.js` (núcleo), `run.js`, `combat.js`, `loot.js` y `rooms.js`: los cuatro últimos exportan un objeto de métodos que `game.js` instala en `Game.prototype`. Para añadir un método nuevo, va en el módulo que le corresponda y se llama igual (`this.metodo()`), sin imports entre módulos.
- La victoria tiene prioridad sobre las subidas de nivel pendientes: al morir el jefe se abre una cuenta atrás de 2,6 s (`victoryT`) y luego se muestra la pantalla de victoria.
