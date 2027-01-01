# Roadmap — ampliación del juego

> Guardado el 2026-01-01 a partir de la propuesta acordada en conversación, sobre el estado del repo en el commit `1d8e1ec` (*Add dungeon dressing and interactive altars*).
> **Fase 1 completada** y **variedad de salas de la Fase 2 completada** (sin mini-jefes propios, enemigos nuevos ni peligros todavía). El resto de fases sigue pendiente.

## Estado actual relevante

- 6 plantas definidas y configurables en `FLOORS` (`js/dungeon.js`):
  - I · The Catacombs — 48×48, 9 salas
  - II · The Drowned Galleries — 56×56, 11 salas
  - III · The Fungal Warrens — 60×60, 12 salas
  - IV · The Ember Forges — 64×64, 14 salas
  - V · The Frozen Reliquary — 68×68, 16 salas
  - VI · The Throne of Bones — 72×72, 18 salas, `boss: true` (solo aquí hay jefe/victoria)
- Cada planta define en su configuración: tamaño, salas, `mult`, cofres, altares, bucles, cantidad/composición de enemigos, multiplicadores de XP/daño/velocidad/monedas, escala de objetos, decorado y jefe (`bossHpMult`, `bossDmgMult`, `bossXpMult`).
- Arquetipos de sala por planta (`roomMix`): salones con columnas (`hall`), cámaras del tesoro (`treasure`, con `treasureChests` cofres y montones de oro), salas de emboscada (`ambush`, enemigos ocultos que surgen al entrar) y cámaras de altar (`altar`, con al menos un altar). Las salas de inicio, escaleras y jefe quedan fuera del reparto.
- UI y banners usan `FLOOR_COUNT` (`FLOORS.length`), sin `/3` fijo.
- La victoria solo ocurre en la última planta; un jefe en planta no final (mini-jefe futuro) desbloquea las escaleras en vez de dar la victoria.
- Caché del mapa: ~45 MB para 72×72 (medido en emulación móvil). Mantenerse en **72×72 máximo** o trocear el caché si se quiere ir más allá.
- Pruebas: `python3 tools/tests/stress.py` (16 checks, 15 semillas × 6 plantas), `smoke.py` (63 checks, recorrido de 6 plantas), `mobile.py` (23 checks, incluye carga/memoria de la planta final). Sin Node/npm; Python 3 + Chrome/Chromium CDP.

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

- [x] Añadir 3 plantas nuevas a `FLOORS` y agrandar las existentes según la tabla.
- [x] Escalar por planta desde la configuración (no con condicionales por `floorIdx`): cofres, altares, enemigos, decorado, premios, `mult`.
- [x] Sustituir `/3` y referencias fijas a 3 plantas (`run.js`, `rooms.js`, `ui.js`).
- [x] Separar jefe final de mini-jefes: la victoria solo ocurre en la última planta y un guardián no final desbloquea escaleras. (Los mini-jefes en sí quedan para Fase 2.)
- [x] Ajustar balance (XP, monedas, ítems, dificultad) para 6 plantas.
- [x] Actualizar `stress.py` y `smoke.py` para recorrer las 6 plantas; medir carga/memoria en móvil.
- [x] Actualizar `README.md`.

---

## Fase 2 — Variedad de salas, enemigos y peligros

### Variedad de salas
- [x] Salones grandes con columnas.
- [x] Cámaras del tesoro.
- [x] Salas de emboscada.
- [x] Cámaras de altar.
- [x] (Lo que más ayuda a que un mapa grande no parezca “más de lo mismo”.)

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

- ~~Confirmar número de plantas y temáticas (6 plantas propuestas).~~ Confirmado e implementado.
- ~~Decidir si en la Fase 1 ya entran mini-jefes y salas nuevas, o primero solo ampliar plantas y tamaño.~~ Se aplazaron los mini-jefes y las salas nuevas a la Fase 2.
