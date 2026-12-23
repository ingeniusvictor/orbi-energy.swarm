import { TranslationSchema } from "./types";

export const en: TranslationSchema = {
  general: {
    language: "LANGUAGE",
    play: "PLAY",
    back: "BACK",
    close: "CLOSE",
    orbiTitle: "ORBI ENERGY SWARM",
    loading: "LOADING..."
  },
  hud: {
    shield: "SHIELD",
    score: "SCORE",
    swarm: "SWARM",
    wave: "WAVE",
    preparation: "PREPARATION",
    active: "ACTIVE",
    level: "LEVEL",
    rate: "RATE",
    followers: "Follower",
    follower_plural: "Followers",
    unmuted: "UNMUTED",
    muted: "MUTED"
  },
  cockpit: {
    tacticalRail: "TACTICAL RAIL",
    logisticsDeck: "LOGISTICS DECK",
    activeRoster: "ACTIVE ENERGETIC ROSTER",
    activeBuild: "ACTIVE RUN BUILD CONFIGURATION",
    tacticalRadar: "TACTICAL RADAR",
    visualEngine: "VISUAL ENGINE",
    swarmFormations: "SWARM FORMATIONS",
    audioSystem: "AUDIO SYSTEM",
    vibration: "VIBRATION",
    screenShake: "SCREEN SHAKE",
    damageFlash: "DAMAGE FLASH",
    particlesDensity: "PARTICLES DENSITY",
    fpsLimiter: "FPS LIMITER",
    hudTheme: "HUD THEME",
    radarLabels: "RADAR LABELS",
    inputMode: "INPUT MODE",
    dynamicQuality: "DYNAMIC QUALITY"
  },
  formations: {
    LINE: {
      name: "Assault Line",
      description: "Your ORBI body-block shots, +25% resistance | -10% damage",
      advantages: "Blocks enemy shots, resistance (+25%)",
      disadvantages: "Shot damage (-10%)",
      recommendation: "Use it when projectiles rain down and you need to hold."
    },
    CIRCLE: {
      name: "Collector Circle",
      description: "+30% damage, +15% projectile speed | -15% resistance",
      advantages: "Damage (+30%), projectile speed (+15%)",
      disadvantages: "Resistance (-15%)",
      recommendation: "Use it to melt armored foes and bosses while they are exposed."
    },
    DELTA: {
      name: "Convergent Delta",
      description: "A pulse shoves nearby enemies, +10% damage | 10% slower projectiles",
      advantages: "Shoves the crowd every 2.4 s, damage (+10%)",
      disadvantages: "Projectile speed (-10%)",
      recommendation: "Use it when the enemy swarm is closing in around you."
    },
    SHIELD: {
      name: "Protective Shield",
      description: "Longer range, +15% damage, +10% critical | -15% resistance",
      advantages: "Longer range, damage (+15%), critical (+10%)",
      disadvantages: "Resistance (-15%), movement (-5%)",
      recommendation: "Use it to remove distant shooters before they take aim."
    },
    V_SHAPE: {
      name: "Cross Guard",
      description: "Your ORBI reflect shots back, +30% resistance | -10% movement",
      advantages: "Reflects enemy shots, resistance (+30%)",
      disadvantages: "Movement (-10%)",
      recommendation: "Use it against artillery: its own shots will destroy it."
    },
    SCATTERED: {
      name: "Concentric Delta",
      description: "+20% critical, +15% mobility, +10% resistance | Compresses near edges",
      advantages: "Critical (+20%), mobility (+15%)",
      disadvantages: "Compresses near map edges",
      recommendation: "Use it to hunt fast and sweep up crystals and ORBI."
    }
  },
  waves: {
    1: {
      name: "Scout Signal",
      subtitle: "Basic hostile reconnaissance",
      description: "Crawlers detected probing outer sectors. Defensive operations initiated.",
      tacticalAdvice: "Use Assault Line to guard ENERGY's vital vectors."
    },
    2: {
      name: "Parasite Drift",
      subtitle: "Hostile drift patterns",
      description: "Parasitic high-velocity vectors seeking leader. Fast collision threats.",
      tacticalAdvice: "Maintain spacing. Use Protective Shield to intercept them early."
    },
    3: {
      name: "Drone Lock",
      subtitle: "Long-range vector threat",
      description: "Targeting drones locked onto ORBI ENERGY. High-density aiming lines.",
      tacticalAdvice: "Cover with Cross Guard. Reposition dynamically before lock fires."
    },
    4: {
      name: "Swarm Encirclement",
      subtitle: "Omni-directional siege",
      description: "Hostile forces advancing rapidly from alternate sectors.",
      tacticalAdvice: "Establish Assault Line or Convergent Delta to repel encirclement from corners."
    },
    5: {
      name: "Elite Breach",
      subtitle: "Heavily armored blackout unit",
      description: "Blackout Elite breaching. Front shield protects core from front attacks.",
      tacticalAdvice: "Use Collector Circle or Concentric Delta to flank its side armor."
    },
    6: {
      name: "Disruptor Storm",
      subtitle: "Electromagnetic interference active",
      description: "Disruptor units pulsing waves that scatter swarm cohesion.",
      tacticalAdvice: "Spread into Concentric Delta or use Protective Shield to absorb shocks and stay wide."
    },
    7: {
      name: "Grid Collapse",
      subtitle: "Sector integrity failing",
      description: "Unstable environment. Active hazard zones emerging on map.",
      tacticalAdvice: "Mobility is key. Change formations frequently and avoid the red blackout pools."
    },
    8: {
      name: "Titan Warning",
      subtitle: "Colossus signature detected",
      description: "Heavy assault Titans approaching. Massive kinetic explosions on collision.",
      tacticalAdvice: "Use Collector Circle to maximize damage output and take them down early."
    },
    9: {
      name: "Blackout Siege",
      subtitle: "Extinction-level blackout forces",
      description: "Multiple high-density hostile vectors combining. Critical systems pushed to their limits.",
      tacticalAdvice: "Utilize Cross Guard forward or switch dynamically to Assault Line for shield buffs."
    },
    10: {
      name: "Blackout Devourer",
      subtitle: "Singularity-class threat",
      description: "The colosal Blackout Devourer has emerged to consume your entire swarm.",
      tacticalAdvice: "Avoid its rotational sweep beams and destroy its orbital nodes to expose its core."
    }
  },
  upgrades: {
    chooseTitle: "CHOOSE ONE EVOLUTION FOR THIS RUN",
    reroll: "REROLL",
    rerollUsed: "REROLL USED",
    maxLevel: "MAX LEVEL",
    stack: "Level",
    categories: {
      OFFENSE: "OFFENSE",
      DEFENSE: "DEFENSE",
      SWARM: "SWARM",
      TACTICAL: "TACTICAL",
      FUSION: "FUSION"
    },
    items: {
      solar_overcharge: {
        name: "Solar Overcharge",
        description: "FOTON deals +25% damage and its lance goes through one more enemy per level."
      },
      hydro_regenesis: {
        name: "Hydro Regenesis",
        description: "Recover +0.6 shield per second and HYDRO slows enemies 20% longer."
      },
      wind_acceleration: {
        name: "Wind Acceleration",
        description: "AERO fires 20% more often and its shots fly 25% faster."
      },
      thermal_expansion: {
        name: "Thermal Expansion",
        description: "TERMO explosions grow 30% and deal 20% more damage to nearby enemies."
      },
      nuclear_density: {
        name: "Nuclear Density",
        description: "ATON, KINETRIX and MAGNE deal +25% damage."
      },
      quantum_fracture: {
        name: "Quantum Fracture",
        description: "The whole swarm gains +8% critical hit chance."
      },
      foton_integrity: {
        name: "ENERGY Integrity",
        description: "Increases maximum shield capacity by +30 units and instantly restores +50 shield on purchase."
      },
      swarm_cohesion: {
        name: "Swarm Cohesion",
        description: "ORBI return to their place 30% faster and electromagnetic scatter lasts half as long."
      },
      formation_synchronizer: {
        name: "Formation Synchronizer",
        description: "Reduces the formation shifting cooldown duration by -40%."
      },
      core_magnetism: {
        name: "Core Magnetism",
        description: "ENERGY pulls energies and crystals from much farther away (+100)."
      },
      fusion_resonance: {
        name: "Fusion Resonance",
        description: "Crystals charge Elemental Overload 25% faster."
      },
      command_velocity: {
        name: "Command Velocity",
        description: "ENERGY moves 15% faster."
      },
      mitotic_mitosis: {
        name: "Mitotic Mitosis",
        description: "Follower projectiles have a +25% chance per stack to duplicate, doubling firepower without increasing permanent capacity."
      },
      swarm_overscale: {
        name: "Swarm Overscale",
        description: "Increases swarm cohesion and follow recovery speed by +25% per stack, preventing lag or stray followers."
      }
    },
    transitions: {
      solar_overcharge: {
        before: "+{currentLevel}% Solar DMG",
        after: "+{nextLevel}% Solar DMG"
      },
      hydro_regenesis: {
        before: "No Regen",
        after: "+{val}/s & +{slow}% slow"
      },
      wind_acceleration: {
        before: "+{currentLevel}% Fire Rate",
        after: "+{nextLevel}% Fire Rate"
      },
      thermal_expansion: {
        before: "+{currentLevel}% Area",
        after: "+{nextLevel}% Area"
      },
      nuclear_density: {
        before: "+{currentLevel}% Heavy Kinetic",
        after: "+{nextLevel}% Heavy Kinetic"
      },
      quantum_fracture: {
        before: "{currentLevel}% Crit Chance",
        after: "{nextLevel}% Crit Chance"
      },
      foton_integrity: {
        before: "+{currentLevel} Max Shield",
        after: "+{nextLevel} Max Shield"
      },
      swarm_cohesion: {
        before: "+{cohesion}% Cohesion, -{disrupt}% Disrupt",
        after: "+{cohesion}% Cohesion, -{disrupt}% Disrupt"
      },
      formation_synchronizer: {
        before: "-{currentLevel}% Cooldown",
        after: "-{nextLevel}% Cooldown"
      },
      core_magnetism: {
        before: "+{currentLevel}px Radius",
        after: "+{nextLevel}px Radius"
      },
      fusion_resonance: {
        before: "+{currentLevel}% Energy",
        after: "+{nextLevel}% Energy"
      },
      command_velocity: {
        before: "+{currentLevel}% Speed",
        after: "+{nextLevel}% Speed"
      },
      mitotic_mitosis: {
        before: "+{currentLevel}% Proj Dup",
        after: "+{nextLevel}% Proj Dup"
      },
      swarm_overscale: {
        before: "+{currentLevel}% Cohesion Speed",
        after: "+{nextLevel}% Cohesion Speed"
      }
    }
  },
  threatIntel: {
    title: "THREAT INTEL",
    subtitle: "IDENTIFIED THREAT VECTORS",
    counterLabel: "RECOMMENDED COUNTER / TACTIC:",
    threatLevel: "THREAT LEVEL",
    unknown: "UNKNOWN SYSTEM — SURVIVE LONGER TO ACQUIRE DATA",
    entries: {
      drone_beam: {
        name: "Drone Beam",
        description: "Concentrated linear laser that continuously traces the leader.",
        mechanic: "Continuous focused beam with visual line guidance.",
        counter: "Keep constant perpendicular movement. Take cover behind your followers."
      },
      disruptor_pulse: {
        name: "Disruptor Pulse",
        description: "Massive circular shockwave pushing followers far from the leader.",
        mechanic: "Radial physics expansion with disorienting feedback.",
        counter: "Take it down with fast Collector Circle focus before its pulse charge completes."
      },
      elite_charge: {
        name: "Elite Charge",
        description: "Ultra-fast frontal charge protected by an impenetrable front shield.",
        mechanic: "Linear physics charge with frontal invulnerability.",
        counter: "Use Collector Circle to flank or Concentric Delta to dodge the direct impact."
      },
      front_armor: {
        name: "Front Armor",
        description: "Passive heavy defense mitigating damage from the front.",
        mechanic: "Passive 80% impact reduction in front-facing arc.",
        counter: "Flank. Steer the swarm around the enemy using tight orbital turns."
      },
      devourer_beam: {
        name: "Devourer Beam",
        description: "Giant laser sweeping huge areas slowly around the boss.",
        mechanic: "High-frequency destructive angular rotation.",
        counter: "Circle in the same direction of the beam. Do not cross the active laser line."
      },
      gravity_well: {
        name: "Gravity Well",
        description: "A colossal field actively pulling the entire swarm toward its damaging core.",
        mechanic: "Extreme centripetal attraction force plus damage-over-time.",
        counter: "Switch to Cross Guard and boost in the opposite direction."
      },
      orbital_shards: {
        name: "Orbital Shards",
        description: "Sequential rapid firing of high-density projectiles.",
        mechanic: "Targeted projectile bursts.",
        counter: "Use Assault Line to absorb with outer defensive shield rings."
      },
      blackout_sweep: {
        name: "Blackout Sweep",
        description: "Sweep hazards appearing in giant fan shapes, blocking entire sectors.",
        mechanic: "Huge angular sweep zones.",
        counter: "Locate the marked safe sector and remain inside until sweep completes."
      },
      shield_nodes: {
        name: "Shield Nodes",
        description: "Three orbiting spheres safeguarding the Devorador, absorbing 75% of damage.",
        mechanic: "Linked symmetrical orbital barriers.",
        counter: "Concentrate fire on individual spheres. Destroying all three leaves the boss vulnerable."
      },
      singularity_pulse: {
        name: "Singularity Pulse",
        description: "Quadrative-wide massive pulse wave pushing destructive feedback.",
        mechanic: "Full screen radial expansion.",
        counter: "Charge boost directly into the blast wave with full shield to mitigate residual damage."
      },
      rotating_eclipse_lanes: {
        name: "Rotating Lanes",
        description: "Three rotating lanes sweeping the battlefield with high energy lasers.",
        mechanic: "Angular cutting lines with continuous damage over time.",
        counter: "Sychronize your steps to rotate in the free sector between active lanes."
      },
      devourer_charge: {
        name: "Devourer Charge",
        description: "Giant destructive charge directed directly at the leader.",
        mechanic: "Massive rush with giant collision box.",
        counter: "Use boost sprint button exactly when target locking cues flash red."
      }
    }
  },
  boss: {
    phases: {
      phase1: "Phase 1: Event Horizon",
      phase2: "Phase 2: Collapse Engine (Shield Nodes Active)",
      phase3: "Phase 3: Singularity Crown (Final Phase)"
    },
    states: {
      coreExposed: "CORE EXPOSED — DOUBLE DAMAGE ACTIVE!",
      shieldNodes: "SHIELD NODES ACTIVE: {count} REMAINING",
      singularityThreat: "SINGULARITY-CLASS THREAT DETECTED",
      devourerIncoming: "WARNING: DEVOURER INGRESS"
    },
    defeatSequence: {
      title: "BLACKOUT DEVOURER PURGED",
      subtitle: "CLEANSING SIGNAL FLUSH IN PROGRESS..."
    }
  },
  results: {
    victoryTitle: "BLACKOUT DEVOURER DEFEATED",
    victorySubtitle: "Nexus Sector Restored",
    defeatTitle: "THE DEVOURER ENDURES",
    defeatSubtitle: "Swarm Synchronization Terminated",
    playAgain: "PLAY AGAIN",
    restartRun: "RESTART RUN",
    returnToMenu: "RETURN TO MENU",
    viewRunBuild: "VIEW RUN BUILD",
    shareSummary: "SHARE SUMMARY",
    stats: {
      score: "Final Score",
      maxPopulation: "Maximum Population",
      strongestElement: "Dominant Element",
      mostUsedFormation: "Most Used Formation",
      bestEvolution: "Best Evolution",
      bossStatus: "Boss Status",
      rerollUsed: "Rerolls Used",
      damageDealt: "Damage Dealt to Boss",
      damageReceived: "Damage Received",
      shieldNodesDestroyed: "Shield Nodes Destroyed",
      timeElapsed: "Run Duration",
      waveReached: "Wave Reached"
    },
    cosmicBadgeTitle: "Cosmic Badge Unlocked!",
    cosmicBadgeDesc: "Certified as an ORBI ENERGY CHAMPION. Golden core glow option is now active in your database!",
    firstTimeVictory: "🏆 (First Time)"
  },
  settings: {
    title: "SYSTEM SETTINGS",
    accessibility: "ACCESSIBILITY SETTINGS",
    languageLabel: "Language",
    graphicsLabel: "Graphics",
    audioLabel: "Audio",
    screenShake: "Screen Shake",
    flashIntensity: "Impact Flash",
    coreLabels: "Core Labels",
    bossAttackLabels: "Boss Attack Labels",
    leaderMarker: "Leader Marker",
    minimap: "Sector Radar",
    inputMode: "Control Mode",
    dynamicQuality: "Dynamic Quality",
    options: {
      full: "FULL",
      reduced: "REDUCED",
      off: "OFF",
      standard: "STANDARD",
      enhanced: "ENHANCED",
      important: "IMPORTANT",
      proximity: "PROXIMITY",
      hidden: "HIDDEN",
      keyboard: "KEYBOARD",
      mouseDrag: "MOUSE DRAG",
      clickToMove: "CLICK TO MOVE",
      hybrid: "HYBRID",
      on: "ON",
      low: "LOW",
      medium: "MEDIUM",
      high: "HIGH",
      ultra: "ULTRA"
    }
  },
  codex: {
    title: "VECTOR CODEX",
    subtitle: "DATA ACQUIRED FROM THE FIELD",
    statsHeader: "PERMANENT DATA TELEMETRY",
    achievementsHeader: "COSMIC HONORS",
    encounters: "ENCOUNTERS",
    victories: "WINS",
    bestTime: "BEST TIME",
    achievements: {
      first_victory: {
        name: "Cosmic Purifier",
        desc: "Defeat the Blackout Devourer for the first time."
      },
      max_followers: {
        name: "Absolute Legion",
        desc: "Reach a swarm size of 60 active followers simultaneously."
      },
      no_damage: {
        name: "Untouchable Pilot",
        desc: "Survive up to wave 5 with intact shield integrity."
      },
      speed_run: {
        name: "Warp Velocity",
        desc: "Defeat the Blackout Devourer in under 5 minutes."
      },
      fusion_master: {
        name: "Fusion Mastery",
        desc: "Summon both Solar Guardian and Hydro Leviathan in a single run."
      }
    }
  },
  startScreen: {
    tacticalSlogan: "TACTICAL AUTONOMOUS SWARM FLIGHT ENGINE",
    playTab: "PLAY",
    howToTab: "HOW TO PLAY",
    controlsTab: "CONTROLS",
    codexTab: "BOSS CODEX",
    settingsTab: "SETTINGS",
    aboutTab: "ABOUT",
    highScore: "HIGH SCORE",
    bestWave: "BEST WAVE",
    maxPopulation: "MAX POPULATION",
    totalMissions: "TOTAL MISSIONS",
    sloganDesc: "Synchronize with your tactical swarm of core energy collectors. Harvest raw nano-crystals, defend against dark parasites, and purge the grid of the catastrophic Blackout Devourer.",
    activateSync: "ACTIVAR SINCRONIZACIÓN (PLAY DEMO)",
    simulationOps: "SIMULATION OPERATIONS",
    howToStep1: "Pilot ORBI ENERGY: ENERGY (Amber Leader) automatically tracks your mouse pointer, or WASD / Arrow Keys on keyboard.",
    howToStep2: "Collect Energy Crystals: Run over Cyan crystals and Pink hexagons. Rescuing Pink Wild Orbis recruits new fighters to your shooter swarm.",
    howToStep3: "Shift Formations (1 to 6): each one is a play. Assault Line blocks shots, Cross Guard reflects them, Convergent Delta shoves the crowd. Shift right before a hit for a Perfect Shift and take no damage.",
    howToStep4: "Shield Integrity: Swarms automatically focus-fire incoming crawler threats. Prevent enemy collisions from leaking onto ENERGY's central core!",
    howToStep5: "Slay the Devourer: Progress through wave tiers, collect Nano-Credits, unlock terminal relics, and survive the giant boss at Wave 10.",
    controlKeybindings: "CONTROL KEYBINDINGS",
    keys: {
      movement: "Movement",
      followCursor: "Follow Cursor",
      formations: "Formations (Line, V-Shape, Spiral, Halo, Shield, Walkers)",
      pause: "Pause Simulation",
      mute: "Mute Audio",
      reboot: "Quick Reboot",
      mobile: "Mobile Swipes and virtual navigation buttons are fully supported!"
    },
    simulationParams: "SIMULATION PARAMETERS",
    graphicsLabel: "GRAPHICS PRESETS (DPR & PARTICLE SPEED LIMITS)",
    graphicsDesc: "Low: reduced stars & nebula for budget setups. High: max particles & beautiful parallax glow effects.",
    audioLabel: "AUDIO GENERATION (SYNTH BGM)",
    audioActive: "ACTIVE",
    audioMuted: "MUTED",
    bossWarnings: "BOSS ATTACK WARNINGS",
    bossWarningsDesc: "Accessibility label density on screen.",
    resetStats: "RESET STATISTICS",
    aboutTitle: "ABOUT THIS DEMO",
    aboutDesc1: "ORBI ENERGY SWARM is a playable prototype under development belonging to the ORBI ecosystem.",
    aboutDesc2: "This demo represents an early version of the core flight dynamics, formations, swarm progression, and energetic combat. Content, balance, graphics, and progression will continue to evolve to offer the finest cosmic experience possible.",
    aboutEngine: "System Engine: HTML5 Canvas 2D Decoupled Loop",
    aboutRenderer: "Renderer: Responsive Context Vector Projection",
    aboutAudio: "Audio Core: Procedural Web Audio Synths v2",
    aboutDev: "Developer: Víctor Marcel León Pacheco",
    codexTitle: "BLACKOUT DEVOURER DATABASE",
    codexDesc: "\"An omnipresent digital entity designed to ingest, fragment, and completely depopulate active grid sectors. It defends its core with orbiting shield relays and manipulates local gravity vectors to trap escaping drones.\"",
    encounters: "Encounters",
    victories: "Victories",
    bestTime: "Best Time",
    discoveredPhases: "DISCOVERED PHASES",
    discoveredAttacks: "DISCOVERED ATTACKS",
    counterLabel: "Counter advice:",
    phaseNames: {
      1: "PHASE 1: DEVOURER INGRESS",
      2: "PHASE 2: COLLAPSE ENGINE",
      3: "PHASE 3: SINGULARITY CROWN"
    },
    phaseDescs: {
      1: "The Devourer enters the grid center, sweeping space with its Devourer Beam and throwing Shards.",
      2: "Enters an invulnerable state protected by orbiting Shield Nodes. Weak point CORE is exposed once nodes are purged.",
      3: "Highly chaotic final state. Launches rotating eclipse lanes, gravity charges, and rapid core charges."
    }
  }
};
