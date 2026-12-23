import { TranslationSchema } from "./types";

export const es: TranslationSchema = {
  general: {
    language: "IDIOMA",
    play: "JUGAR",
    back: "VOLVER",
    close: "CERRAR",
    orbiTitle: "ORBI ENERGY SWARM",
    loading: "CARGANDO..."
  },
  hud: {
    shield: "ESCUDO",
    score: "PUNTUACIÓN",
    swarm: "ENJAMBRE",
    wave: "OLEADA",
    preparation: "PREPARACIÓN",
    active: "ACTIVO",
    level: "NIVEL",
    rate: "CADENCIA",
    followers: "Seguidor",
    follower_plural: "Seguidores",
    unmuted: "CON SONIDO",
    muted: "SILENCIADO"
  },
  cockpit: {
    tacticalRail: "PANEL TÁCTICO",
    logisticsDeck: "PLATAFORMA LOGÍSTICA",
    activeRoster: "REGISTRO ENERGÉTICO ACTIVO",
    activeBuild: "CONFIGURACIÓN ACTIVA DE LA PARTIDA",
    tacticalRadar: "RADAR TÁCTICO",
    visualEngine: "MOTOR VISUAL",
    swarmFormations: "FORMACIONES DEL ENJAMBRE",
    audioSystem: "SISTEMA DE AUDIO",
    vibration: "VIBRACIÓN",
    screenShake: "SACUDIDA DE PANTALLA",
    damageFlash: "DESTELLO POR DAÑO",
    particlesDensity: "DENSIDAD DE PARTÍCULAS",
    fpsLimiter: "LÍMITE DE FPS",
    hudTheme: "TEMA DEL HUD",
    radarLabels: "ETIQUETAS DEL RADAR",
    inputMode: "MODO DE ENTRADA",
    dynamicQuality: "CALIDAD DINÁMICA"
  },
  formations: {
    LINE: {
      name: "Línea de Asalto",
      description: "Tus ORBI bloquean disparos con el cuerpo, +25% de resistencia | -10% de daño",
      advantages: "Bloquean disparos enemigos, resistencia (+25%)",
      disadvantages: "Daño de disparo (-10%)",
      recommendation: "Úsala cuando te lluevan proyectiles y necesites aguantar."
    },
    CIRCLE: {
      name: "Círculo Colector",
      description: "+30% de daño, +15% de velocidad de proyectil | -15% de resistencia",
      advantages: "Daño (+30%), velocidad de proyectil (+15%)",
      disadvantages: "Resistencia (-15%)",
      recommendation: "Úsala para fundir blindados y jefes durante su ventana vulnerable."
    },
    DELTA: {
      name: "Delta Convergente",
      description: "Un pulso empuja a los enemigos cercanos, +10% de daño | Proyectiles 10% más lentos",
      advantages: "Empuja a la multitud cada 2,4 s, daño (+10%)",
      disadvantages: "Velocidad de proyectil (-10%)",
      recommendation: "Úsala cuando el enjambre enemigo te esté rodeando."
    },
    SHIELD: {
      name: "Escudo Protector",
      description: "Mayor alcance, +15% de daño, +10% crítico | -15% de resistencia",
      advantages: "Alcance mayor, daño (+15%), crítico (+10%)",
      disadvantages: "Resistencia (-15%), movimiento (-5%)",
      recommendation: "Úsala para eliminar tiradores lejanos antes de que apunten."
    },
    V_SHAPE: {
      name: "Guardia Cruzada",
      description: "Tus ORBI devuelven disparos al enemigo, +30% de resistencia | -10% de movimiento",
      advantages: "Reflejan disparos enemigos, resistencia (+30%)",
      disadvantages: "Movimiento (-10%)",
      recommendation: "Úsala contra artillería: sus propios disparos la destruyen."
    },
    SCATTERED: {
      name: "Delta Concéntrica",
      description: "+20% crítico, +15% de movilidad, +10% de resistencia | Se comprime en los bordes",
      advantages: "Crítico (+20%), movilidad (+15%)",
      disadvantages: "Se comprime cerca de los bordes del mapa",
      recommendation: "Úsala para cazar rápido y recoger cristales y ORBI."
    }
  },
  waves: {
    1: {
      name: "Señal Exploradora",
      subtitle: "Reconocimiento hostil básico",
      description: "Rastreadores detectados analizando los sectores exteriores. Operaciones de defensa iniciadas.",
      tacticalAdvice: "Usa Línea de Asalto para proteger los vectores vitales de ENERGY."
    },
    2: {
      name: "Deriva Parasitaria",
      subtitle: "Patrones de deriva hostil",
      description: "Vectores parásitos de alta velocidad que buscan al líder. Amenazas de colisión rápida.",
      tacticalAdvice: "Mantén la distancia. Usa Escudo Protector para interceptarlos temprano."
    },
    3: {
      name: "Bloqueo de Drones",
      subtitle: "Amenaza de vectores a larga distancia",
      description: "Drones de ataque apuntando a ORBI ENERGY. Líneas de mira de alta densidad.",
      tacticalAdvice: "Cúbrete con Guardia Cruzada. Reposiciónate dinámicamente antes de que disparen."
    },
    4: {
      name: "Cerco del Enjambre",
      subtitle: "Asedio omnidireccional",
      description: "Fuerzas hostiles avanzando rápidamente desde sectores alternos.",
      tacticalAdvice: "Establece Línea de Asalto o Delta Convergente para repeler el cerco desde las esquinas."
    },
    5: {
      name: "Brecha de Élite",
      subtitle: "Unidad blackout fuertemente blindada",
      description: "Elite Blackout detectado. Su escudo frontal protege su núcleo de ataques directos.",
      tacticalAdvice: "Usa Círculo Colector o Delta Concéntrica para flanquear su blindaje lateral."
    },
    6: {
      name: "Tormenta Disruptora",
      subtitle: "Interferencia electromagnética activa",
      description: "Unidades disruptoras emitiendo pulsos que dispersan la cohesión del enjambre.",
      tacticalAdvice: "Dispersa con Delta Concéntrica o usa Escudo Protector para absorber choques y mantener amplitud."
    },
    7: {
      name: "Colapso de la Red",
      subtitle: "Fallo de integridad del sector",
      description: "Entorno inestable. Zonas de peligro activas emergiendo en el mapa.",
      tacticalAdvice: "La movilidad es clave. Cambia de formación frecuentemente y evita los pozos blackout."
    },
    8: {
      name: "Alerta Titán",
      subtitle: "Señal de coloso detectada",
      description: "Titanes de asalto pesados aproximándose. Explosiones masivas al colisionar.",
      tacticalAdvice: "Usa Círculo Colector para maximizar el daño y derribarlos antes de que se acerquen."
    },
    9: {
      name: "Asedio Blackout",
      subtitle: "Fuerzas blackout de nivel de extinción",
      description: "Múltiples vectores de alta densidad combinándose. Resistencia al límite.",
      tacticalAdvice: "Utiliza Guardia Cruzada de frente o cambia dinámicamente a Línea de Asalto para sobrevivir."
    },
    10: {
      name: "Devorador Blackout",
      subtitle: "Amenaza de clase singularidad",
      description: "El colosal Devorador Blackout ha emergido para consumir tu enjambre por completo.",
      tacticalAdvice: "Evita su rayo giratorio y destruye sus nodos orbitales para exponer su núcleo."
    }
  },
  upgrades: {
    chooseTitle: "ELIGE UNA EVOLUCIÓN PARA ESTA PARTIDA",
    reroll: "REGENERAR OPCIONES",
    rerollUsed: "REGENERACIÓN UTILIZADA",
    maxLevel: "NIVEL MÁXIMO",
    stack: "Nivel",
    categories: {
      OFFENSE: "OFENSIVA",
      DEFENSE: "DEFENSA",
      SWARM: "ENJAMBRE",
      TACTICAL: "TÁCTICA",
      FUSION: "FUSIÓN"
    },
    items: {
      solar_overcharge: {
        name: "Sobrecarga Solar",
        description: "FOTON hace +25% de daño y su lanza atraviesa a un enemigo más por nivel."
      },
      hydro_regenesis: {
        name: "Regénesis Hydro",
        description: "Recuperas +0,6 de escudo por segundo y HYDRO ralentiza un 20% más de tiempo."
      },
      wind_acceleration: {
        name: "Aceleración de Viento",
        description: "AERO dispara un 20% más seguido y sus proyectiles vuelan un 25% más rápido."
      },
      thermal_expansion: {
        name: "Expansión Térmica",
        description: "Las explosiones de TERMO crecen un 30% y dañan un 20% más a los enemigos cercanos."
      },
      nuclear_density: {
        name: "Densidad Nuclear",
        description: "ATON, KINETRIX y MAGNE hacen +25% de daño."
      },
      quantum_fracture: {
        name: "Fractura Cuántica",
        description: "Todo el enjambre gana +8% de probabilidad de golpe crítico."
      },
      foton_integrity: {
        name: "Integridad ENERGY",
        description: "Aumenta la capacidad máxima de escudo en +30 unidades y restaura +50 de escudo al comprar."
      },
      swarm_cohesion: {
        name: "Cohesión del Enjambre",
        description: "Los ORBI vuelven a su lugar un 30% más rápido y la dispersión electromagnética dura la mitad."
      },
      formation_synchronizer: {
        name: "Sincronizador de Formación",
        description: "Reduce el tiempo de recarga para cambiar de formación en -40%."
      },
      core_magnetism: {
        name: "Magnetismo de Núcleo",
        description: "ENERGY atrae energías y cristales desde mucho más lejos (+100)."
      },
      fusion_resonance: {
        name: "Resonancia de Fusión",
        description: "Los cristales cargan la Sobrecarga Elemental un 25% más rápido."
      },
      command_velocity: {
        name: "Velocidad de Comando",
        description: "ENERGY se mueve un 15% más rápido."
      },
      mitotic_mitosis: {
        name: "Mitosis Mitótica",
        description: "Los proyectiles de los seguidores tienen un +25% de probabilidad por nivel de duplicarse, duplicando la potencia de fuego sin aumentar el tamaño permanente."
      },
      swarm_overscale: {
        name: "Sobrescala del Enjambre",
        description: "Mejora la cohesión del enjambre y la velocidad de recuperación de seguidores perdidos en +25% por nivel."
      }
    },
    transitions: {
      solar_overcharge: {
        before: "+{currentLevel}% Daño Solar",
        after: "+{nextLevel}% Daño Solar"
      },
      hydro_regenesis: {
        before: "Sin Regeneración",
        after: "+{val}/s y +{slow}% Ralentización"
      },
      wind_acceleration: {
        before: "+{currentLevel}% Cadencia",
        after: "+{nextLevel}% Cadencia"
      },
      thermal_expansion: {
        before: "+{currentLevel}% Área",
        after: "+{nextLevel}% Área"
      },
      nuclear_density: {
        before: "+{currentLevel}% Cinético",
        after: "+{nextLevel}% Cinético"
      },
      quantum_fracture: {
        before: "{currentLevel}% Prob. Crítico",
        after: "{nextLevel}% Prob. Crítico"
      },
      foton_integrity: {
        before: "+{currentLevel} Escudo Máx",
        after: "+{nextLevel} Escudo Máx"
      },
      swarm_cohesion: {
        before: "+{cohesion}% Cohesión, -{disrupt}% Dispersión",
        after: "+{cohesion}% Cohesión, -{disrupt}% Dispersión"
      },
      formation_synchronizer: {
        before: "-{currentLevel}% Recarga",
        after: "-{nextLevel}% Recarga"
      },
      core_magnetism: {
        before: "+{currentLevel}px Radio",
        after: "+{nextLevel}px Radio"
      },
      fusion_resonance: {
        before: "+{currentLevel}% Energía",
        after: "+{nextLevel}% Energía"
      },
      command_velocity: {
        before: "+{currentLevel}% Velocidad",
        after: "+{nextLevel}% Velocidad"
      },
      mitotic_mitosis: {
        before: "+{currentLevel}% Dup. Proy",
        after: "+{nextLevel}% Dup. Proy"
      },
      swarm_overscale: {
        before: "+{currentLevel}% Vel. Cohesión",
        after: "+{nextLevel}% Vel. Cohesión"
      }
    }
  },
  threatIntel: {
    title: "INTELIGENCIA DE AMENAZAS",
    subtitle: "VECTORES DE AMENAZA IDENTIFICADOS",
    counterLabel: "TÁCTICA RECOMENDADA / CONTRA:",
    threatLevel: "NIVEL DE AMENAZA",
    unknown: "SISTEMA DESCONOCIDO — SOBREVIVE MÁS TIEMPO PARA ADQUIRIR DATOS",
    entries: {
      drone_beam: {
        name: "Láser de Drone",
        description: "Rayo concentrado lineal que apunta al líder de forma continua.",
        mechanic: "Haz continuo enfocado con guía visual.",
        counter: "Mantén el movimiento perpendicular constante. Cúbrete detrás de los seguidores."
      },
      disruptor_pulse: {
        name: "Pulso de Disruptor",
        description: "Onda de choque circular masiva que aleja a los seguidores del líder.",
        mechanic: "Expansión radial física con desorientación.",
        counter: "Destrúyelo con Círculo Colector rápido antes del inicio de la carga del pulso."
      },
      elite_charge: {
        name: "Embestida de Élite",
        description: "Acometida frontal ultra veloz protegida por un escudo frontal impenetrable.",
        mechanic: "Carga física lineal con invulnerabilidad frontal.",
        counter: "Usa Círculo Colector para flanquear o Delta Concéntrica para esquivar el impacto directo."
      },
      front_armor: {
        name: "Blindaje Frontal",
        description: "Defensa pesada pasiva que mitiga el daño desde el frente.",
        mechanic: "Reducción de impacto pasiva de 80% en arco frontal.",
        counter: "Flanquea. Dirige al enjambre alrededor del enemigo usando giros cerrados."
      },
      devourer_beam: {
        name: "Rayo del Devorador",
        description: "Haz gigante que gira lentamente barriendo grandes áreas de combate.",
        mechanic: "Rotación angular destructiva de alta frecuencia.",
        counter: "Muévete en círculo en la misma dirección del rayo. Evita cruzar el haz activo."
      },
      gravity_well: {
        name: "Pozo Gravitacional",
        description: "Un campo colosal que atrae activamente todo el enjambre hacia su núcleo dañino.",
        mechanic: "Fuerza de atracción centrípeta extrema más daño por segundo.",
        counter: "Cambia a Guardia Cruzada y corre con el propulsor en dirección opuesta."
      },
      orbital_shards: {
        name: "Fragmentos Orbitales",
        description: "Lanzamiento secuencial rápido de proyectiles de alta densidad.",
        mechanic: "Proyectiles dirigidos en ráfaga.",
        counter: "Usa Línea de Asalto para absorber con el anillo exterior defensivo."
      },
      blackout_sweep: {
        name: "Barrido Blackout",
        description: "Generación de peligros en forma de abanicos que bloquean sectores completos.",
        mechanic: "Haz angular restrictivo de gran tamaño.",
        counter: "Localiza la zona segura indicada y quédate dentro hasta la desactivación."
      },
      shield_nodes: {
        name: "Nodos de Escudo",
        description: "Tres esferas orbitales que protegen al Devorador, absorbiendo un 75% del daño.",
        mechanic: "Barrera orbital simétrica vinculada.",
        counter: "Concentra el fuego en las esferas individuales. Al destruirlas todas, el jefe queda vulnerable."
      },
      singularity_pulse: {
        name: "Pulso de Singularidad",
        description: "Onda destructiva masiva que se expande por todo el cuadrante de juego.",
        mechanic: "Expansión radial completa.",
        counter: "Activa el propulsor y colisiónalo con el escudo completo para mitigar el daño residual."
      },
      rotating_eclipse_lanes: {
        name: "Líneas de Eclipse",
        description: "Haz de tres carriles giratorios que cortan el campo en sectores peligrosos.",
        mechanic: "Líneas de corte angulares con daño por segundo continuo.",
        counter: "Sincroniza tus pasos para girar en el sector libre entre carriles."
      },
      devourer_charge: {
        name: "Embestida Devoradora",
        description: "Acometida destructiva gigante directa hacia el líder.",
        mechanic: "Impacto masivo con área de colisión gigante.",
        counter: "Usa el propulsor con el botón de velocidad justo cuando el indicador se ponga en rojo."
      }
    }
  },
  boss: {
    phases: {
      phase1: "Fase 1: Horizonte de Sucesos",
      phase2: "Fase 2: Motor de Colapso (Nodos de Escudo Activos)",
      phase3: "Fase 3: Corona de Singularidad (Fase Final)"
    },
    states: {
      coreExposed: "NÚCLEO EXPUESTO — ¡DAÑO DUPLICADO!",
      shieldNodes: "NODOS DE ESCUDO ACTIVOS: {count} RESTANTES",
      singularityThreat: "AMENAZA CLASE SINGULARIDAD DETECTADA",
      devourerIncoming: "ADVERTENCIA: ACERCAMIENTO DEL DEVORADOR"
    },
    defeatSequence: {
      title: "DEVORADOR BLACKOUT DESTRUIDO",
      subtitle: "PURIFICACIÓN EN CURSO..."
    }
  },
  results: {
    victoryTitle: "DEVORADOR BLACKOUT DERROTADO",
    victorySubtitle: "Sector Nexus Restaurado",
    defeatTitle: "EL DEVORADOR RESISTE",
    defeatSubtitle: "Sincronía de Enjambre Perdida",
    playAgain: "JUGAR DE NUEVO",
    restartRun: "REINICIAR PARTIDA",
    returnToMenu: "VOLVER AL MENÚ",
    viewRunBuild: "VER CONFIGURACIÓN DE LA PARTIDA",
    shareSummary: "COMPARTIR RESUMEN",
    stats: {
      score: "Puntuación Final",
      maxPopulation: "Población Máxima",
      strongestElement: "Elemento Dominante",
      mostUsedFormation: "Formación Más Usada",
      bestEvolution: "Mejor Evolución",
      bossStatus: "Estado del Jefe",
      rerollUsed: "Regeneración Utilizada",
      damageDealt: "Daño Causado al Jefe",
      damageReceived: "Daño Recibido",
      shieldNodesDestroyed: "Nodos de Escudo Destruidos",
      timeElapsed: "Duración de la Partida",
      waveReached: "Oleada Alcanzada"
    },
    cosmicBadgeTitle: "¡Insignia Cósmica Desbloqueada!",
    cosmicBadgeDesc: "¡Certificado como CAMPEÓN ORBI ENERGY! El brillo del núcleo dorado ya está activo en tu base de datos.",
    firstTimeVictory: "🏆 (Primera vez)"
  },
  settings: {
    title: "AJUSTES DE SISTEMA",
    accessibility: "AJUSTES DE ACCESIBILIDAD",
    languageLabel: "Idioma",
    graphicsLabel: "Gráficos",
    audioLabel: "Sonido",
    screenShake: "Sacudida de Pantalla",
    flashIntensity: "Destello de Impacto",
    coreLabels: "Etiquetas del Núcleo",
    bossAttackLabels: "Etiquetas de Ataques de Jefe",
    leaderMarker: "Marcador de Líder",
    minimap: "Radar del Sector",
    inputMode: "Modo de Control",
    dynamicQuality: "Calidad Dinámica",
    options: {
      full: "COMPLETO",
      reduced: "REDUCIDO",
      off: "APAGADO",
      standard: "ESTÁNDAR",
      enhanced: "MEJORADO",
      important: "IMPORTANTES",
      proximity: "PROXIMIDAD",
      hidden: "OCULTO",
      keyboard: "TECLADO",
      mouseDrag: "ARRASTRE MOUSE",
      clickToMove: "CLIC PARA MOVER",
      hybrid: "HÍBRIDO",
      on: "ENCENDIDO",
      low: "BAJA",
      medium: "MEDIA",
      high: "ALTA",
      ultra: "ULTRA"
    }
  },
  codex: {
    title: "CÓDICE DE VECTORES",
    subtitle: "DATOS RECOPILADOS DEL SECTOR",
    statsHeader: "TELEMETRÍA PERMANENTE",
    achievementsHeader: "RECONOCIMIENTOS CÓSMICOS",
    encounters: "ENFRENTAMIENTOS",
    victories: "VICTORIAS",
    bestTime: "MEJOR TIEMPO",
    achievements: {
      first_victory: {
        name: "Purificador Cósmico",
        desc: "Derrota al Devorador Blackout por primera vez."
      },
      max_followers: {
        name: "Legión Absoluta",
        desc: "Alcanza un enjambre de 60 seguidores activos simultáneamente."
      },
      no_damage: {
        name: "Piloto Intocable",
        desc: "Sobrevive hasta la oleada 5 sin perder integridad de escudo."
      },
      speed_run: {
        name: "Hipervelocidad",
        desc: "Derrota al Devorador Blackout en menos de 5 minutos."
      },
      fusion_master: {
        name: "Maestro de Fusión",
        desc: "Invoca tanto al Guadián Solar como al Leviatán Hydro en una partida."
      }
    }
  },
  startScreen: {
    tacticalSlogan: "SISTEMA TÁCTICO DE VUELO DE ENJAMBRE AUTÓNOMO",
    playTab: "JUGAR",
    howToTab: "CÓMO JUGAR",
    controlsTab: "CONTROLES",
    codexTab: "CÓDICE JEFE",
    settingsTab: "AJUSTES",
    aboutTab: "ACERCA DE",
    highScore: "PUNTUACIÓN MÁXIMA",
    bestWave: "MEJOR OLEADA",
    maxPopulation: "MÁXIMA POBLACIÓN",
    totalMissions: "MISIONES TOTALES",
    sloganDesc: "Sincroniza con tu enjambre táctico de recolectores de energía. Cosecha nano-cristales, defiéndete de parásitos oscuros y purga la red del catastrófico Devorador Blackout.",
    activateSync: "ACTIVAR SINCRONIZACIÓN (INICIAR JUEGO)",
    simulationOps: "OPERACIONES DE SIMULACIÓN",
    howToStep1: "Pilota a ENERGY: ENERGY (líder ámbar) sigue automáticamente el puntero del mouse o las teclas WASD/Flechas.",
    howToStep2: "Recolecta Cristales de Energía: Pasa por encima de los cristales Cyan y hexágonos Rosas. Rescata Orbis Rosas Salvajes para reclutar nuevos seguidores a tu enjambre.",
    howToStep3: "Cambia Formaciones (1 al 6): cada una es una jugada. Línea de Asalto bloquea disparos, Guardia Cruzada los devuelve, Delta Convergente empuja a la multitud. Si cambias justo antes de un impacto haces un Cambio Perfecto y no recibes daño.",
    howToStep4: "Integridad del Escudo: Tus seguidores disparan automáticamente a las amenazas cercanas. ¡Evita que las colisiones dañen el núcleo central de ENERGY!",
    howToStep5: "Derrota al Devorador: Progresa a través de las oleadas, recolecta Nano-Créditos, desbloquea mejoras y sobrevive al jefe gigante en la Oleada 10.",
    controlKeybindings: "TECLAS DE CONTROL",
    keys: {
      movement: "Movimiento",
      followCursor: "Seguir cursor",
      formations: "Formaciones (Línea, Estrella, Espiral, Halo, Cruz, Delta)",
      pause: "Pausar simulación",
      mute: "Silenciar audio",
      reboot: "Reinicio rápido",
      mobile: "¡Se admiten gestos móviles y botones táctiles virtuales de navegación!"
    },
    simulationParams: "PARÁMETROS DE SIMULACIÓN",
    graphicsLabel: "PREAJUSTES GRÁFICOS (RESOLUCIÓN Y LÍMITE DE PARTÍCULAS)",
    graphicsDesc: "Baja: estrellas y nebulosas reducidas para equipos limitados. Alta: máximas partículas y hermosos efectos de brillo de paralaje.",
    audioLabel: "GENERACIÓN DE AUDIO (SINTETIZADOR BGM)",
    audioActive: "ACTIVO",
    audioMuted: "SILENCIADO",
    bossWarnings: "ALERTAS DE ATAQUES DE JEFE",
    bossWarningsDesc: "Densidad de etiquetas de accesibilidad en pantalla.",
    resetStats: "RECOPILETAR DATOS (RESET ESTADÍSTICAS)",
    aboutTitle: "ACERCA DE ESTA DEMO",
    aboutDesc1: "ORBI ENERGY SWARM es un prototipo jugable en desarrollo perteneciente al ecosistema ORBI.",
    aboutDesc2: "Esta demo representa una versión temprana del núcleo de movimiento, formaciones, crecimiento del enjambre y combate energético. El contenido, balance, gráficos y progresión continuarán evolucionando para ofrecer la mejor experiencia cósmica posible.",
    aboutEngine: "Motor: HTML5 Canvas 2D con bucle desacoplado",
    aboutRenderer: "Renderizador: Proyección de vectores de contexto responsivo",
    aboutAudio: "Audio: Sintetizadores Web Audio procedimentales v2",
    aboutDev: "Desarrollador: Víctor Marcel León Pacheco",
    codexTitle: "BASE DE DATOS DEL DEVORADOR BLACKOUT",
    codexDesc: "\"Una entidad digital omnipresente diseñada para ingerir, fragmentar y despoblar completamente los sectores de red activos. Defiende su núcleo con nodos de escudo orbitales y manipula la gravedad local.\"",
    encounters: "Enfrentamientos",
    victories: "Victorias",
    bestTime: "Mejor Tiempo",
    discoveredPhases: "FASES DESCUBIERTAS",
    discoveredAttacks: "ATAQUES DESCUBIERTOS",
    counterLabel: "Consejo táctico:",
    phaseNames: {
      1: "FASE 1: INGRESO DEL DEVORADOR",
      2: "FASE 2: MOTOR DE COLAPSO",
      3: "FASE 3: CORONA DE SINGULARIDAD"
    },
    phaseDescs: {
      1: "El Devorador entra en el centro de la cuadrícula, barriendo el espacio con su Rayo Devorador y lanzando fragmentos.",
      2: "Entra en un estado invulnerable protegido por Nodos de Escudo orbitales. El núcleo queda expuesto una vez destruidos.",
      3: "Estado final altamente caótico. Lanza líneas de eclipse giratorias, pozos de gravedad y embestidas rápidas al núcleo."
    }
  }
};
