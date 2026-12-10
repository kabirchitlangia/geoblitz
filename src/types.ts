import type { Feature, Geometry } from 'geojson';

export type Region = 'Europe' | 'Asia' | 'Americas' | 'Africa' | 'Oceania';
export type PlayableRegion = 'Europe' | 'World' | 'Asia' | 'Americas' | 'Africa';
export type GameMode = 'arcade' | 'border_hop' | 'zen';

export type GameState =
  | 'LOADING'
  | 'START_SCREEN'
  | 'WAVE_TRANSITION'
  | 'ACTIVE_PROMPT'
  | 'RESOLUTION_FEEDBACK'
  | 'GAME_OVER';

export type PromptType = 'name' | 'clue' | 'coordinate_drop' | 'antipode';

export interface CountryMeta {
  isoNumeric: string; // 3-digit padded string matching world-atlas ID (e.g., "438")
  name: string;
  region: Region;
  tier: 1 | 2 | 3; // 1 = Large/Famous (Wave 1), 2 = Medium, 3 = Microstate/Hard
  isMicrostate: boolean; // Enables 14px invisible hit-assist circle & atlas ring
  isLandlocked: boolean; // Awards +75 pt Landlocked Bridge bonus in Border-Hop mode
  capital: string;
  capitalCoords: [number, number]; // [longitude, latitude]
  nerdClues: string[]; // 2-3 clues for Wave 3+
}

export interface CountryFeature extends Feature<Geometry, { name?: string }> {
  id: string; // Normalized 3-digit ISO numeric string
}

export interface WaveConfig {
  waveNumber: number;
  name: string;
  subtitle: string;
  bordersVisible: boolean;
  borderOpacity: number;
  shotClockSeconds: number;
  promptFormat: 'name' | 'clue' | 'mixed';
  rotationAngle: 0 | 90 | -90 | 180;
  promptsPerWave: number;
}

export interface ActivePrompt {
  country: CountryMeta;
  displayText: string;
  promptType: PromptType;
  isMysteryDrop: boolean;
  antipodeCoords?: [number, number];
  promptIndexInWave: number;
  totalInWave: number;
}

export interface HitResult {
  isHit: boolean;
  isBullseye: boolean;
  isLandlockedBridge: boolean;
  isMysteryDrop: boolean;
  isOverdrive: boolean;
  overdriveBonus: number;
  overdriveHealKm: number;
  errorKm: number;
  hpLoss: number;
  pointsEarned: number;
  basePoints: number;
  speedBonus: number;
  bullseyeBonus: number;
  bridgeBonus: number;
  multiplier: number;
  clickLonLat: [number, number];
  nearestBorderPoint: [number, number];
  country: CountryMeta;
}

export interface RunMissRecord {
  isoNumeric: string;
  name: string;
  clickLonLat: [number, number];
  nearestBorderPoint: [number, number];
  errorKm: number;
}

export interface NemesisEntry {
  name: string;
  misses: number;
  totalPenaltyKm: number;
}

export interface SessionStats {
  sessionHighScore: number;
  sessionBestStreak: number;
  sessionHighestWave: number;
  gamesPlayedThisSession: number;
  sessionMissLog: Record<string, NemesisEntry>;
}

export interface RunSummary {
  date: string;
  region: PlayableRegion;
  mode: string;
  score: number;
  wave: number;
  bestStreak: number;
  hits: number;
  attempts: number;
}

export interface AllTimeStats {
  allTimeHighScore: number;
  allTimeBestStreak: number;
  recentRuns: RunSummary[];
}

export interface PowerUpState {
  charges: number;
  maxCharges: number;
  streakTowardCharge: number; // 0..4 (earns charge at 5)
  borderPulseUntil: number; // performance.now() timestamp
  sniperZoomUntil: number; // performance.now() timestamp
  cryoCompassUntil: number; // performance.now() timestamp
}

export type PowerUpType =
  | 'border_pulse'
  | 'sniper_zoom'
  | 'shield_repair'
  | 'cryo_compass';

export interface CompassPingData {
  originLonLat: [number, number];
  targetLonLat: [number, number];
  bearingDeg: number;
  cardinal: string;
  distanceBand: string;
  hpCost: number;
}
