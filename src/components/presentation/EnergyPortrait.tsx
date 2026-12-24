import React, { Suspense } from "react";
import { FORGED_ART_FILES } from "../../game/forgedArt";

/** ES-20A: Three.js arrives with the portrait, not with the game. */
const Live = React.lazy(() => import("./EnergyStatus3D").then(({ EnergyStatus3D: Portrait }) => ({ default: Portrait })));

/** The same frame and the same ENERGY while its 3D model is on its way. */
const Waiting: React.FC<{ language: "es" | "en" }> = ({ language }) => (
  <div className="orbi-ux11d-energy-preview" data-testid="orbi-ux11d-energy-preview" data-3d-status="LOADING"
    role="img" aria-label={language === "es" ? "ENERGY, protagonista dorado neutral" : "ENERGY, golden neutral protagonist"}>
    <div className="orbi-ux11d-fallback" aria-hidden="true">
      <img src={`${import.meta.env.BASE_URL}${FORGED_ART_FILES.energy}`} alt="" />
    </div>
  </div>
);

export const EnergyStatus3D: React.FC<{ language: "es" | "en" }> = ({ language }) => (
  <Suspense fallback={<Waiting language={language} />}><Live language={language} /></Suspense>
);
