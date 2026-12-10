import './styles.css';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlasUrl from 'world-atlas/countries-50m.json?url';
import {
  BORDER_PULSE_DURATION_MS,
  CRYO_COMPASS_DURATION_MS,
  GameEngine,
  MAX_HP_KM,
  SNIPER_ZOOM_DURATION_MS,
} from './engine/gameEngine';
import { formatLatLon } from './engine/geoMath';
import { SoundFX } from './engine/sound';
import { MapRenderer } from './renderer/mapRenderer';
import type { LensMode } from './renderer/mapRenderer';
import type { GameMode, PlayableRegion } from './types';

const CDN_FALLBACK_URL =
  'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json';

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node as T;
}

async function fetchWorldTopology(): Promise<
  Topology<{ countries: GeometryCollection }>
> {
  try {
    const res = await fetch(worldAtlasUrl);
    if (!res.ok) throw new Error(`Local asset status ${res.status}`);
    return (await res.json()) as Topology<{ countries: GeometryCollection }>;
  } catch {
    const fallback = await fetch(CDN_FALLBACK_URL);
    if (!fallback.ok) throw new Error(`CDN fetch failed: ${fallback.status}`);
    return (await fallback.json()) as Topology<{ countries: GeometryCollection }>;
  }
}

function bootstrap(): void {
  const svgEl = document.getElementById('atlas-svg') as unknown as SVGSVGElement;
  const debriefMinimapEl = document.getElementById(
    'debrief-minimap'
  ) as unknown as SVGSVGElement;
  const cryoVignette = el('cryo-vignette');
  const loadingOverlay = el('loading-overlay');
  const startOverlay = el('start-overlay');
  const gameoverOverlay = el('gameover-overlay');
  const gameplayHud = el('gameplay-hud');
  const powerupDock = el('powerup-dock');
  const waveBanner = el('wave-banner');

  // HUD Elements
  const hudRegionTag = el('hud-region-tag');
  const hudWaveLabel = el('hud-wave-label');
  const hudHpText = el('hud-hp-text');
  const hpContainer = el('hp-container');
  const hpSegments = Array.from(
    el('hp-segments').querySelectorAll<HTMLElement>('.hp-seg')
  );
  const promptTypeBadge = el('prompt-type-badge');
  const promptTargetText = el('prompt-target-text');
  const hudTimer = el('hud-timer');
  const timerBar = el('timer-bar');
  const hudScore = el('hud-score');
  const hudMultiplier = el('hud-multiplier');
  const hudOverdriveTag = el('hud-overdrive-tag');
  const hudStreak = el('hud-streak');
  const sessionBestRow = el('session-best-row');
  const hudSessionBest = el('hud-session-best');
  const telemetryCoords = el('telemetry-coords');
  const telemetryCompass = el('telemetry-compass');
  const cameraControlsPill = el('camera-controls-pill');
  const btnLoupeToggle = el<HTMLButtonElement>('btn-loupe-toggle');
  const btnZoomIn = el<HTMLButtonElement>('btn-zoom-in');
  const btnZoomOut = el<HTMLButtonElement>('btn-zoom-out');
  const zoomLevelReadout = el('zoom-level-readout');

  // Wave Banner Elements
  const waveBannerKicker = el('wave-banner-kicker');
  const waveBannerTitle = el('wave-banner-title');
  const waveBannerSub = el('wave-banner-sub');
  const waveHealBadge = el('wave-heal-badge');

  // Power-Up & Compass Ping Elements
  const chargeCountText = el('charge-count-text');
  const chargePips = Array.from(
    el('charge-pips').querySelectorAll<HTMLElement>('.charge-pip')
  );
  const streakChargeDots = Array.from(
    el('streak-charge-dots').querySelectorAll<HTMLElement>('.sc-dot')
  );
  const btnBorderPulse = el<HTMLButtonElement>('pu-border-pulse');
  const btnSniperZoom = el<HTMLButtonElement>('pu-sniper-zoom');
  const btnShieldRepair = el<HTMLButtonElement>('pu-shield-repair');
  const btnCryoCompass = el<HTMLButtonElement>('pu-cryo-compass');
  const btnCompassPing = el<HTMLButtonElement>('btn-compass-ping');
  const pingCostLabel = el('ping-cost-label');
  const puBarBorder = el('pu-bar-border');
  const puBarSniper = el('pu-bar-sniper');
  const puBarCryo = el('pu-bar-cryo');

  // Start Screen Elements
  const startSessionBest = el('start-session-best');
  const startAlltimeBest = el('start-alltime-best');
  const startNemesisPill = el('start-nemesis-pill');
  const startNemesisText = el('start-nemesis-text');
  const regionButtons = Array.from(
    el('region-selector').querySelectorAll<HTMLButtonElement>('.chip-btn')
  );
  const modeButtons = Array.from(
    el('mode-selector').querySelectorAll<HTMLButtonElement>('.mode-btn')
  );
  const btnStartRun = el<HTMLButtonElement>('btn-start-run');
  const btnStartRevenge = el<HTMLButtonElement>('btn-start-revenge');

  // Game Over Elements
  const gameoverRecordBadges = el('gameover-record-badges');
  const goNemesisPill = el('go-nemesis-pill');
  const goNemesisText = el('go-nemesis-text');
  const goScore = el('go-score');
  const goWave = el('go-wave');
  const goStreak = el('go-streak');
  const goAccuracy = el('go-accuracy');
  const goSessionBest = el('go-session-best');
  const goAlltimeBest = el('go-alltime-best');
  const goRecentRuns = el('go-recent-runs');
  const btnReplay = el<HTMLButtonElement>('btn-replay');
  const btnGoRevenge = el<HTMLButtonElement>('btn-go-revenge');
  const btnChangeRegion = el<HTMLButtonElement>('btn-change-region');

  // Utility Buttons
  const btnMenu = el<HTMLButtonElement>('btn-menu');
  const btnResetCam = el<HTMLButtonElement>('btn-reset-cam');
  const btnMute = el<HTMLButtonElement>('btn-mute');
  const iconSoundOn = el('icon-sound-on');
  const iconSoundOff = el('icon-sound-off');

  const sound = new SoundFX();

  let shiftHeld = false;
  let rightClickHeld = false;
  let loupeToggled = false;

  const resetLoupeState = () => {
    shiftHeld = false;
    rightClickHeld = false;
    loupeToggled = false;
  };

  let renderer!: MapRenderer;
  const engine = new GameEngine(sound, {
    onStateChange: () => renderUI(),
    onWaveStart: (wave, anchorCountry) => {
      renderer.fitRegion(engine.region, wave.rotationAngle, true);
      renderer.syncClaimedColors(engine.claimedIds);
      renderer.updateTerritoryFusionBorders(
        engine.mode === 'border_hop',
        engine.claimedIds
      );
      renderer.setAntipodeBeacon(null);

      if (anchorCountry) {
        renderer.markAnchorCapital(anchorCountry);
      }

      waveBannerKicker.textContent =
        engine.mode === 'zen'
          ? `ZEN TOUR ${wave.waveNumber}`
          : engine.mode === 'border_hop'
            ? `BORDER-HOP · WAVE ${wave.waveNumber}`
            : `WAVE ${wave.waveNumber}`;
      waveBannerTitle.textContent = wave.name;
      waveBannerSub.textContent = wave.subtitle;
      waveHealBadge.classList.toggle(
        'hidden',
        !(engine.mode !== 'zen' && wave.waveNumber > 1)
      );
      if (engine.mode !== 'zen' && wave.waveNumber > 1) {
        triggerHpHealPulse();
      }
      updateCompassBadge(wave.rotationAngle);
    },
    onPromptChange: (prompt) => {
      const isClue = prompt.promptType === 'clue';
      const isCoord = prompt.promptType === 'coordinate_drop';
      const isAntipode = prompt.promptType === 'antipode';

      promptTypeBadge.classList.remove('clue', 'mystery');
      if (isCoord) {
        promptTypeBadge.textContent = '2× COORDINATE DROP';
        promptTypeBadge.classList.add('mystery');
      } else if (isAntipode) {
        promptTypeBadge.textContent = '2× ANTIPODE HUNTER';
        promptTypeBadge.classList.add('mystery');
      } else if (isClue) {
        promptTypeBadge.textContent = 'GEOGRAPHY CLUE';
        promptTypeBadge.classList.add('clue');
      } else {
        promptTypeBadge.textContent =
          engine.mode === 'border_hop' ? 'EXPAND BORDER TO' : 'LOCATE NATION';
      }

      promptTargetText.textContent = prompt.displayText;
      promptTargetText.classList.toggle('is-clue', isClue || isAntipode);
      promptTargetText.classList.toggle('mono', isCoord);

      renderer.setAntipodeBeacon(
        isAntipode && prompt.antipodeCoords ? prompt.antipodeCoords : null
      );

      // Smoothly pull camera back to full regional overview if player zoomed in on previous prompt
      if (renderer.isCameraZoomedOrPanned()) {
        renderer.resetCamera(true);
      }
    },
    onHitResult: (result) => {
      renderer.setAntipodeBeacon(null);
      renderer.syncClaimedColors(engine.claimedIds);
      renderer.updateTerritoryFusionBorders(
        engine.mode === 'border_hop',
        engine.claimedIds
      );
      if (result.isHit) {
        renderer.showHitFeedback(result);
        if (result.overdriveHealKm > 0) {
          triggerHpHealPulse();
        }
      } else {
        renderer.showMissFeedback(result);
      }
    },
    onTimeout: (country, hpLoss) => {
      renderer.setAntipodeBeacon(null);
      renderer.showTimeoutFeedback(country, hpLoss);
    },
    onPowerUpTriggered: (type) => {
      if (type === 'border_pulse') {
        renderer.showBorderPulseSonar();
      } else if (type === 'shield_repair') {
        triggerHpHealPulse();
      }
    },
    onCompassPing: (ping) => {
      renderer.showCompassPing(ping);
    },
    onGameOver: (info) => {
      resetLoupeState();
      renderer.setAntipodeBeacon(null);
      renderer.setOverdriveActive(false);
      renderer.setCryoActive(false);

      // Render Post-Run Mini Atlas Debrief Map
      renderer.renderDebriefMiniMap(
        debriefMinimapEl,
        engine.region,
        info.claimedIds,
        info.runMisses
      );

      gameoverRecordBadges.innerHTML = '';
      if (info.isNewSessionRecord) {
        const badge = document.createElement('span');
        badge.className = 'record-pill-alert';
        badge.textContent = 'NEW SESSION RECORD!';
        gameoverRecordBadges.appendChild(badge);
      }
      if (info.isNewAllTimeRecord) {
        const badge = document.createElement('span');
        badge.className = 'record-pill-alert';
        badge.textContent = 'NEW ALL-TIME BEST!';
        gameoverRecordBadges.appendChild(badge);
      }

      const nemesis = engine.getSessionNemesis(false);
      if (nemesis) {
        goNemesisPill.classList.remove('hidden');
        goNemesisText.textContent = `${nemesis.entry.name.toUpperCase()} (${nemesis.entry.totalPenaltyKm.toLocaleString()} km lost)`;
      } else {
        goNemesisPill.classList.add('hidden');
      }

      btnGoRevenge.classList.toggle('hidden', !engine.hasSessionMisses());

      goScore.textContent = info.score.toLocaleString();
      goWave.textContent = String(info.wave);
      goStreak.textContent = String(info.bestStreak);
      const acc =
        info.attempts > 0 ? Math.round((info.hits / info.attempts) * 100) : 0;
      goAccuracy.textContent = `${acc}%`;
      goSessionBest.textContent = engine.sessionStats.sessionHighScore.toLocaleString();
      goAlltimeBest.textContent = engine.allTimeStats.allTimeHighScore.toLocaleString();

      goRecentRuns.innerHTML = '';
      if (engine.allTimeStats.recentRuns.length === 0) {
        goRecentRuns.innerHTML =
          '<div class="recent-run-row"><span>No runs yet</span></div>';
      } else {
        engine.allTimeStats.recentRuns.forEach((r) => {
          const row = document.createElement('div');
          row.className = 'recent-run-row';
          const dateLabel = new Date(r.date).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          row.innerHTML = `
            <span>${r.region}</span>
            <span>${r.mode || 'Arcade'}</span>
            <span>W${r.wave}</span>
            <span>${dateLabel}</span>
            <span class="rr-score">${r.score.toLocaleString()}</span>
          `;
          goRecentRuns.appendChild(row);
        });
      }
    },
  });

  renderer = new MapRenderer(svgEl, {
    onMapClick: (lonLat, mapPx, zoomScale, projection) => {
      engine.handleMapClick(lonLat, mapPx, zoomScale, projection);
    },
    onMouseCoordinates: (lonLat) => {
      telemetryCoords.textContent = formatLatLon(lonLat);
    },
    onZoomChange: (scale) => {
      zoomLevelReadout.textContent = `${scale.toFixed(1)}×`;
    },
    onRightClickLoupeChange: (active) => {
      rightClickHeld = active;
      renderUI();
    },
  });

  function triggerHpHealPulse(): void {
    hpContainer.classList.remove('hp-heal-pulse');
    void hpContainer.offsetWidth;
    hpContainer.classList.add('hp-heal-pulse');
  }

  function updateCompassBadge(angle: 0 | 90 | -90 | 180): void {
    if (angle === 0) {
      telemetryCompass.textContent = 'N ↑';
      telemetryCompass.classList.remove('rotated');
    } else {
      const sign = angle > 0 ? `+${angle}°` : `${angle}°`;
      telemetryCompass.textContent = `ROT ${sign}`;
      telemetryCompass.classList.add('rotated');
    }
  }

  function syncMuteIcon(): void {
    const muted = sound.isMuted();
    iconSoundOn.classList.toggle('hidden', muted);
    iconSoundOff.classList.toggle('hidden', !muted);
    btnMute.classList.toggle('muted', muted);
  }

  function renderUI(): void {
    const now = performance.now();
    const state = engine.state;

    loadingOverlay.classList.toggle('hidden', state !== 'LOADING');
    startOverlay.classList.toggle('hidden', state !== 'START_SCREEN');
    gameoverOverlay.classList.toggle('hidden', state !== 'GAME_OVER');
    waveBanner.classList.toggle('hidden', state !== 'WAVE_TRANSITION');

    const inRun =
      state === 'WAVE_TRANSITION' ||
      state === 'ACTIVE_PROMPT' ||
      state === 'RESOLUTION_FEEDBACK';
    gameplayHud.classList.toggle('hidden', !inRun);
    powerupDock.classList.toggle('hidden', !inRun);
    cameraControlsPill.classList.toggle('hidden', !inRun);

    // Sync map border visibility, Optical Lens mode, Overdrive rim & Cryo ocean/vignette
    const pulseActive = engine.isBorderPulseActive(now);
    const sniperActive = engine.isSniperZoomActive(now);
    const cryoActive = inRun && engine.isCryoCompassActive(now);
    const overdriveActive = inRun && engine.isOverdrive();

    const freeLoupeActive = shiftHeld || rightClickHeld || loupeToggled;
    const lensMode: LensMode = !inRun
      ? 'off'
      : sniperActive
        ? 'xray'
        : freeLoupeActive
          ? 'loupe'
          : 'off';

    renderer.setBorderStyle(engine.getActiveBorderOpacity(now), pulseActive);
    renderer.setLensMode(lensMode);
    renderer.setOverdriveActive(overdriveActive);
    renderer.setCryoActive(cryoActive);
    cryoVignette.classList.toggle('active', cryoActive);
    btnLoupeToggle.classList.toggle('active', lensMode !== 'off');

    // Start screen stats, nemesis callout, revenge button & active pills
    startSessionBest.textContent =
      engine.sessionStats.sessionHighScore.toLocaleString();
    startAlltimeBest.textContent =
      engine.allTimeStats.allTimeHighScore.toLocaleString();

    const startNemesis = engine.getSessionNemesis(true);
    if (startNemesis) {
      startNemesisPill.classList.remove('hidden');
      startNemesisText.textContent = `${startNemesis.entry.name.toUpperCase()} (${startNemesis.entry.totalPenaltyKm.toLocaleString()} km lost)`;
    } else {
      startNemesisPill.classList.add('hidden');
    }
    btnStartRevenge.classList.toggle('hidden', !engine.hasSessionMisses());

    regionButtons.forEach((btn) => {
      const r = btn.dataset.region as PlayableRegion;
      btn.classList.toggle('active', r === engine.region);
    });
    modeButtons.forEach((btn) => {
      const m = btn.dataset.mode as GameMode;
      btn.classList.toggle('active', m === engine.mode);
    });

    if (!inRun) return;

    // Top-left HUD
    hudRegionTag.textContent =
      engine.mode === 'border_hop'
        ? `${engine.region.toUpperCase()} · HOP`
        : engine.region.toUpperCase();
    const pIdx = engine.activePrompt?.promptIndexInWave ?? 1;
    const pTot = engine.activePrompt?.totalInWave ?? 8;
    hudWaveLabel.textContent =
      engine.mode === 'zen'
        ? `ZEN ${engine.currentWaveNumber} · ${pIdx}/${pTot}`
        : `WAVE ${engine.currentWaveNumber} · ${pIdx}/${pTot}`;

    // HP Bar (10 segments, emerald >500, amber 200-500, crimson <200)
    if (engine.mode === 'zen') {
      hudHpText.textContent = '∞ ZEN';
      hudHpText.className = 'mono hp-value';
      hpSegments.forEach((seg) => {
        seg.style.setProperty('--fill', '100%');
        seg.style.setProperty('--seg-color', '#38BDF8');
      });
    } else {
      const hp = engine.hpKm;
      hudHpText.textContent = `${hp.toLocaleString()} km`;
      const hpColor =
        hp > 500 ? '#38B2AC' : hp >= 200 ? '#ECC94B' : '#F56565';
      hudHpText.className =
        hp > 500
          ? 'mono hp-value'
          : hp >= 200
            ? 'mono hp-value warn'
            : 'mono hp-value danger';

      const segSize = MAX_HP_KM / 10;
      hpSegments.forEach((seg, i) => {
        const segMin = i * segSize;
        const pct = Math.max(0, Math.min(1, (hp - segMin) / segSize)) * 100;
        seg.style.setProperty('--fill', `${pct.toFixed(1)}%`);
        seg.style.setProperty('--seg-color', hpColor);
      });
    }

    // Center Shot Clock (shows FROZEN in icy cyan during Cryo-Compass)
    if (engine.mode === 'zen') {
      hudTimer.textContent = 'UNTIMED';
      hudTimer.className = 'mono timer-readout';
      timerBar.style.width = '100%';
      timerBar.className = 'timer-fill';
    } else {
      const rem = engine.remainingSeconds;
      const total = engine.currentWave?.shotClockSeconds || 12;
      hudTimer.textContent = cryoActive ? `❄ ${rem.toFixed(1)}s` : `${rem.toFixed(1)}s`;
      const ratio = Math.max(0, Math.min(1, rem / total));
      timerBar.style.width = `${(ratio * 100).toFixed(1)}%`;

      const timerClass = cryoActive
        ? 'frozen'
        : rem <= 2.5
          ? 'danger'
          : rem <= 4.5
            ? 'warn'
            : '';
      hudTimer.className = `mono timer-readout ${timerClass}`;
      timerBar.className = `timer-fill ${timerClass}`;
    }

    // Top-Right Score, Multiplier, Overdrive, Session Best
    hudScore.textContent = engine.score.toLocaleString();
    hudMultiplier.textContent = `${engine.multiplier}×`;
    hudMultiplier.classList.toggle('hot', engine.multiplier >= 3);
    hudOverdriveTag.classList.toggle('hidden', !overdriveActive);
    hudStreak.textContent = `${engine.streak} STREAK`;

    const liveBest = engine.getLiveSessionHighScore();
    hudSessionBest.textContent = liveBest.toLocaleString();
    sessionBestRow.classList.toggle(
      'record-live',
      engine.liveSessionRecordBroken && engine.score > 0
    );

    // Power-Up Dock [1-4] + Compass Ping [SPACE]
    const charges = engine.powerUps.charges;
    chargeCountText.textContent = `${charges}/${engine.powerUps.maxCharges}`;
    chargePips.forEach((pip, idx) => {
      pip.classList.toggle('filled', idx < charges);
    });
    streakChargeDots.forEach((dot, idx) => {
      dot.classList.toggle(
        'lit',
        charges < engine.powerUps.maxCharges &&
          idx < engine.powerUps.streakTowardCharge
      );
    });

    const canTrigger =
      charges > 0 &&
      (state === 'ACTIVE_PROMPT' || state === 'RESOLUTION_FEEDBACK');
    btnBorderPulse.disabled = !canTrigger;
    btnSniperZoom.disabled = !canTrigger;
    btnShieldRepair.disabled =
      !canTrigger || engine.mode === 'zen' || engine.hpKm >= MAX_HP_KM;
    btnCryoCompass.disabled = !canTrigger || engine.mode === 'zen';

    btnBorderPulse.classList.toggle('active-effect', pulseActive);
    btnSniperZoom.classList.toggle('active-effect', sniperActive);
    btnCryoCompass.classList.toggle('active-effect', cryoActive);

    btnCompassPing.disabled = !engine.canUseCompassPing();
    pingCostLabel.textContent = engine.mode === 'zen' ? 'Free' : '-50 km';

    const borderRem = Math.max(0, engine.powerUps.borderPulseUntil - now);
    puBarBorder.style.width = `${((borderRem / BORDER_PULSE_DURATION_MS) * 100).toFixed(1)}%`;

    const sniperRem = Math.max(0, engine.powerUps.sniperZoomUntil - now);
    puBarSniper.style.width = `${((sniperRem / SNIPER_ZOOM_DURATION_MS) * 100).toFixed(1)}%`;

    const cryoRem = Math.max(0, engine.powerUps.cryoCompassUntil - now);
    puBarCryo.style.width = `${((cryoRem / CRYO_COMPASS_DURATION_MS) * 100).toFixed(1)}%`;
  }

  // ==================== UI EVENT LISTENERS ====================
  regionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const region = btn.dataset.region as PlayableRegion;
      engine.setRegion(region);
      renderer.fitRegion(region, 0, true);
      updateCompassBadge(0);
    });
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode as GameMode;
      engine.setMode(mode);
    });
  });

  const startFreshRun = (revengeRun = false) => {
    resetLoupeState();
    renderer.clearRunVisuals();
    engine.startGame({ revengeRun });
  };

  btnStartRun.addEventListener('click', () => startFreshRun(false));
  btnReplay.addEventListener('click', () => startFreshRun(false));
  btnStartRevenge.addEventListener('click', () => startFreshRun(true));
  btnGoRevenge.addEventListener('click', () => startFreshRun(true));

  const goHome = () => {
    resetLoupeState();
    renderer.clearRunVisuals();
    renderer.fitRegion(engine.region, 0, true);
    updateCompassBadge(0);
    engine.returnToMenu();
  };

  btnChangeRegion.addEventListener('click', goHome);
  btnMenu.addEventListener('click', goHome);

  btnResetCam.addEventListener('click', () => renderer.resetCamera(true));
  btnZoomIn.addEventListener('click', () =>
    renderer.zoomBy(1.75, [window.innerWidth / 2, window.innerHeight / 2])
  );
  btnZoomOut.addEventListener('click', () =>
    renderer.zoomBy(1 / 1.75, [window.innerWidth / 2, window.innerHeight / 2])
  );
  btnLoupeToggle.addEventListener('click', () => {
    loupeToggled = !loupeToggled;
    renderUI();
  });
  btnMute.addEventListener('click', () => {
    sound.toggleMute();
    syncMuteIcon();
  });

  btnBorderPulse.addEventListener('click', () =>
    engine.triggerPowerUp('border_pulse')
  );
  btnSniperZoom.addEventListener('click', () =>
    engine.triggerPowerUp('sniper_zoom')
  );
  btnShieldRepair.addEventListener('click', () =>
    engine.triggerPowerUp('shield_repair')
  );
  btnCryoCompass.addEventListener('click', () =>
    engine.triggerPowerUp('cryo_compass')
  );
  btnCompassPing.addEventListener('click', () => {
    engine.triggerCompassPing(renderer.getCursorLonLat());
  });

  // Global Keyboard Shortcuts (v2.0 Complete Spec + ADS Loupe)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Shift') {
      if (!shiftHeld) {
        shiftHeld = true;
        renderUI();
      }
      return;
    }

    if (e.repeat) return;
    const key = e.key.toLowerCase();

    // Space / Enter on Start Screen or Game Over: Start Run / Replay
    if (
      (e.code === 'Space' || e.code === 'Enter') &&
      (engine.state === 'START_SCREEN' || engine.state === 'GAME_OVER')
    ) {
      e.preventDefault();
      startFreshRun(false);
      return;
    }

    // Space during ACTIVE_PROMPT: Trigger Compass Bearing Ping (-50 km HP sacrifice)
    if (e.code === 'Space' && engine.state === 'ACTIVE_PROMPT') {
      e.preventDefault();
      engine.triggerCompassPing(renderer.getCursorLonLat());
      return;
    }

    // R on Start Screen or Game Over: Launch Revenge Run (when sessionMissLog is non-empty)
    if (
      key === 'r' &&
      (engine.state === 'START_SCREEN' || engine.state === 'GAME_OVER') &&
      engine.hasSessionMisses()
    ) {
      e.preventDefault();
      startFreshRun(true);
      return;
    }

    if (key === '1') {
      engine.triggerPowerUp('border_pulse');
    } else if (key === '2') {
      engine.triggerPowerUp('sniper_zoom');
    } else if (key === '3') {
      engine.triggerPowerUp('shield_repair');
    } else if (key === '4') {
      engine.triggerPowerUp('cryo_compass');
    } else if (key === 'z') {
      if (engine.state !== 'START_SCREEN' && engine.state !== 'GAME_OVER') {
        loupeToggled = !loupeToggled;
        renderUI();
      }
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      renderer.zoomBy(1.75);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      renderer.zoomBy(1 / 1.75);
    } else if (key === 'c') {
      renderer.resetCamera(true);
    } else if (key === 'm') {
      sound.toggleMute();
      syncMuteIcon();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift' && shiftHeld) {
      shiftHeld = false;
      renderUI();
    }
  });

  window.addEventListener('blur', () => {
    if (shiftHeld || rightClickHeld) {
      shiftHeld = false;
      rightClickHeld = false;
      renderUI();
    }
  });

  // Debounced Responsive Framing Resize Handler
  let resizeTimer: number | null = null;
  window.addEventListener('resize', () => {
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      renderer.handleResize();
    }, 120);
  });

  // Keep power-up countdown bars smoothly animated even between ticks
  const syncOverlayLoop = () => {
    const now = performance.now();
    if (
      engine.isBorderPulseActive(now) ||
      engine.isSniperZoomActive(now) ||
      engine.isCryoCompassActive(now)
    ) {
      renderUI();
    } else if (
      btnBorderPulse.classList.contains('active-effect') ||
      btnSniperZoom.classList.contains('active-effect') ||
      btnCryoCompass.classList.contains('active-effect')
    ) {
      renderUI();
    }
    requestAnimationFrame(syncOverlayLoop);
  };
  requestAnimationFrame(syncOverlayLoop);

  syncMuteIcon();

  // ==================== INITIALIZE WORLD ATLAS TOPOJSON ====================
  fetchWorldTopology()
    .then((topo) => {
      const { featuresById, neighborsById } = renderer.loadTopology(topo);
      engine.setTopologyData(featuresById, neighborsById);

      const regions: PlayableRegion[] = [
        'Europe',
        'World',
        'Asia',
        'Americas',
        'Africa',
      ];
      regions.forEach((r) => {
        const badge = document.querySelector(`[data-count-for="${r}"]`);
        if (badge) {
          badge.textContent = String(engine.getPlayablePool(r).length);
        }
      });

      renderUI();
    })
    .catch((err) => {
      console.error('Failed to load world-atlas TopoJSON:', err);
      const sub = loadingOverlay.querySelector('.loading-sub');
      if (sub) {
        sub.textContent = 'Failed to load cartographic data. Please reload.';
      }
    });
}

bootstrap();
