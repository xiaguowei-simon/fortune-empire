import type { GameState } from '../types/game';
import { finishGameByNetWorth } from './bankruptcy';
import {
  appendLog,
  getActivePlayers,
  getCurrentPlayer,
  getPlayerById,
  recordNetWorthSnapshot,
} from './gameState';
import { rollTwoDice } from './movement';
import { defaultRng, type RngProvider } from './rng';

export function rollForTurnOrder(
  state: GameState,
  rng: RngProvider = defaultRng
): { finished: boolean; tieRemains: boolean } {
  if (state.phase !== 'determine_order') {
    return { finished: true, tieRemains: false };
  }

  const targetIds =
    state.tiedOrderPlayerIds.length > 0
      ? state.tiedOrderPlayerIds
      : state.players.map((p) => p.id);

  const roundRolls = targetIds.map((playerId) => ({
    playerId,
    roll: rollTwoDice(rng),
  }));

  state.orderRolls = roundRolls;

  const summary = roundRolls
    .map((entry) => {
      const p = getPlayerById(state, entry.playerId)!;
      return `${p.name}(${entry.roll.total})`;
    })
    .join('、');

  const maxTotal = Math.max(...roundRolls.map((r) => r.roll.total));
  const topEntries = roundRolls.filter((r) => r.roll.total === maxTotal);

  if (topEntries.length > 1) {
    state.tiedOrderPlayerIds = topEntries.map((e) => e.playerId);
    appendLog(
      state,
      'info',
      `决定先手掷骰：${summary}。最高点 ${maxTotal} 出现平局，请平局玩家重新掷骰！`
    );
    return { finished: false, tieRemains: true };
  }

  const winnerId = topEntries[0].playerId;
  const winnerIdx = state.players.findIndex((p) => p.id === winnerId);
  if (winnerIdx > 0) {
    // Rotate players array so first player is at index 0, keeping seating order
    state.players = [
      ...state.players.slice(winnerIdx),
      ...state.players.slice(0, winnerIdx),
    ];
  }

  state.currentPlayerIndex = 0;
  state.tiedOrderPlayerIds = [];
  state.phase = 'turn_start';
  const starter = state.players[0];
  appendLog(
    state,
    'info',
    `决定先手掷骰：${summary}。${starter.name} 掷出最高 ${maxTotal} 点，率先开始第 1 回合！`,
    starter.id
  );
  return { finished: true, tieRemains: false };
}

export function advanceToNextTurn(state: GameState): void {
  if (state.phase === 'game_over') return;

  const active = getActivePlayers(state);
  if (active.length <= 1) {
    state.winnerId = active[0]?.id ?? null;
    state.endReason = 'last_standing';
    state.endedAt = Date.now();
    state.phase = 'game_over';
    return;
  }

  const prevPlayer = getCurrentPlayer(state);
  prevPlayer.stats.turnsPlayed += 1;

  const totalPlayers = state.players.length;
  let nextIdx = state.currentPlayerIndex;
  let wrappedRound = false;

  for (let i = 0; i < totalPlayers; i += 1) {
    nextIdx = (nextIdx + 1) % totalPlayers;
    if (nextIdx === 0) wrappedRound = true;
    if (!state.players[nextIdx].isBankrupt) {
      break;
    }
  }

  state.currentPlayerIndex = nextIdx;
  state.turnNumber += 1;
  state.consecutiveDoubles = 0;
  state.canRollAgain = false;
  state.specialRentModifier = null;
  state.cardChainDepth = 0;
  state.pendingPurchasePosition = null;
  state.aiThought = null;

  if (wrappedRound) {
    state.roundNumber += 1;
    recordNetWorthSnapshot(state);
    if (state.rules.maxRounds !== null && state.roundNumber > state.rules.maxRounds) {
      finishGameByNetWorth(state, 'round_limit');
      return;
    }
  }

  const nextPlayer = getCurrentPlayer(state);
  state.phase = nextPlayer.inJail ? 'jail_decision' : 'turn_start';
  appendLog(
    state,
    'info',
    `轮到 ${nextPlayer.name} 行动（第 ${state.roundNumber} 轮 · 现金 $${nextPlayer.cash}）。`,
    nextPlayer.id
  );
}
