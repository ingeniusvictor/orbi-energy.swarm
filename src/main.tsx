import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {registerOrbiServiceWorker} from './pwa.ts';
import './styles/index.css';
import './styles/androidImmersive.css';
import './styles/analogJoystick.css';
import './styles/webImmersive.css';
import './styles/ux10PremiumOverlays.css';
import './styles/ux10CinematicLaunch.css';
import './styles/ux11Tactics.css';
import './styles/ux11Codex.css';
import './styles/ux11EnergyStatus.css';
import './styles/ux11Dash.css';
import './styles/ux11PremiumFinish.css';
import './styles/ux12CombatCockpit.css';
import './styles/es14KeyArt.css';
import './styles/es16Expedition.css';
import './styles/es17Relics.css';
import './styles/es18Swarm.css';
import './styles/es19Daily.css';
import './styles/es19SkyLog.css';
import './styles/es20Command.css';
import './styles/es20Upright.css';
import './styles/es22Lab.css';
import './styles/es24Close.css';
import './styles/es25Nexus.css';
import './styles/es26Plays.css';
import './styles/es28Realms.css';
import './styles/es29Living.css';
import './styles/es30Universe.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

window.addEventListener(
  'load',
  () => {
    void registerOrbiServiceWorker();
  },
  {once: true},
);
