# Arte de ORBI Energy Swarm

Modelos 3D originales, generados con código. El juego solo carga los WebP de
`public/assets/forged`; nada de esta carpeta entra en el build.

Requiere un Python con los módulos `bpy` (Blender), `opencv-python-headless` y `numpy`.

| Script | Qué produce |
|---|---|
| `orbis.py` + `pack_orbis.py` | Los 10 ORBI en 4 etapas, más su núcleo con emblema |
| `enemies.py` | 28 enemigos y 8 jefes vistos desde arriba |
| `pack_duels.py` | Los dos jefes de los duelos, El Reverso y La Cacofonía, en su propio archivo |
| `pack_realms.py` | Criaturas y objetos de los mundos con reglas propias: NULA y la central (`enemies.py` NULA_*, `celestial.py` REALMS), MAREA y SIMBIA (`enemies.py` TIDE_* y SYMBIA_*, `celestial.py` LIVING) |
| `realm_sky.py` + `realm_covers.py` | Los cielos de esos dos lugares y sus tarjetas del menú |
| `orbital.py` | Lo que comparten los mundos vistos desde el espacio |
| `ferrum_orbital.py` | Las 3 capas de FERRUM: una fundición en órbita |
| `pyra_orbital.py` | Las 3 capas de PYRA, un planeta de fuego roto, y sus 6 monumentos flotantes |
| `energy.py` + `pack_energy.py` | ENERGY desde su propio GLB, de respaldo si no hay 3D |
| `celestial.py` | Cuerpos celestes: misiones, leyes de los mundos, las 14 mejoras y los tres mundos de la expedición (`WORLDS`, que empaqueta `pack_portraits.py`) |
| `blackhole.c` + `cosmos2d.py` | Agujeros negros trazados con su gravedad, galaxia, agujero de gusano, plasma |
| `pack_celestial.py` | Une todo lo anterior en los archivos que carga el juego |
| `energy_echo.py` | El Eco: ENERGY corrompido, desde su propio GLB |
| `keyart.py`, `world_covers.py`, `expedition_art.py` | Portadas de los menús |
| `space.py`, `nebula.py` | Planetas y un cielo por bioma |
| `ascent_sky.py` | Los nueve cielos verticales sin costura del viaje hacia arriba |
| `ascent.py` + `pack_ascent.py` | Lo que queda abajo en ese viaje: islas de ASTERIA, fundiciones de FERRUM y roca suelta |
| `nexus.py` + `pack_nexus.py` | El Nexus: sus siete lugares, apagados y encendidos desde la misma cámara |
| `pack_world.py` | Brillo, sombra de contacto y atlas finales |

```
python3 orbis.py RAW/orbis && python3 pack_orbis.py RAW/orbis public/assets/forged/orbis.webp
python3 enemies.py RAW/foes ALL 40
python3 enemies.py RAW/realms NULA_MURMUR,NULA_STALKER,NULA_LISTENER 48 && python3 celestial.py RAW/realms REALMS 48
python3 enemies.py RAW/realms TIDE_PINCER,TIDE_REMORA,TIDE_NEST,TIDE_UNDERTOW,SYMBIA_SPROUT,SYMBIA_SPROUT_CALM,SYMBIA_BLIGHT,SYMBIA_TIZON 44 && python3 celestial.py RAW/realms LIVING 44
python3 pack_realms.py RAW/realms public/assets/forged && python3 realm_sky.py public/assets/forged && python3 realm_covers.py public/assets/forged
python3 enemies.py RAW/duels BOSS_REVERSE,BOSS_CACOPHONY 48 && python3 pack_duels.py RAW/duels public/assets/forged/duels.webp
gcc -O3 -march=native -ffast-math -o blackhole blackhole.c -lm
./blackhole 512 13 17 COLD > RAW/cel/hole_cold.f && ./blackhole 512 16 17 HOT > RAW/cel/hole_hot.f
python3 cosmos2d.py RAW/cel && python3 celestial.py RAW/cel ALL 44
python3 ferrum_orbital.py RAW/orb far .75 32   # también mid y near
python3 pyra_orbital.py RAW/orb far .75 32     # también mid, near y landmark:CORE_CALDERA 1 40
python3 pack_celestial.py RAW/cel RAW/orb public/assets/forged
python3 world_covers.py && python3 expedition_art.py   # desde la raíz del repositorio
python3 space.py RAW/space 48 && python3 nebula.py RAW/space
python3 ascent_sky.py public/assets/forged
for w in gate citadel garden crystal wheel furnace city captured; do python3 ascent.py RAW/asc $w 720 48; done
python3 ascent.py RAW/asc rocks 900 48 && python3 pack_ascent.py RAW/asc public/assets/forged
for p in reactor hangar tactics codex engine tower observatory; do for s in on off; do python3 nexus.py RAW/nexus $p $s 512 48; done; done
python3 pack_nexus.py RAW/nexus public/assets/forged
python3 pack_world.py RAW/foes RAW/space RAW/orbis public/assets/forged
```

## Regla de estilo

Todo pasa en el espacio profundo: mundos, estrellas, agujeros negros, naves,
materia oscura. Nada lleva base, pedestal ni sombra en el suelo, porque no hay
suelo. Una pieza nueva debe reconocerse por su silueta a 60 píxeles.

Al agregar un enemigo hay que sumarlo a `ART` en `enemies.py`, a `FOE_ORDER`
en `pack_world.py` y a `FORGED_FOE_ORDER` en `src/game/forgedEnemies.ts`, en el
mismo orden. `tests/forged-art.test.ts` falla si algún enemigo queda sin dibujo.
