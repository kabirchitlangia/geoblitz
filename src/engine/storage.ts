import type { AllTimeStats, NemesisEntry, RunSummary, SessionStats } from '../types';

const SESSION_KEY = 'geoblitz_session_stats_v1';
const ALLTIME_KEY = 'geoblitz_alltime_stats_v1';

function createDefaultSession(): SessionStats {
  return {
    sessionHighScore: 0,
    sessionBestStreak: 0,
    sessionHighestWave: 0,
    gamesPlayedThisSession: 0,
    sessionMissLog: {},
  };
}

function createDefaultAllTime(): AllTimeStats {
  return {
    allTimeHighScore: 0,
    allTimeBestStreak: 0,
    recentRuns: [],
  };
}

export function loadSessionStats(): SessionStats {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return createDefaultSession();
    const parsed = JSON.parse(raw) as Partial<SessionStats>;
    const missLog: Record<string, NemesisEntry> = {};
    if (parsed.sessionMissLog && typeof parsed.sessionMissLog === 'object') {
      for (const [iso, val] of Object.entries(parsed.sessionMissLog)) {
        if (val && typeof val.name === 'string') {
          missLog[iso] = {
            name: val.name,
            misses: Number(val.misses) || 0,
            totalPenaltyKm: Number(val.totalPenaltyKm) || 0,
          };
        }
      }
    }
    return {
      sessionHighScore: Number(parsed.sessionHighScore) || 0,
      sessionBestStreak: Number(parsed.sessionBestStreak) || 0,
      sessionHighestWave: Number(parsed.sessionHighestWave) || 0,
      gamesPlayedThisSession: Number(parsed.gamesPlayedThisSession) || 0,
      sessionMissLog: missLog,
    };
  } catch {
    return createDefaultSession();
  }
}

export function saveSessionStats(stats: SessionStats): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

export function recordSessionMiss(
  isoNumeric: string,
  name: string,
  penaltyKm: number
): SessionStats {
  const stats = loadSessionStats();
  const prev = stats.sessionMissLog[isoNumeric];
  stats.sessionMissLog[isoNumeric] = {
    name,
    misses: (prev?.misses ?? 0) + 1,
    totalPenaltyKm: (prev?.totalPenaltyKm ?? 0) + Math.max(0, Math.round(penaltyKm)),
  };
  saveSessionStats(stats);
  return stats;
}

export function getSessionNemesis(
  stats: SessionStats,
  allowedIds?: ReadonlySet<string>
): { isoNumeric: string; entry: NemesisEntry } | null {
  let best: { isoNumeric: string; entry: NemesisEntry } | null = null;
  for (const [isoNumeric, entry] of Object.entries(stats.sessionMissLog)) {
    if (allowedIds && !allowedIds.has(isoNumeric)) continue;
    if (
      !best ||
      entry.totalPenaltyKm > best.entry.totalPenaltyKm ||
      (entry.totalPenaltyKm === best.entry.totalPenaltyKm &&
        entry.misses > best.entry.misses)
    ) {
      best = { isoNumeric, entry };
    }
  }
  return best;
}

export function loadAllTimeStats(): AllTimeStats {
  try {
    const raw = window.localStorage.getItem(ALLTIME_KEY);
    if (!raw) return createDefaultAllTime();
    const parsed = JSON.parse(raw) as Partial<AllTimeStats>;
    return {
      allTimeHighScore: Number(parsed.allTimeHighScore) || 0,
      allTimeBestStreak: Number(parsed.allTimeBestStreak) || 0,
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(0, 5) : [],
    };
  } catch {
    return createDefaultAllTime();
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
    sessionMissLog: prevSession.sessionMissLog,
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
