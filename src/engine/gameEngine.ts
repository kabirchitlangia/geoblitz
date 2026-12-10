import { geoCentroid } from 'd3-geo';
import type { GeoProjection } from 'd3-geo';
import { COUNTRIES_DATA, getRegionCountries } from '../data/countriesData';
import type {
  ActivePrompt,
  AllTimeStats,
  CompassPingData,
  CountryFeature,
  CountryMeta,
  GameMode,
  GameState,
  HitResult,
  PlayableRegion,
  PowerUpState,
  PowerUpType,
  PromptType,
  RunMissRecord,
  SessionStats,
  WaveConfig,
} from '../types';
import {
  bearingToCardinal,
  computeAntipode,
  computeForwardAzimuth,
  evaluateTargetClick,
  formatCoordinateDrop,
  formatDistanceBand,
  geodesicDistanceKm,
} from './geoMath';
import { SoundFX } from './sound';
import {
  getSessionNemesis,
  loadAllTimeStats,
  loadSessionStats,
  recordCompletedRun,
  recordSessionMiss,
} from './storage';

export const MAX_HP_KM = 1000;
export const WAVE_CLEAR_HEAL_KM = 150;
export const TIMEOUT_PENALTY_KM = 200;
export const SHIELD_REPAIR_KM = 250;
export const OVERDRIVE_HEAL_KM = 25;
export const OVERDRIVE_BONUS_PTS = 50;
export const LANDLOCKED_BRIDGE_BONUS_PTS = 75;
export const COMPASS_PING_HP_COST = 50;
export const COMPASS_PING_MIN_HP = 75; // Disabled if currentHP <= 75 km
export const HITS_PER_POWERUP = 5;
export const MAX_POWERUP_CHARGES = 3;
export const BORDER_PULSE_DURATION_MS = 2500;
export const SNIPER_ZOOM_DURATION_MS = 6000;
export const CRYO_COMPASS_DURATION_MS = 5000;

export interface EngineCallbacks {
  onStateChange: () => void;
  onWaveStart: (wave: WaveConfig, anchorCountry?: CountryMeta) => void;
  onPromptChange: (prompt: ActivePrompt) => void;
  onHitResult: (result: HitResult) => void;
  onTimeout: (country: CountryMeta, hpLoss: number) => void;
  onPowerUpTriggered: (type: PowerUpType) => void;
  onCompassPing: (ping: CompassPingData) => void;
  onGameOver: (info: {
    score: number;
    wave: number;
    bestStreak: number;
    hits: number;
    attempts: number;
    isNewSessionRecord: boolean;
    isNewAllTimeRecord: boolean;
    claimedIds: Map<string, number>;
    runMisses: RunMissRecord[];
  }) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatModeLabel(mode: GameMode): string {
  if (mode === 'border_hop') return 'Border-Hop';
  if (mode === 'zen') return 'Zen Atlas';
  return 'Arcade Waves';
}

export class GameEngine {
  public state: GameState = 'LOADING';
  public region: PlayableRegion = 'Europe';
  public mode: GameMode = 'arcade';
  public isRevengeRun = false;

  public score = 0;
  public hpKm = MAX_HP_KM;
  public streak = 0;
  public bestStreak = 0;
  public multiplier = 1;
  public hits = 0;
  public attempts = 0;
  public currentWaveNumber = 1;
  public currentWave: WaveConfig | null = null;
  public activePrompt: ActivePrompt | null = null;

  public remainingSeconds = 12;
  public claimedIds: Map<string, number> = new Map(); // isoNumeric -> palette index
  public runMisses: RunMissRecord[] = [];
  public borderHopAnchor: CountryMeta | null = null;
  public lastClaimedIso: string | null = null;

  public powerUps: PowerUpState = {
    charges: 0,
    maxCharges: MAX_POWERUP_CHARGES,
    streakTowardCharge: 0,
    borderPulseUntil: 0,
    sniperZoomUntil: 0,
    cryoCompassUntil: 0,
  };

  public sessionStats: SessionStats = loadSessionStats();
  public allTimeStats: AllTimeStats = loadAllTimeStats();
  public liveSessionRecordBroken = false;

  private featuresById: Map<string, CountryFeature> = new Map();
  private neighborsById: Map<string, Set<string>> = new Map();
  private centroidsById: Map<string, [number, number]> = new Map();
  private waveQueue: CountryMeta[] = [];
  private recentlyAskedIds: Set<string> = new Set();
  private borderHopMissCooldown: string[] = [];
  private wavePromptIndex = 0;
  private mysteryDropToggle = false;
  private rafId: number | null = null;
  private lastTickTime = 0;
  private pendingTimerId: number | null = null;
  private lastWaveRotation: 0 | 90 | -90 | 180 = 0;

  public sound: SoundFX;
  private callbacks: EngineCallbacks;

  constructor(sound: SoundFX, callbacks: EngineCallbacks) {
    this.sound = sound;
    this.callbacks = callbacks;
  }

  public setTopologyData(
    featuresById: Map<string, CountryFeature>,
    neighborsById: Map<string, Set<string>>
  ): void {
    this.featuresById = featuresById;
    this.neighborsById = neighborsById;
    this.centroidsById.clear();

    featuresById.forEach((feat, id) => {
      const meta = COUNTRIES_DATA[id];
      const c = geoCentroid(feat);
      if (Number.isFinite(c[0]) && Number.isFinite(c[1])) {
        this.centroidsById.set(id, [c[0], c[1]]);
      } else if (meta) {
        this.centroidsById.set(id, meta.capitalCoords);
      }
    });

    this.state = 'START_SCREEN';
    this.callbacks.onStateChange();
  }

  public setRegion(region: PlayableRegion): void {
    this.region = region;
    this.callbacks.onStateChange();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.callbacks.onStateChange();
  }

  /** Returns only countries present in BOTH COUNTRIES_DATA and the loaded TopoJSON */
  public getPlayablePool(region: PlayableRegion = this.region): CountryMeta[] {
    return getRegionCountries(region).filter(
      (c) => this.featuresById.has(c.isoNumeric) && Boolean(COUNTRIES_DATA[c.isoNumeric])
    );
  }

  public getLiveSessionHighScore(): number {
    if (this.mode === 'zen') return this.sessionStats.sessionHighScore;
    return Math.max(this.sessionStats.sessionHighScore, this.score);
  }

  public getSessionNemesis(regionOnly = false) {
    if (!regionOnly) return getSessionNemesis(this.sessionStats);
    const poolIds = new Set(this.getPlayablePool(this.region).map((c) => c.isoNumeric));
    return getSessionNemesis(this.sessionStats, poolIds) ?? getSessionNemesis(this.sessionStats);
  }

  public hasSessionMisses(): boolean {
    return Object.keys(this.sessionStats.sessionMissLog).length > 0;
  }

  public isOverdrive(): boolean {
    return this.mode !== 'zen' && this.multiplier >= 5;
  }

  public isBorderPulseActive(now = performance.now()): boolean {
    return now < this.powerUps.borderPulseUntil;
  }

  public isSniperZoomActive(now = performance.now()): boolean {
    return now < this.powerUps.sniperZoomUntil;
  }

  public isCryoCompassActive(now = performance.now()): boolean {
    return now < this.powerUps.cryoCompassUntil;
  }

  public canUseCompassPing(): boolean {
    if (this.state !== 'ACTIVE_PROMPT' || !this.activePrompt) return false;
    if (this.mode === 'zen') return true;
    return this.hpKm > COMPASS_PING_MIN_HP;
  }

  public getActiveBorderOpacity(now = performance.now()): number {
    if (this.state === 'START_SCREEN' || this.state === 'LOADING') return 0.2;
    if (this.mode === 'zen') {
      if (this.isBorderPulseActive(now)) return 0.85;
      return 0.22;
    }
    if (this.isBorderPulseActive(now)) return 0.85;
    return this.currentWave ? this.currentWave.borderOpacity : 0.2;
  }

  public startGame(options?: { revengeRun?: boolean }): void {
    this.clearTimers();
    this.sound.unlock();

    this.isRevengeRun = Boolean(options?.revengeRun && this.hasSessionMisses());
    // If launching Revenge Run and current region has zero misses, switch to World so all misses are included
    if (this.isRevengeRun) {
      const poolIds = new Set(this.getPlayablePool(this.region).map((c) => c.isoNumeric));
      const hasInRegion = Object.keys(this.sessionStats.sessionMissLog).some((id) =>
        poolIds.has(id)
      );
      if (!hasInRegion) {
        this.region = 'World';
      }
    }

    this.score = 0;
    this.hpKm = MAX_HP_KM;
    this.streak = 0;
    this.bestStreak = 0;
    this.multiplier = 1;
    this.hits = 0;
    this.attempts = 0;
    this.currentWaveNumber = 1;
    this.claimedIds.clear();
    this.runMisses = [];
    this.recentlyAskedIds.clear();
    this.borderHopMissCooldown = [];
    this.borderHopAnchor = null;
    this.lastClaimedIso = null;
    this.liveSessionRecordBroken = false;
    this.lastWaveRotation = 0;
    this.mysteryDropToggle = false;

    this.powerUps = {
      charges: this.mode === 'zen' ? 3 : 0,
      maxCharges: MAX_POWERUP_CHARGES,
      streakTowardCharge: 0,
      borderPulseUntil: 0,
      sniperZoomUntil: 0,
      cryoCompassUntil: 0,
    };

    if (this.mode === 'border_hop') {
      this.pickBorderHopAnchor();
    }

    this.beginWave(1);
  }

  private pickBorderHopAnchor(): void {
    const pool = this.getPlayablePool();
    const poolIds = new Set(pool.map((c) => c.isoNumeric));

    // Prefer a connected mainland country (at least 2 regional land neighbors)
    const connected = pool.filter((c) => {
      const nbrs = this.neighborsById.get(c.isoNumeric);
      if (!nbrs) return false;
      let count = 0;
      nbrs.forEach((n) => {
        if (poolIds.has(n)) count += 1;
      });
      return count >= 2;
    });

    const candidates = connected.length > 0 ? connected : pool;
    const anchor = candidates[Math.floor(Math.random() * candidates.length)] ?? null;
    if (anchor) {
      this.borderHopAnchor = anchor;
      this.claimedIds.set(anchor.isoNumeric, 0);
      this.lastClaimedIso = anchor.isoNumeric;
    }
  }

  public returnToMenu(): void {
    this.clearTimers();
    this.state = 'START_SCREEN';
    this.activePrompt = null;
    this.currentWave = null;
    this.powerUps.borderPulseUntil = 0;
    this.powerUps.sniperZoomUntil = 0;
    this.powerUps.cryoCompassUntil = 0;
    this.callbacks.onStateChange();
  }

  private buildWaveConfig(waveNumber: number, poolSize: number): WaveConfig {
    const promptsPerWave = Math.min(8, Math.max(1, poolSize));

    if (this.mode === 'zen') {
      return {
        waveNumber,
        name: this.isRevengeRun
          ? `Zen Revenge — Tour ${waveNumber}`
          : `Zen Atlas — Tour ${waveNumber}`,
        subtitle: 'UNTIMED EXPLORATION · FULL BORDERS',
        bordersVisible: true,
        borderOpacity: 0.22,
        shotClockSeconds: 0,
        promptFormat: waveNumber % 3 === 0 ? 'clue' : 'name',
        rotationAngle: 0,
        promptsPerWave,
      };
    }

    if (this.mode === 'border_hop') {
      const anchorNote =
        waveNumber === 1 && this.borderHopAnchor
          ? `ANCHOR: ${this.borderHopAnchor.name.toUpperCase()} · `
          : '';
      if (waveNumber === 1) {
        return {
          waveNumber: 1,
          name: this.isRevengeRun ? 'Revenge Border-Hop' : 'Empire Expansion',
          subtitle: `${anchorNote}LAND NEIGHBORS · +75 LANDLOCKED BRIDGE · 12.0s`,
          bordersVisible: true,
          borderOpacity: 0.2,
          shotClockSeconds: 12.0,
          promptFormat: 'name',
          rotationAngle: 0,
          promptsPerWave,
        };
      }
      if (waveNumber === 2) {
        return {
          waveNumber: 2,
          name: 'Uncharted Frontier',
          subtitle: 'NO OUTLINES · CONTIGUOUS EXPANSION · 10.0s',
          bordersVisible: false,
          borderOpacity: 0,
          shotClockSeconds: 10.0,
          promptFormat: 'name',
          rotationAngle: 0,
          promptsPerWave,
        };
      }
      return {
        waveNumber,
        name: `Imperial Campaign ${waveNumber}`,
        subtitle: 'NO OUTLINES · MIXED CLUES · 9.0s CLOCK',
        bordersVisible: false,
        borderOpacity: 0,
        shotClockSeconds: 9.0,
        promptFormat: 'mixed',
        rotationAngle: 0,
        promptsPerWave,
      };
    }

    // Arcade Waves
    const revengePrefix =
      this.isRevengeRun && waveNumber <= 2 ? 'REVENGE · ' : '';

    if (waveNumber === 1) {
      return {
        waveNumber: 1,
        name: this.isRevengeRun ? 'Nemesis Reckoning' : "Cartographer's Warm-Up",
        subtitle: `${revengePrefix}BORDERS VISIBLE · 12.0s CLOCK`,
        bordersVisible: true,
        borderOpacity: 0.2,
        shotClockSeconds: 12.0,
        promptFormat: 'name',
        rotationAngle: 0,
        promptsPerWave,
      };
    }
    if (waveNumber === 2) {
      return {
        waveNumber: 2,
        name: 'No Outlines',
        subtitle: `${revengePrefix}INTERNAL BORDERS HIDDEN · 10.0s CLOCK`,
        bordersVisible: false,
        borderOpacity: 0,
        shotClockSeconds: 10.0,
        promptFormat: 'name',
        rotationAngle: 0,
        promptsPerWave,
      };
    }
    if (waveNumber === 3) {
      return {
        waveNumber: 3,
        name: 'Geography Nerd Mode',
        subtitle: 'CLUES + 2× MYSTERY DROPS · NO OUTLINES · 10.0s',
        bordersVisible: false,
        borderOpacity: 0,
        shotClockSeconds: 10.0,
        promptFormat: 'clue',
        rotationAngle: 0,
        promptsPerWave,
      };
    }

    // Wave 4+: Tectonic Sudden Death with +90, -90, or 180 rotation
    const rotationChoices: (90 | -90 | 180)[] = [90, -90, 180].filter(
      (a) => a !== this.lastWaveRotation
    ) as (90 | -90 | 180)[];
    const rotationAngle =
      rotationChoices[Math.floor(Math.random() * rotationChoices.length)] ?? 90;
    this.lastWaveRotation = rotationAngle;
    const degLabel = rotationAngle > 0 ? `+${rotationAngle}°` : `${rotationAngle}°`;

    return {
      waveNumber,
      name: 'Tectonic Sudden Death',
      subtitle: `ROTATED ${degLabel} · CLUES & MYSTERY DROPS · 7.5s`,
      bordersVisible: false,
      borderOpacity: 0,
      shotClockSeconds: 7.5,
      promptFormat: 'mixed',
      rotationAngle,
      promptsPerWave,
    };
  }

  private getSortedNemesisCountries(pool: CountryMeta[]): CountryMeta[] {
    const missLog = this.sessionStats.sessionMissLog;
    return pool
      .filter((c) => Boolean(missLog[c.isoNumeric]))
      .sort((a, b) => {
        const ma = missLog[a.isoNumeric];
        const mb = missLog[b.isoNumeric];
        return mb.totalPenaltyKm - ma.totalPenaltyKm || mb.misses - ma.misses;
      });
  }

  private buildWaveQueue(waveNumber: number, count: number): CountryMeta[] {
    const pool = this.getPlayablePool();
    if (pool.length === 0) return [];

    let fresh = pool.filter((c) => !this.recentlyAskedIds.has(c.isoNumeric));
    if (fresh.length < count) {
      this.recentlyAskedIds.clear();
      fresh = [...pool];
    }

    // Revenge Run: prioritize countries from sessionMissLog in Waves 1 & 2!
    if (this.isRevengeRun && waveNumber <= 2) {
      const nemeses = this.getSortedNemesisCountries(fresh);
      const nemesisIds = new Set(nemeses.map((c) => c.isoNumeric));
      const rest = shuffle(fresh.filter((c) => !nemesisIds.has(c.isoNumeric)));
      const combined = [...nemeses, ...rest].slice(0, count);
      combined.forEach((c) => this.recentlyAskedIds.add(c.isoNumeric));
      return combined;
    }

    if (waveNumber === 1 && this.mode === 'arcade') {
      const tier1 = shuffle(fresh.filter((c) => c.tier === 1));
      const tier2 = shuffle(fresh.filter((c) => c.tier === 2));
      const tier3 = shuffle(fresh.filter((c) => c.tier === 3));
      const selected = [...tier1, ...tier2, ...tier3].slice(0, count);
      selected.forEach((c) => this.recentlyAskedIds.add(c.isoNumeric));
      return shuffle(selected);
    }

    const selected = shuffle(fresh).slice(0, count);
    selected.forEach((c) => this.recentlyAskedIds.add(c.isoNumeric));
    return selected;
  }

  /**
   * Selects the next unclaimed country sharing a land border with claimedIds.
   * Falls back to the nearest unclaimed country by centroid geodesic distance
   * when an island chain or isolated enclave is cleared.
   */
  public selectNextBorderHopTarget(): CountryMeta | null {
    const pool = this.getPlayablePool();
    if (pool.length === 0) return null;

    let unclaimed = pool.filter((c) => !this.claimedIds.has(c.isoNumeric));
    if (unclaimed.length === 0) {
      // Entire region conquered! Reset empire with a fresh anchor to continue
      this.claimedIds.clear();
      this.borderHopMissCooldown = [];
      this.pickBorderHopAnchor();
      unclaimed = pool.filter((c) => !this.claimedIds.has(c.isoNumeric));
      if (unclaimed.length === 0) return pool[0];
    }

    const unclaimedById = new Map(unclaimed.map((c) => [c.isoNumeric, c]));

    // Build contiguous frontier from all currently claimed countries
    const frontierSet = new Set<string>();
    this.claimedIds.forEach((_paletteIdx, claimedIso) => {
      const nbrs = this.neighborsById.get(claimedIso);
      if (!nbrs) return;
      nbrs.forEach((nbrIso) => {
        if (unclaimedById.has(nbrIso)) {
          frontierSet.add(nbrIso);
        }
      });
    });

    if (frontierSet.size > 0) {
      let frontierCountries = Array.from(frontierSet).map((id) => unclaimedById.get(id)!);
      const nonCooldown = frontierCountries.filter(
        (c) => !this.borderHopMissCooldown.includes(c.isoNumeric)
      );
      if (nonCooldown.length > 0) frontierCountries = nonCooldown;

      if (this.isRevengeRun) {
        const nemesisFrontier = this.getSortedNemesisCountries(frontierCountries);
        if (nemesisFrontier.length > 0) return nemesisFrontier[0];
      }

      return frontierCountries[Math.floor(Math.random() * frontierCountries.length)];
    }

    // Fallback: nearest unclaimed country by centroid geodesic distance to claimed territory
    const referencePoints: [number, number][] = [];
    if (this.lastClaimedIso && this.centroidsById.has(this.lastClaimedIso)) {
      referencePoints.push(this.centroidsById.get(this.lastClaimedIso)!);
    } else {
      this.claimedIds.forEach((_idx, iso) => {
        const pt = this.centroidsById.get(iso);
        if (pt) referencePoints.push(pt);
      });
    }

    let candidatePool = unclaimed.filter(
      (c) => !this.borderHopMissCooldown.includes(c.isoNumeric)
    );
    if (candidatePool.length === 0) candidatePool = unclaimed;

    if (referencePoints.length === 0) {
      return candidatePool[0];
    }

    let best: CountryMeta = candidatePool[0];
    let bestDist = Infinity;
    for (const c of candidatePool) {
      const cPt = this.centroidsById.get(c.isoNumeric) ?? c.capitalCoords;
      for (const refPt of referencePoints) {
        const d = geodesicDistanceKm(refPt, cPt);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
    }
    return best;
  }

  private beginWave(waveNumber: number): void {
    this.clearTimers();
    this.currentWaveNumber = waveNumber;
    const pool = this.getPlayablePool();
    const wave = this.buildWaveConfig(waveNumber, pool.length);
    this.currentWave = wave;
    this.waveQueue =
      this.mode === 'border_hop' ? [] : this.buildWaveQueue(waveNumber, wave.promptsPerWave);
    this.wavePromptIndex = 0;
    this.state = 'WAVE_TRANSITION';

    this.callbacks.onWaveStart(
      wave,
      waveNumber === 1 && this.mode === 'border_hop'
        ? this.borderHopAnchor ?? undefined
        : undefined
    );
    this.callbacks.onStateChange();

    this.pendingTimerId = window.setTimeout(() => {
      this.pendingTimerId = null;
      this.loadNextPrompt();
    }, 1500);
  }

  private loadNextPrompt(): void {
    if (!this.currentWave) return;

    const totalInWave =
      this.mode === 'border_hop'
        ? this.currentWave.promptsPerWave
        : this.waveQueue.length;

    if (this.wavePromptIndex >= totalInWave) {
      if (this.mode !== 'zen') {
        this.hpKm = Math.min(MAX_HP_KM, this.hpKm + WAVE_CLEAR_HEAL_KM);
      }
      this.sound.playWaveClear();
      this.beginWave(this.currentWaveNumber + 1);
      return;
    }

    const country =
      this.mode === 'border_hop'
        ? this.selectNextBorderHopTarget()
        : this.waveQueue[this.wavePromptIndex];
    if (!country) return;

    const promptIndexInWave = this.wavePromptIndex + 1;
    this.wavePromptIndex += 1;

    // Check for Mystery Drop Bonus Round (every 4th prompt starting in Wave 3 of Arcade Waves)
    const isMysteryDrop =
      this.mode === 'arcade' &&
      this.currentWaveNumber >= 3 &&
      promptIndexInWave % 4 === 0;

    let promptType: PromptType = 'name';
    let displayText = country.name;
    let antipodeCoords: [number, number] | undefined;

    if (isMysteryDrop) {
      if (this.region === 'World') {
        this.mysteryDropToggle = !this.mysteryDropToggle;
        promptType = this.mysteryDropToggle ? 'coordinate_drop' : 'antipode';
      } else {
        promptType = 'coordinate_drop';
      }

      if (promptType === 'coordinate_drop') {
        displayText = `LOCATE: ${formatCoordinateDrop(country.capitalCoords)}`;
      } else {
        antipodeCoords = computeAntipode(country.capitalCoords);
        displayText = 'Click the nation opposite the cyan antipode beacon';
      }
    } else {
      const fmt = this.currentWave.promptFormat;
      if (fmt === 'clue') {
        promptType = 'clue';
      } else if (fmt === 'mixed') {
        promptType = Math.random() < 0.5 ? 'clue' : 'name';
      }

      if (promptType === 'clue' && country.nerdClues.length > 0) {
        displayText =
          country.nerdClues[Math.floor(Math.random() * country.nerdClues.length)];
      }
    }

    this.activePrompt = {
      country,
      displayText,
      promptType,
      isMysteryDrop,
      antipodeCoords,
      promptIndexInWave,
      totalInWave,
    };

    this.remainingSeconds = this.currentWave.shotClockSeconds;
    this.state = 'ACTIVE_PROMPT';
    this.callbacks.onPromptChange(this.activePrompt);
    this.callbacks.onStateChange();

    this.startLoop();
  }

  public handleMapClick(
    clickLonLat: [number, number],
    clickMapPx: [number, number],
    zoomScale: number,
    projection: GeoProjection
  ): void {
    if (this.state !== 'ACTIVE_PROMPT' || !this.activePrompt) return;

    const targetMeta = this.activePrompt.country;
    const targetFeature = this.featuresById.get(targetMeta.isoNumeric);
    if (!targetFeature) return;

    this.stopLoop();
    this.state = 'RESOLUTION_FEEDBACK';
    this.attempts += 1;

    const evalRes = evaluateTargetClick({
      clickLonLat,
      clickMapPx,
      zoomScale,
      targetFeature,
      targetMeta,
      projection,
    });

    if (evalRes.isHit) {
      this.hits += 1;
      const activeMultiplier = this.multiplier;
      const wasOverdrive = this.isOverdrive();

      const basePoints = this.activePrompt.isMysteryDrop ? 200 : 100;
      const speedBonus =
        this.mode !== 'zen' ? Math.max(0, Math.round(this.remainingSeconds * 10)) : 0;
      const bullseyeBonus = evalRes.isBullseye ? 50 : 0;
      const isLandlockedBridge =
        this.mode === 'border_hop' && targetMeta.isLandlocked;
      const bridgeBonus = isLandlockedBridge ? LANDLOCKED_BRIDGE_BONUS_PTS : 0;

      const overdriveBonus = wasOverdrive ? OVERDRIVE_BONUS_PTS : 0;
      const overdriveHealKm =
        wasOverdrive && this.mode !== 'zen' ? OVERDRIVE_HEAL_KM : 0;

      const pointsEarned =
        (basePoints + speedBonus + bullseyeBonus + bridgeBonus) * activeMultiplier +
        overdriveBonus;

      this.score += pointsEarned;
      if (overdriveHealKm > 0) {
        this.hpKm = Math.min(MAX_HP_KM, this.hpKm + overdriveHealKm);
      }

      this.streak += 1;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
      const prevMult = this.multiplier;
      this.multiplier = Math.min(5, 1 + Math.floor(this.streak / 3));

      // Power-up charge progression: 1 charge every 5 consecutive hits (max 3)
      if (this.powerUps.charges < this.powerUps.maxCharges) {
        this.powerUps.streakTowardCharge += 1;
        if (this.powerUps.streakTowardCharge >= HITS_PER_POWERUP) {
          this.powerUps.streakTowardCharge = 0;
          this.powerUps.charges = Math.min(
            this.powerUps.maxCharges,
            this.powerUps.charges + 1
          );
        }
      } else {
        this.powerUps.streakTowardCharge = 0;
      }

      if (this.mode !== 'zen' && this.score > this.sessionStats.sessionHighScore) {
        this.liveSessionRecordBroken = true;
      }

      if (!this.claimedIds.has(targetMeta.isoNumeric)) {
        this.claimedIds.set(targetMeta.isoNumeric, this.claimedIds.size % 5);
      }
      this.lastClaimedIso = targetMeta.isoNumeric;
      this.borderHopMissCooldown = this.borderHopMissCooldown.filter(
        (id) => id !== targetMeta.isoNumeric
      );

      this.sound.playHit(this.streak);
      if (evalRes.isBullseye) {
        this.sound.playBullseye();
      }
      if (prevMult < 5 && this.multiplier === 5 && this.mode !== 'zen') {
        this.sound.playOverdrive();
      }

      const result: HitResult = {
        isHit: true,
        isBullseye: evalRes.isBullseye,
        isLandlockedBridge,
        isMysteryDrop: this.activePrompt.isMysteryDrop,
        isOverdrive: wasOverdrive,
        overdriveBonus,
        overdriveHealKm,
        errorKm: 0,
        hpLoss: 0,
        pointsEarned,
        basePoints,
        speedBonus,
        bullseyeBonus,
        bridgeBonus,
        multiplier: activeMultiplier,
        clickLonLat,
        nearestBorderPoint: evalRes.nearestPoint,
        country: targetMeta,
      };
      this.callbacks.onHitResult(result);
      this.callbacks.onStateChange();

      this.pendingTimerId = window.setTimeout(() => {
        this.pendingTimerId = null;
        this.loadNextPrompt();
      }, 350);
    } else {
      // Miss
      this.streak = 0;
      this.multiplier = 1;
      this.powerUps.streakTowardCharge = 0;

      const hpLoss = this.mode !== 'zen' ? evalRes.hpLoss : 0;
      this.hpKm = Math.max(0, this.hpKm - hpLoss);
      this.sound.playMiss();

      // Log miss to both run debrief & persistent sessionMissLog
      this.runMisses.push({
        isoNumeric: targetMeta.isoNumeric,
        name: targetMeta.name,
        clickLonLat,
        nearestBorderPoint: evalRes.nearestPoint,
        errorKm: evalRes.errorKm,
      });
      this.sessionStats = recordSessionMiss(
        targetMeta.isoNumeric,
        targetMeta.name,
        this.mode !== 'zen' ? hpLoss : evalRes.errorKm
      );

      if (this.mode === 'border_hop') {
        this.borderHopMissCooldown.push(targetMeta.isoNumeric);
        if (this.borderHopMissCooldown.length > 2) {
          this.borderHopMissCooldown.shift();
        }
      }

      const result: HitResult = {
        isHit: false,
        isBullseye: false,
        isLandlockedBridge: false,
        isMysteryDrop: this.activePrompt.isMysteryDrop,
        isOverdrive: false,
        overdriveBonus: 0,
        overdriveHealKm: 0,
        errorKm: evalRes.errorKm,
        hpLoss,
        pointsEarned: 0,
        basePoints: 0,
        speedBonus: 0,
        bullseyeBonus: 0,
        bridgeBonus: 0,
        multiplier: 1,
        clickLonLat,
        nearestBorderPoint: evalRes.nearestPoint,
        country: targetMeta,
      };
      this.callbacks.onHitResult(result);
      this.callbacks.onStateChange();

      if (this.mode !== 'zen' && this.hpKm <= 0) {
        this.pendingTimerId = window.setTimeout(() => {
          this.pendingTimerId = null;
          this.triggerGameOver();
        }, 950);
      } else {
        this.pendingTimerId = window.setTimeout(() => {
          this.pendingTimerId = null;
          this.loadNextPrompt();
        }, 950);
      }
    }
  }

  public triggerPowerUp(type: PowerUpType): boolean {
    if (this.state !== 'ACTIVE_PROMPT' && this.state !== 'RESOLUTION_FEEDBACK') {
      return false;
    }
    if (this.powerUps.charges <= 0) return false;

    const now = performance.now();

    if (type === 'shield_repair') {
      if (this.mode === 'zen' || this.hpKm >= MAX_HP_KM) return false;
      this.powerUps.charges -= 1;
      this.hpKm = Math.min(MAX_HP_KM, this.hpKm + SHIELD_REPAIR_KM);
      this.sound.playShieldRepair();
      this.callbacks.onPowerUpTriggered(type);
      this.callbacks.onStateChange();
      return true;
    }

    if (type === 'border_pulse') {
      this.powerUps.charges -= 1;
      this.powerUps.borderPulseUntil = now + BORDER_PULSE_DURATION_MS;
      this.sound.playBorderPulse();
      this.callbacks.onPowerUpTriggered(type);
      this.callbacks.onStateChange();
      return true;
    }

    if (type === 'sniper_zoom') {
      this.powerUps.charges -= 1;
      this.powerUps.sniperZoomUntil = now + SNIPER_ZOOM_DURATION_MS;
      this.sound.playSniperZoom();
      this.callbacks.onPowerUpTriggered(type);
      this.callbacks.onStateChange();
      return true;
    }

    if (type === 'cryo_compass') {
      if (this.mode === 'zen') return false;
      this.powerUps.charges -= 1;
      this.powerUps.cryoCompassUntil = now + CRYO_COMPASS_DURATION_MS;
      this.sound.playCryoCompass();
      this.callbacks.onPowerUpTriggered(type);
      this.callbacks.onStateChange();
      return true;
    }

    return false;
  }

  /**
   * [Space] Tactical Sacrifice: sacrifices 50 km HP (disabled if HP <= 75 km)
   * to fire a spherical forward-azimuth compass bearing ping from cursor to target.
   */
  public triggerCompassPing(originLonLat: [number, number]): CompassPingData | null {
    if (!this.canUseCompassPing() || !this.activePrompt) return null;

    const hpCost = this.mode === 'zen' ? 0 : COMPASS_PING_HP_COST;
    this.hpKm = Math.max(0, this.hpKm - hpCost);

    const targetLonLat = this.activePrompt.country.capitalCoords;
    const bearingDeg = Math.round(computeForwardAzimuth(originLonLat, targetLonLat));
    const cardinal = bearingToCardinal(bearingDeg);
    const distKm = geodesicDistanceKm(originLonLat, targetLonLat);
    const distanceBand = formatDistanceBand(distKm);

    this.sound.playCompassPing();

    const ping: CompassPingData = {
      originLonLat,
      targetLonLat,
      bearingDeg,
      cardinal,
      distanceBand,
      hpCost,
    };

    this.callbacks.onCompassPing(ping);
    this.callbacks.onStateChange();
    return ping;
  }

  private handleTimeout(): void {
    if (!this.activePrompt) return;
    this.stopLoop();
    this.state = 'RESOLUTION_FEEDBACK';
    this.attempts += 1;
    this.streak = 0;
    this.multiplier = 1;
    this.powerUps.streakTowardCharge = 0;

    const hpLoss = TIMEOUT_PENALTY_KM;
    this.hpKm = Math.max(0, this.hpKm - hpLoss);
    this.sound.playMiss();

    const target = this.activePrompt.country;
    this.sessionStats = recordSessionMiss(target.isoNumeric, target.name, hpLoss);

    this.callbacks.onTimeout(target, hpLoss);
    this.callbacks.onStateChange();

    if (this.hpKm <= 0) {
      this.pendingTimerId = window.setTimeout(() => {
        this.pendingTimerId = null;
        this.triggerGameOver();
      }, 1000);
    } else {
      this.pendingTimerId = window.setTimeout(() => {
        this.pendingTimerId = null;
        this.loadNextPrompt();
      }, 1000);
    }
  }

  private triggerGameOver(): void {
    this.clearTimers();
    this.state = 'GAME_OVER';
    this.powerUps.borderPulseUntil = 0;
    this.powerUps.sniperZoomUntil = 0;
    this.powerUps.cryoCompassUntil = 0;
    this.sound.playGameOver();

    const summary = {
      date: new Date().toISOString(),
      region: this.region,
      mode: formatModeLabel(this.mode),
      score: this.score,
      wave: this.currentWaveNumber,
      bestStreak: this.bestStreak,
      hits: this.hits,
      attempts: this.attempts,
    };

    const recorded = recordCompletedRun(summary);
    this.sessionStats = recorded.session;
    this.allTimeStats = recorded.allTime;

    this.callbacks.onGameOver({
      score: this.score,
      wave: this.currentWaveNumber,
      bestStreak: this.bestStreak,
      hits: this.hits,
      attempts: this.attempts,
      isNewSessionRecord: recorded.isNewSessionRecord,
      isNewAllTimeRecord: recorded.isNewAllTimeRecord,
      claimedIds: new Map(this.claimedIds),
      runMisses: [...this.runMisses],
    });
    this.callbacks.onStateChange();
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastTickTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - this.lastTickTime) / 1000);
      this.lastTickTime = now;

      if (this.state === 'ACTIVE_PROMPT' && this.mode !== 'zen') {
        if (!this.isCryoCompassActive(now)) {
          this.remainingSeconds = Math.max(0, this.remainingSeconds - dt);
        }
        this.callbacks.onStateChange();
        if (this.remainingSeconds <= 0) {
          this.handleTimeout();
          return;
        }
      } else if (
        this.isBorderPulseActive(now) ||
        this.isSniperZoomActive(now) ||
        this.isCryoCompassActive(now)
      ) {
        this.callbacks.onStateChange();
      }

      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private clearTimers(): void {
    this.stopLoop();
    if (this.pendingTimerId !== null) {
      window.clearTimeout(this.pendingTimerId);
      this.pendingTimerId = null;
    }
  }
}
