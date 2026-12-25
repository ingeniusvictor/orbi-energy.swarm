import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { playClickSound } from "../game/audio";
import { getOrbiAttackProfile, type OrbiAttackProfile } from "../game/orbiAttackProfiles";
import { ORBI_ENERGY_CANON, ORBI_GAIA_REQUIRED_FOLLOWER_IDS, ORBI_PROTAGONIST_ID } from "../game/orbiEnergyCanon";
import { acquisitionsForLevel, getEvo8VisualStage, getEvo8WingCount, ORBI_MAX_EVOLUTION_LEVEL } from "../game/orbiEvolution";
import { getGaiaLevelForCompletedCycles } from "../game/gaiaEvolution";
import type { OrbiEnergyId } from "../game/types";
import { forgedImage } from "./command/forgedUrl";
import { OrbiMini } from "./command/OrbiMini";

type Locale = "es" | "en";
type Pair = Readonly<Record<Locale, string>>;
const both = (es: string, en: string): Pair => ({ es, en });

/** Who each one is, in a sentence, and what its shot is called. */
const COPY: Readonly<Record<OrbiEnergyId, { energy: Pair; lore: Pair; attack: Pair }>> = {
  FOTON: { energy: both("Energía fotovoltaica", "Photovoltaic energy"), attack: both("Lanza fotovoltaica", "Photovoltaic lance"),
    lore: both("Un panel solar verde que concentra la luz en una lanza.", "A green solar panel that focuses light into a lance.") },
  HYDRO: { energy: both("Energía hidroeléctrica", "Hydroelectric energy"), attack: both("Pulso hidráulico", "Hydro pulse"),
    lore: both("Sus pulsos de agua frenan lo que alcanzan.", "Its water pulses slow whatever they reach.") },
  AERO: { energy: both("Energía eólica", "Wind energy"), attack: both("Creciente eólico", "Wind crescent"),
    lore: both("Medialunas de viento, rápidas y con mucho empuje.", "Crescents of wind, fast and with a strong push.") },
  TERMO: { energy: both("Energía térmica", "Thermal energy"), attack: both("Explosión térmica", "Thermal burst"),
    lore: both("Plasma concentrado que estalla y alcanza a los de al lado.", "Focused plasma that bursts and reaches those nearby.") },
  MAGNE: { energy: both("Energía electromagnética", "Electromagnetic energy"), attack: both("Arco magnético", "Magnetic arc"),
    lore: both("Sus arcos atraen y juntan a los enemigos.", "Its arcs draw foes together.") },
  ATON: { energy: both("Energía atómica", "Atomic energy"), attack: both("Partícula atómica", "Atomic particle"),
    lore: both("Una partícula pesada que daña todo alrededor del golpe.", "A heavy particle that hurts everything around the hit.") },
  KINETRIX: { energy: both("Energía cinética", "Kinetic energy"), attack: both("Lanza cinética", "Kinetic lance"),
    lore: both("Lanzas veloces que empujan y a veces golpean crítico.", "Quick lances that push and sometimes land a critical hit.") },
  H2NOVA: { energy: both("Hidrógeno verde", "Green hydrogen"), attack: both("Celda de hidrógeno", "Hydrogen cell"),
    lore: both("Sus celdas te devuelven escudo con cada golpe.", "Its cells give you shield back with every hit.") },
  QUANTUM: { energy: both("Energía cuántica", "Quantum energy"), attack: both("Fase cuántica", "Quantum phase"),
    lore: both("Dispara y un eco de otro universo repite el golpe.", "It shoots and an echo from another universe repeats the hit.") },
  GAIA: { energy: both("Síntesis de las nueve energías", "Synthesis of the nine energies"), attack: both("Síntesis GAIA", "GAIA synthesis"),
    lore: both("Despierta cuando las nueve vuelan juntas. Ataca y protege.", "It awakens when all nine fly together. It strikes and protects.") },
};

/** What the shot does besides hurting, read from the numbers the battle uses. */
export const shotEffects = (shot: OrbiAttackProfile): readonly Pair[] => {
  const seconds = (ms: number) => String(Math.round(ms / 100) / 10);
  const list: Pair[] = [];
  if (shot.slowDurationMs > 0) list.push(both(`Frena ${seconds(shot.slowDurationMs).replace(".", ",")} s`, `Slows for ${seconds(shot.slowDurationMs)} s`));
  if (shot.pushMultiplier >= 1.3) list.push(both("Empuja fuerte", "Pushes hard"));
  if (shot.splashRadius > 0) list.push(both("Alcanza a varios", "Hits several"));
  if (shot.magneticPullRadius > 0) list.push(both("Atrae", "Pulls in"));
  if (shot.supportShieldRestore > 0) list.push(both("Devuelve escudo", "Restores shield"));
  if (shot.criticalChance > 0) list.push(both(`Crítico ${Math.round(shot.criticalChance * 100)}%`, `${Math.round(shot.criticalChance * 100)}% critical`));
  if (shot.echoDamageMultiplier > 0) list.push(both("Deja un eco", "Leaves an echo"));
  return list;
};

/** Decorative, source-driven energy signatures (NOT gameplay collision geometry).
 * Every energy has distinct physics-inspired motifs, not one recycled icon. */
const EnergyCodexSignature:React.FC<{id:OrbiEnergyId;color:string}> = ({id,color}) => (
  <g className={"orbi-ux11f-codex-signature orbi-ux11f-signature--"+id}
    stroke={color} fill="none" strokeWidth="2.8" strokeLinecap="round">
    {id==="HYDRO"&&[-1,0,1].map(i=><path key={i} d={"M92 "+(100+i*23)+"Q130 "+(72+i*23)+" 170 "+(100+i*23)+"T248 "+(100+i*23)} opacity=".75"/>)}
    {id==="AERO"&&[-1,0,1].map(i=><path key={i} d={"M93 "+(90+i*27)+"Q174 "+(38+i*29)+" 247 "+(90+i*27)+"L235 "+(82+i*27)} opacity=".82"/>)}
    {id==="TERMO"&&Array.from({length:9},(_,i)=><path key={i} d="M170 29L170 56" transform={"rotate("+(i*40)+" 170 116)"} strokeWidth={i%3===0?5:2.4} opacity=".72"/>)}
    {id==="MAGNE"&&<>
      <path d="M109 78V118A61 61 0 0 0 231 118V78" strokeWidth="12" opacity=".55"/>
      <path d="M109 78V98M231 78V98" stroke="#d7faff" strokeWidth="14" />
      <path d="M89 140L111 146L103 163M251 140L230 146L238 163" strokeWidth="3.2"/>
    </>}
    {id==="ATON"&&<>
      <ellipse cx="170" cy="116" rx="101" ry="40" transform="rotate(34 170 116)" opacity=".7"/>
      <ellipse cx="170" cy="116" rx="101" ry="40" transform="rotate(-34 170 116)" opacity=".7"/>
      <ellipse cx="170" cy="116" rx="101" ry="40" transform="rotate(90 170 116)" opacity=".7"/>
      <circle cx="104" cy="91" r="6" fill={color}/>
    </>}
    {id==="KINETRIX"&&<>
      <path d="M95 71L135 89L111 116L157 129L135 167" strokeWidth="5"/>
      <path d="M244 64L211 99L239 124L205 155" strokeWidth="4"/>
      <path d="M113 188L153 176 M235 177L265 162" opacity=".65"/>
    </>}
    {id==="H2NOVA"&&<>
      <circle cx="108" cy="119" r="24" strokeWidth="4" opacity=".65"/>
      <circle cx="232" cy="119" r="24" strokeWidth="4" opacity=".65"/>
      <path d="M132 119H151M190 119H208" strokeWidth="8" opacity=".68"/>
      <circle cx="108" cy="119" r="7" fill={color}/><circle cx="232" cy="119" r="7" fill={color}/>
    </>}
    {id==="QUANTUM"&&<>
      <path d="M170 18L257 66V166L170 214L83 166V66Z" strokeDasharray="10 7" opacity=".7"/>
      <path d="M170 49L227 83V151L170 183L113 151V83Z" strokeWidth="4" opacity=".54"/>
      <path d="M170 18V49M83 66L113 83M257 66L227 83M83 166L113 151M257 166L227 151" opacity=".7"/>
    </>}
    {id==="GAIA"&&<>
      <path d="M170 27L248 66L266 139L209 204L129 204L74 139L92 66Z" strokeWidth="3.4" opacity=".66"/>
      <path d="M92 66L248 66M74 139L266 139M129 204L170 27L209 204" opacity=".27"/>
    </>}
  </g>
);

/** The ORBI at the size of a page. Its strip holds the four bodies, one beside the other (art/blender/orbi_portraits.py). */
export const EnergyCodexArtwork = React.memo(function EnergyCodexArtwork({ id, color, level, language }: {
  id: OrbiEnergyId; color: string; level: number; language: Locale;
}) {
  const stage = getEvo8VisualStage(level), wings = getEvo8WingCount(level);
  return (
    <div className="orbi-ux11c-art" style={{ "--codex-art": color } as React.CSSProperties} role="img"
      aria-label={language === "es" ? `${id} en el nivel ${level}` : `${id} at level ${level}`}>
      <svg viewBox="0 0 340 232" aria-hidden="true">
        <EnergyCodexSignature id={id} color={color} />
        {id === "GAIA" && ORBI_GAIA_REQUIRED_FOLLOWER_IDS.map((energy, index) => {
          const turn = index * Math.PI * 2 / 9 - Math.PI / 2;
          return <circle key={energy} cx={170 + Math.cos(turn) * 112} cy={116 + Math.sin(turn) * 112} r="5"
            fill={ORBI_ENERGY_CANON.find((one) => one.id === energy)?.color ?? color} />;
        })}
        {Array.from({ length: wings }, (_, index) => {
          const side = index % 2 === 0 ? -1 : 1, y = 80 + Math.floor(index / 2) * 35;
          return <path key={index} d={`M${170 + side * 84} ${y + 17}L${170 + side * 118} ${y - 16}L${170 + side * 136} ${y + 5}Z`} fill={color} fillOpacity=".5" />;
        })}
      </svg>
      <i aria-hidden="true" style={{
        backgroundImage: forgedImage(`codex/orbi-${id.toLowerCase()}`),
        backgroundPosition: `${(stage - 1) * 100 / 3}% 0` }} />
    </div>
  );
});

/** ES-20B: the ten energies in person, with the numbers the battle really uses. */
export const EnergyCodex: React.FC<{ language: Locale; onOpenLegacy: () => void }> = ({ language, onOpenLegacy }) => {
  const es = language === "es";
  const [selectedId, setSelectedId] = useState<OrbiEnergyId>("FOTON");
  const [level, setLevel] = useState(1);
  const energy = ORBI_ENERGY_CANON.find((one) => one.id === selectedId)!;
  const shot = getOrbiAttackProfile(energy.attackSignature);
  const copy = COPY[selectedId];
  const isGaia = selectedId === "GAIA";
  const needed = acquisitionsForLevel(level);
  const number = (value: number, digits: number) => value.toLocaleString(es ? "es-CL" : "en-US", { maximumFractionDigits: digits });
  const facts: readonly [string, string][] = [
    [`${number(shot.damageMultiplier * 100, 0)}%`, es ? "daño" : "damage"],
    [`${number(shot.cooldownFrames / 60, 1)} s`, es ? "entre disparos" : "between shots"],
    [`${number(shot.speedMultiplier * 100, 0)}%`, es ? "velocidad" : "speed"],
  ];
  return (
    <section className="orbi-show orbi-ux11c-codex" data-testid="orbi-ux11c-codex"
      style={{ "--tone": energy.color } as React.CSSProperties}
      aria-label={es ? "Códice de las diez energías ORBI" : "Codex of the ten ORBI energies"}>
      <div className="orbi-show-roster orbi-ux11c-roster-list" role="group" aria-label={es ? "Elegir energía" : "Select energy"}>
        {ORBI_ENERGY_CANON.map((item) => (
          <button type="button" className="orbi-ux11c-choice" key={item.id} data-energy={item.id} aria-pressed={selectedId === item.id}
            style={{ "--tone": item.color } as React.CSSProperties}
            onClick={() => { playClickSound(); setSelectedId(item.id); setLevel(1); }}>
            <OrbiMini energy={item.id} /><span>{item.displayName}</span>
          </button>
        ))}
      </div>
      <div className="orbi-show-figure" key={selectedId}>
        <EnergyCodexArtwork id={energy.id} color={energy.color} level={level} language={language} />
      </div>
      <article className="orbi-show-words orbi-ux11c-details" aria-live="polite">
        <header className="orbi-ux11c-energy-title"><h3>{energy.displayName}</h3><p>{copy.energy[language]}</p></header>
        <p>{copy.lore[language]}</p>
        {isGaia && <p className="orbi-ux11c-gaia-rule">{es
          ? "Necesita las nueve energías a la vez: no es un seguidor coleccionable ordinario."
          : "It needs all nine energies at once: it is not an ordinary collectible follower."}</p>}
        {energy.id === "FOTON" && <p className="orbi-ux11c-protagonist">{es
          ? <>{ORBI_PROTAGONIST_ID} es quien vuela. FOTON es uno de sus ORBI.</>
          : <>{ORBI_PROTAGONIST_ID} is the one who flies. FOTON is one of its ORBI.</>}</p>}
        <dl className="orbi-show-numbers">{facts.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p className="orbi-show-shot"><strong>{copy.attack[language]}</strong>
          {shotEffects(shot).map((effect) => <span key={effect.en}>{effect[language]}</span>)}</p>
        <div className="orbi-ux11c-levels" role="group" aria-label={es ? "Ver sus ocho niveles" : "See its eight levels"}>
          {Array.from({ length: ORBI_MAX_EVOLUTION_LEVEL }, (_, index) => (
            <button type="button" key={index + 1} aria-pressed={level === index + 1} data-reached={index < level}
              aria-label={es ? `Nivel ${index + 1}` : `Level ${index + 1}`}
              onClick={() => { playClickSound(); setLevel(index + 1); }}><i aria-hidden="true" />{index + 1}</button>
          ))}
        </div>
        <p className="orbi-ux11c-facts">{isGaia
          ? (es ? `Nivel ${getGaiaLevelForCompletedCycles(needed)}: reunir las nueve ${needed === 1 ? "una vez" : `${needed} veces`}.`
            : `Level ${getGaiaLevelForCompletedCycles(needed)}: gather all nine ${needed === 1 ? "once" : `${needed} times`}.`)
          : (es ? `Nivel ${level}: ${needed === 1 ? "tu primer núcleo" : `${needed} núcleos`} de ${energy.displayName}.`
            : `Level ${level}: ${needed === 1 ? "your first core" : `${needed} cores`} of ${energy.displayName}.`)}</p>
        <button type="button" className="orbi-ux11c-legacy" onClick={onOpenLegacy}>{es ? "Archivo Blackout" : "Blackout archive"}<ChevronRight size={18} aria-hidden="true" /></button>
      </article>
    </section>
  );
};
