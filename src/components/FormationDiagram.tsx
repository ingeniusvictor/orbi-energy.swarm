import React from "react";
import { calculateSwarmOffset } from "../game/formations";
import { getOrbiEnergyDefinition } from "../game/orbiEnergyCanon";
import { planCircuit } from "../game/swarmCircuit";
import { FormationType, type OrbiEnergyId } from "../game/types";

/**
 * UX11-B: diagrams are composed from the live tactical geometry; ENERGY is
 * the neutral golden center and the small colored points are generic followers.
 * This is an illustration, not a claim that each color has a fixed slot.
 */
export const TACTICAL_FORMATION_IDS: FormationType[] = [
  FormationType.LINE,
  FormationType.CIRCLE,
  FormationType.DELTA,
  FormationType.SHIELD,
  FormationType.V_SHAPE,
  FormationType.SCATTERED,
];

type Locale = "es" | "en";
const ENERGY_TONES = ["#a3e635", "#38bdf8", "#e2e8f0", "#fb7056", "#cbd5e1", "#f472b6", "#facc15", "#67e8f9", "#c084fc"];

const FORMATION_BRIEFS: Record<FormationType, {
  es: { name: string; shape: string; effect: string; tradeoff: string };
  en: { name: string; shape: string; effect: string; tradeoff: string };
}> = {
  [FormationType.LINE]: {
    es: { name: "Línea de Asalto", shape: "Anillos orbitales defensivos", effect: "Tus ORBI bloquean disparos con el cuerpo; 25% menos daño recibido", tradeoff: "10% menos daño de disparo" },
    en: { name: "Assault Line", shape: "Defensive orbital rings", effect: "Your ORBI body-block shots; 25% less incoming damage", tradeoff: "10% less shot damage" },
  },
  [FormationType.CIRCLE]: {
    es: { name: "Círculo Colector", shape: "Matriz estelar de cinco puntas", effect: "30% más daño; proyectiles 15% más rápidos", tradeoff: "15% más daño recibido" },
    en: { name: "Collector Circle", shape: "Five-point star matrix", effect: "30% more damage; 15% faster projectiles", tradeoff: "15% more incoming damage" },
  },
  [FormationType.DELTA]: {
    es: { name: "Delta Convergente", shape: "Espiral orbital dinámica", effect: "Un pulso empuja a los enemigos cercanos cada 2,4 s; 10% más daño", tradeoff: "Proyectiles 10% más lentos" },
    en: { name: "Convergent Delta", shape: "Dynamic orbital spiral", effect: "A pulse shoves nearby enemies every 2.4 s; 10% more damage", tradeoff: "10% slower projectiles" },
  },
  [FormationType.SHIELD]: {
    es: { name: "Escudo Protector", shape: "Halo de interceptación exterior", effect: "Mayor alcance de disparo; 15% más daño; +10% crítico", tradeoff: "15% más daño recibido; 5% más lento" },
    en: { name: "Protective Shield", shape: "Outer interception halo", effect: "Longer firing range; 15% more damage; +10% critical", tradeoff: "15% more incoming damage; 5% slower" },
  },
  [FormationType.V_SHAPE]: {
    es: { name: "Guardia Cruzada", shape: "Cuatro brazos diagonales en X", effect: "Tus ORBI devuelven disparos al enemigo; 30% menos daño recibido", tradeoff: "Movimiento 10% más lento" },
    en: { name: "Cross Guard", shape: "Four diagonal X-shaped arms", effect: "Your ORBI reflect shots back; 30% less incoming damage", tradeoff: "10% slower movement" },
  },
  [FormationType.SCATTERED]: {
    es: { name: "Delta Concéntrica", shape: "Triángulos anidados: 3 / 9 / 18", effect: "+20% crítico; +15% movilidad; 10% menos daño recibido", tradeoff: "Requiere espacio cerca de los bordes" },
    en: { name: "Concentric Delta", shape: "Nested triangles: 3 / 9 / 18", effect: "+20% critical; +15% movement; 10% less incoming damage", tradeoff: "Needs room near map edges" },
  },
};

export function getFormationBrief(type: FormationType, language: Locale) {
  return FORMATION_BRIEFS[type][language];
}

export const FormationDiagram = React.memo(function FormationDiagram({
  type, language, crew = [],
}: { type: FormationType; language: Locale; crew?: readonly (OrbiEnergyId | undefined)[] }) {
  // ES-21B: with a crew at hand it draws that crew, each one in its real seat.
  const real = crew.length >= 3;
  const count = real ? crew.length : type === FormationType.SCATTERED ? 30 :
    type === FormationType.V_SHAPE || type === FormationType.DELTA ? 16 : 10;
  const positions = Array.from({ length: count }, (_, index) =>
    calculateSwarmOffset(type, index, count, 0, 0),
  );
  // ES-20B: every formation fills its drawing, whatever room it takes in battle.
  const reach = Math.max(...positions.map(({ x, y }) => Math.max(Math.abs(x) / 78, Math.abs(y) / 52)), 0.6);
  const name = getFormationBrief(type, language).name;
  const wires = real ? planCircuit(crew, type) : [];
  const toneAt = (index: number) => {
    const energy = crew[index];
    return real && energy ? getOrbiEnergyDefinition(energy).color : ENERGY_TONES[index % ENERGY_TONES.length];
  };
  return (
    <svg className="orbi-ux11b-diagram" viewBox="0 0 180 124"
      role="img" aria-label={language === "es" ? "Esquema táctico: " + name : "Tactical diagram: " + name}>
      {wires.map(({ from, to, reaction }) => {
        const [a, b] = [positions[from], positions[to]].map(({ x, y }) => ({ x: 90 + x / reach, y: 62 + y / reach }));
        const mx = (a.x + b.x) / 2 - 90, my = (a.y + b.y) / 2 - 62, away = Math.hypot(mx, my) || 1;
        const path = `M${a.x} ${a.y}Q${90 + mx * (1 + 13 / away)} ${62 + my * (1 + 13 / away)} ${b.x} ${b.y}`;
        return (
          <g key={reaction.id} fill="none" strokeLinecap="round">
            <path d={path} stroke={reaction.color} strokeOpacity=".3" strokeWidth="7" />
            <path d={path} stroke={reaction.color} strokeWidth="2.4" />
          </g>
        );
      })}
      {positions.map((point, index) => {
        const x = 90 + point.x / reach, y = 62 + point.y / reach;
        const color = toneAt(index);
        return (
          <g key={index}>
            <line x1="90" y1="62" x2={x} y2={y} stroke={color} strokeOpacity={real ? ".1" : ".22"} />
            <circle cx={x} cy={y} r="8.5" fill={color} fillOpacity=".16" />
            <circle cx={x} cy={y} r="4.6" fill="#0a0d26" stroke={color} strokeWidth="1.7" />
            <circle cx={x} cy={y} r="1.5" fill={color} />
          </g>
        );
      })}
      {/* ENERGY: its lamp, its round head and its two eyes. */}
      <circle cx="90" cy="62" r="19" fill="#ffd166" fillOpacity=".16" />
      <path d="M90 51 V47" stroke="#8f86a8" strokeWidth="2" />
      <circle cx="90" cy="44.6" r="3.2" fill="#ffd94d" />
      <circle cx="90" cy="63" r="11.5" fill="#cfc6dc" />
      <rect x="81" y="56.5" width="18" height="11.5" rx="5.4" fill="#0b0c18" />
      <circle cx="86" cy="62" r="2.3" fill="none" stroke="#ffd94d" strokeWidth="1.4" />
      <circle cx="94" cy="62" r="2.3" fill="none" stroke="#ffd94d" strokeWidth="1.4" />
      <circle cx="90" cy="71.4" r="1.8" fill="#e8b23a" />
    </svg>
  );
});
