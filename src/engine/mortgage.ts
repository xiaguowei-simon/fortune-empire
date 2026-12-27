import { getTileAt } from '../data/board';
import type { GameState } from '../types/game';
import { collectFromBank, payToBank } from './finance';
import { appendLog, getPlayerById } from './gameState';
import { colorGroupHasBuildings } from './property';

export function getUnmortgageCost(state: GameState, position: number): number {
  const tile = getTileAt(position);
  const principal = tile.mortgageValue ?? Math.floor((tile.purchasePrice ?? 0) / 2);
  return Math.ceil(principal * (1 + state.rules.mortgageInterestRate));
}

export function getMortgageTransferInterest(state: GameState, position: number): number {
  const tile = getTileAt(position);
  const principal = tile.mortgageValue ?? Math.floor((tile.purchasePrice ?? 0) / 2);
  return Math.ceil(principal * state.rules.mortgageInterestRate);
}

export function canMortgageProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const prop = state.properties[position];
  const tile = getTileAt(position);

  if (!player || player.isBankrupt) return { ok: false, reason: '无效玩家' };
  if (!prop || prop.ownerId !== playerId) return { ok: false, reason: '并非您拥有的地产' };
  if (prop.isMortgaged) return { ok: false, reason: '该地产已处于抵押状态' };

  if (tile.type === 'property' && tile.colorGroup) {
    if (colorGroupHasBuildings(state, tile.colorGroup)) {
      return { ok: false, reason: '同颜色组仍有建筑，必须先出售全部建筑才可抵押' };
    }
  }

  return { ok: true };
}

export function mortgageProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; loan?: number; error?: string } {
  const check = canMortgageProperty(state, playerId, position);
  if (!check.ok) return { ok: false, error: check.reason };

  const player = getPlayerById(state, playerId)!;
  const prop = state.properties[position];
  const tile = getTileAt(position);
  const loan = tile.mortgageValue ?? Math.floor((tile.purchasePrice ?? 0) / 2);

  prop.isMortgaged = true;
  collectFromBank(state, playerId, loan, `抵押地产：${tile.name}`, position);
  appendLog(
    state,
    'money',
    `${player.name} 抵押「${tile.name}」，获得抵押贷款 $${loan}。`,
    player.id
  );
  return { ok: true, loan };
}

export function canUnmortgageProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; cost: number; reason?: string } {
  const player = getPlayerById(state, playerId);
  const prop = state.properties[position];
  const cost = getUnmortgageCost(state, position);

  if (!player || player.isBankrupt) return { ok: false, cost, reason: '无效玩家' };
  if (!prop || prop.ownerId !== playerId) return { ok: false, cost, reason: '并非您拥有的地产' };
  if (!prop.isMortgaged) return { ok: false, cost, reason: '该地产未抵押' };
  if (player.cash < cost) return { ok: false, cost, reason: `现金不足（需 $${cost}）` };

  return { ok: true, cost };
}

export function unmortgageProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; cost?: number; error?: string } {
  const check = canUnmortgageProperty(state, playerId, position);
  if (!check.ok) return { ok: false, error: check.reason };

  const player = getPlayerById(state, playerId)!;
  const prop = state.properties[position];
  const tile = getTileAt(position);

  if (!payToBank(state, playerId, check.cost, `赎回地产：${tile.name}`, { tilePosition: position })) {
    return { ok: false, error: '现金不足' };
  }

  prop.isMortgaged = false;
  appendLog(
    state,
    'property',
    `${player.name} 支付 $${check.cost} 赎回「${tile.name}」。`,
    player.id
  );
  return { ok: true, cost: check.cost };
}
