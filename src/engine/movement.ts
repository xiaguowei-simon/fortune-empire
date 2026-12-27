import { BOARD_SIZE, getTileAt, GO_POSITION } from '../data/board';
import type { DiceRoll, GameState } from '../types/game';
import { collectFromBank } from './finance';
import { appendLog, getPlayerById } from './gameState';
import { defaultRng, type RngProvider, rollDie } from './rng';

export function rollTwoDice(rng: RngProvider = defaultRng): DiceRoll {
  const die1 = rollDie(rng);
  const die2 = rollDie(rng);
  return {
    die1,
    die2,
    total: die1 + die2,
    isDoubles: die1 === die2,
  };
}

export interface MoveResult {
  from: number;
  to: number;
  passedGo: boolean;
  landedOnGo: boolean;
  salaryEarned: number;
}

export function movePlayerBySteps(
  state: GameState,
  playerId: string,
  steps: number,
  options?: { collectGoSalary?: boolean }
): MoveResult {
  const player = getPlayerById(state, playerId);
  if (!player) {
    throw new Error(`找不到玩家 ${playerId}`);
  }
  const from = player.position;
  const rawNext = from + steps;
  const to = ((rawNext % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;

  const allowSalary = options?.collectGoSalary !== false && steps > 0;
  const passedGo = allowSalary && rawNext >= BOARD_SIZE;
  const landedOnGo = to === GO_POSITION;

  player.position = to;

  let salaryEarned = 0;
  if (passedGo) {
    salaryEarned += state.rules.goSalary;
    if (landedOnGo && state.rules.landOnGoBonus > 0) {
      salaryEarned += state.rules.landOnGoBonus;
    }
    collectFromBank(
      state,
      player.id,
      salaryEarned,
      landedOnGo ? '停留在起点 · 财富广场领取薪资' : '经过起点 · 财富广场领取薪资',
      GO_POSITION
    );
    appendLog(
      state,
      'money',
      `${player.name} ${landedOnGo ? '停留在起点' : '经过起点'}，领取薪资 $${salaryEarned}。`,
      player.id
    );
  }

  const destTile = getTileAt(to);
  appendLog(
    state,
    'move',
    `${player.name} ${steps >= 0 ? `前进 ${steps} 格` : `后退 ${Math.abs(steps)} 格`}，抵达「${destTile.name}」。`,
    player.id
  );

  return { from, to, passedGo, landedOnGo, salaryEarned };
}

export function movePlayerToPosition(
  state: GameState,
  playerId: string,
  targetPosition: number,
  options?: { collectGoSalary?: boolean }
): MoveResult {
  const player = getPlayerById(state, playerId);
  if (!player) {
    throw new Error(`找不到玩家 ${playerId}`);
  }
  const normalizedTarget = ((targetPosition % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const from = player.position;
  let steps = normalizedTarget - from;
  if (steps <= 0) {
    steps += BOARD_SIZE;
  }
  return movePlayerBySteps(state, playerId, steps, options);
}
