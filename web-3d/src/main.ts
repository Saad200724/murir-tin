import './styles/main.css';
import { DeshiAudioEngine } from './audio/DeshiAudioEngine';
import {
  BD_ROUTE_SEGMENTS,
  FAST_TRAVEL_HUBS,
  toHighwayKm,
} from './core/BangladeshRoute';
import { BUS_SKINS, UPGRADES, getUpgradeCost } from './core/GarageCatalog';
import { GamepadController, type GamepadFrameState } from './core/GamepadController';
import {
  fetchLeaderboard,
  submitLeaderboardScore,
  type LeaderboardEntry,
} from './core/LeaderboardClient';
import {
  OpponentInterpolator,
  buildRoomInviteUrl,
  createRaceRoom,
  fetchRaceRoom,
  joinRaceRoom,
  leaveRaceRoom,
  rematchRaceRoom,
  setRaceReady,
  setRaceRoute,
  startRaceRoom,
  syncRaceTelemetry,
} from './core/MultiplayerClient';
import {
  SPRINT_ROUTE_PRESETS,
  buildCustomSprintRoute,
  formatRaceTime,
  sortRaceStandings,
  type InterpolatedOpponent,
  type RaceRoomState,
  type SprintRouteConfig,
} from './core/MultiplayerTypes';
import {
  RoadSimulation,
  createSeededRandom,
  type InputState,
} from './core/RoadSimulation';
import {
  DailyStatsStore,
  calculateDailyScore,
  formatDailyShareText,
  getDailyChallenge,
  getNextUtcResetCountdown,
  getUtcDateString,
  isOnboardingDismissed,
  setOnboardingDismissed,
  type DailyChallengeConfig,
  type DailyRunResult,
} from './core/DailyChallenge';
import {
  SaveStore,
  createDefaultKeymap,
  type CameraMode,
  type GraphicsPreset,
  type KeymapConfig,
  type Language,
} from './core/SaveStore';
import {
  KEY_LABELS_I18N,
  STATIC_I18N,
  getBusText,
  getDailyRouteLabel,
  getMissionTitleLocalized,
  getSegmentName,
  getSprintRouteText,
  getUpgradeText,
  tr,
  translateSimCallout,
} from './core/I18n';
import { DhakaWorld3D } from './scene/DhakaWorld3D';
import { BangladeshMapView } from './ui/BangladeshMapView';
import { wireCopyButtons, wireNativeDialogs } from './ui/DialogHelpers';
import { GarageShowroom3D } from './ui/GarageShowroom3D';
import { renderMiniMap, type MiniMapRemoteRacer } from './ui/MiniMapCanvas';
import { renderMemeScorecard, renderRacePodiumCard } from './ui/ScorecardCanvas';

const GEAR_LIFE_SVG = `<svg class="gear-life-svg" viewBox="0 0 64 64" aria-hidden="true"><path fill="#2196f3" d="M36 6h-8l-1.8 6.4a19 19 0 0 0-5.4 2.2l-5.8-3.4-5.6 5.6 3.4 5.8a19 19 0 0 0-2.2 5.4L6 28v8l6.4 1.8a19 19 0 0 0 2.2 5.4l-3.4 5.8 5.6 5.6 5.8-3.4a19 19 0 0 0 5.4 2.2L28 58h8l1.8-6.4a19 19 0 0 0 5.4-2.2l5.8 3.4 5.6-5.6-3.4-5.8a19 19 0 0 0 2.2-5.4L58 36v-8l-6.4-1.8a19 19 0 0 0-2.2-5.4l3.4-5.8-5.6-5.6-5.8 3.4a19 19 0 0 0-5.4-2.2z"/><circle cx="32" cy="32" r="11" fill="#e2e8f0"/><path fill="#cbd5e1" stroke="#1b1f2a" stroke-width="2.5" d="M41 18a9 9 0 0 0-11 11L14 45a4 4 0 0 0 5.6 5.6L35.5 35A9 9 0 0 0 46 23l-4.5 4.5-4-4z"/></svg>`;

interface ChallengeTarget {
  challenger: string;
  targetScore: number;
  stopName: string;
  beaten: boolean;
}

class MurirTinApp {
  private readonly store = new SaveStore();
  private readonly audio = new DeshiAudioEngine();
  private world!: DhakaWorld3D;
  private sim!: RoadSimulation;
  private bdMap!: BangladeshMapView;
  private showroom: GarageShowroom3D | null = null;
  private showroomIndex = 0;

  private isPlaying = false;
  private isPaused = false;
  private modalPaused = false;
  private lastTime = 0;
  private calloutTimeout = 0;
  private flashTimeout = 0;

  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  private bankedTakaInRun = 0;
  private isSubmittingScore = false;
  private scoreSubmittedForRun = false;
  private activeStartM = 0;
  private waitingForRebind: keyof KeymapConfig | null = null;
  private challenge: ChallengeTarget | null = null;

  // Friends Multiplayer State
  private activeRoom: RaceRoomState | null = null;
  private mpPlayerId: string | null = null;
  private mpMode = false;
  private mpCountdownActive = false;
  private mpCountdownLastTick = '';
  private mpServerOffsetMs = 0;
  private mpRaceStartedAt = 0;
  private mpRaceRand: () => number = Math.random;
  private mpPollTimer = 0;
  private mpSyncInFlight = false;
  private mpSyncAccum = 0;
  private mpSyncSeq = 0;
  private mpLastAppliedSeq = 0;
  private mpLastRttMs = 120;
  private mpGoBannerHideAt = 0;
  private mpRewardBanked = false;
  private reopenMpAfterGarage = false;
  private lastRenderedHealth = -1;
  private readonly raceProgressDots = new Map<string, HTMLSpanElement>();
  private readonly opponentInterp = new OpponentInterpolator();

  // Deterministic Daily Challenge & Onboarding State
  private readonly dailyStats = new DailyStatsStore();
  private dailyMode = false;
  private activeDaily: DailyChallengeConfig | null = null;
  private dailyRand: () => number = Math.random;
  private dailyCountdownTimer = 0;
  private lastMenuUtcDate = '';

  private readonly keys = new Set<string>();
  private touchSteer = 0;
  private touchBrake = false;
  private touchNitro = false;
  private dragPointerId: number | null = null;
  private dragLastX = 0;
  private dragSteerVelocity = 0;

  private readonly gamepad = new GamepadController((connected, label) => {
    this.onGamepadConnectionChange(connected, label);
  });
  private lastGamepadState: GamepadFrameState | null = null;

  // DOM Elements
  private readonly stageEl = document.getElementById('game-stage')!;
  private readonly screenFlashEl = document.getElementById('screen-flash')!;
  private readonly floatingFxEl = document.getElementById('floating-fx')!;
  private readonly titleOverlay = document.getElementById('title-overlay')!;
  private readonly driveControls = document.getElementById('drive-controls')!;
  private readonly minimapWidget = document.getElementById('minimap-widget')!;
  private readonly minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private readonly mmHealthFill = document.getElementById('mm-health-fill') as HTMLElement;
  private readonly mmNitroFill = document.getElementById('mm-nitro-fill') as HTMLElement;
  private readonly helperCallout = document.getElementById('helper-callout')!;
  private readonly helperCalloutText = document.getElementById('helper-callout-text')!;

  private readonly hudTaka = document.getElementById('hud-taka')!;
  private readonly hudScore = document.getElementById('hud-score')!;
  private readonly hudHealth = document.getElementById('hud-health')!;
  private readonly hudPax = document.getElementById('hud-pax')!;
  private readonly hudStopLabel = document.getElementById('hud-stop-label')!;
  private readonly hudKm = document.getElementById('hud-km')!;
  private readonly hudSpeed = document.getElementById('hud-speed')!;
  private readonly hudCombo = document.getElementById('hud-combo')!;
  private readonly hudWanted = document.getElementById('hud-wanted')!;
  private readonly hudFps = document.getElementById('hud-fps')!;
  private readonly hudGamepad = document.getElementById('hud-gamepad')!;
  private readonly gamepadStatusPill = document.getElementById('gamepad-status-pill')!;
  private readonly hudNitroFill = document.getElementById('hud-nitro-fill') as HTMLElement;
  private readonly hudMission = document.getElementById('hud-mission')!;
  private readonly hudChallenge = document.getElementById('hud-challenge')!;

  private readonly titleNameInput = document.getElementById('input-player-name-title') as HTMLInputElement;
  private readonly startHubSelect = document.getElementById('select-start-hub') as HTMLSelectElement;
  private readonly gameoverNameInput = document.getElementById('input-player-name-gameover') as HTMLInputElement;
  private readonly submitStatusEl = document.getElementById('leaderboard-submit-status')!;
  private readonly submitBtn = document.getElementById('btn-submit-score') as HTMLButtonElement;
  private readonly reviveBtn = document.getElementById('btn-revive-mistry') as HTMLButtonElement;

  private readonly pauseDialog = document.getElementById('pause-dialog') as HTMLDialogElement;
  private readonly garageDialog = document.getElementById('garage-dialog') as HTMLDialogElement;
  private readonly gameoverDialog = document.getElementById('gameover-dialog') as HTMLDialogElement;
  private readonly leaderboardDialog = document.getElementById('leaderboard-dialog') as HTMLDialogElement;
  private readonly mpDialog = document.getElementById('multiplayer-dialog') as HTMLDialogElement;
  private readonly raceResultDialog = document.getElementById('race-result-dialog') as HTMLDialogElement;
  private readonly raceHudStrip = document.getElementById('race-hud-strip')!;
  private readonly raceProgressBar = document.getElementById('race-progress-bar')!;
  private readonly raceCountdownEl = document.getElementById('race-countdown')!;
  private readonly raceCountdownNumEl = document.getElementById('race-countdown-num')!;
  private readonly raceCountdownSubEl = document.getElementById('race-countdown-sub')!;
  private readonly racePodiumCanvas = document.getElementById('race-podium-canvas') as HTMLCanvasElement;
  private readonly scorecardCanvas = document.getElementById('scorecard-canvas') as HTMLCanvasElement;
  private readonly dailyHudStrip = document.getElementById('daily-hud-strip')!;
  private readonly dailyHudTime = document.getElementById('daily-hud-time')!;
  private readonly dailyHudHits = document.getElementById('daily-hud-hits')!;
  private readonly dailyHudDist = document.getElementById('daily-hud-dist')!;
  private readonly dailyProgressFill = document.getElementById('daily-progress-fill') as HTMLElement;
  private readonly dailyResultDialog = document.getElementById('daily-result-dialog') as HTMLDialogElement;
  private readonly onboardingDialog = document.getElementById('onboarding-dialog') as HTMLDialogElement;

  public async init(): Promise<void> {
    wireNativeDialogs();
    wireCopyButtons();
    const pendingRoomCode = this.parseChallengeParams();

    this.createSimulationFromSave(0);
    this.populateHubSelector();
    this.populateMultiplayerSelectors();
    this.bindPauseTabs();
    this.bindGarageControls();
    this.bindMultiplayerControls();
    this.bindDailyAndOnboardingControls();
    this.bindControls();
    this.setupLifecycleAndBackHandler();
    this.syncNameInputs();
    this.applyLanguage(this.store.get().language);
    this.refreshTitleStats();
    this.refreshDailyMenuCard();
    this.startDailyCountdownLoop();

    this.world = new DhakaWorld3D(this.stageEl);
    this.stageEl.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    this.applySavedVisualAudioSettings();

    this.bdMap = new BangladeshMapView(
      document.getElementById('bd-map-mount')!,
      (seg) => {
        if (this.mpMode || this.dailyMode) return;
        this.activeStartM = seg.startM;
        this.pauseDialog.close();
        this.startNewRun(seg.startM);
      },
      this.store.get().language
    );
    this.refreshHud();

    try {
      await this.world.preloadModels();
      this.world.setBusSkin(this.store.get().selectedSkin);
      this.world.sync(this.sim, 0.016);
    } catch (err) {
      console.error('3D model preload failed, continuing with fallback geometry:', err);
    }

    // Fetch live #1 Champion for 3D Highway Billboard #0!
    void this.syncLiveChampionBillboard();

    window.addEventListener('resize', () => this.world.resize());
    window.addEventListener('beforeunload', () => {
      if (this.dailyCountdownTimer) {
        window.clearInterval(this.dailyCountdownTimer);
      }
      if (this.activeRoom && this.mpPlayerId) {
        void leaveRaceRoom(this.activeRoom.code, this.mpPlayerId);
      }
    });

    if (pendingRoomCode) {
      this.openMultiplayerDialog('mptab-join', pendingRoomCode);
    } else if (!isOnboardingDismissed()) {
      this.openOnboardingDialog();
    }
    this.startLoop();
  }

  private parseChallengeParams(): string {
    const params = new URLSearchParams(window.location.search);
    const vs = params.get('vs')?.trim();
    const target = Number(params.get('target') || 0);
    const stop = params.get('stop')?.trim() || '';
    if (vs && Number.isFinite(target) && target > 0) {
      this.challenge = {
        challenger: vs.slice(0, 24),
        targetScore: Math.round(target),
        stopName: stop,
        beaten: false,
      };
      const banner = document.getElementById('title-challenge-banner')!;
      banner.textContent = `⚔️ ${this.challenge.challenger} আপনাকে চ্যালেঞ্জ করেছে! টার্গেট: ${this.challenge.targetScore.toLocaleString()} pts`;
      banner.classList.remove('hidden');
    }
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }

  private async syncLiveChampionBillboard(): Promise<void> {
    try {
      const lb = await fetchLeaderboard();
      if (lb.entries.length > 0) {
        const top = lb.entries[0];
        this.world.updateChampionBillboard(top.name, top.score);
      }
    } catch {
      // Keep default billboard if offline
    }
  }

  private applySavedVisualAudioSettings(): void {
    const s = this.store.get();
    this.audio.setPreferences(s.soundEnabled, s.sfxVolume, s.engineVolume);
    this.world.applyGraphicsPreset(s.graphicsPreset);
    this.world.setCameraMode(s.cameraMode);
    this.hudFps.classList.toggle('hidden', !s.showFps);
  }

  private createSimulationFromSave(startM = 0): void {
    const s = this.store.get();
    const skin = BUS_SKINS.find((b) => b.id === s.selectedSkin) ?? BUS_SKINS[0];
    this.sim = new RoadSimulation(
      s.engineLevel,
      s.armorLevel,
      s.nitroLevel,
      skin.bonusSpeed,
      skin.bonusArmor
    );
    this.sim.reset(startM);
    this.bankedTakaInRun = 0;
    this.scoreSubmittedForRun = false;
    if (this.challenge) this.challenge.beaten = false;
    this.audio.setPreferences(s.soundEnabled, s.sfxVolume, s.engineVolume);
  }

  private populateHubSelector(): void {
    const lang = this.store.get().language;
    const unlocked = this.store.get().unlockedHubs;
    this.startHubSelect.innerHTML = '';
    for (const hub of FAST_TRAVEL_HUBS) {
      const opt = document.createElement('option');
      const isOpen = hub.id === 'thakurgaon' || unlocked.includes(hub.id);
      const label = getSegmentName(hub, lang).replace(' 🌉', '').replace(' 🏖️', '');
      opt.value = String(hub.startM);
      opt.disabled = !isOpen;
      opt.textContent = isOpen ? (lang === 'bn' ? `শুরু: ${label}` : `Start: ${label}`) : `🔒 ${label}`;
      this.startHubSelect.appendChild(opt);
    }
    this.startHubSelect.value = String(this.activeStartM);
  }

  private clearActiveInputs(): void {
    this.keys.clear();
    this.touchSteer = 0;
    this.touchBrake = false;
    this.touchNitro = false;
    this.dragPointerId = null;
    this.dragSteerVelocity = 0;
  }

  private anyDialogOpen(): boolean {
    return (
      this.pauseDialog.open ||
      this.garageDialog.open ||
      this.gameoverDialog.open ||
      this.leaderboardDialog.open ||
      this.mpDialog.open ||
      this.raceResultDialog.open ||
      this.dailyResultDialog.open ||
      this.onboardingDialog.open
    );
  }

  private isTypingInInput(): boolean {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
  }

  private syncNameInputs(): void {
    const name = this.store.get().playerName;
    if (this.titleNameInput.value !== name) this.titleNameInput.value = name;
    if (this.gameoverNameInput.value !== name) this.gameoverNameInput.value = name;
    const mpCreateName = document.getElementById('mp-name-create') as HTMLInputElement | null;
    const mpJoinName = document.getElementById('mp-name-join') as HTMLInputElement | null;
    if (mpCreateName && mpCreateName.value !== name) mpCreateName.value = name;
    if (mpJoinName && mpJoinName.value !== name) mpJoinName.value = name;
  }

  private savePlayerName(raw: string): string {
    const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    this.store.update((d) => {
      d.playerName = cleaned;
    });
    this.syncNameInputs();
    return cleaned;
  }

  private startNewRun(startM = 0): void {
    if (this.titleNameInput.value.trim()) {
      this.savePlayerName(this.titleNameInput.value);
    }
    this.dailyMode = false;
    this.activeDaily = null;
    this.dailyHudStrip.classList.add('hidden');
    this.world.clearRemoteRacers();
    this.activeStartM = startM;
    this.audio.unlock();
    this.audio.playHydraulicHorn();
    this.clearActiveInputs();
    this.world.resetEffects();
    this.createSimulationFromSave(startM);
    this.world.setBusSkin(this.store.get().selectedSkin);
    this.titleOverlay.classList.add('hidden');
    this.driveControls.classList.remove('hidden');
    this.minimapWidget.classList.remove('hidden');
    this.isPlaying = true;

    try {
      window.history.pushState({ murirTinPlaying: true }, '');
    } catch {
      // Ignore history restrictions
    }

    const stopName = getSegmentName(this.sim.currentSegment, this.store.get().language);
    this.showCallout(
      this.store.get().language === 'bn'
        ? `ওস্তাদ ${stopName} থেকে টান দেন! টোল জমাবেন!`
        : `Rolling out from ${stopName}! Watch for traffic & tolls!`
    );
    this.refreshHud();
  }

  private openPauseMenu(tabId: 'tab-map' | 'tab-settings' | 'tab-keymap' | 'tab-graphics' = 'tab-map'): void {
    if (this.gameoverDialog.open) return;
    this.modalPaused = true;
    this.clearActiveInputs();
    this.syncPauseControlsFromSave();
    this.selectPauseTab(tabId);
    this.bdMap.sync(this.sim, this.store.get().unlockedHubs);
    if (!this.pauseDialog.open) {
      this.pauseDialog.showModal();
    }
  }

  private selectPauseTab(tabId: 'tab-map' | 'tab-settings' | 'tab-keymap' | 'tab-graphics'): void {
    const tabs = Array.from(this.pauseDialog.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const panels = Array.from(this.pauseDialog.querySelectorAll<HTMLElement>('[role="tabpanel"]'));
    for (const tab of tabs) {
      const selected = tab.id === tabId;
      tab.setAttribute('aria-selected', String(selected));
      if (selected) {
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    for (const panel of panels) {
      const match = panel.getAttribute('aria-labelledby') === tabId;
      panel.hidden = !match;
    }
    if (tabId === 'tab-map') {
      this.bdMap.sync(this.sim, this.store.get().unlockedHubs);
    }
  }

  private bindPauseTabs(): void {
    const tabs = Array.from(this.pauseDialog.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        this.selectPauseTab(tab.id as 'tab-map' | 'tab-settings' | 'tab-keymap' | 'tab-graphics');
      });
      tab.addEventListener('keydown', (e) => {
        const idx = tabs.indexOf(tab);
        if (e.key === 'ArrowRight') {
          const next = tabs[(idx + 1) % tabs.length];
          next.focus();
          this.selectPauseTab(next.id as 'tab-map' | 'tab-settings' | 'tab-keymap' | 'tab-graphics');
        } else if (e.key === 'ArrowLeft') {
          const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
          prev.focus();
          this.selectPauseTab(prev.id as 'tab-map' | 'tab-settings' | 'tab-keymap' | 'tab-graphics');
        }
      });
    }
  }

  private syncPauseControlsFromSave(): void {
    const s = this.store.get();
    (document.getElementById('select-language') as HTMLSelectElement).value = s.language;
    (document.getElementById('toggle-sfx') as HTMLInputElement).checked = s.soundEnabled;
    (document.getElementById('range-sfx-vol') as HTMLInputElement).value = String(Math.round(s.sfxVolume * 100));
    (document.getElementById('range-engine-vol') as HTMLInputElement).value = String(Math.round(s.engineVolume * 100));
    (document.getElementById('range-steer-sens') as HTMLInputElement).value = String(Math.round(s.steerSensitivity * 100));
    (document.getElementById('select-camera-mode') as HTMLSelectElement).value = s.cameraMode;
    (document.getElementById('select-graphics') as HTMLSelectElement).value = s.graphicsPreset;
    (document.getElementById('toggle-fps') as HTMLInputElement).checked = s.showFps;
    (document.getElementById('toggle-gamepad-vib') as HTMLInputElement).checked = s.gamepadVibration;
    this.renderKeymapList();
  }

  private renderKeymapList(): void {
    const lang = this.store.get().language;
    const km = this.store.get().keymap;
    const mount = document.getElementById('keymap-list')!;
    mount.innerHTML = '';

    (Object.keys(KEY_LABELS_I18N) as (keyof KeymapConfig)[]).forEach((action) => {
      const row = document.createElement('div');
      row.className = 'keymap-row';
      const lbl = document.createElement('span');
      lbl.textContent = KEY_LABELS_I18N[action][lang];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = this.waitingForRebind === action ? 'btn-primary' : 'btn-outline';
      btn.textContent =
        this.waitingForRebind === action ? (lang === 'bn' ? 'চাপুন...' : 'Press key...') : km[action];
      btn.addEventListener('click', () => {
        this.waitingForRebind = action;
        this.renderKeymapList();
      });

      row.append(lbl, btn);
      mount.appendChild(row);
    });
  }

  private setupLifecycleAndBackHandler(): void {
    const onSkip = (skipped: boolean) => {
      this.isPaused = skipped;
      if (skipped) {
        this.clearActiveInputs();
        this.audio.pauseAll();
      } else {
        this.lastTime = performance.now();
        this.audio.resumeAll();
      }
    };

    if ('contentVisibility' in document.documentElement.style) {
      this.stageEl.addEventListener('contentvisibilityautostatechange', (e) => {
        onSkip((e as Event & { skipped: boolean }).skipped);
      });
    } else if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) onSkip(!entry.isIntersecting);
        },
        { rootMargin: '200px' }
      );
      obs.observe(this.stageEl);
    }

    document.addEventListener('visibilitychange', () => onSkip(document.hidden));
    window.addEventListener('blur', () => this.clearActiveInputs());

    // Mobile Hardware Back button opens AAA Pause Menu instead of exiting!
    window.addEventListener('popstate', () => {
      if (this.isPlaying && !this.sim.crashed && !this.pauseDialog.open) {
        this.openPauseMenu('tab-map');
        try {
          window.history.pushState({ murirTinPlaying: true }, '');
        } catch {
          // Ignore
        }
      }
    });
  }

  private bindControls(): void {
    document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLang = btn.dataset.lang === 'bn' ? 'bn' : 'en';
        this.setLanguage(nextLang);
      });
    });

    document.getElementById('select-language')!.addEventListener('change', (e) => {
      const nextLang = (e.target as HTMLSelectElement).value === 'bn' ? 'bn' : 'en';
      this.setLanguage(nextLang);
    });

    const modeSoloBtn = document.getElementById('btn-mode-solo')!;
    const modeMpBtn = document.getElementById('btn-mode-multiplayer')!;
    modeSoloBtn.addEventListener('click', () => {
      modeSoloBtn.classList.add('is-selected');
      modeMpBtn.classList.remove('is-selected');
      document.getElementById('btn-start-drive')?.focus();
    });
    modeMpBtn.addEventListener('click', () => {
      if (this.titleNameInput.value.trim()) {
        this.savePlayerName(this.titleNameInput.value);
      }
      this.openMultiplayerDialog(this.activeRoom ? 'mptab-create' : 'mptab-create');
    });

    document.getElementById('btn-start-drive')!.addEventListener('click', () => {
      const startM = Number(this.startHubSelect.value) || 0;
      this.startNewRun(startM);
    });

    this.titleNameInput.addEventListener('change', () => {
      this.savePlayerName(this.titleNameInput.value);
    });

    document.getElementById('btn-open-pause-title')!.addEventListener('click', () => {
      this.openPauseMenu('tab-map');
    });
    document.getElementById('btn-pause')!.addEventListener('click', () => {
      this.openPauseMenu('tab-map');
    });
    this.minimapWidget.addEventListener('click', () => {
      this.openPauseMenu('tab-map');
    });

    const openGarage = () => {
      this.modalPaused = true;
      this.clearActiveInputs();
      const selIdx = BUS_SKINS.findIndex((b) => b.id === this.store.get().selectedSkin);
      this.showroomIndex = selIdx >= 0 ? selIdx : 0;
      const sr = this.getOrCreateShowroom();
      this.selectGarageTab('gtab-showroom');
      this.renderGarage();
      this.garageDialog.showModal();
      sr?.start();
    };
    document.getElementById('btn-open-garage-title')!.addEventListener('click', openGarage);
    document.getElementById('btn-garage')!.addEventListener('click', openGarage);

    const openLeaderboard = () => {
      this.modalPaused = true;
      this.clearActiveInputs();
      this.leaderboardDialog.showModal();
      void this.loadAndRenderLeaderboard();
    };
    document.getElementById('btn-leaderboard')!.addEventListener('click', openLeaderboard);
    document.getElementById('btn-open-leaderboard-title')!.addEventListener('click', openLeaderboard);
    document.getElementById('btn-open-lb-gameover')!.addEventListener('click', () => {
      this.leaderboardDialog.showModal();
      void this.loadAndRenderLeaderboard();
    });
    document.getElementById('btn-refresh-lb')!.addEventListener('click', () => {
      void this.loadAndRenderLeaderboard();
    });

    // Pause Footer Actions
    document.getElementById('btn-pause-resume')!.addEventListener('click', () => {
      this.pauseDialog.close();
    });
    document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
      this.pauseDialog.close();
      if (this.mpMode) {
        void this.exitMultiplayerCleanly();
        return;
      }
      if (this.dailyMode) {
        this.startDailyChallengeRun();
        return;
      }
      this.startNewRun(this.activeStartM);
    });
    document.getElementById('btn-pause-home')!.addEventListener('click', () => {
      this.pauseDialog.close();
      if (this.mpMode) {
        void this.exitMultiplayerCleanly();
        return;
      }
      if (this.dailyMode) {
        this.exitDailyModeToMenu();
        return;
      }
      this.isPlaying = false;
      this.clearActiveInputs();
      this.driveControls.classList.add('hidden');
      this.minimapWidget.classList.add('hidden');
      this.titleOverlay.classList.remove('hidden');
      this.populateHubSelector();
      this.refreshDailyMenuCard();
    });

    const onModalClose = () => {
      this.waitingForRebind = null;
      this.modalPaused = this.anyDialogOpen();
      if (!this.isPlaying && !this.mpCountdownActive && !this.dailyMode) {
        this.createSimulationFromSave(this.activeStartM);
        this.refreshHud();
      }
      this.lastTime = performance.now();
    };
    this.pauseDialog.addEventListener('close', onModalClose);
    this.garageDialog.addEventListener('close', () => {
      this.showroom?.stop();
      if (this.reopenMpAfterGarage && this.activeRoom && this.mpPlayerId) {
        this.reopenMpAfterGarage = false;
        const me = this.activeRoom.players.find((p) => p.id === this.mpPlayerId);
        void setRaceReady(
          this.activeRoom.code,
          this.mpPlayerId,
          me?.ready ?? false,
          this.store.get().selectedSkin
        ).then((res) => {
          this.activeRoom = res.room;
          this.renderLobbyRoom();
        }).catch(() => {});
        this.mpDialog.showModal();
      }
      onModalClose();
    });
    this.leaderboardDialog.addEventListener('close', onModalClose);
    this.mpDialog.addEventListener('close', () => {
      if (!this.mpCountdownActive && !this.mpMode) {
        this.stopMpPolling();
      }
      onModalClose();
    });
    this.raceResultDialog.addEventListener('close', onModalClose);
    this.dailyResultDialog.addEventListener('close', onModalClose);
    this.onboardingDialog.addEventListener('close', () => {
      const skip = (document.getElementById('toggle-onboarding-skip') as HTMLInputElement).checked;
      setOnboardingDismissed(skip);
      onModalClose();
    });

    // Keyboard controls + ESC Pause + M Map + Keymap Rebind
    window.addEventListener('keydown', (e) => {
      if (this.waitingForRebind) {
        e.preventDefault();
        const action = this.waitingForRebind;
        this.waitingForRebind = null;
        this.store.update((d) => {
          d.keymap[action] = e.code;
        });
        this.renderKeymapList();
        return;
      }

      if (this.isTypingInInput()) return;

      const km = this.store.get().keymap;
      if (e.code === km.pause || e.code === 'Escape') {
        if (this.pauseDialog.open) {
          this.pauseDialog.close();
          return;
        }
        if (!this.anyDialogOpen() && this.isPlaying && !this.sim.crashed) {
          e.preventDefault();
          this.openPauseMenu('tab-map');
          return;
        }
      }

      if (e.code === km.map && !this.anyDialogOpen()) {
        e.preventDefault();
        this.openPauseMenu('tab-map');
        return;
      }

      if (this.anyDialogOpen()) return;
      this.keys.add(e.code);

      if (e.code === 'KeyC' && this.isPlaying && !this.sim.crashed) {
        e.preventDefault();
        this.cycleCameraMode();
      }

      if (e.code === km.horn && this.isPlaying && !this.sim.crashed) {
        e.preventDefault();
        this.triggerHorn();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Touch / Mouse Hold Steering Buttons
    const bindHold = (id: string, onDown: () => void, onUp: () => void) => {
      const el = document.getElementById(id)!;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        onDown();
      });
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
      el.addEventListener('pointerleave', onUp);
    };

    bindHold('btn-left', () => (this.touchSteer = -1), () => {
      if (this.touchSteer === -1) this.touchSteer = 0;
    });
    bindHold('btn-right', () => (this.touchSteer = 1), () => {
      if (this.touchSteer === 1) this.touchSteer = 0;
    });
    bindHold('btn-brake', () => (this.touchBrake = true), () => (this.touchBrake = false));
    bindHold('btn-nitro', () => (this.touchNitro = true), () => (this.touchNitro = false));
    document.getElementById('btn-horn')!.addEventListener('click', () => this.triggerHorn());

    // Smooth drag-steering on the 3D road
    this.stageEl.addEventListener('pointerdown', (e) => {
      if (!this.isPlaying || this.sim.crashed || this.anyDialogOpen()) return;
      this.audio.unlock();
      this.dragPointerId = e.pointerId;
      this.dragLastX = e.clientX;
    });
    this.stageEl.addEventListener('pointermove', (e) => {
      if (this.dragPointerId !== e.pointerId || !this.isPlaying) return;
      const dx = e.clientX - this.dragLastX;
      this.dragLastX = e.clientX;
      this.dragSteerVelocity = Math.max(-1, Math.min(1, this.dragSteerVelocity + dx * 0.045));
    });
    const endDrag = (e: PointerEvent) => {
      if (this.dragPointerId === e.pointerId) {
        this.dragPointerId = null;
      }
    };
    this.stageEl.addEventListener('pointerup', endDrag);
    this.stageEl.addEventListener('pointercancel', endDrag);

    // Pause Menu Settings, Keymap & Graphics Bindings
    document.getElementById('toggle-sfx')!.addEventListener('change', (e) => {
      const val = (e.target as HTMLInputElement).checked;
      this.store.update((d) => {
        d.soundEnabled = val;
      });
      this.applySavedVisualAudioSettings();
    });

    document.getElementById('range-sfx-vol')!.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value) / 100;
      this.store.update((d) => {
        d.sfxVolume = val;
      });
      this.applySavedVisualAudioSettings();
    });

    document.getElementById('range-engine-vol')!.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value) / 100;
      this.store.update((d) => {
        d.engineVolume = val;
      });
      this.applySavedVisualAudioSettings();
    });

    document.getElementById('range-steer-sens')!.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value) / 100;
      this.store.update((d) => {
        d.steerSensitivity = val;
      });
    });

    document.getElementById('select-camera-mode')!.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value as CameraMode;
      this.store.update((d) => {
        d.cameraMode = val;
      });
      this.applySavedVisualAudioSettings();
    });

    document.getElementById('select-graphics')!.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value as GraphicsPreset;
      this.store.update((d) => {
        d.graphicsPreset = val;
      });
      this.applySavedVisualAudioSettings();
    });

    document.getElementById('toggle-fps')!.addEventListener('change', (e) => {
      const val = (e.target as HTMLInputElement).checked;
      this.store.update((d) => {
        d.showFps = val;
      });
      this.applySavedVisualAudioSettings();
    });

    document.getElementById('toggle-gamepad-vib')!.addEventListener('change', (e) => {
      const val = (e.target as HTMLInputElement).checked;
      this.store.update((d) => {
        d.gamepadVibration = val;
      });
      if (val) {
        this.gamepad.rumble('horn', true);
      }
    });

    document.getElementById('btn-reset-keymap')!.addEventListener('click', () => {
      this.waitingForRebind = null;
      this.store.update((d) => {
        d.keymap = createDefaultKeymap();
      });
      this.renderKeymapList();
    });

    document.getElementById('btn-reset-save')!.addEventListener('click', () => {
      const fresh = this.store.reset();
      this.syncNameInputs();
      this.applySavedVisualAudioSettings();
      this.populateHubSelector();
      this.world.setBusSkin(fresh.selectedSkin);
      this.world.resetEffects();
      this.createSimulationFromSave(0);
      this.refreshTitleStats();
      this.refreshHud();
      this.pauseDialog.close();
    });

    // Game Over Actions
    document.getElementById('btn-retry-now')!.addEventListener('click', () => {
      this.gameoverDialog.close();
      this.startNewRun(this.activeStartM);
    });

    this.reviveBtn.addEventListener('click', () => {
      if (!this.sim.revive()) return;
      this.gameoverDialog.close();
      this.clearActiveInputs();
      this.isPlaying = true;
      this.audio.playWrenchRepair();
      this.showCallout('ধোলাইখাল মিস্ত্রি ঠিক করে দিছে! আবার চালান!');
    });

    document.getElementById('leaderboard-submit-form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.submitCurrentScore(false);
    });

    document.getElementById('btn-download-card')!.addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = `murir-tin-score-${this.sim.score}.png`;
      link.href = this.scorecardCanvas.toDataURL('image/png');
      link.click();
      document.getElementById('share-feedback')!.textContent = 'মিম কার্ড ডাউনলোড হয়েছে!';
    });

    document.getElementById('btn-copy-flex')!.addEventListener('click', async () => {
      const myName = this.store.get().playerName || 'ওস্তাদ';
      const stop = this.sim.getCurrentStopName();
      const challengeUrl = `https://murirtin-express.vercel.app/?vs=${encodeURIComponent(myName)}&target=${this.sim.score}&stop=${encodeURIComponent(stop)}`;
      const txt = `🚌 ${myName} তোমাকে চ্যালেঞ্জ করেছে! মুড়ির টিন 3D-তে স্কোর ${this.sim.score} (${stop}, ${this.sim.bridgesCrossed} সেতু পার)!\nসাহস থাকলে এই লিংকে ঢুকে রেকর্ড ভাঙো 👉 ${challengeUrl}`;
      try {
        await navigator.clipboard.writeText(txt);
        document.getElementById('share-feedback')!.textContent = '⚔️ বন্ধু চ্যালেঞ্জ লিংক কপি হয়েছে!';
      } catch {
        document.getElementById('share-feedback')!.textContent = challengeUrl;
      }
    });
  }

  private onGamepadConnectionChange(connected: boolean, label: string): void {
    this.hudGamepad.classList.toggle('hidden', !connected);
    if (connected) {
      this.hudGamepad.title = `${label} যুক্ত`;
      this.gamepadStatusPill.textContent = `🟢 ${label} যুক্ত`;
      this.gamepadStatusPill.classList.add('is-connected');
      this.showCallout(`🎮 ${label} কানেক্ট হয়েছে! টান দেন ওস্তাদ!`);
      this.gamepad.rumble('horn', this.store.get().gamepadVibration);
    } else {
      this.gamepadStatusPill.textContent = '⚪ যুক্ত নেই — যেকোনো বাটন চাপুন';
      this.gamepadStatusPill.classList.remove('is-connected');
      this.showCallout('🎮 কন্ট্রোলার ডিসকানেক্ট হয়েছে');
    }
  }

  private cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'close', 'wide'];
    const labels: Record<CameraMode, string> = {
      chase: 'ক্লাসিক চেজ',
      close: 'ক্লোজ অ্যাকশন',
      wide: 'ওয়াইড হাইওয়ে',
    };
    const cur = this.store.get().cameraMode;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.store.update((d) => {
      d.cameraMode = next;
    });
    this.applySavedVisualAudioSettings();
    this.showCallout(`📷 ক্যামেরা: ${labels[next]}`);
  }

  private handleGamepadEdgeActions(gp: GamepadFrameState): void {
    if (!gp.connected || this.isTypingInInput()) return;

    if (this.gameoverDialog.open) {
      if (gp.confirmPressed) {
        document.getElementById('btn-retry-now')?.click();
      }
      return;
    }

    if (this.pauseDialog.open) {
      if (gp.pausePressed || gp.cancelPressed) {
        this.pauseDialog.close();
      } else if (gp.mapPressed) {
        this.selectPauseTab('tab-map');
      }
      return;
    }

    if (this.dailyResultDialog.open) {
      if (gp.confirmPressed) {
        document.getElementById('btn-daily-replay')?.click();
      }
      return;
    }

    if (this.onboardingDialog.open) {
      if (gp.cancelPressed) {
        this.onboardingDialog.close();
      } else if (gp.confirmPressed) {
        document.getElementById('btn-onboarding-daily')?.click();
      }
      return;
    }

    if (this.garageDialog.open || this.leaderboardDialog.open || this.mpDialog.open) {
      if (gp.cancelPressed) {
        if (this.garageDialog.open) this.garageDialog.close();
        else if (this.leaderboardDialog.open) this.leaderboardDialog.close();
        else if (this.mpDialog.open) this.mpDialog.close();
      }
      return;
    }

    if (!this.isPlaying && !this.mpCountdownActive && !this.titleOverlay.classList.contains('hidden')) {
      if (gp.confirmPressed) {
        document.getElementById('btn-start-drive')?.click();
      } else if (gp.mapPressed) {
        this.openPauseMenu('tab-map');
      }
      return;
    }

    if (this.isPlaying && !this.sim.crashed && !this.modalPaused) {
      if (gp.hornPressed) {
        this.triggerHorn();
      }
      if (gp.cameraPressed) {
        this.cycleCameraMode();
      }
      if (gp.pausePressed || gp.mapPressed) {
        this.openPauseMenu('tab-map');
      }
    }
  }

  private triggerHorn(): void {
    this.audio.playHydraulicHorn();
    this.gamepad.rumble('horn', this.store.get().gamepadVibration);
    const events = this.sim.blastHorn();
    for (const ev of events) {
      this.showCallout(ev.callout);
      this.spawnFloatPop('+৳35 সাইড!', 'pop-green');
    }
  }

  private readInput(dt: number): InputState {
    const km = this.store.get().keymap;
    const gp = this.lastGamepadState;
    let steer = this.touchSteer;
    if (gp?.connected && Math.abs(gp.steer) > 0.01 && steer === 0) {
      steer = gp.steer;
    }
    if (Math.abs(this.dragSteerVelocity) > 0.01) {
      steer = this.dragSteerVelocity;
      this.dragSteerVelocity *= Math.pow(0.004, dt);
    }
    if (this.keys.has('ArrowLeft') || this.keys.has(km.left)) steer = -1;
    if (this.keys.has('ArrowRight') || this.keys.has(km.right)) steer = 1;

    const accelerate =
      this.keys.has('ArrowUp') || this.keys.has(km.accelerate) || Boolean(gp?.accelerate);
    const brake =
      this.touchBrake ||
      this.keys.has('ArrowDown') ||
      this.keys.has('Space') ||
      this.keys.has(km.brake) ||
      Boolean(gp?.brake);
    const nitro =
      this.touchNitro ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has(km.nitro) ||
      Boolean(gp?.nitro);
    return { steer, accelerate, brake, nitro };
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      if (this.isPaused) return;

      const gp = this.gamepad.poll();
      this.lastGamepadState = gp;
      this.handleGamepadEdgeActions(gp);

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      // FPS counter
      this.fpsFrames++;
      this.fpsAccum += dt;
      if (this.fpsAccum >= 0.4) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
        if (this.store.get().showFps) {
          this.hudFps.textContent = `${this.currentFps} FPS`;
        }
      }

      if (this.mpCountdownActive) {
        this.updateMpCountdown(now);
        this.world.sync(this.sim, dt);
        return;
      }

      if (this.mpGoBannerHideAt > 0 && now >= this.mpGoBannerHideAt) {
        this.mpGoBannerHideAt = 0;
        this.raceCountdownEl.classList.add('hidden');
      }

      if (this.isPlaying && !this.sim.crashed && !this.modalPaused && !this.anyDialogOpen()) {
        const input = this.readInput(dt);
        const rng = this.mpMode ? this.mpRaceRand : this.dailyMode ? this.dailyRand : Math.random;
        const events = this.sim.step(dt, input, rng, this.store.get().steerSensitivity);
        this.audio.updateEngineRumble(this.sim.speed, true, this.sim.nitroActive);

        for (const ev of events) {
          this.handleSimEvent(ev);
        }

        if (!this.mpMode && !this.dailyMode && this.challenge && !this.challenge.beaten && this.sim.score > this.challenge.targetScore) {
          this.challenge.beaten = true;
          this.audio.playMilestoneFanfare();
          this.triggerFlash('flash-fever');
          this.showCallout(`👑 ${this.challenge.challenger}-এর ${this.challenge.targetScore} রেকর্ড ভেঙে দিয়েছেন!`);
          this.spawnFloatPop('⚔️ RECORD BROKEN!', 'pop-gold');
        }

        let radarRacers: MiniMapRemoteRacer[] = [];
        let finishRelZ: number | null = null;

        if (this.mpMode && this.activeRoom && this.mpPlayerId) {
          const opponents = this.opponentInterp.sample(dt, now);
          this.world.syncRemoteRacers(this.sim, opponents, this.activeRoom.route.finishM);
          radarRacers = opponents.map((o) => ({
            x: o.x,
            z: this.sim.distanceM - o.distanceM,
            color: o.color,
          }));
          finishRelZ = this.sim.distanceM - this.activeRoom.route.finishM;
          this.refreshRaceHud(opponents);

          this.mpSyncAccum += dt;
          if (this.mpSyncAccum >= 0.12 && !this.mpSyncInFlight) {
            this.mpSyncAccum = 0;
            void this.pushRaceSync(false);
          }
        } else if (this.dailyMode && this.activeDaily) {
          this.world.syncRemoteRacers(this.sim, [], this.activeDaily.finishM);
          finishRelZ = this.sim.distanceM - this.activeDaily.finishM;
          this.refreshDailyHud();
        }

        this.refreshHud();
        renderMiniMap(this.minimapCanvas, this.sim, now, radarRacers, finishRelZ);
      } else {
        this.audio.updateEngineRumble(0, false, false);
        if (this.mpMode && this.activeRoom && this.mpPlayerId) {
          const opponents = this.opponentInterp.sample(dt, now);
          this.world.syncRemoteRacers(this.sim, opponents, this.activeRoom.route.finishM);
        }
      }

      this.world.sync(this.sim, dt);
    };
    requestAnimationFrame(tick);
  }

  private spawnFloatPop(text: string, variant: 'pop-gold' | 'pop-green' | 'pop-crimson' = 'pop-gold'): void {
    if (this.floatingFxEl.childElementCount > 6) {
      this.floatingFxEl.firstElementChild?.remove();
    }
    const el = document.createElement('div');
    el.className = `float-pop ${variant}`;
    el.textContent = text;
    this.floatingFxEl.appendChild(el);
    window.setTimeout(() => el.remove(), 1100);
  }

  private triggerFlash(kind: 'flash-crash' | 'flash-fever'): void {
    this.screenFlashEl.className = `screen-flash ${kind}`;
    window.clearTimeout(this.flashTimeout);
    this.flashTimeout = window.setTimeout(() => {
      this.screenFlashEl.className = 'screen-flash';
    }, 240);
  }

  private handleSimEvent(ev: ReturnType<RoadSimulation['step']>[number]): void {
    const lang = this.store.get().language;
    this.showCallout(translateSimCallout(ev.callout, lang));
    const vib = this.store.get().gamepadVibration;

    if (ev.type === 'chapani' || ev.type === 'tesla_dodge' || ev.type === 'pit_smash') {
      this.audio.playChapaniSparks(this.sim.chapaniCombo);
      this.gamepad.rumble('chapani', vib);
      this.world.triggerSparkBurst(ev.x ?? this.sim.playerX, ev.z ?? 0, '#ffbe0b');
      this.spawnFloatPop(`+৳${ev.takaDelta}`, 'pop-gold');
    } else if (ev.type === 'fever_mode' || ev.type === 'mission_complete' || ev.type === 'wanted_cleared' || ev.type === 'route_complete') {
      this.audio.playMilestoneFanfare();
      this.gamepad.rumble('bridge', vib);
      this.triggerFlash('flash-fever');
      this.spawnFloatPop(
        ev.type === 'mission_complete'
          ? lang === 'bn'
            ? '🎯 মিশন ডান!'
            : '🎯 Mission Done!'
          : lang === 'bn'
            ? '🔥 বোনাস!'
            : '🔥 Bonus!',
        'pop-gold'
      );
    } else if (ev.type === 'passenger_pickup' || ev.type === 'rival_win') {
      this.audio.playHelperDoorSlap();
      if (ev.takaDelta > 0) this.spawnFloatPop(`+৳${ev.takaDelta}`, 'pop-green');
    } else if (ev.type === 'wrench_heal') {
      this.audio.playWrenchRepair();
      this.spawnFloatPop(lang === 'bn' ? '+১ ⚙️ লাইফ!' : '+1 ⚙️ Life!', 'pop-green');
    } else if (ev.type === 'toll_paid') {
      this.audio.playTollPaid();
      this.spawnFloatPop(lang === 'bn' ? '🌉 টোল ক্লিয়ার!' : '🌉 Toll Clear!', 'pop-green');
    } else if (ev.type === 'toll_smash') {
      this.audio.playBarrierSmash();
      this.audio.playPoliceSiren();
      this.gamepad.rumble('crash', vib);
      this.world.triggerSparkBurst(this.sim.playerX, 0, '#00f5d4');
      this.world.triggerMinorShake();
      this.spawnFloatPop(lang === 'bn' ? '🔥 ব্যারিকেড উড়াল!' : '🔥 Barrier Smashed!', 'pop-gold');
    } else if (ev.type === 'wanted_up') {
      this.audio.playPoliceSiren();
    } else if (ev.type === 'train_passing') {
      this.audio.playTrainHorn();
    } else if (ev.type === 'hub_unlocked' && ev.hubId) {
      this.store.update((d) => {
        if (!d.unlockedHubs.includes(ev.hubId!)) {
          d.unlockedHubs.push(ev.hubId!);
        }
      });
      this.populateHubSelector();
      this.audio.playMilestoneFanfare();
    } else if (ev.type === 'bridge_complete') {
      this.audio.playMilestoneFanfare();
      this.gamepad.rumble('bridge', vib);
      this.triggerFlash('flash-fever');
      this.spawnFloatPop(lang === 'bn' ? '🌉 সেতু পার +৳300!' : '🌉 Bridge +৳300!', 'pop-green');
    } else if (ev.type === 'toll_fine' || ev.type === 'crash') {
      this.audio.playCrash();
      this.gamepad.rumble('crash', vib);
      this.triggerFlash('flash-crash');
      this.world.triggerMinorShake();
      this.world.triggerSparkBurst(this.sim.playerX, 0, '#ef476f');
      this.spawnFloatPop(lang === 'bn' ? '💥 -১ লাইফ' : '💥 -1 Life', 'pop-crimson');
    } else if (ev.type === 'race_finish') {
      this.audio.playMilestoneFanfare();
      this.gamepad.rumble('bridge', vib);
      this.triggerFlash('flash-fever');
      this.spawnFloatPop('🏁 FINISH!', 'pop-gold');
      void this.onLocalRaceFinished();
    } else if (ev.type === 'daily_cleared') {
      this.audio.playMilestoneFanfare();
      this.gamepad.rumble('bridge', vib);
      this.triggerFlash('flash-fever');
      this.spawnFloatPop('🏆 DAILY CLEARED!', 'pop-gold');
      this.onDailyChallengeEnded(true);
    } else if (ev.type === 'daily_failed') {
      this.audio.playCrash();
      this.gamepad.rumble('crash', vib);
      this.triggerFlash('flash-crash');
      this.world.triggerCrashBurst();
      this.spawnFloatPop('❌ DAILY FAILED!', 'pop-crimson');
      this.onDailyChallengeEnded(false);
    } else if (ev.type === 'gameover') {
      this.audio.playCrash();
      this.gamepad.rumble('crash', vib);
      this.triggerFlash('flash-crash');
      this.world.triggerCrashBurst();
      this.onGameOver();
    }
  }

  private onGameOver(): void {
    this.isPlaying = false;
    this.clearActiveInputs();

    const newTakaDelta = Math.max(0, this.sim.takaEarned - this.bankedTakaInRun);
    this.bankedTakaInRun += newTakaDelta;

    this.store.update((d) => {
      d.taka += newTakaDelta;
      d.bestScore = Math.max(d.bestScore, this.sim.score);
      d.bestDistanceM = Math.max(d.bestDistanceM, Math.floor(this.sim.distanceM));
    });
    this.refreshTitleStats();
    this.refreshHud();

    const lang = this.store.get().language;
    const savedName = this.store.get().playerName;
    this.gameoverNameInput.value = savedName;
    this.reviveBtn.disabled = this.sim.revivesUsed >= 1;
    this.reviveBtn.textContent =
      this.sim.revivesUsed >= 1
        ? lang === 'bn'
          ? '🔧 ফ্রি রিভাইভ ব্যবহার হয়েছে'
          : '🔧 Free Revive Used'
        : lang === 'bn'
          ? '🔧 ধোলাইখাল ফ্রি রিভাইভ (Keep Score!)'
          : '🔧 Dholaikhal Free Revive (Keep Score!)';

    renderMemeScorecard(this.scorecardCanvas, {
      playerName: savedName,
      score: this.sim.score,
      distanceM: this.sim.distanceM,
      takaEarned: this.sim.takaEarned,
      plasticScrapes: this.sim.plasticScrapes,
      teslaDodges: this.sim.teslaDodges,
      passengers: this.sim.passengers,
      stopName: getSegmentName(this.sim.currentSegment, lang),
      padmaCrossings: this.sim.bridgesCrossed,
      totalTollPaid: this.sim.totalTollPaid,
      lang,
    });
    document.getElementById('share-feedback')!.textContent = '';

    if (savedName && !this.scoreSubmittedForRun) {
      this.submitStatusEl.textContent =
        lang === 'bn' ? 'লাইভ পয়েন্ট টেবিলে স্কোর সেভ হচ্ছে...' : 'Saving score to live leaderboard...';
      void this.submitCurrentScore(true);
    } else {
      this.submitStatusEl.textContent =
        lang === 'bn'
          ? 'নাম লিখে 💾 সেভ চাপলেই বিশ্ব লাইভ টেবিলে উঠবে!'
          : 'Enter your name and click 💾 Save to post to the global leaderboard!';
      this.submitBtn.disabled = false;
    }

    window.setTimeout(() => {
      if (!this.gameoverDialog.open) {
        this.gameoverDialog.showModal();
      }
    }, 480);
  }

  private async submitCurrentScore(isAuto: boolean): Promise<void> {
    if (this.isSubmittingScore) return;
    const rawName = this.gameoverNameInput.value;
    const name = this.savePlayerName(rawName);
    if (!name) {
      if (!isAuto) {
        this.submitStatusEl.textContent = 'দয়া করে আপনার নাম লিখুন!';
        this.gameoverNameInput.focus();
      }
      return;
    }

    this.isSubmittingScore = true;
    this.submitBtn.disabled = true;
    this.submitStatusEl.textContent = 'সেভ হচ্ছে...';

    const lang = this.store.get().language;
    renderMemeScorecard(this.scorecardCanvas, {
      playerName: name,
      score: this.sim.score,
      distanceM: this.sim.distanceM,
      takaEarned: this.sim.takaEarned,
      plasticScrapes: this.sim.plasticScrapes,
      teslaDodges: this.sim.teslaDodges,
      passengers: this.sim.passengers,
      stopName: getSegmentName(this.sim.currentSegment, lang),
      padmaCrossings: this.sim.bridgesCrossed,
      totalTollPaid: this.sim.totalTollPaid,
      lang,
    });

    try {
      const res = await submitLeaderboardScore({
        name,
        score: this.sim.score,
        distanceM: Math.floor(this.sim.distanceM),
        stopName: this.sim.getCurrentStopName(),
        padmaCrossings: this.sim.bridgesCrossed,
      });
      this.scoreSubmittedForRun = true;
      const rankLabel = res.rank ? `#${res.rank}` : 'টপ ৫০';
      this.submitStatusEl.textContent = res.isNewBest
        ? `✅ লাইভ টেবিলে সেভ হয়েছে! আপনার র‍্যাংক: ${rankLabel} 🎉`
        : `✅ র‍্যাংক ${rankLabel} (আপনার আগের বেস্ট স্কোর আরও বেশি!)`;

      if (res.entries.length > 0) {
        this.world.updateChampionBillboard(res.entries[0].name, res.entries[0].score);
      }
    } catch (err) {
      this.submitStatusEl.textContent =
        err instanceof Error ? `⚠️ সেভ ব্যর্থ: ${err.message}` : '⚠️ নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন';
    } finally {
      this.isSubmittingScore = false;
      this.submitBtn.disabled = false;
    }
  }

  private async loadAndRenderLeaderboard(): Promise<void> {
    const metaEl = document.getElementById('lb-meta')!;
    const tbody = document.getElementById('lb-tbody')!;
    const jsonLink = document.getElementById('lb-json-link') as HTMLAnchorElement;
    metaEl.textContent = 'লাইভ ডাটা আনা হচ্ছে...';
    tbody.innerHTML = '';

    try {
      const data = await fetchLeaderboard();
      const myName = this.store.get().playerName.trim().toLowerCase();
      metaEl.textContent = `মোট ${data.entries.length} জন ওস্তাদ • আপডেট: ${new Date(data.updatedAt).toLocaleTimeString('bn-BD')}`;
      if (data.jsonUrl) {
        jsonLink.href = data.jsonUrl;
        jsonLink.classList.remove('hidden');
      } else {
        jsonLink.classList.add('hidden');
      }

      if (data.entries.length > 0) {
        this.world.updateChampionBillboard(data.entries[0].name, data.entries[0].score);
      }

      if (data.entries.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.textContent = 'এখনো কেউ স্কোর সেভ করেনি — আপনিই প্রথম ওস্তাদ হোন!';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
      }

      data.entries.forEach((entry: LeaderboardEntry, idx: number) => {
        const tr = document.createElement('tr');
        if (myName && entry.name.toLowerCase() === myName) {
          tr.classList.add('is-self');
        }

        const rankTd = document.createElement('td');
        rankTd.textContent = idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`;

        const nameTh = document.createElement('th');
        nameTh.scope = 'row';
        nameTh.textContent = entry.name;

        const scoreTd = document.createElement('td');
        scoreTd.className = 'lb-score-cell';
        scoreTd.textContent = `${entry.score.toLocaleString()} pts`;

        const stopTd = document.createElement('td');
        stopTd.textContent = `${entry.stopName} (${toHighwayKm(entry.distanceM)} km)`;

        const bridgeTd = document.createElement('td');
        bridgeTd.textContent = entry.padmaCrossings > 0 ? `🌉 ${entry.padmaCrossings} টি` : '—';

        tr.append(rankTd, nameTh, scoreTd, stopTd, bridgeTd);
        tbody.appendChild(tr);
      });
    } catch {
      metaEl.textContent = 'লাইভ পয়েন্ট টেবিল লোড করা যায়নি।';
    }
  }

  private showCallout(text: string): void {
    this.helperCalloutText.textContent = text;
    this.helperCallout.classList.remove('hidden');
    window.clearTimeout(this.calloutTimeout);
    this.calloutTimeout = window.setTimeout(() => {
      this.helperCallout.classList.add('hidden');
    }, 2400);
  }

  private getOrCreateShowroom(): GarageShowroom3D | null {
    if (this.showroom) return this.showroom;
    try {
      this.showroom = new GarageShowroom3D(document.getElementById('showroom-stage')!);
    } catch (err) {
      console.error('Garage 3D showroom init failed:', err);
      this.showroom = null;
    }
    return this.showroom;
  }

  private selectGarageTab(tabId: 'gtab-showroom' | 'gtab-upgrades'): void {
    const tabs = Array.from(this.garageDialog.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const panels = Array.from(this.garageDialog.querySelectorAll<HTMLElement>('[role="tabpanel"]'));
    for (const tab of tabs) {
      tab.setAttribute('aria-selected', String(tab.id === tabId));
    }
    for (const panel of panels) {
      panel.hidden = panel.getAttribute('aria-labelledby') !== tabId;
    }
    if (tabId === 'gtab-showroom') {
      this.showroom?.resize();
    }
  }

  private bindGarageControls(): void {
    document.getElementById('gtab-showroom')!.addEventListener('click', () => {
      this.selectGarageTab('gtab-showroom');
    });
    document.getElementById('gtab-upgrades')!.addEventListener('click', () => {
      this.selectGarageTab('gtab-upgrades');
    });

    document.getElementById('btn-bus-prev')!.addEventListener('click', () => {
      this.showroomIndex = (this.showroomIndex - 1 + BUS_SKINS.length) % BUS_SKINS.length;
      this.renderShowroomBus();
    });
    document.getElementById('btn-bus-next')!.addEventListener('click', () => {
      this.showroomIndex = (this.showroomIndex + 1) % BUS_SKINS.length;
      this.renderShowroomBus();
    });

    document.getElementById('btn-bus-action')!.addEventListener('click', () => {
      const skin = BUS_SKINS[this.showroomIndex];
      const save = this.store.get();
      const owned = save.unlockedSkins.includes(skin.id);
      if (save.selectedSkin === skin.id) return;

      if (owned) {
        this.audio.playHelperDoorSlap();
        this.store.update((d) => {
          d.selectedSkin = skin.id;
        });
      } else {
        if (save.taka < skin.cost) return;
        this.audio.playHydraulicHorn();
        this.store.update((d) => {
          d.taka -= skin.cost;
          d.unlockedSkins.push(skin.id);
          d.selectedSkin = skin.id;
        });
      }
      this.world.setBusSkin(skin.id);
      this.refreshTitleStats();
      this.refreshHud();
      this.renderGarage();
    });
  }

  private renderShowroomBus(): void {
    const lang = this.store.get().language;
    const save = this.store.get();
    const skin = BUS_SKINS[this.showroomIndex] ?? BUS_SKINS[0];
    const busText = getBusText(skin, lang);
    const owned = save.unlockedSkins.includes(skin.id);
    const selected = save.selectedSkin === skin.id;

    document.getElementById('showroom-bus-name')!.textContent = busText.name;
    document.getElementById('showroom-bus-route')!.textContent = busText.routeBadge;
    document.getElementById('showroom-bus-tagline')!.textContent = busText.tagline;

    const statEntries: [string, number][] =
      lang === 'bn'
        ? [
            ['⚡ টপ স্পিড', skin.stats.speed],
            ['🛡️ বাম্পার হেলথ', skin.stats.armor],
            ['🔥 নাইট্রো পাওয়ার', skin.stats.nitro],
            ['👥 যাত্রী ক্ষমতা', skin.stats.capacity],
          ]
        : [
            ['⚡ Top Speed', skin.stats.speed],
            ['🛡️ Bumper Health', skin.stats.armor],
            ['🔥 Nitro Power', skin.stats.nitro],
            ['👥 Capacity', skin.stats.capacity],
          ];
    const statsMount = document.getElementById('showroom-stats')!;
    statsMount.innerHTML = statEntries
      .map(
        ([label, val]) => `
        <div class="stat-bar-row">
          <span>${label} (${val}%)</span>
          <div class="stat-bar-track"><span class="stat-bar-fill" style="width:${val}%"></span></div>
        </div>
      `
      )
      .join('');

    const actionBtn = document.getElementById('btn-bus-action') as HTMLButtonElement;
    if (selected) {
      actionBtn.className = 'btn-secondary';
      actionBtn.textContent = lang === 'bn' ? 'সিলেক্টেড ✓' : 'Selected ✓';
      actionBtn.disabled = true;
    } else if (owned) {
      actionBtn.className = 'btn-outline';
      actionBtn.textContent = lang === 'bn' ? 'সিলেক্ট করুন' : 'Select';
      actionBtn.disabled = false;
    } else {
      actionBtn.className = 'btn-primary';
      actionBtn.textContent = lang === 'bn' ? `কিনুন ৳ ${skin.cost}` : `Buy ৳ ${skin.cost}`;
      actionBtn.disabled = save.taka < skin.cost;
    }

    const dotsMount = document.getElementById('showroom-dots')!;
    dotsMount.innerHTML = '';
    BUS_SKINS.forEach((b, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `showroom-dot ${idx === this.showroomIndex ? 'active' : ''}`;
      dot.setAttribute('aria-label', b.name);
      dot.addEventListener('click', () => {
        this.showroomIndex = idx;
        this.renderShowroomBus();
      });
      dotsMount.appendChild(dot);
    });

    this.getOrCreateShowroom()?.showBus(this.world.buildBusPreviewClone(skin.id));
  }

  private renderGarage(): void {
    const lang = this.store.get().language;
    const save = this.store.get();
    document.getElementById('garage-taka')!.textContent = `৳ ${save.taka}`;
    this.renderShowroomBus();

    const upGrid = document.getElementById('upgrade-list')!;
    upGrid.innerHTML = '';
    for (const up of UPGRADES) {
      const lv =
        up.id === 'engine' ? save.engineLevel : up.id === 'armor' ? save.armorLevel : save.nitroLevel;
      const maxed = lv >= up.maxLevel;
      const cost = getUpgradeCost(up, lv);
      const upText = getUpgradeText(up, lang);

      const card = document.createElement('div');
      card.className = 'garage-card';
      card.innerHTML = `
        <strong>${up.emoji} ${upText.name} (Lv ${lv}/${up.maxLevel})</strong>
        <p>${upText.description}</p>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = maxed ? 'btn-outline' : 'btn-primary';
      btn.textContent = maxed
        ? lang === 'bn'
          ? 'ম্যাক্সড ✓'
          : 'Maxed ✓'
        : lang === 'bn'
          ? `আপগ্রেড ৳ ${cost}`
          : `Upgrade ৳ ${cost}`;
      btn.disabled = maxed || save.taka < cost;
      btn.addEventListener('click', () => {
        if (maxed || this.store.get().taka < cost) return;
        this.audio.playHelperDoorSlap();
        this.store.update((d) => {
          d.taka -= cost;
          if (up.id === 'engine') d.engineLevel++;
          else if (up.id === 'armor') d.armorLevel++;
          else d.nitroLevel++;
        });
        this.refreshTitleStats();
        this.refreshHud();
        this.renderGarage();
      });
      card.appendChild(btn);
      upGrid.appendChild(card);
    }
  }

  private refreshTitleStats(): void {
    const s = this.store.get();
    document.getElementById('title-best-score')!.textContent = String(s.bestScore);
    document.getElementById('title-total-taka')!.textContent = `৳ ${s.taka}`;
  }

  private refreshHud(): void {
    const unbanked = Math.max(0, this.sim.takaEarned - this.bankedTakaInRun);
    const totalTaka = this.store.get().taka + (this.isPlaying ? unbanked : 0);
    this.hudTaka.textContent = String(totalTaka);
    this.hudScore.textContent = String(this.sim.score);
    this.hudPax.textContent = String(this.sim.passengers);

    const hp = Math.max(0, this.sim.health);
    if (hp !== this.lastRenderedHealth) {
      this.lastRenderedHealth = hp;
      this.hudHealth.innerHTML = hp > 0 ? GEAR_LIFE_SVG.repeat(hp) : '💥';
    }

    const lang = this.store.get().language;
    this.hudStopLabel.textContent = `📍 ${getSegmentName(this.sim.currentSegment, lang)} ➔ ${getSegmentName(this.sim.nextSegment, lang)}`;
    this.hudKm.textContent = `${toHighwayKm(this.sim.distanceM)} / 840 km`;
    this.hudSpeed.textContent = `${this.sim.speedKmh} km/h`;

    if (this.sim.chapaniCombo >= 2) {
      this.hudCombo.textContent = this.sim.feverActive
        ? `🔥 FEVER x${this.sim.chapaniCombo}`
        : `⚡ x${this.sim.chapaniCombo}`;
      this.hudCombo.classList.remove('hidden');
    } else {
      this.hudCombo.classList.add('hidden');
    }

    if (this.sim.wantedLevel > 0) {
      this.hudWanted.textContent = '⭐'.repeat(this.sim.wantedLevel);
      this.hudWanted.classList.remove('hidden');
    } else {
      this.hudWanted.classList.add('hidden');
    }

    const nitroPct = `${Math.round(this.sim.nitroCharge)}%`;
    this.hudNitroFill.style.width = nitroPct;
    this.mmNitroFill.style.width = nitroPct;
    this.mmHealthFill.style.width = `${Math.round((hp / Math.max(1, this.sim.maxHealth)) * 100)}%`;

    if (this.isPlaying && !this.mpMode && !this.dailyMode) {
      const m = this.sim.activeMission;
      this.hudMission.textContent = `🎯 ${getMissionTitleLocalized(m, lang)} (${m.progress}/${m.target})`;
      this.hudMission.classList.remove('hidden');

      if (this.challenge) {
        this.hudChallenge.textContent = this.challenge.beaten
          ? `👑 ${this.challenge.challenger}-কে হারিয়েছেন!`
          : `⚔️ vs ${this.challenge.challenger}: ${this.sim.score}/${this.challenge.targetScore}`;
        this.hudChallenge.classList.remove('hidden');
      }
    } else {
      this.hudMission.classList.add('hidden');
      this.hudChallenge.classList.add('hidden');
    }
  }

  private populateMultiplayerSelectors(): void {
    const lang = this.store.get().language;
    const setupSel = document.getElementById('mp-route-select') as HTMLSelectElement;
    const lobbySel = document.getElementById('mp-lobby-route-select') as HTMLSelectElement;
    const startSel = document.getElementById('mp-custom-start') as HTMLSelectElement;
    const endSel = document.getElementById('mp-custom-end') as HTMLSelectElement;

    const prevSetup = setupSel.value;
    const prevLobby = lobbySel.value;
    const prevStart = startSel.value || 'bogura';
    const prevEnd = endSel.value || 'sirajganj';

    setupSel.innerHTML = '';
    lobbySel.innerHTML = '';
    for (const preset of SPRINT_ROUTE_PRESETS) {
      const lbl = getSprintRouteText(preset, lang).label;
      setupSel.add(new Option(lbl, preset.id));
      lobbySel.add(new Option(lbl, preset.id));
    }
    setupSel.add(
      new Option(lang === 'bn' ? '🛠️ কাস্টম রুট তৈরি করুন' : '🛠️ Create Custom Route', 'custom')
    );

    startSel.innerHTML = '';
    endSel.innerHTML = '';
    for (const seg of BD_ROUTE_SEGMENTS) {
      const cleanName = getSegmentName(seg, lang).replace(' 🌉', '').replace(' 🏖️', '');
      startSel.add(new Option(cleanName, seg.id));
      endSel.add(new Option(cleanName, seg.id));
    }
    if (prevSetup) setupSel.value = prevSetup;
    if (prevLobby) lobbySel.value = prevLobby;
    startSel.value = prevStart;
    endSel.value = prevEnd;
  }

  private readSelectedCreateRoute(): SprintRouteConfig {
    const setupSel = document.getElementById('mp-route-select') as HTMLSelectElement;
    if (setupSel.value === 'custom') {
      const sId = (document.getElementById('mp-custom-start') as HTMLSelectElement).value;
      const eId = (document.getElementById('mp-custom-end') as HTMLSelectElement).value;
      const custom = buildCustomSprintRoute(sId, eId);
      if (custom) return custom;
    }
    return SPRINT_ROUTE_PRESETS.find((r) => r.id === setupSel.value) ?? SPRINT_ROUTE_PRESETS[0];
  }

  private selectMpTab(tabId: 'mptab-create' | 'mptab-join'): void {
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('#mp-setup-view [role="tab"]'));
    const panels = Array.from(document.querySelectorAll<HTMLElement>('#mp-setup-view [role="tabpanel"]'));
    for (const tab of tabs) {
      tab.setAttribute('aria-selected', String(tab.id === tabId));
    }
    for (const panel of panels) {
      panel.hidden = panel.getAttribute('aria-labelledby') !== tabId;
    }
  }

  private openMultiplayerDialog(tabId: 'mptab-create' | 'mptab-join' = 'mptab-create', prefillCode = ''): void {
    this.modalPaused = true;
    this.clearActiveInputs();
    this.syncNameInputs();
    document.getElementById('mp-setup-error')!.textContent = '';

    const setupView = document.getElementById('mp-setup-view')!;
    const lobbyView = document.getElementById('mp-lobby-view')!;

    if (this.activeRoom && this.mpPlayerId && this.activeRoom.status === 'lobby') {
      setupView.classList.add('hidden');
      lobbyView.classList.remove('hidden');
      this.renderLobbyRoom();
      this.startMpLobbyPolling();
    } else {
      setupView.classList.remove('hidden');
      lobbyView.classList.add('hidden');
      this.selectMpTab(tabId);
      if (prefillCode) {
        (document.getElementById('mp-join-code') as HTMLInputElement).value = prefillCode;
      }
    }

    if (!this.mpDialog.open) {
      this.mpDialog.showModal();
    }
  }

  private bindMultiplayerControls(): void {
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('#mp-setup-view [role="tab"]'));
    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        this.selectMpTab(tab.id as 'mptab-create' | 'mptab-join');
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const next = tabs[0] === tab ? tabs[1] : tabs[0];
          next.focus();
          this.selectMpTab(next.id as 'mptab-create' | 'mptab-join');
        }
      });
    }

    const setupRouteSel = document.getElementById('mp-route-select') as HTMLSelectElement;
    const customRow = document.getElementById('mp-custom-route-row')!;
    setupRouteSel.addEventListener('change', () => {
      customRow.classList.toggle('hidden', setupRouteSel.value !== 'custom');
    });

    const createNameEl = document.getElementById('mp-name-create') as HTMLInputElement;
    const joinNameEl = document.getElementById('mp-name-join') as HTMLInputElement;
    const joinCodeEl = document.getElementById('mp-join-code') as HTMLInputElement;
    const errEl = document.getElementById('mp-setup-error')!;

    document.getElementById('btn-mp-create')!.addEventListener('click', async () => {
      const name = this.savePlayerName(createNameEl.value || this.titleNameInput.value || 'হোস্ট ওস্তাদ');
      const route = this.readSelectedCreateRoute();
      if (setupRouteSel.value === 'custom') {
        const sId = (document.getElementById('mp-custom-start') as HTMLSelectElement).value;
        const eId = (document.getElementById('mp-custom-end') as HTMLSelectElement).value;
        if (!buildCustomSprintRoute(sId, eId)) {
          errEl.textContent = 'শুরুর স্টপেজ অবশ্যই শেষের স্টপেজের আগে হতে হবে!';
          return;
        }
      }
      errEl.textContent = 'রুম তৈরি হচ্ছে...';
      try {
        const res = await createRaceRoom(name || 'হোস্ট ওস্তাদ', this.store.get().selectedSkin, route);
        this.activeRoom = res.room;
        this.mpPlayerId = res.playerId ?? res.room.hostId;
        this.updateServerClockOffset(res.serverTime, res.rttMs);
        errEl.textContent = '';
        this.enterLobbyView();
      } catch (err) {
        errEl.textContent = err instanceof Error ? err.message : 'রুম তৈরি করা যায়নি।';
      }
    });

    document.getElementById('btn-mp-join')!.addEventListener('click', async () => {
      const code = joinCodeEl.value.trim().toUpperCase();
      if (code.length < 4) {
        errEl.textContent = 'বন্ধুর রুম কোড লিখুন!';
        joinCodeEl.focus();
        return;
      }
      const name = this.savePlayerName(joinNameEl.value || this.titleNameInput.value || 'বন্ধু ওস্তাদ');
      errEl.textContent = 'রুমে ঢোকা হচ্ছে...';
      try {
        const res = await joinRaceRoom(code, name || 'বন্ধু ওস্তাদ', this.store.get().selectedSkin);
        this.activeRoom = res.room;
        this.mpPlayerId = res.playerId ?? null;
        this.updateServerClockOffset(res.serverTime, res.rttMs);
        errEl.textContent = '';
        this.enterLobbyView();
      } catch (err) {
        errEl.textContent = err instanceof Error ? err.message : 'রুমে ঢোকা যায়নি।';
      }
    });

    document.getElementById('btn-mp-ready')!.addEventListener('click', async () => {
      if (!this.activeRoom || !this.mpPlayerId) return;
      const me = this.activeRoom.players.find((p) => p.id === this.mpPlayerId);
      const nextReady = !(me?.ready ?? false);
      try {
        const res = await setRaceReady(
          this.activeRoom.code,
          this.mpPlayerId,
          nextReady,
          this.store.get().selectedSkin
        );
        this.activeRoom = res.room;
        this.renderLobbyRoom();
      } catch (err) {
        document.getElementById('mp-lobby-status')!.textContent =
          err instanceof Error ? err.message : 'আপডেট করা যায়নি';
      }
    });

    document.getElementById('mp-lobby-route-select')!.addEventListener('change', async (e) => {
      if (!this.activeRoom || !this.mpPlayerId) return;
      const routeId = (e.target as HTMLSelectElement).value;
      const route = SPRINT_ROUTE_PRESETS.find((r) => r.id === routeId);
      if (!route) return;
      try {
        const res = await setRaceRoute(this.activeRoom.code, this.mpPlayerId, route);
        this.activeRoom = res.room;
        this.renderLobbyRoom();
      } catch (err) {
        document.getElementById('mp-lobby-status')!.textContent =
          err instanceof Error ? err.message : 'রুট পাল্টানো যায়নি';
      }
    });

    document.getElementById('btn-mp-start')!.addEventListener('click', async () => {
      if (!this.activeRoom || !this.mpPlayerId) return;
      document.getElementById('mp-lobby-status')!.textContent = 'রেস শুরু হচ্ছে...';
      try {
        const res = await startRaceRoom(this.activeRoom.code, this.mpPlayerId);
        this.activeRoom = res.room;
        this.updateServerClockOffset(res.serverTime, res.rttMs);
        this.beginRaceCountdown(res.room, res.serverTime);
      } catch (err) {
        document.getElementById('mp-lobby-status')!.textContent =
          err instanceof Error ? err.message : 'রেস শুরু করা যায়নি';
      }
    });

    document.getElementById('btn-mp-garage')!.addEventListener('click', () => {
      this.reopenMpAfterGarage = true;
      this.mpDialog.close();
      document.getElementById('btn-garage')?.click();
    });

    document.getElementById('btn-mp-leave')!.addEventListener('click', () => {
      void this.exitMultiplayerCleanly();
    });

    document.getElementById('btn-race-rematch')!.addEventListener('click', async () => {
      if (!this.activeRoom || !this.mpPlayerId) return;
      const statusEl = document.getElementById('race-result-status')!;
      if (this.activeRoom.hostId !== this.mpPlayerId) {
        statusEl.textContent = 'হোস্ট রি-ম্যাচ শুরু করার জন্য অপেক্ষা করুন...';
        return;
      }
      try {
        const res = await rematchRaceRoom(this.activeRoom.code, this.mpPlayerId);
        this.activeRoom = res.room;
        this.raceResultDialog.close();
        this.world.clearRemoteRacers();
        this.raceHudStrip.classList.add('hidden');
        this.mpMode = false;
        this.isPlaying = false;
        this.openMultiplayerDialog('mptab-create');
      } catch (err) {
        statusEl.textContent = err instanceof Error ? err.message : 'রি-ম্যাচ শুরু করা যায়নি';
      }
    });

    document.getElementById('btn-race-download')!.addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = `murir-tin-race-${this.activeRoom?.code ?? 'podium'}.png`;
      link.href = this.racePodiumCanvas.toDataURL('image/png');
      link.click();
      document.getElementById('race-result-status')!.textContent = 'পোডিয়াম কার্ড ডাউনলোড হয়েছে!';
    });

    document.getElementById('btn-race-copy-result')!.addEventListener('click', async () => {
      if (!this.activeRoom) return;
      const standings = sortRaceStandings(this.activeRoom.players);
      const lines = standings.map(
        (p, i) => `${i + 1}. ${p.name} — ${p.finishMs !== null ? formatRaceTime(p.finishMs) : 'চলছে'}`
      );
      const text = `🏁 মুড়ির টিন 3D রেস (${this.activeRoom.route.label}):\n${lines.join('\n')}\nখেলতে আসো 👉 https://murirtin-express.vercel.app/`;
      try {
        await navigator.clipboard.writeText(text);
        document.getElementById('race-result-status')!.textContent = 'রেজাল্ট কপি হয়েছে! গ্রুপে পেস্ট করুন!';
      } catch {
        document.getElementById('race-result-status')!.textContent = text;
      }
    });

    document.getElementById('btn-race-home')!.addEventListener('click', () => {
      void this.exitMultiplayerCleanly();
    });
  }

  private enterLobbyView(): void {
    document.getElementById('mp-setup-view')!.classList.add('hidden');
    document.getElementById('mp-lobby-view')!.classList.remove('hidden');
    this.renderLobbyRoom();
    this.startMpLobbyPolling();
  }

  private renderLobbyRoom(): void {
    const room = this.activeRoom;
    if (!room) return;
    const isHost = room.hostId === this.mpPlayerId;

    document.getElementById('mp-room-code-display')!.textContent = room.code;
    document.getElementById('mp-lobby-route-label')!.textContent = room.route.label;
    document.getElementById('mp-lobby-route-sub')!.textContent = room.route.subtitle;
    (document.getElementById('mp-invite-url') as HTMLInputElement).value = buildRoomInviteUrl(room.code);

    const hostRouteWrap = document.getElementById('mp-host-route-wrap')!;
    hostRouteWrap.classList.toggle('hidden', !isHost);
    const lobbyRouteSel = document.getElementById('mp-lobby-route-select') as HTMLSelectElement;
    if (SPRINT_ROUTE_PRESETS.some((r) => r.id === room.route.id)) {
      lobbyRouteSel.value = room.route.id;
    }

    const listEl = document.getElementById('mp-player-list')!;
    listEl.innerHTML = '';
    for (const p of room.players) {
      const row = document.createElement('div');
      row.className = `mp-player-row ${p.id === this.mpPlayerId ? 'is-self' : ''}`;

      const left = document.createElement('div');
      left.className = 'mp-player-left';
      const dot = document.createElement('span');
      dot.className = 'mp-color-dot';
      dot.style.background = p.color;

      const textWrap = document.createElement('div');
      const nameEl = document.createElement('strong');
      nameEl.textContent = `${p.name}${p.id === room.hostId ? ' 👑' : ''}${p.id === this.mpPlayerId ? ' (আপনি)' : ''}`;
      const busDef = BUS_SKINS.find((b) => b.id === p.busId) ?? BUS_SKINS[0];
      const busEl = document.createElement('span');
      busEl.className = 'mp-player-bus';
      busEl.textContent = busDef.name;
      textWrap.append(nameEl, busEl);
      left.append(dot, textWrap);

      const badge = document.createElement('span');
      badge.className = `mp-ready-badge ${p.ready ? 'is-ready' : ''}`;
      badge.textContent = p.ready ? '✅ রেডি' : '⏳ অপেক্ষা...';

      row.append(left, badge);
      listEl.appendChild(row);
    }

    const me = room.players.find((p) => p.id === this.mpPlayerId);
    const readyBtn = document.getElementById('btn-mp-ready') as HTMLButtonElement;
    readyBtn.textContent = me?.ready ? '⏳ আন-রেডি' : '✅ আমি রেডি!';

    const startBtn = document.getElementById('btn-mp-start') as HTMLButtonElement;
    startBtn.classList.toggle('hidden', !isHost);
    const allReady = room.players.length >= 2 && room.players.every((p) => p.ready);
    startBtn.disabled = room.players.length < 1;

    document.getElementById('mp-lobby-status')!.textContent =
      room.players.length < 2
        ? 'লিংক কপি করে বন্ধুদের পাঠান (একাই টেস্ট করতে চাইলে হোস্ট এখনই শুরু করতে পারেন!)'
        : allReady
          ? 'সবাই রেডি! হোস্ট এখন রেস শুরু করতে পারেন!'
          : 'সবাই ✅ রেডি হলে হোস্ট রেস শুরু করবে...';
  }

  private startMpLobbyPolling(): void {
    this.stopMpPolling();
    const poll = async () => {
      if (!this.activeRoom || !this.mpPlayerId) return;
      try {
        const res = await fetchRaceRoom(this.activeRoom.code);
        this.activeRoom = res.room;
        this.updateServerClockOffset(res.serverTime, res.rttMs);

        if (res.room.status === 'countdown' || res.room.status === 'racing') {
          this.stopMpPolling();
          this.beginRaceCountdown(res.room, res.serverTime);
          return;
        }
        if (this.mpDialog.open) {
          this.renderLobbyRoom();
        }
      } catch {
        // Ignore transient network errors while polling
      }
      this.mpPollTimer = window.setTimeout(() => void poll(), 600);
    };
    this.mpPollTimer = window.setTimeout(() => void poll(), 600);
  }

  private stopMpPolling(): void {
    if (this.mpPollTimer) {
      window.clearTimeout(this.mpPollTimer);
      this.mpPollTimer = 0;
    }
  }

  private updateServerClockOffset(serverTime: number, rttMs?: number): void {
    if (typeof rttMs === 'number' && Number.isFinite(rttMs)) {
      this.mpLastRttMs = Math.max(1, Math.round(rttMs));
    }
    this.mpServerOffsetMs = serverTime + this.mpLastRttMs / 2 - performance.now();

    const pingEl = document.getElementById('race-ping-badge');
    if (pingEl) {
      pingEl.textContent = `📶 ${this.mpLastRttMs}ms`;
      pingEl.classList.toggle('is-warn', this.mpLastRttMs >= 140 && this.mpLastRttMs < 280);
      pingEl.classList.toggle('is-bad', this.mpLastRttMs >= 280);
    }
  }

  private clearRaceProgressDots(): void {
    this.raceProgressDots.clear();
    this.raceProgressBar.innerHTML = '';
  }

  private beginRaceCountdown(room: RaceRoomState, serverTime: number): void {
    this.stopMpPolling();
    this.dailyMode = false;
    this.activeDaily = null;
    this.dailyHudStrip.classList.add('hidden');
    this.updateServerClockOffset(serverTime, this.mpLastRttMs);
    this.activeRoom = room;
    this.mpMode = true;
    this.mpRewardBanked = false;
    this.mpCountdownActive = true;
    this.mpCountdownLastTick = '';
    this.mpGoBannerHideAt = 0;
    this.mpSyncSeq = 0;
    this.mpLastAppliedSeq = 0;
    this.isPlaying = false;
    this.clearRaceProgressDots();
    this.mpRaceRand = createSeededRandom(room.seed);
    this.opponentInterp.clear();
    this.opponentInterp.updateFromRoom(room, this.mpPlayerId!, performance.now(), this.mpLastRttMs, serverTime);

    if (this.mpDialog.open) this.mpDialog.close();
    if (this.raceResultDialog.open) this.raceResultDialog.close();

    this.audio.unlock();
    this.clearActiveInputs();
    this.world.resetEffects();
    this.world.clearRemoteRacers();
    this.createSimulationFromSave(room.route.startM);

    const me = room.players.find((p) => p.id === this.mpPlayerId);
    this.sim.startRace(room.route.startM, room.route.finishM, me?.laneIndex ?? 0);
    this.world.setBusSkin(this.store.get().selectedSkin);
    this.world.syncRemoteRacers(
      this.sim,
      this.opponentInterp.sample(0.016, performance.now()),
      room.route.finishM
    );

    this.titleOverlay.classList.add('hidden');
    this.driveControls.classList.remove('hidden');
    this.minimapWidget.classList.remove('hidden');
    this.raceHudStrip.classList.remove('hidden');
    this.raceCountdownEl.classList.remove('hidden');
    this.raceCountdownSubEl.textContent = `${room.route.label} • রেডি হন!`;
    this.refreshHud();
    this.refreshRaceHud(this.opponentInterp.sample(0.016, performance.now()));
  }

  private updateMpCountdown(now: number): void {
    if (!this.activeRoom) return;
    const estimatedServerNow = now + this.mpServerOffsetMs;
    const remainMs = this.activeRoom.startAt - estimatedServerNow;
    const label = remainMs > 2000 ? '3' : remainMs > 1000 ? '2' : remainMs > 0 ? '1' : 'GO!';

    if (label !== this.mpCountdownLastTick) {
      this.mpCountdownLastTick = label;
      this.raceCountdownNumEl.textContent = label;
      if (label === 'GO!') {
        this.audio.playHydraulicHorn();
      } else {
        this.audio.playHelperDoorSlap();
      }
    }

    if (remainMs <= 0) {
      this.mpCountdownActive = false;
      this.mpGoBannerHideAt = now + 450;
      this.isPlaying = true;
      this.mpRaceStartedAt = now;
      this.mpSyncAccum = 0.12;
      this.showCallout(`🏁 রেস শুরু! গন্তব্য: ${this.activeRoom.route.label}`);
    }
  }

  private async pushRaceSync(finished: boolean, finishMs?: number): Promise<boolean> {
    if (!this.activeRoom || !this.mpPlayerId) return false;
    if (!finished && this.mpSyncInFlight) return false;
    this.mpSyncInFlight = true;
    const seq = ++this.mpSyncSeq;
    try {
      const res = await syncRaceTelemetry(this.activeRoom.code, this.mpPlayerId, {
        x: this.sim.playerX,
        distanceM: this.sim.distanceM,
        speed: this.sim.speed,
        elevationY: this.sim.elevationY,
        tiltAngle: this.sim.tiltAngle,
        nitroActive: this.sim.nitroActive,
        crashed: this.sim.raceSlowdownTimer > 0,
        busId: this.store.get().selectedSkin,
        score: this.sim.score,
        finished,
        finishMs,
      });
      if (seq >= this.mpLastAppliedSeq || finished) {
        this.mpLastAppliedSeq = seq;
        this.activeRoom = res.room;
        this.updateServerClockOffset(res.serverTime, res.rttMs);
        this.opponentInterp.updateFromRoom(
          res.room,
          this.mpPlayerId,
          performance.now(),
          this.mpLastRttMs,
          res.serverTime
        );
      }
      return true;
    } catch {
      return false;
    } finally {
      this.mpSyncInFlight = false;
    }
  }

  private refreshRaceHud(opponents: InterpolatedOpponent[]): void {
    const room = this.activeRoom;
    if (!room) return;
    const startM = room.route.startM;
    const finishM = room.route.finishM;
    const span = Math.max(100, finishM - startM);

    const racers = [
      { id: this.mpPlayerId || 'self', dist: this.sim.distanceM, color: '#ffffff', isSelf: true },
      ...opponents.map((o) => ({ id: o.id, dist: o.distanceM, color: o.color, isSelf: false })),
    ];
    racers.sort((a, b) => b.dist - a.dist);

    const myRank = Math.max(1, racers.findIndex((r) => r.isSelf) + 1);
    const rankEmoji = myRank === 1 ? '🥇' : myRank === 2 ? '🥈' : myRank === 3 ? '🥉' : '🚌';
    document.getElementById('race-rank-badge')!.textContent = `${rankEmoji} #${myRank} / ${racers.length}`;
    document.getElementById('race-route-badge')!.textContent = room.route.label;
    const remainKm = Math.max(0, (finishM - this.sim.distanceM) / 100).toFixed(1);
    document.getElementById('race-remain-badge')!.textContent = `বাকি ${remainKm} km`;

    // Reuse cached progress dots instead of rebuilding DOM nodes at 60fps
    const seen = new Set<string>();
    for (const r of racers) {
      seen.add(r.id);
      let dot = this.raceProgressDots.get(r.id);
      if (!dot) {
        dot = document.createElement('span');
        dot.className = `race-progress-dot ${r.isSelf ? 'is-self' : ''}`;
        dot.style.background = r.color;
        this.raceProgressBar.appendChild(dot);
        this.raceProgressDots.set(r.id, dot);
      }
      const pct = Math.max(2, Math.min(98, ((r.dist - startM) / span) * 100));
      dot.style.left = `${pct}%`;
    }
    for (const [id, dot] of this.raceProgressDots.entries()) {
      if (!seen.has(id)) {
        dot.remove();
        this.raceProgressDots.delete(id);
      }
    }
  }

  private async onLocalRaceFinished(): Promise<void> {
    if (!this.activeRoom || !this.mpPlayerId) return;
    const finishMs = Math.max(500, Math.round(performance.now() - this.mpRaceStartedAt));
    this.isPlaying = false;
    this.clearActiveInputs();
    for (let attempt = 0; attempt < 3; attempt++) {
      const ok = await this.pushRaceSync(true, finishMs);
      if (ok) break;
      await new Promise((r) => window.setTimeout(r, 300));
    }

    const standings = sortRaceStandings(this.activeRoom.players);
    const myRank = Math.max(1, standings.findIndex((p) => p.id === this.mpPlayerId) + 1);

    if (!this.mpRewardBanked) {
      this.mpRewardBanked = true;
      const prize = myRank === 1 ? 400 : myRank === 2 ? 250 : myRank === 3 ? 150 : 100;
      const unbanked = Math.max(0, this.sim.takaEarned - this.bankedTakaInRun);
      this.bankedTakaInRun += unbanked;
      this.store.update((d) => {
        d.taka += unbanked + prize;
      });
      this.refreshTitleStats();
      document.getElementById('race-reward-banner')!.textContent =
        `🏆 আপনি #${myRank} হয়েছেন! রেস পুরস্কার +৳${prize} + ট্রিপ ভাড়া ৳${unbanked} জমা হয়েছে!`;
    }

    this.renderRaceResultDialog();
    if (!this.raceResultDialog.open) {
      this.raceResultDialog.showModal();
    }
    this.startRaceResultPolling();
  }

  private renderRaceResultDialog(): void {
    const room = this.activeRoom;
    if (!room || !this.mpPlayerId) return;
    const standings = sortRaceStandings(room.players);

    renderRacePodiumCard(this.racePodiumCanvas, {
      routeLabel: room.route.label,
      roomCode: room.code,
      localPlayerId: this.mpPlayerId,
      standings: standings.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        finishMs: p.finishMs,
        distanceM: p.distanceM,
        busName: (BUS_SKINS.find((b) => b.id === p.busId) ?? BUS_SKINS[0]).name,
      })),
    });

    const listEl = document.getElementById('race-standings-list')!;
    listEl.innerHTML = '';
    standings.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = `mp-player-row ${p.id === this.mpPlayerId ? 'is-self' : ''}`;
      const left = document.createElement('strong');
      left.textContent = `${idx + 1}. ${p.name}${p.id === this.mpPlayerId ? ' (আপনি)' : ''}`;
      const right = document.createElement('span');
      right.textContent =
        p.finishMs !== null ? `🏁 ${formatRaceTime(p.finishMs)}` : `🚌 ${toHighwayKm(p.distanceM)} km`;
      row.append(left, right);
      listEl.appendChild(row);
    });

    const rematchBtn = document.getElementById('btn-race-rematch') as HTMLButtonElement;
    rematchBtn.textContent =
      room.hostId === this.mpPlayerId ? '🔄 আরেক ম্যাচ দে! (Rematch)' : '⏳ হোস্টের রি-ম্যাচের অপেক্ষায়...';
  }

  private startRaceResultPolling(): void {
    this.stopMpPolling();
    const poll = async () => {
      if (!this.activeRoom || !this.mpPlayerId || !this.raceResultDialog.open) return;
      try {
        const res = await fetchRaceRoom(this.activeRoom.code);
        this.activeRoom = res.room;
        if (res.room.status === 'lobby') {
          this.stopMpPolling();
          this.raceResultDialog.close();
          this.world.clearRemoteRacers();
          this.raceHudStrip.classList.add('hidden');
          this.mpMode = false;
          this.openMultiplayerDialog('mptab-create');
          return;
        }
        this.renderRaceResultDialog();
      } catch {
        // Ignore transient poll hiccup
      }
      this.mpPollTimer = window.setTimeout(() => void poll(), 1200);
    };
    this.mpPollTimer = window.setTimeout(() => void poll(), 1200);
  }

  private async exitMultiplayerCleanly(): Promise<void> {
    this.stopMpPolling();
    if (this.activeRoom && this.mpPlayerId) {
      await leaveRaceRoom(this.activeRoom.code, this.mpPlayerId);
    }
    this.activeRoom = null;
    this.mpPlayerId = null;
    this.mpMode = false;
    this.mpCountdownActive = false;
    this.mpGoBannerHideAt = 0;
    this.isPlaying = false;
    this.reopenMpAfterGarage = false;
    this.clearRaceProgressDots();
    this.opponentInterp.clear();
    this.world.clearRemoteRacers();
    this.clearActiveInputs();

    if (this.mpDialog.open) this.mpDialog.close();
    if (this.raceResultDialog.open) this.raceResultDialog.close();
    this.raceCountdownEl.classList.add('hidden');
    this.raceHudStrip.classList.add('hidden');
    this.driveControls.classList.add('hidden');
    this.minimapWidget.classList.add('hidden');
    this.titleOverlay.classList.remove('hidden');
    this.createSimulationFromSave(this.activeStartM);
    this.refreshHud();
  }

  private bindDailyAndOnboardingControls(): void {
    document.getElementById('btn-play-daily')!.addEventListener('click', () => {
      this.startDailyChallengeRun();
    });
    document.getElementById('btn-open-onboarding-title')!.addEventListener('click', () => {
      this.openOnboardingDialog();
    });
    document.getElementById('btn-onboarding-daily')!.addEventListener('click', () => {
      const skip = (document.getElementById('toggle-onboarding-skip') as HTMLInputElement).checked;
      setOnboardingDismissed(skip);
      this.onboardingDialog.close();
      this.startDailyChallengeRun();
    });
    document.getElementById('btn-onboarding-close')!.addEventListener('click', () => {
      const skip = (document.getElementById('toggle-onboarding-skip') as HTMLInputElement).checked;
      setOnboardingDismissed(skip);
      this.onboardingDialog.close();
    });
    document.getElementById('btn-daily-replay')!.addEventListener('click', () => {
      this.dailyResultDialog.close();
      this.startDailyChallengeRun();
    });
    document.getElementById('btn-daily-home')!.addEventListener('click', () => {
      this.exitDailyModeToMenu();
    });
  }

  private openOnboardingDialog(): void {
    this.modalPaused = true;
    this.clearActiveInputs();
    (document.getElementById('toggle-onboarding-skip') as HTMLInputElement).checked = isOnboardingDismissed();
    if (!this.onboardingDialog.open) {
      this.onboardingDialog.showModal();
    }
  }

  private refreshDailyMenuCard(): void {
    const lang = this.store.get().language;
    const todayUtc = getUtcDateString();
    this.lastMenuUtcDate = todayUtc;
    const cfg = getDailyChallenge(todayUtc);
    const skin = BUS_SKINS.find((b) => b.id === cfg.busSkinId) ?? BUS_SKINS[0];
    const busName = getBusText(skin, lang).name;
    const routeLabel = getDailyRouteLabel(cfg.route, lang);
    const stats = this.dailyStats.getStats(todayUtc);
    const streak = this.dailyStats.getEffectiveStreak(todayUtc);

    document.getElementById('daily-menu-date')!.textContent = cfg.dateStr;
    document.getElementById('daily-menu-streak')!.textContent =
      lang === 'bn'
        ? `🔥 ${streak} দিন`
        : `🔥 ${streak} ${streak === 1 ? 'Day' : 'Days'}`;

    const metaEl = document.getElementById('daily-menu-meta')!;
    metaEl.innerHTML = '';
    const swatch = document.createElement('span');
    swatch.className = 'daily-bus-swatch';
    swatch.style.background = cfg.busColorHex;
    const info = document.createElement('span');
    info.textContent =
      lang === 'bn'
        ? `${busName} • ${routeLabel} • টার্গেট ${cfg.targetTimeSec}s • সর্বোচ্চ ${cfg.maxCollisions} ধাক্কা • ${cfg.trafficMultiplier}x ট্রাফিক`
        : `${busName} • ${routeLabel} • Target ${cfg.targetTimeSec}s • Max ${cfg.maxCollisions} Hits • ${cfg.trafficMultiplier}x Traffic`;
    metaEl.append(swatch, info);

    const statusEl = document.getElementById('daily-menu-status')!;
    const playBtn = document.getElementById('btn-play-daily') as HTMLButtonElement;
    if (stats.dailyCompletedToday && stats.todayBestTimeSec !== null) {
      statusEl.textContent =
        lang === 'bn'
          ? `✅ আজকের চ্যালেঞ্জ ক্লিয়ার — বেস্ট: ${stats.todayBestScore}/1000 (${stats.todayBestTimeSec.toFixed(1)}s)`
          : `✅ Cleared Today — Best: ${stats.todayBestScore}/1000 (${stats.todayBestTimeSec.toFixed(1)}s)`;
      playBtn.innerHTML =
        lang === 'bn'
          ? '<span aria-hidden="true">🔁</span> আবার ডেইলি চ্যালেঞ্জ খেলুন'
          : '<span aria-hidden="true">🔁</span> Replay Daily Challenge';
    } else {
      statusEl.textContent =
        lang === 'bn'
          ? '🎯 স্ট্রিক ধরে রাখতে 00:00 UTC-এর আগে আজকের চ্যালেঞ্জ ক্লিয়ার করুন!'
          : '🎯 Clear today’s shared challenge before 00:00 UTC to keep your streak alive!';
      playBtn.innerHTML =
        lang === 'bn'
          ? '<span aria-hidden="true">⚡</span> ডেইলি চ্যালেঞ্জ খেলুন'
          : '<span aria-hidden="true">⚡</span> Play Daily Challenge';
    }

    this.tickDailyCountdown();
  }

  private startDailyCountdownLoop(): void {
    if (this.dailyCountdownTimer) {
      window.clearInterval(this.dailyCountdownTimer);
    }
    this.tickDailyCountdown();
    this.dailyCountdownTimer = window.setInterval(() => this.tickDailyCountdown(), 1000);
  }

  private tickDailyCountdown(): void {
    const todayUtc = getUtcDateString();
    if (this.lastMenuUtcDate && this.lastMenuUtcDate !== todayUtc) {
      this.refreshDailyMenuCard();
      return;
    }
    const cd = getNextUtcResetCountdown();
    const menuCd = document.getElementById('daily-menu-countdown');
    if (menuCd) {
      menuCd.textContent = `⏳ ${cd.formatted}`;
    }
    const resCd = document.getElementById('daily-res-countdown');
    if (resCd && this.dailyResultDialog.open) {
      resCd.textContent = `Next in ${cd.formatted}`;
    }
  }

  private startDailyChallengeRun(): void {
    if (this.titleNameInput.value.trim()) {
      this.savePlayerName(this.titleNameInput.value);
    }
    if (this.onboardingDialog.open) this.onboardingDialog.close();
    if (this.dailyResultDialog.open) this.dailyResultDialog.close();
    if (this.pauseDialog.open) this.pauseDialog.close();

    const cfg = getDailyChallenge(getUtcDateString());
    const skin = BUS_SKINS.find((b) => b.id === cfg.busSkinId) ?? BUS_SKINS[0];

    this.mpMode = false;
    this.activeDaily = cfg;
    this.dailyMode = true;
    this.dailyRand = createSeededRandom(cfg.seed);

    this.audio.unlock();
    this.audio.playHydraulicHorn();
    this.clearActiveInputs();
    this.world.clearRemoteRacers();
    this.world.resetEffects();

    this.sim = new RoadSimulation(1, 1, 1, skin.bonusSpeed, 0);
    this.sim.startDailyChallenge(
      cfg.startM,
      cfg.finishM,
      cfg.targetTimeSec,
      cfg.maxCollisions,
      cfg.trafficMultiplier
    );
    this.bankedTakaInRun = 0;
    this.scoreSubmittedForRun = false;
    this.audio.setPreferences(
      this.store.get().soundEnabled,
      this.store.get().sfxVolume,
      this.store.get().engineVolume
    );

    this.world.setBusSkin(cfg.busSkinId);
    this.world.syncRemoteRacers(this.sim, [], cfg.finishM);

    this.titleOverlay.classList.add('hidden');
    this.raceHudStrip.classList.add('hidden');
    this.dailyHudStrip.classList.remove('hidden');
    this.driveControls.classList.remove('hidden');
    this.minimapWidget.classList.remove('hidden');
    this.modalPaused = false;
    this.isPlaying = true;
    this.lastTime = performance.now();

    try {
      window.history.pushState({ murirTinPlaying: true }, '');
    } catch {
      // Ignore history restrictions
    }

    const lang = this.store.get().language;
    this.refreshHud();
    this.refreshDailyHud();
    this.showCallout(
      `📅 Daily #${cfg.dateStr}: ${getDailyRouteLabel(cfg.route, lang)} (${cfg.targetTimeSec}s Target)!`
    );
  }

  private refreshDailyHud(): void {
    const cfg = this.activeDaily;
    if (!cfg) return;
    const elapsed = this.sim.dailyElapsedSec;
    const remainingSec = Math.max(0, cfg.targetTimeSec - elapsed);
    this.dailyHudTime.textContent = `⏱️ ${elapsed.toFixed(1)}s / ${cfg.targetTimeSec}s`;
    this.dailyHudTime.classList.toggle('is-danger', remainingSec <= 10);

    const hits = this.sim.dailyCollisions;
    this.dailyHudHits.textContent = `💥 Collisions: ${hits}/${cfg.maxCollisions}`;
    this.dailyHudHits.classList.toggle('is-danger', hits >= cfg.maxCollisions - 1);

    const remainM = Math.max(0, cfg.finishM - this.sim.distanceM);
    this.dailyHudDist.textContent = `📍 ${(remainM / 100).toFixed(1)} km left`;

    const pct = Math.max(
      0,
      Math.min(100, ((this.sim.distanceM - cfg.startM) / Math.max(1, cfg.distanceM)) * 100)
    );
    this.dailyProgressFill.style.width = `${pct.toFixed(1)}%`;
  }

  private onDailyChallengeEnded(cleared: boolean): void {
    const cfg = this.activeDaily;
    if (!cfg) return;

    this.isPlaying = false;
    this.clearActiveInputs();
    this.refreshDailyHud();

    const elapsedSec = Number(this.sim.dailyElapsedSec.toFixed(1));
    const collisions = this.sim.dailyCollisions;
    const distanceCoveredM = Math.max(0, Math.min(cfg.distanceM, this.sim.distanceM - cfg.startM));
    const score = calculateDailyScore({
      cleared,
      elapsedSec,
      targetTimeSec: cfg.targetTimeSec,
      collisions,
      maxCollisions: cfg.maxCollisions,
      distanceCoveredM,
      totalDistanceM: cfg.distanceM,
    });

    const recorded = this.dailyStats.recordAttempt(cfg.dateStr, cleared, score, elapsedSec);

    if (cleared) {
      const unbanked = Math.max(0, this.sim.takaEarned - this.bankedTakaInRun);
      this.bankedTakaInRun += unbanked;
      this.store.update((d) => {
        d.taka += unbanked + 300;
      });
      this.refreshTitleStats();
    }

    const failReason: DailyRunResult['failReason'] = cleared
      ? null
      : this.sim.dailyOutcome === 'failed_time'
        ? 'time'
        : 'collisions';

    const lang = this.store.get().language;
    const skin = BUS_SKINS.find((b) => b.id === cfg.busSkinId) ?? BUS_SKINS[0];
    const localizedBusName = getBusText(skin, lang).name;
    const localizedRouteLabel = getDailyRouteLabel(cfg.route, lang);

    const result: DailyRunResult = {
      dateStr: cfg.dateStr,
      cleared,
      failReason,
      elapsedSec,
      targetTimeSec: cfg.targetTimeSec,
      collisions,
      maxCollisions: cfg.maxCollisions,
      distanceCoveredM,
      totalDistanceM: cfg.distanceM,
      score,
      streakAfter: recorded.effectiveStreak,
      isNewDailyBest: recorded.isNewDailyBest,
      busName: localizedBusName,
      routeLabel: localizedRouteLabel,
    };

    const titleEl = document.getElementById('daily-res-title')!;
    const subEl = document.getElementById('daily-res-subtitle')!;
    titleEl.textContent = cleared
      ? '✅ DAILY CHALLENGE CLEARED'
      : '❌ CHALLENGE FAILED';
    subEl.classList.toggle('is-cleared', cleared);
    subEl.classList.toggle('is-failed', !cleared);

    if (cleared) {
      subEl.textContent = `${localizedRouteLabel} • ${localizedBusName}${recorded.isNewDailyBest ? ' • 🌟 NEW TODAY BEST!' : ''}`;
    } else if (failReason === 'time') {
      subEl.textContent = `⏱️ Target time (${cfg.targetTimeSec}s) expired — ${((cfg.distanceM - distanceCoveredM) / 100).toFixed(1)} km short.`;
    } else {
      subEl.textContent = `💥 Max collisions (${cfg.maxCollisions}/${cfg.maxCollisions}) reached on ${localizedRouteLabel}.`;
    }

    document.getElementById('daily-res-time')!.textContent = `${elapsedSec.toFixed(1)}s / ${cfg.targetTimeSec}s`;
    document.getElementById('daily-res-hits')!.textContent = `${collisions} / ${cfg.maxCollisions}`;
    document.getElementById('daily-res-score')!.textContent = `${score} / 1000`;
    document.getElementById('daily-res-streak')!.textContent =
      `🔥 ${recorded.effectiveStreak} ${recorded.effectiveStreak === 1 ? 'Day' : 'Days'}`;
    document.getElementById('daily-res-countdown')!.textContent =
      `Next in ${getNextUtcResetCountdown().formatted}`;
    document.getElementById('daily-share-summary')!.textContent = formatDailyShareText(result);

    this.refreshDailyMenuCard();
    window.setTimeout(() => {
      if (!this.dailyResultDialog.open) {
        this.modalPaused = true;
        this.dailyResultDialog.showModal();
      }
    }, 380);
  }

  private exitDailyModeToMenu(): void {
    if (this.dailyResultDialog.open) this.dailyResultDialog.close();
    if (this.pauseDialog.open) this.pauseDialog.close();
    this.dailyMode = false;
    this.activeDaily = null;
    this.isPlaying = false;
    this.modalPaused = false;
    this.clearActiveInputs();
    this.dailyHudStrip.classList.add('hidden');
    this.driveControls.classList.add('hidden');
    this.minimapWidget.classList.add('hidden');
    this.world.clearRemoteRacers();
    this.createSimulationFromSave(this.activeStartM);
    this.world.setBusSkin(this.store.get().selectedSkin);
    this.titleOverlay.classList.remove('hidden');
    this.populateHubSelector();
    this.refreshDailyMenuCard();
    this.refreshHud();
  }

  private setLanguage(lang: Language): void {
    this.store.update((d) => {
      d.language = lang;
    });
    this.applyLanguage(lang);
  }

  private applyLanguage(lang: Language): void {
    document.documentElement.lang = lang;
    document.title = tr(lang, 'docTitle');

    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n as keyof typeof STATIC_I18N | undefined;
      if (key && STATIC_I18N[key]) {
        el.textContent = STATIC_I18N[key][lang];
      }
    });

    document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
      const key = el.dataset.i18nHtml as keyof typeof STATIC_I18N | undefined;
      if (key && STATIC_I18N[key]) {
        el.innerHTML = STATIC_I18N[key][lang];
      }
    });

    document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.lang === lang);
    });
    const langSelect = document.getElementById('select-language') as HTMLSelectElement | null;
    if (langSelect) langSelect.value = lang;

    this.titleNameInput.placeholder =
      lang === 'bn' ? 'আপনার নাম লিখুন (যেমন: ওস্তাদ সাআদ)' : 'Enter your driver name (e.g. Saad)';
    this.gameoverNameInput.placeholder =
      lang === 'bn' ? 'আপনার নাম লিখুন...' : 'Enter your name...';
    const mpCreate = document.getElementById('mp-name-create') as HTMLInputElement | null;
    const mpJoin = document.getElementById('mp-name-join') as HTMLInputElement | null;
    const mpCode = document.getElementById('mp-join-code') as HTMLInputElement | null;
    if (mpCreate) mpCreate.placeholder = lang === 'bn' ? 'আপনার নাম...' : 'Your name...';
    if (mpJoin) mpJoin.placeholder = lang === 'bn' ? 'আপনার নাম...' : 'Your name...';
    if (mpCode) mpCode.placeholder = lang === 'bn' ? 'যেমন: K7M9P' : 'e.g. K7M9P';

    this.bdMap.setLanguage(lang);
    this.populateHubSelector();
    this.populateMultiplayerSelectors();
    this.renderKeymapList();
    this.refreshDailyMenuCard();
    this.refreshHud();

    if (this.garageDialog.open) {
      this.renderGarage();
    }
    if (this.mpDialog.open && this.activeRoom) {
      this.renderLobbyRoom();
    }
  }
}

const app = new MurirTinApp();
void app.init();
