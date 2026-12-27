import type { GamePhase, GameState } from '../types/game';
import { getCurrentPlayer } from './gameState';

const ASSET_MANAGEMENT_PHASES: ReadonlySet<GamePhase> = new Set([
  'turn_start',
  'jail_decision',
  'extra_roll',
  'turn_end',
  'debt_resolution',
  'asset_management',
]);

const TRADE_ALLOWED_PHASES: ReadonlySet<GamePhase> = new Set([
  'turn_start',
  'jail_decision',
  'extra_roll',
  'turn_end',
  'debt_resolution',
]);

export function canManageAssets(state: GameState, playerId: string): { ok: boolean; reason?: string } {
  if (state.phase === 'game_over') return { ok: false, reason: '对局已结束' };
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.isBankrupt) return { ok: false, reason: '玩家已破产或不存在' };

  if (state.phase === 'debt_resolution') {
    if (state.pendingDebt?.debtorId !== playerId) {
      return { ok: false, reason: '等待债务方筹资' };
    }
    return { ok: true };
  }

  const current = getCurrentPlayer(state);
  if (current.id !== playerId) {
    return { ok: false, reason: '仅当前回合玩家可执行资产管理' };
  }
  if (!ASSET_MANAGEMENT_PHASES.has(state.phase)) {
    return { ok: false, reason: '请先完成当前结算事件' };
  }
  return { ok: true };
}

export function canInitiateTrade(state: GameState, playerId: string): { ok: boolean; reason?: string } {
  if (!state.rules.enableTrading) return { ok: false, reason: '本局规则未开启玩家交易' };
  if (state.phase === 'game_over') return { ok: false, reason: '对局已结束' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId && state.pendingDebt?.debtorId !== playerId) {
    return { ok: false, reason: '仅当前行动玩家可发起交易' };
  }
  if (!TRADE_ALLOWED_PHASES.has(state.phase)) {
    return { ok: false, reason: '当前阶段不可发起交易' };
  }
  return { ok: true };
}

export function canRollInCurrentPhase(state: GameState): { ok: boolean; reason?: string } {
  if (state.phase !== 'turn_start' && state.phase !== 'extra_roll') {
    return { ok: false, reason: '当前阶段不能掷骰子' };
  }
  const current = getCurrentPlayer(state);
  if (current.isBankrupt) return { ok: false, reason: '破产玩家不能行动' };
  if (current.inJail) return { ok: false, reason: '在监狱中请先选择出狱方式' };
  return { ok: true };
}

export function canEndTurn(state: GameState): { ok: boolean; reason?: string } {
  if (state.phase !== 'turn_end') {
    return { ok: false, reason: '尚有未完成的回合步骤' };
  }
  if (state.pendingDebt) {
    return { ok: false, reason: '须先处理完待支付债务' };
  }
  return { ok: true };
}
