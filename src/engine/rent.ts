import { getTileAt } from '../data/board';
import type { GameState } from '../types/game';
import {
  getOwnedRailroadCount,
  getOwnedUtilityCount,
  ownsFullColorGroup,
} from './property';

export interface RentCalculationResult {
  amount: number;
  ownerId: string | null;
  reason: string;
}

export function calculateRent(
  state: GameState,
  position: number,
  payerId: string,
  diceTotalOverride?: number
): RentCalculationResult {
  const prop = state.properties[position];
  const tile = getTileAt(position);

  if (!prop || !prop.ownerId) {
    return { amount: 0, ownerId: null, reason: '无人拥有' };
  }
  if (prop.ownerId === payerId) {
    return { amount: 0, ownerId: prop.ownerId, reason: '自有地产免租' };
  }
  if (prop.isMortgaged) {
    return { amount: 0, ownerId: prop.ownerId, reason: '已抵押地产免租' };
  }

  if (tile.type === 'property' && tile.rentLevels && tile.colorGroup) {
    if (prop.buildings > 0) {
      const idx = Math.min(prop.buildings, 5);
      const amount = tile.rentLevels[idx];
      const label = idx === 5 ? '1 座酒店' : `${idx} 栋房屋`;
      return {
        amount,
        ownerId: prop.ownerId,
        reason: `停留「${tile.name}」（${label}）`,
      };
    }
    const base = tile.rentLevels[0];
    const hasMonopoly = ownsFullColorGroup(state, prop.ownerId, tile.colorGroup);
    if (hasMonopoly) {
      return {
        amount: base * 2,
        ownerId: prop.ownerId,
        reason: `停留「${tile.name}」（完整颜色组双倍基础租金）`,
      };
    }
    return {
      amount: base,
      ownerId: prop.ownerId,
      reason: `停留「${tile.name}」基础租金`,
    };
  }

  if (tile.type === 'railroad') {
    const ownedCount = Math.max(1, getOwnedRailroadCount(state, prop.ownerId));
    const table = [0, 25, 50, 100, 200];
    let amount = table[Math.min(ownedCount, 4)];
    let suffix = `拥有 ${ownedCount} 座车站`;
    if (state.specialRentModifier?.type === 'railroad_double') {
      amount *= 2;
      suffix += '，机会卡双倍租金';
    }
    return {
      amount,
      ownerId: prop.ownerId,
      reason: `停留「${tile.name}」（${suffix}）`,
    };
  }

  if (tile.type === 'utility') {
    const diceTotal = diceTotalOverride ?? state.lastDice?.total ?? 7;
    const ownedCount = Math.max(1, getOwnedUtilityCount(state, prop.ownerId));
    let multiplier = ownedCount >= 2 ? 10 : 4;
    let suffix = `骰子 ${diceTotal} × ${multiplier}`;
    if (state.specialRentModifier?.type === 'utility_ten') {
      multiplier = 10;
      suffix = `机会卡特例：骰子 ${diceTotal} × 10`;
    }
    return {
      amount: diceTotal * multiplier,
      ownerId: prop.ownerId,
      reason: `停留「${tile.name}」（${suffix}）`,
    };
  }

  return { amount: 0, ownerId: prop.ownerId, reason: '无需付租' };
}
