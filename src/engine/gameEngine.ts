import type {
  ActivePrompt,
  AllTimeStats,
  CountryFeature,
  CountryMeta,
  GameMode,
  GameState,
  HitResult,
  PlayableRegion,
  PowerUpState,
  PowerUpType,
  SessionStats,
  WaveConfig,
} from '../types';
import type { GeoProjection } from 'd3-geo';
import { COUNTRIES_DATA, getRegionCountries } from '../data/countriesData';
import { evaluateTargetClick } from './geoMath';
import { SoundFX } from './sound';
import { loadAllTimeStats, loadSessionStats, recordCompletedRun } from './storage';

export const MAX_HP_KM = 1000;
export const WAVE_CLEAR_HEAL_KM = 150;
export const TIMEOUT_PENALTY_KM = 200;
export const SHIELD_REPAIR_KM = 250;
export const HITS_PER_POWERUP = 5;
export const MAX_POWERUP_CHARGES = 3;
export const BORDER_PULSE_DURATION_MS = 2500;
export const SNIPER_ZOOM_DURATION_MS = 6000;

export interface EngineCallbacks {
  onStateChange: () => void;
  onWaveStart: (wave: WaveConfig) => void;
  onPromptChange: (prompt: ActivePrompt) => void;
  onHitResult: (result: HitResult) => void;
  onTimeout: (country: CountryMeta, hpLoss: number) => void;
  onPowerUpTriggered: (type: PowerUpType) => void;
  onGameOver: (info: {
    score: number;
    wave: number;
    bestStreak: number;
    hits: number;
    attempts: number;
    isNewSessionRecord: boolean;
    isNewAllTimeRecord: boolean;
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

export class GameEngine {
  public state: GameState = 'LOADING';
  public region: PlayableRegion = 'Europe';
  public mode: GameMode = 'arcade';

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

  public powerUps: PowerUpState = {
    charges: 0,
    maxCharges: MAX_POWERUP_CHARGES,
    streakTowardCharge: 0,
    borderPulseUntil: 0,
    sniperZoomUntil: 0,
  };

  public sessionStats: SessionStats = loadSessionStats();
  public allTimeStats: AllTimeStats = loadAllTimeStats();
  public liveSessionRecordBroken = false;

  private featuresById: Map<string, CountryFeature> = new Map();
  private waveQueue: CountryMeta[] = [];
  private recentlyAskedIds: Set<string> = new Set();
  private wavePromptIndex = 0;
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

  public setFeatures(featuresById: Map<string, CountryFeature>): void {
    this.featuresById = featuresById;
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

  public isBorderPulseActive(now = performance.now()): boolean {
    return now < this.powerUps.borderPulseUntil;
  }

  public isSniperZoomActive(now = performance.now()): boolean {
    return now < this.powerUps.sniperZoomUntil;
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

  public startGame(): void {
    this.clearTimers();
    this.sound.unlock();

    this.score = 0;
    this.hpKm = MAX_HP_KM;
    this.streak = 0;
    this.bestStreak = 0;
    this.multiplier = 1;
    this.hits = 0;
    this.attempts = 0;
    this.currentWaveNumber = 1;
    this.claimedIds.clear();
    this.recentlyAskedIds.clear();
    this.liveSessionRecordBroken = false;
    this.lastWaveRotation = 0;

    this.powerUps = {
      charges: this.mode === 'zen' ? 3 : 0,
      maxCharges: MAX_POWERUP_CHARGES,
      streakTowardCharge: 0,
      borderPulseUntil: 0,
      sniperZoomUntil: 0,
    };

    this.beginWave(1);
  }

  public returnToMenu(): void {
    this.clearTimers();
    this.state = 'START_SCREEN';
    this.activePrompt = null;
    this.currentWave = null;
    this.powerUps.borderPulseUntil = 0;
    this.powerUps.sniperZoomUntil = 0;
    this.callbacks.onStateChange();
  }

  private buildWaveConfig(waveNumber: number, poolSize: number): WaveConfig {
    const promptsPerWave = Math.min(8, Math.max(1, poolSize));

    if (this.mode === 'zen') {
      return {
        waveNumber,
        name: `Zen Atlas — Tour ${waveNumber}`,
        subtitle: 'UNTIMED EXPLORATION · FULL BORDERS',
        bordersVisible: true,
        borderOpacity: 0.22,
        shotClockSeconds: 0,
        promptFormat: waveNumber % 3 === 0 ? 'clue' : 'name',
        rotationAngle: 0,
        promptsPerWave,
      };
    }

    if (waveNumber === 1) {
      return {
        waveNumber: 1,
        name: "Cartographer's Warm-Up",
        subtitle: 'BORDERS VISIBLE · 12.0s CLOCK',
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
        subtitle: 'INTERNAL BORDERS HIDDEN · 10.0s CLOCK',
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
        subtitle: 'CLUES ONLY · NO OUTLINES · 10.0s CLOCK',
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
      subtitle: `ROTATED ${degLabel} · MIXED CLUES · 7.5s CLOCK`,
      bordersVisible: false,
      borderOpacity: 0,
      shotClockSeconds: 7.5,
      promptFormat: 'mixed',
      rotationAngle,
      promptsPerWave,
    };
  }

  private buildWaveQueue(waveNumber: number, count: number): CountryMeta[] {
    const pool = this.getPlayablePool();
    if (pool.length === 0) return [];

    // Avoid repeating countries until the region pool is nearly exhausted
    let fresh = pool.filter((c) => !this.recentlyAskedIds.has(c.isoNumeric));
    if (fresh.length < count) {
      this.recentlyAskedIds.clear();
      fresh = [...pool];
    }

    if (waveNumber === 1 && this.mode === 'arcade') {
      // Prioritize Tier 1 & Tier 2 (major & medium countries)
      const tier1 = shuffle(fresh.filter((c) => c.tier === 1));
      const tier2 = shuffle(fresh.filter((c) => c.tier === 2));
      const tier3 = shuffle(fresh.filter((c) => c.tier === 3));
      const ordered = [...tier1, ...tier2, ...tier3];
      const selected = ordered.slice(0, count);
      selected.forEach((c) => this.recentlyAskedIds.add(c.isoNumeric));
      return shuffle(selected);
    }

    // Wave 2+: Include microstates and full regional diversity
    const selected = shuffle(fresh).slice(0, count);
    selected.forEach((c) => this.recentlyAskedIds.add(c.isoNumeric));
    return selected;
  }

  private beginWave(waveNumber: number): void {
    this.clearTimers();
    this.currentWaveNumber = waveNumber;
    const pool = this.getPlayablePool();
    const wave = this.buildWaveConfig(waveNumber, pool.length);
    this.currentWave = wave;
    this.waveQueue = this.buildWaveQueue(waveNumber, wave.promptsPerWave);
    this.wavePromptIndex = 0;
    this.state = 'WAVE_TRANSITION';

    this.callbacks.onWaveStart(wave);
    this.callbacks.onStateChange();

    this.pendingTimerId = window.setTimeout(() => {
      this.pendingTimerId = null;
      this.loadNextPrompt();
    }, 1500);
  }

  private loadNextPrompt(): void {
    if (!this.currentWave) return;

    if (this.wavePromptIndex >= this.waveQueue.length) {
      // Wave cleared!
      if (this.mode === 'arcade') {
        this.hpKm = Math.min(MAX_HP_KM, this.hpKm + WAVE_CLEAR_HEAL_KM);
      }
      this.sound.playWaveClear();
      this.beginWave(this.currentWaveNumber + 1);
      return;
    }

    const country = this.waveQueue[this.wavePromptIndex];
    const fmt = this.currentWave.promptFormat;
    let promptType: 'name' | 'clue' = 'name';
    if (fmt === 'clue') {
      promptType = 'clue';
    } else if (fmt === 'mixed') {
      promptType = Math.random() < 0.5 ? 'clue' : 'name';
    }

    let displayText = country.name;
    if (promptType === 'clue' && country.nerdClues.length > 0) {
      displayText =
        country.nerdClues[Math.floor(Math.random() * country.nerdClues.length)];
    }

    this.activePrompt = {
      country,
      displayText,
      promptType,
      promptIndexInWave: this.wavePromptIndex + 1,
      totalInWave: this.waveQueue.length,
    };

    this.wavePromptIndex += 1;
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
      const basePoints = 100;
      const speedBonus =
        this.mode === 'arcade' ? Math.max(0, Math.round(this.remainingSeconds * 10)) : 0;
      const bullseyeBonus = evalRes.isBullseye ? 50 : 0;
      const pointsEarned = (basePoints + speedBonus + bullseyeBonus) * activeMultiplier;

      this.score += pointsEarned;
      this.streak += 1;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;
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

      // Live session record check
      if (
        this.mode === 'arcade' &&
        this.score > this.sessionStats.sessionHighScore
      ) {
        this.liveSessionRecordBroken = true;
      }

      // Assign atlas ink-wash color index (0..4)
      if (!this.claimedIds.has(targetMeta.isoNumeric)) {
        this.claimedIds.set(targetMeta.isoNumeric, this.claimedIds.size % 5);
      }

      this.sound.playHit(this.streak);
      if (evalRes.isBullseye) {
        this.sound.playBullseye();
      }

      const result: HitResult = {
        isHit: true,
        isBullseye: evalRes.isBullseye,
        errorKm: 0,
        hpLoss: 0,
        pointsEarned,
        basePoints,
        speedBonus,
        bullseyeBonus,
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

      const hpLoss = this.mode === 'arcade' ? evalRes.hpLoss : 0;
      this.hpKm = Math.max(0, this.hpKm - hpLoss);
      this.sound.playMiss();

      const result: HitResult = {
        isHit: false,
        isBullseye: false,
        errorKm: evalRes.errorKm,
        hpLoss,
        pointsEarned: 0,
        basePoints: 0,
        speedBonus: 0,
        bullseyeBonus: 0,
        multiplier: 1,
        clickLonLat,
        nearestBorderPoint: evalRes.nearestPoint,
        country: targetMeta,
      };
      this.callbacks.onHitResult(result);
      this.callbacks.onStateChange();

      if (this.mode === 'arcade' && this.hpKm <= 0) {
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

    return false;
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

    this.callbacks.onTimeout(this.activePrompt.country, hpLoss);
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
    this.sound.playGameOver();

    const summary = {
      date: new Date().toISOString(),
      region: this.region,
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
    });
    this.callbacks.onStateChange();
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastTickTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - this.lastTickTime) / 1000);
      this.lastTickTime = now;

      if (this.state === 'ACTIVE_PROMPT' && this.mode === 'arcade') {
        this.remainingSeconds = Math.max(0, this.remainingSeconds - dt);
        this.callbacks.onStateChange();
        if (this.remainingSeconds <= 0) {
          this.handleTimeout();
          return;
        }
      } else if (
        this.isBorderPulseActive(now) ||
        this.isSniperZoomActive(now)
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

