# Roadmap — ampliación del juego

> Guardado el 2026-01-01 a partir de la propuesta acordada en conversación, sobre el estado del repo en el commit `1d8e1ec` (*Add dungeon dressing and interactive altars*).
> Nada de esto está implementado todavía: es el plan de trabajo para futuras sesiones.

## Estado actual relevante

- 3 plantas definidas en `FLOORS` (`js/dungeon.js`):
  - I · The Catacombs — 40×40, 7 salas, `boss: false`
  - II · The Drowned Galleries — 48×48, 9 salas, `boss: false`
  - III · The Throne of Bones — 56×56, 11 salas, `boss: true`
- Referencias fijas a 3 plantas que habrá que parametrizar:
  - `js/rooms.js:136` y `js/run.js:35`: banner `FLOOR ${cfg.roman} · ${cfg.num}/3`
  - `js/ui.js:148`: HUD `FLOOR ${cfg.roman} · ${cfg.num}/3`
  - `js/rooms.js:33,109`: descenso / fin de plantas (ya usa `FLOORS[floorIdx + 1]` y `FLOORS.length`, revisar lógica de victoria)
  - `tools/tests/stress.py`: bucles `for (let f = 0; f < 3; f++)` y textos “× 3 floors”
  - `tools/tests/smoke.py`: asume recorrido de 3 plantas hasta la victoria
- Jefe final y victoria están ligados a `cfg.boss` y a `floorIdx`. Para 6 plantas hay que separar **mini-jefes** de **jefe final**.
- Decorado actual (`js/dungeon.js`, sección `6b`): RNG propio `makeRng(seed + '|decor|1')`; altares objetivo `floorIdx === 0 ? 1 : 2`; alfombras, huesos y telarañas ya escalan por sala. Conviene mover estos objetivos a campos de `FLOORS`.
- Caché del mapa: ~55 MB para 80×80. Mantenerse en **72×72 máximo** o trocear el caché si se quiere ir más allá.
- Pruebas: `python3 tools/tests/stress.py` (14 checks), `smoke.py` (48 checks), `mobile.py` (22 checks). Sin Node/npm; Python 3 + Chrome/Chromium CDP.

---

## Fase 1 — Ampliación base: 6 plantas y mapas más grandes

### Plantas propuestas

| Planta | Nombre | Tamaño | Salas | Rasgo |
| --- | --- | --- | --- | --- |
| I | The Catacombs | 48×48 | 9 | Cripta clásica |
| II | The Drowned Galleries | 56×56 | 11 | Galerías húmedas |
| III | The Fungal Warrens | 60×60 | 12 | Musgo, esporas, mini-jefe |
| IV | The Ember Forges | 64×64 | 14 | Forjas, calor, trampas de fuego |
| V | The Frozen Reliquary | 68×68 | 16 | Hielo, espectros, mini-jefe |
| VI | The Throne of Bones | 72×72 | 18 | Arena final y Morgrath |

### Tareas

- [ ] Añadir 3 plantas nuevas a `FLOORS` y agrandar las existentes según la tabla.
- [ ] Escalar por planta desde la configuración (no con condicionales por `floorIdx`): cofres, altares, enemigos, decorado, premios, `mult`.
- [ ] Sustituir `/3` y referencias fijas a 3 plantas (`run.js`, `rooms.js`, `ui.js`).
- [ ] Separar jefe final de mini-jefes: matar a un mini-jefe desbloquea escaleras; la victoria solo ocurre en la última planta.
- [ ] Ajustar balance (XP, monedas, ítems, dificultad) para 6 plantas.
- [ ] Actualizar `stress.py` y `smoke.py` para recorrer las 6 plantas; medir carga/memoria en móvil.
- [ ] Actualizar `README.md`.

---

## Fase 2 — Variedad de salas, enemigos y peligros

### Variedad de salas
- [ ] Salones grandes con columnas.
- [ ] Cámaras del tesoro.
- [ ] Salas de emboscada.
- [ ] Cámaras de altar.
- [ ] (Lo que más ayuda a que un mapa grande no parezca “más de lo mismo”.)

### Enemigos y jefes
- [ ] 4–6 enemigos nuevos repartidos por biomas (no todos en todas las plantas).
- [ ] Afijos de élite: rápido, blindado, explosivo, vampírico.
- [ ] 2 mini-jefes propios (plantas III y V) y una segunda fase para Morgrath.

### Peligros ambientales por bioma
- [ ] Placas de pinchos.
- [ ] Chorros de fuego.
- [ ] Agua que ralentiza.
- [ ] Esporas.
- [ ] Con telegráficos reutilizando los actuales.

---

## Fase 3 — Secretos, progresión y rejugabilidad

- [ ] Paredes agrietadas o ilusorias que se rompen atacando, con salas ocultas, cofres raros o santuarios.
- [ ] Más bendiciones e ítems con efectos especiales (cadena, escudo al esquivar, daño al chocar…).
- [ ] Arquetipos de arma inicial: espada actual, dagas rápidas, martillo de área o bastón a distancia.
- [ ] Guardado local de récords, plantas desbloqueadas y códice de enemigos/objetos.

---

## Fase 4 — Calidad de vida y meta

- [ ] Mapa a pantalla completa con iconos de cofres, altares, jefe, escaleras y salas descubiertas.
- [ ] Objetivo de planta más claro y contador de salas limpiadas.
- [ ] Opciones: volumen, sacudida de cámara, números de daño y soporte de gamepad.

---

## Orden recomendado

1. **Fase 1**: parametrizar plantas y UI, añadir las 3 plantas nuevas, escalar tamaños y ajustar balance. Dejar las pruebas pasando.
2. **Fase 2**: diversidad de salas, mini-jefes, 2 enemigos nuevos y peligros ambientales.
3. **Fase 3**: secretos, llaves/puertas, santuarios y objetos/bendiciones nuevas.
4. **Fase 4**: meta-progresión, armas iniciales y opciones.

## Decisiones pendientes para la próxima sesión

- Confirmar número de plantas y temáticas (6 plantas propuestas).
- Decidir si en la Fase 1 ya entran mini-jefes y salas nuevas, o primero solo ampliar plantas y tamaño.
