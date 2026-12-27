import { JAIL_POSITION } from '../data/board';
import type { DiceRoll, GameState } from '../types/game';
import { payToBank } from './finance';
import { appendLog, getPlayerById } from './gameState';
import { defaultRng, type RngProvider } from './rng';
import { rollTwoDice } from './movement';

export const JAIL_BAIL_AMOUNT = 50;
export const MAX_JAIL_ATTEMPTS = 3;

export function sendPlayerToJail(state: GameState, playerId: string, reason: string): void {
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return;

  player.position = JAIL_POSITION;
  player.inJail = true;
  player.jailTurns = 0;
  player.stats.jailVisits += 1;

  state.consecutiveDoubles = 0;
  state.canRollAgain = false;
  state.specialRentModifier = null;
  state.phase = 'turn_end';

  appendLog(state, 'jail', `${player.name} ${reason}，被关入监狱！本回合结束。`, player.id);
}

export function payBailToLeaveJail(
  state: GameState,
  playerId: string
): { ok: boolean; error?: string } {
  const player = getPlayerById(state, playerId);
  if (!player || !player.inJail) {
    return { ok: false, error: '当前不在监狱中' };
  }
  if (player.cash < JAIL_BAIL_AMOUNT) {
    return { ok: false, error: `现金不足 $${JAIL_BAIL_AMOUNT}，无法缴费出狱` };
  }

  payToBank(state, playerId, JAIL_BAIL_AMOUNT, '缴纳保释金出狱', {
    tilePosition: JAIL_POSITION,
    addToFreeParking: true,
  });
  player.inJail = false;
  player.jailTurns = 0;
  state.phase = 'turn_start';

  appendLog(
    state,
    'jail',
    `${player.name} 缴纳 $${JAIL_BAIL_AMOUNT} 保释金出狱，可以正常掷骰前进。`,
    player.id
  );
  return { ok: true };
}

export function useGetOutOfJailCard(
  state: GameState,
  playerId: string
): { ok: boolean; error?: string } {
  const player = getPlayerById(state, playerId);
  if (!player || !player.inJail) {
    return { ok: false, error: '当前不在监狱中' };
  }
  if (player.getOutOfJailCards.length === 0) {
    return { ok: false, error: '没有可用的出狱卡' };
  }

  const cardDeck = player.getOutOfJailCards.shift()!;
  if (cardDeck === 'chance') {
    state.chanceDeck.push('chance-13');
  } else {
    state.communityDeck.push('community-05');
  }

  player.inJail = false;
  player.jailTurns = 0;
  state.phase = 'turn_start';

  appendLog(state, 'jail', `${player.name} 使用了出狱卡免费出狱，现可正常掷骰。`, player.id);
  return { ok: true };
}

export interface JailRollAttemptResult {
  roll: DiceRoll;
  escaped: boolean;
  forcedBail: boolean;
  needsDebtResolution: boolean;
}

export function attemptRollOutOfJail(
  state: GameState,
  playerId: string,
  rng: RngProvider = defaultRng
): JailRollAttemptResult {
  const player = getPlayerById(state, playerId);
  if (!player || !player.inJail) {
    throw new Error('玩家当前不在监狱中');
  }

  const roll = rollTwoDice(rng);
  state.lastDice = roll;
  // Classic rule: escaping jail via doubles does NOT grant an extra roll
  state.canRollAgain = false;
  state.consecutiveDoubles = 0;

  if (roll.isDoubles) {
    player.inJail = false;
    player.jailTurns = 0;
    appendLog(
      state,
      'jail',
      `${player.name} 掷出对子（${roll.die1} + ${roll.die2}）成功出狱！（不额外获得再掷资格）`,
      player.id
    );
    return { roll, escaped: true, forcedBail: false, needsDebtResolution: false };
  }

  player.jailTurns += 1;
  if (player.jailTurns >= MAX_JAIL_ATTEMPTS) {
    player.inJail = false;
    player.jailTurns = 0;
    if (player.cash >= JAIL_BAIL_AMOUNT) {
      payToBank(state, playerId, JAIL_BAIL_AMOUNT, '第三次未掷出对子，强制缴纳保释金出狱', {
        tilePosition: JAIL_POSITION,
        addToFreeParking: true,
      });
      appendLog(
        state,
        'jail',
        `${player.name} 第 3 次未掷出对子（${roll.die1} + ${roll.die2}），强制缴纳 $${JAIL_BAIL_AMOUNT} 出狱并前进 ${roll.total} 格。`,
        player.id
      );
      return { roll, escaped: true, forcedBail: true, needsDebtResolution: false };
    }

    // Cannot immediately afford $50 bail: enter debt resolution before moving/resolving
    state.pendingDebt = {
      debtorId: player.id,
      creditorId: 'bank',
      amount: JAIL_BAIL_AMOUNT,
      reason: '第三次尝试出狱未掷出对子，需缴纳 $50 保释金',
      tilePosition: JAIL_POSITION,
      returnPhase: 'resolving_tile',
    };
    state.phase = 'debt_resolution';
    appendLog(
      state,
      'jail',
      `${player.name} 第 3 次未掷出对子（${roll.die1} + ${roll.die2}），现金不足 $${JAIL_BAIL_AMOUNT}，须先筹措资金。`,
      player.id
    );
    return { roll, escaped: true, forcedBail: true, needsDebtResolution: true };
  }

  state.phase = 'turn_end';
  appendLog(
    state,
    'jail',
    `${player.name} 掷出 ${roll.die1} + ${roll.die2}，未能出狱（已尝试 ${player.jailTurns}/${MAX_JAIL_ATTEMPTS} 回合）。`,
    player.id
  );
  return { roll, escaped: false, forcedBail: false, needsDebtResolution: false };
}
