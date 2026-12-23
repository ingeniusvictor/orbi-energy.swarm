# Arte de ORBI Energy Swarm

Modelos 3D originales, generados con código. El juego solo carga los WebP de
`public/assets/forged`; nada de esta carpeta entra en el build.

Requiere un Python con los módulos `bpy` (Blender), `opencv-python-headless` y `numpy`.

| Script | Qué produce |
|---|---|
| `orbis.py` + `pack_orbis.py` | Los 10 ORBI en 4 etapas, más su núcleo con emblema |
| `enemies.py` | 25 enemigos y 6 jefes vistos desde arriba |
| `ferrum.py` | Las 3 capas de FERRUM |
| `pyra.py` | Las 3 capas de PYRA y sus 6 monumentos |
| `energy.py` + `pack_energy.py` | ENERGY desde su propio GLB, de respaldo si no hay 3D |
| `laws.py` + `pack_laws.py` | Pozos, cintas, prensas, grietas y el marco de los portales |
| `missions.py` + `pack_missions.py` | Torre, reactor, cápsula, jaula, cristal y base de las misiones |
| `energy_echo.py` | El Eco: ENERGY corrompido, desde su propio GLB |
| `keyart.py` | Portadas de los menús |
| `space.py`, `nebula.py` | Planetas y un cielo por bioma |
| `pack_world.py` | Brillo, sombra de contacto y atlas finales |

```
python3 orbis.py RAW/orbis && python3 pack_orbis.py RAW/orbis public/assets/forged/orbis.webp
python3 enemies.py RAW/foes ALL 40
python3 ferrum.py RAW/worlds far .75 36        # también mid y near
python3 pyra.py RAW/worlds landmark:CORE_CALDERA .7 36
python3 space.py RAW/space 48 && python3 nebula.py RAW/space
python3 pack_world.py RAW/worlds RAW/foes RAW/space RAW/orbis public/assets/forged
```

Al agregar un enemigo hay que sumarlo a `ART` en `enemies.py`, a `FOE_ORDER`
en `pack_world.py` y a `FORGED_FOE_ORDER` en `src/game/forgedEnemies.ts`, en el
mismo orden. `tests/forged-art.test.ts` falla si algún enemigo queda sin dibujo.
