import React from "react";
import { PremiumNativeNavigation, type LaunchNavigationProps } from "./PremiumNativeNavigation";

/** UX09: the three launch layers and who owns each callback stay exactly as they were. */
export type MobileLaunchLayer = "WELCOME" | "HUB" | "DETAIL";
export type MobileLaunchTab = "MAIN" | "HOW_TO" | "CONTROLS" | "SETTINGS" | "ABOUT" | "CODEX";
export type MobileLaunchSection = "PLAY" | "HANGAR";

/** ES-20B: one composition for every screen. Holding the phone upright no longer opens an older menu. */
export const MobileLaunchNavigation: React.FC<LaunchNavigationProps> = (props) => <PremiumNativeNavigation {...props} />;
