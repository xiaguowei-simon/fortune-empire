import { calculatePlayerNetWorth } from '../engine/gameState';
import type { AIDifficulty, GameState, LifetimeStatistics, TokenType } from '../types/game';

const STATS_KEY = 'fortune_empire_lifetime_stats_v1';

export function createEmptyLifetimeStats(): LifetimeStatistics {
  return {
    totalGames: 0,
    wins: 0,
    totalDurationMs: 0,
    tokenUsage: {
      car: 0,
      sailboat: 0,
      castle: 0,
      diamond: 0,
      crown: 0,
      airplane: 0,
      lighthouse: 0,
      coin: 0,
    },
    difficultyStats: {
      1: { played: 0, won: 0 },
      2: { played: 0, won: 0 },
      3: { played: 0, won: 0 },
      4: { played: 0, won: 0 },
      5: { played: 0, won: 0 },
    },
    highestNetWorth: 0,
    recentGames: [],
  };
}

export function loadLifetimeStatistics(): LifetimeStatistics {
  try {
    if (typeof localStorage === 'undefined') return createEmptyLifetimeStats();
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return createEmptyLifetimeStats();
    const parsed = JSON.parse(raw) as Partial<LifetimeStatistics>;
    const base = createEmptyLifetimeStats();
    return {
      ...base,
      ...parsed,
      tokenUsage: { ...base.tokenUsage, ...(parsed.tokenUsage ?? {}) },
      difficultyStats: { ...base.difficultyStats, ...(parsed.difficultyStats ?? {}) },
      recentGames: Array.isArray(parsed.recentGames) ? parsed.recentGames : [],
    };
  } catch {
    return createEmptyLifetimeStats();
  }
}

export function recordCompletedGame(state: GameState): LifetimeStatistics {
  const stats = loadLifetimeStatistics();
  if (stats.recentGames.some((g) => g.id === state.id)) {
    return stats;
  }

  const durationMs = Math.max(1000, (state.endedAt ?? Date.now()) - state.startedAt);
  const winner = state.players.find((p) => p.id === state.winnerId);
  const humanPlayers = state.players.filter((p) => !p.isAI);
  const aiPlayers = state.players.filter((p) => p.isAI);
  const humanWon = Boolean(winner && !winner.isAI);

  stats.totalGames += 1;
  if (humanWon) stats.wins += 1;
  stats.totalDurationMs += durationMs;

  for (const h of humanPlayers) {
    stats.tokenUsage[h.token] = (stats.tokenUsage[h.token] ?? 0) + 1;
    const nw = calculatePlayerNetWorth(state, h.id);
    if (nw > stats.highestNetWorth) stats.highestNetWorth = nw;
  }

  if (humanPlayers.length > 0 && aiPlayers.length > 0) {
    const maxDiff = Math.max(
      ...aiPlayers.map((a) => a.aiDifficulty ?? 2)
    ) as AIDifficulty;
    stats.difficultyStats[maxDiff].played += 1;
    if (humanWon) {
      stats.difficultyStats[maxDiff].won += 1;
    }
  }

  stats.recentGames.unshift({
    id: state.id,
    endedAt: state.endedAt ?? Date.now(),
    winnerName: winner?.name ?? '未知',
    humanWon,
    rounds: state.roundNumber,
    durationMs,
    playerCount: state.players.length,
  });
  if (stats.recentGames.length > 20) stats.recentGames.length = 20;

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    }
  } catch {
    // noop
  }
  return stats;
}

export function getFavoriteToken(stats: LifetimeStatistics): TokenType {
  let best: TokenType = 'crown';
  let bestCount = -1;
  for (const [token, count] of Object.entries(stats.tokenUsage) as Array<[TokenType, number]>) {
    if (count > bestCount) {
      bestCount = count;
      best = token;
    }
  }
  return best;
}
