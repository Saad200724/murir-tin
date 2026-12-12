import { BUS_SKINS } from './GarageCatalog';
import { createSeededRandom } from './RoadSimulation';

export const DAILY_STATS_KEY = 'murir_tin_daily_stats';
export const ONBOARDING_DISMISSED_KEY = 'murir_tin_onboarding_dismissed';

export interface DailyRouteDef {
  id: string;
  label: string;
  enLabel: string;
  startM: number;
  finishM: number;
}

export interface DailyChallengeConfig {
  dateStr: string;
  seed: number;
  busSkinId: string;
  busName: string;
  busColorHex: string;
  route: DailyRouteDef;
  startM: number;
  finishM: number;
  distanceM: number;
  targetTimeSec: number;
  maxCollisions: number;
  trafficMultiplier: number;
}

export interface DailyStats {
  lastCompletedDate: string | null;
  currentStreak: number;
  bestStreak: number;
  bestScore: number;
  todayDate: string | null;
  todayBestScore: number;
  todayBestTimeSec: number | null;
  dailyCompletedToday: boolean;
  totalClears: number;
}

export interface DailyRunResult {
  dateStr: string;
  cleared: boolean;
  failReason: 'time' | 'collisions' | null;
  elapsedSec: number;
  targetTimeSec: number;
  collisions: number;
  maxCollisions: number;
  distanceCoveredM: number;
  totalDistanceM: number;
  score: number;
  streakAfter: number;
  isNewDailyBest: boolean;
  busName: string;
  routeLabel: string;
}

export const DAILY_ROUTES: readonly DailyRouteDef[] = [
  {
    id: 'thakurgaon_dinajpur',
    label: 'ঠাকুরগাঁও ➔ দিনাজপুর ফ্লাইওভার',
    enLabel: 'Thakurgaon -> Dinajpur Flyover',
    startM: 2800,
    finishM: 4900,
  },
  {
    id: 'bogura_sirajganj',
    label: 'বগুড়া ➔ সিরাজগঞ্জ',
    enLabel: 'Bogura -> Sirajganj',
    startM: 16800,
    finishM: 19600,
  },
  {
    id: 'jamuna_dash',
    label: 'যমুনা মহাসেতু স্প্রিন্ট',
    enLabel: 'Jamuna Bridge Sprint',
    startM: 24200,
    finishM: 27400,
  },
  {
    id: 'dhaka_padma',
    label: 'হানিফ ফ্লাইওভার ➔ পদ্মা সেতু',
    enLabel: 'Hanif Flyover -> Padma Setu',
    startM: 42500,
    finishM: 45500,
  },
  {
    id: 'meghna_daudkandi',
    label: 'মেঘনা সেতু ➔ দাউদকান্দি',
    enLabel: 'Meghna Bridge -> Daudkandi',
    startM: 47400,
    finishM: 50300,
  },
  {
    id: 'gumti_rain',
    label: 'গোমতী বৃষ্টি হাইওয়ে',
    enLabel: 'Gumti Monsoon Run',
    startM: 54500,
    finishM: 57300,
  },
  {
    id: 'ctg_karnaphuli',
    label: 'চট্টগ্রাম ➔ কর্ণফুলী সেতু',
    enLabel: 'Chattogram -> Karnaphuli Bridge',
    startM: 73200,
    finishM: 76100,
  },
  {
    id: 'coxs_marine',
    label: 'কক্সবাজার মেরিন ড্রাইভ',
    enLabel: "Cox's Bazar Marine Drive",
    startM: 76500,
    finishM: 79400,
  },
] as const;

interface TemporalLike {
  Now?: {
    plainDateISO?: (tz: string) => { toString: () => string };
    zonedDateTimeISO?: (tz: string) => {
      toPlainDate: () => { add: (d: { days: number }) => { toZonedDateTime: (tz: string) => unknown } };
      until: (
        other: unknown,
        opts: { largestUnit: string; smallestUnit: string }
      ) => { hours: number; minutes: number; seconds: number };
    };
  };
  PlainDate?: {
    from: (s: string) => { subtract: (d: { days: number }) => { toString: () => string } };
  };
}

interface DurationFormatLike {
  format: (dur: { hours: number; minutes: number; seconds: number }) => string;
}

function getTemporal(): TemporalLike | undefined {
  return (globalThis as unknown as { Temporal?: TemporalLike }).Temporal;
}

function getDurationFormatter(): DurationFormatLike | null {
  const intlObj = Intl as unknown as {
    DurationFormat?: new (locale: string, opts: { style: string }) => DurationFormatLike;
  };
  if (typeof intlObj.DurationFormat !== 'function') return null;
  try {
    return new intlObj.DurationFormat('en-US', { style: 'digital' });
  } catch {
    return null;
  }
}

/** Returns today's YYYY-MM-DD calendar date in UTC. */
export function getUtcDateString(now?: Date): string {
  if (!now) {
    const t = getTemporal();
    const plain = t?.Now?.plainDateISO?.('UTC')?.toString();
    if (plain) return plain;
  }
  const d = now ?? new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Returns the previous UTC calendar date (YYYY-MM-DD) for streak continuity checks. */
export function getPreviousUtcDateString(dateStr: string): string {
  const t = getTemporal();
  if (t?.PlainDate?.from) {
    try {
      return t.PlainDate.from(dateStr).subtract({ days: 1 }).toString();
    } catch {
      // Fallback below
    }
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const prevMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) - 86_400_000;
  return getUtcDateString(new Date(prevMs));
}

/** FNV-1a 32-bit hash ensuring every UTC day maps to an identical non-zero PRNG seed. */
export function hashDateSeed(dateStr: string): number {
  const input = `murir-tin-daily:${dateStr}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u = h >>> 0;
  return u === 0 ? 1 : u;
}

/** Builds the deterministic daily route, bus livery, traffic multiplier, and target time for a UTC date. */
export function getDailyChallenge(dateStr = getUtcDateString()): DailyChallengeConfig {
  const seed = hashDateSeed(dateStr);
  const rng = createSeededRandom(seed);

  const skin = BUS_SKINS[Math.floor(rng() * BUS_SKINS.length)] ?? BUS_SKINS[0];
  const route = DAILY_ROUTES[Math.floor(rng() * DAILY_ROUTES.length)] ?? DAILY_ROUTES[0];
  const trafficMultiplier = Number((1.05 + rng() * 0.4).toFixed(2));
  const maxCollisions = 3;

  const distanceM = route.finishM - route.startM;
  const midM = (route.startM + route.finishM) / 2;
  const expectedProgressBonus = Math.min(20, midM * 0.0012);
  const expectedSpeed = 25 + skin.bonusSpeed + expectedProgressBonus + 4.5;
  const difficultyFactor = 1.16 + rng() * 0.12;
  const targetTimeSec = Math.max(35, Math.round((distanceM / expectedSpeed) * difficultyFactor));

  return {
    dateStr,
    seed,
    busSkinId: skin.id,
    busName: skin.name,
    busColorHex: skin.bodyHex,
    route,
    startM: route.startM,
    finishM: route.finishM,
    distanceM,
    targetTimeSec,
    maxCollisions,
    trafficMultiplier,
  };
}

/** Calculates remaining time until the next 00:00:00 UTC daily challenge rollover. */
export function getNextUtcResetCountdown(now?: Date): {
  hours: number;
  minutes: number;
  seconds: number;
  totalSec: number;
  formatted: string;
} {
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  let computedViaTemporal = false;

  if (!now) {
    const t = getTemporal();
    if (t?.Now?.zonedDateTimeISO) {
      try {
        const zNow = t.Now.zonedDateTimeISO('UTC');
        const nextMidnight = zNow.toPlainDate().add({ days: 1 }).toZonedDateTime('UTC');
        const diff = zNow.until(nextMidnight, { largestUnit: 'hour', smallestUnit: 'second' });
        hours = Math.max(0, diff.hours);
        minutes = Math.max(0, diff.minutes);
        seconds = Math.max(0, diff.seconds);
        computedViaTemporal = true;
      } catch {
        // Fallback to UTC millisecond delta below
      }
    }
  }

  if (!computedViaTemporal) {
    const d = now ?? new Date();
    const nextUtcMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
    const remSec = Math.max(0, Math.floor((nextUtcMs - d.getTime()) / 1000));
    hours = Math.floor(remSec / 3600);
    minutes = Math.floor((remSec % 3600) / 60);
    seconds = remSec % 60;
  }

  const totalSec = hours * 3600 + minutes * 60 + seconds;
  const df = getDurationFormatter();
  const formatted = df
    ? df.format({ hours, minutes, seconds })
    : `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return { hours, minutes, seconds, totalSec, formatted };
}

/** Computes 0-1000 Daily Challenge score from time efficiency, clean driving, and completion status. */
export function calculateDailyScore(params: {
  cleared: boolean;
  elapsedSec: number;
  targetTimeSec: number;
  collisions: number;
  maxCollisions: number;
  distanceCoveredM: number;
  totalDistanceM: number;
}): number {
  if (params.cleared) {
    const speedRatio = Math.max(
      0,
      Math.min(1, (params.targetTimeSec - params.elapsedSec) / Math.max(1, params.targetTimeSec * 0.45))
    );
    const speedBonus = Math.round(speedRatio * 260);
    const cleanRatio =
      Math.max(0, params.maxCollisions - params.collisions) / Math.max(1, params.maxCollisions);
    const cleanBonus = Math.round(cleanRatio * 240);
    return Math.max(0, Math.min(1000, 500 + speedBonus + cleanBonus));
  }

  const progressRatio = Math.max(
    0,
    Math.min(1, params.distanceCoveredM / Math.max(1, params.totalDistanceM))
  );
  return Math.max(0, Math.min(400, Math.round(progressRatio * 350 - params.collisions * 35)));
}

/** Generates a clean Wordle-style clipboard share summary for a finished Daily Challenge run. */
export function formatDailyShareText(result: DailyRunResult): string {
  const ratio = Math.max(0, Math.min(1, result.distanceCoveredM / Math.max(1, result.totalDistanceM)));
  const greenCount = result.cleared ? 5 : Math.max(1, Math.min(4, Math.floor(ratio * 5)));
  const blocks = result.cleared
    ? '🟩🟩🟩🟩🟩'
    : `${'🟩'.repeat(greenCount)}${'🟥'.repeat(5 - greenCount)}`;
  const dayUnit = result.streakAfter === 1 ? 'Day' : 'Days';
  const statusTag = result.cleared ? '✅ CLEARED' : '❌ FAILED';
  return [
    `🚌 Murir Tin Daily #${result.dateStr} | Score: ${result.score}/1000 | Streak: 🔥 ${result.streakAfter} ${dayUnit}`,
    `${statusTag} | ⏱️ ${result.elapsedSec.toFixed(1)}s / ${result.targetTimeSec}s | 💥 ${result.collisions}/${result.maxCollisions} | ${blocks}`,
    `🛣️ ${result.routeLabel} • 🚌 ${result.busName}`,
    'https://murirtin-express.vercel.app/',
  ].join('\n');
}

function createDefaultDailyStats(): DailyStats {
  return {
    lastCompletedDate: null,
    currentStreak: 0,
    bestStreak: 0,
    bestScore: 0,
    todayDate: null,
    todayBestScore: 0,
    todayBestTimeSec: null,
    dailyCompletedToday: false,
    totalClears: 0,
  };
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export class DailyStatsStore {
  private stats: DailyStats;

  constructor(
    private readonly storage: StorageLike | null =
      typeof localStorage !== 'undefined' ? localStorage : null
  ) {
    this.stats = this.load();
  }

  private load(): DailyStats {
    const def = createDefaultDailyStats();
    if (!this.storage) return def;
    try {
      const raw = this.storage.getItem(DAILY_STATS_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<DailyStats>;
      return {
        ...def,
        ...parsed,
        lastCompletedDate:
          typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
        todayDate: typeof parsed.todayDate === 'string' ? parsed.todayDate : null,
        currentStreak: Number.isFinite(parsed.currentStreak) ? Math.max(0, Number(parsed.currentStreak)) : 0,
        bestStreak: Number.isFinite(parsed.bestStreak) ? Math.max(0, Number(parsed.bestStreak)) : 0,
        bestScore: Number.isFinite(parsed.bestScore) ? Math.max(0, Number(parsed.bestScore)) : 0,
        todayBestScore: Number.isFinite(parsed.todayBestScore)
          ? Math.max(0, Number(parsed.todayBestScore))
          : 0,
        todayBestTimeSec:
          typeof parsed.todayBestTimeSec === 'number' && Number.isFinite(parsed.todayBestTimeSec)
            ? parsed.todayBestTimeSec
            : null,
        dailyCompletedToday: Boolean(parsed.dailyCompletedToday),
        totalClears: Number.isFinite(parsed.totalClears) ? Math.max(0, Number(parsed.totalClears)) : 0,
      };
    } catch {
      return def;
    }
  }

  private save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(DAILY_STATS_KEY, JSON.stringify(this.stats));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getStats(todayUtc = getUtcDateString()): DailyStats {
    const isSameDay = this.stats.todayDate === todayUtc;
    const completedToday = this.stats.lastCompletedDate === todayUtc;
    return {
      ...this.stats,
      todayDate: todayUtc,
      todayBestScore: isSameDay ? this.stats.todayBestScore : 0,
      todayBestTimeSec: isSameDay ? this.stats.todayBestTimeSec : null,
      dailyCompletedToday: completedToday,
    };
  }

  /** Returns active streak count if cleared today or yesterday UTC; 0 if a day was missed. */
  public getEffectiveStreak(todayUtc = getUtcDateString()): number {
    const last = this.stats.lastCompletedDate;
    if (!last) return 0;
    if (last === todayUtc || last === getPreviousUtcDateString(todayUtc)) {
      return this.stats.currentStreak;
    }
    return 0;
  }

  public recordAttempt(
    todayUtc: string,
    cleared: boolean,
    score: number,
    elapsedSec: number
  ): { stats: DailyStats; isNewDailyBest: boolean; effectiveStreak: number } {
    const normalized = this.getStats(todayUtc);
    let isNewDailyBest = false;

    if (cleared) {
      const prevUtc = getPreviousUtcDateString(todayUtc);
      if (normalized.lastCompletedDate !== todayUtc) {
        normalized.currentStreak =
          normalized.lastCompletedDate === prevUtc ? normalized.currentStreak + 1 : 1;
        normalized.lastCompletedDate = todayUtc;
        normalized.totalClears += 1;
        normalized.dailyCompletedToday = true;
        isNewDailyBest = true;
      } else if (score > normalized.todayBestScore) {
        isNewDailyBest = true;
      }

      normalized.bestStreak = Math.max(normalized.bestStreak, normalized.currentStreak);
      normalized.todayBestScore = Math.max(normalized.todayBestScore, score);
      normalized.todayBestTimeSec =
        normalized.todayBestTimeSec === null
          ? elapsedSec
          : Math.min(normalized.todayBestTimeSec, elapsedSec);
      normalized.bestScore = Math.max(normalized.bestScore, score);
    }

    this.stats = normalized;
    this.save();

    return {
      stats: { ...this.stats },
      isNewDailyBest,
      effectiveStreak: this.getEffectiveStreak(todayUtc),
    };
  }
}

export function isOnboardingDismissed(
  storage: StorageLike | null = typeof localStorage !== 'undefined' ? localStorage : null
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOnboardingDismissed(
  dismissed: boolean,
  storage: StorageLike | null = typeof localStorage !== 'undefined' ? localStorage : null
): void {
  if (!storage) return;
  try {
    storage.setItem(ONBOARDING_DISMISSED_KEY, dismissed ? '1' : '0');
  } catch {
    // Ignore storage restrictions
  }
}
