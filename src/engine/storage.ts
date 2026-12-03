import type { AllTimeStats, RunSummary, SessionStats } from '../types';

const SESSION_KEY = 'geoblitz_session_stats_v1';
const ALLTIME_KEY = 'geoblitz_alltime_stats_v1';

const DEFAULT_SESSION: SessionStats = {
  sessionHighScore: 0,
  sessionBestStreak: 0,
  sessionHighestWave: 0,
  gamesPlayedThisSession: 0,
};

const DEFAULT_ALLTIME: AllTimeStats = {
  allTimeHighScore: 0,
  allTimeBestStreak: 0,
  recentRuns: [],
};

export function loadSessionStats(): SessionStats {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return { ...DEFAULT_SESSION };
    const parsed = JSON.parse(raw) as Partial<SessionStats>;
    return {
      sessionHighScore: Number(parsed.sessionHighScore) || 0,
      sessionBestStreak: Number(parsed.sessionBestStreak) || 0,
      sessionHighestWave: Number(parsed.sessionHighestWave) || 0,
      gamesPlayedThisSession: Number(parsed.gamesPlayedThisSession) || 0,
    };
  } catch {
    return { ...DEFAULT_SESSION };
  }
}

export function saveSessionStats(stats: SessionStats): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

export function loadAllTimeStats(): AllTimeStats {
  try {
    const raw = window.localStorage.getItem(ALLTIME_KEY);
    if (!raw) return { ...DEFAULT_ALLTIME, recentRuns: [] };
    const parsed = JSON.parse(raw) as Partial<AllTimeStats>;
    return {
      allTimeHighScore: Number(parsed.allTimeHighScore) || 0,
      allTimeBestStreak: Number(parsed.allTimeBestStreak) || 0,
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(0, 5) : [],
    };
  } catch {
    return { ...DEFAULT_ALLTIME, recentRuns: [] };
  }
}

export function saveAllTimeStats(stats: AllTimeStats): void {
  try {
    window.localStorage.setItem(ALLTIME_KEY, JSON.stringify(stats));
  } catch {
    // Ignore
  }
}

export function recordCompletedRun(run: RunSummary): {
  session: SessionStats;
  allTime: AllTimeStats;
  isNewSessionRecord: boolean;
  isNewAllTimeRecord: boolean;
} {
  const prevSession = loadSessionStats();
  const prevAllTime = loadAllTimeStats();

  const isNewSessionRecord = run.score > 0 && run.score > prevSession.sessionHighScore;
  const isNewAllTimeRecord = run.score > 0 && run.score > prevAllTime.allTimeHighScore;

  const session: SessionStats = {
    sessionHighScore: Math.max(prevSession.sessionHighScore, run.score),
    sessionBestStreak: Math.max(prevSession.sessionBestStreak, run.bestStreak),
    sessionHighestWave: Math.max(prevSession.sessionHighestWave, run.wave),
    gamesPlayedThisSession: prevSession.gamesPlayedThisSession + 1,
  };
  saveSessionStats(session);

  const recentRuns = [run, ...prevAllTime.recentRuns].slice(0, 5);
  const allTime: AllTimeStats = {
    allTimeHighScore: Math.max(prevAllTime.allTimeHighScore, run.score),
    allTimeBestStreak: Math.max(prevAllTime.allTimeBestStreak, run.bestStreak),
    recentRuns,
  };
  saveAllTimeStats(allTime);

  return { session, allTime, isNewSessionRecord, isNewAllTimeRecord };
}

