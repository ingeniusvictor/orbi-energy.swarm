import React, { useState } from "react";
import { playClickSound } from "../game/audio";
import { HOMES, loadBestiary, metIn, type HomeId } from "../game/bestiary";
import type { EnemyType } from "../game/types";
import { forgedImage } from "./command/forgedUrl";
import { FoePortrait } from "./command/FoePortrait";

type Language = "es" | "en";

/** ES-20D: everyone who lives out there. Whoever has not been met is only a shadow. */
export const CreatureLog: React.FC<{ language: Language }> = ({ language }) => {
  const es = language === "es";
  const [book] = useState(loadBestiary);
  const [homeId, setHomeId] = useState<HomeId>("BLACKOUT");
  const home = HOMES.find(({ id }) => id === homeId) ?? HOMES[0];
  const [picked, setPicked] = useState<EnemyType | null>(null);
  const creature = home.creatures.find(({ type }) => type === picked)
    ?? home.creatures.find(({ type }) => type in book) ?? home.creatures[0];
  const met = creature.type in book, beaten = book[creature.type] ?? 0;
  return (
    <section className="orbi-show orbi-creatures" data-testid="orbi-creatures" style={{ "--tone": home.color } as React.CSSProperties}
      aria-label={es ? "Criaturas del universo" : "Creatures of the universe"}>
      <div className="orbi-show-sky" aria-hidden="true" key={home.id} style={{ backgroundImage: forgedImage(home.sky) }} />
      <nav className="orbi-show-homes" aria-label={es ? "Dónde viven" : "Where they live"}>
        {HOMES.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === home.id} style={{ "--tone": item.color } as React.CSSProperties}
            onClick={() => { playClickSound(); setHomeId(item.id); setPicked(null); }}>
            {item.name[language]} <small>{metIn(book, item)}/{item.creatures.length}</small>
          </button>
        ))}
      </nav>
      <div className="orbi-show-roster" role="group" aria-label={es ? "Elegir criatura" : "Select a creature"}>
        {home.creatures.map((item) => {
          const seen = item.type in book;
          return (
            <button key={item.type} type="button" data-creature={item.type} data-met={seen} data-boss={item.boss} aria-pressed={item === creature}
              onClick={() => { playClickSound(); setPicked(item.type); }}>
              <FoePortrait type={item.type} /><span>{seen ? item.name[language] : (es ? "Sin conocer" : "Not met")}</span>
            </button>
          );
        })}
      </div>
      <div className="orbi-show-figure" key={creature.type} data-met={met}><FoePortrait type={creature.type} /></div>
      <article className="orbi-show-words" aria-live="polite">
        {met ? <>
          <header><h3>{creature.name[language]}</h3></header>
          <p>{creature.nature[language]}</p>
          <h4>{es ? "Cómo avisa" : "How it warns"}</h4><p>{creature.sign[language]}</p>
          <h4>{es ? "Cómo vencerla" : "How to beat it"}</h4><p>{creature.answer[language]}</p>
          <p className="orbi-creature-count">{beaten === 0
            ? (es ? "Todavía no la has vencido" : "You have not beaten it yet")
            : <><strong>{beaten.toLocaleString(es ? "es-CL" : "en-US")}</strong> {beaten === 1 ? (es ? "vencida" : "beaten") : (es ? "vencidas" : "beaten")}</>}</p>
        </> : <>
          <header><h3>{es ? "Una sombra" : "A shadow"}</h3></header>
          <p>{es ? "Todavía no te has cruzado con esta criatura. Cuando la veas, aquí quedará su retrato y cómo vencerla."
            : "You have not crossed paths with this creature yet. Once you see it, its portrait and how to beat it will stay here."}</p>
          <h4>{es ? "Dónde buscarla" : "Where to look"}</h4><p>{home.where[language]}</p>
        </>}
      </article>
    </section>
  );
};
export default CreatureLog;
