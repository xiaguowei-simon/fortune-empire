import type { GameState } from '../types/game';
import { appendLog, getPlayerById, nextUid } from './gameState';

export function collectFromBank(
  state: GameState,
  playerId: string,
  amount: number,
  reason: string,
  tilePosition?: number
): void {
  if (amount <= 0) return;
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return;

  player.cash += amount;
  player.stats.totalIncome += amount;

  state.ledger.unshift({
    id: nextUid('tx'),
    turn: state.turnNumber,
    timestamp: Date.now(),
    from: 'bank',
    to: player.id,
    amount,
    reason,
    tilePosition,
  });
  if (state.ledger.length > 500) state.ledger.length = 500;
}

export function payToBank(
  state: GameState,
  playerId: string,
  amount: number,
  reason: string,
  options?: { tilePosition?: number; addToFreeParking?: boolean }
): boolean {
  if (amount <= 0) return true;
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return false;
  if (player.cash < amount) return false;

  player.cash -= amount;
  player.stats.totalExpense += amount;

  if (options?.addToFreeParking && state.rules.freeParkingJackpot) {
    state.freeParkingPool += amount;
  }

  state.ledger.unshift({
    id: nextUid('tx'),
    turn: state.turnNumber,
    timestamp: Date.now(),
    from: player.id,
    to: 'bank',
    amount,
    reason,
    tilePosition: options?.tilePosition,
  });
  if (state.ledger.length > 500) state.ledger.length = 500;
  return true;
}

export function transferBetweenPlayers(
  state: GameState,
  fromPlayerId: string,
  toPlayerId: string,
  amount: number,
  reason: string,
  options?: { tilePosition?: number; isRent?: boolean }
): boolean {
  if (amount <= 0) return true;
  if (fromPlayerId === toPlayerId) return true;

  const from = getPlayerById(state, fromPlayerId);
  const to = getPlayerById(state, toPlayerId);
  if (!from || !to || from.isBankrupt || to.isBankrupt) return false;
  if (from.cash < amount) return false;

  from.cash -= amount;
  from.stats.totalExpense += amount;
  to.cash += amount;
  to.stats.totalIncome += amount;

  if (options?.isRent) {
    from.stats.rentPaid += amount;
    to.stats.rentCollected += amount;
  }

  state.ledger.unshift({
    id: nextUid('tx'),
    turn: state.turnNumber,
    timestamp: Date.now(),
    from: from.id,
    to: to.id,
    amount,
    reason,
    tilePosition: options?.tilePosition,
  });
  if (state.ledger.length > 500) state.ledger.length = 500;
  return true;
}

export function claimFreeParkingPool(state: GameState, playerId: string): number {
  if (!state.rules.freeParkingJackpot || state.freeParkingPool <= 0) return 0;
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return 0;

  const prize = state.freeParkingPool;
  state.freeParkingPool = 0;
  collectFromBank(state, playerId, prize, '免费停车场奖池奖励', 20);
  appendLog(state, 'money', `${player.name} 在免费停车场领取了累计奖池 $${prize}！`, player.id);
  return prize;
}
