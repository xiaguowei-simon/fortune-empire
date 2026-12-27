import { getTileAt } from '../data/board';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import { canBuildOnProperty, canSellBuildingOnProperty } from '../engine/building';
import { getPlayerById } from '../engine/gameState';
import { JAIL_BAIL_AMOUNT } from '../engine/jail';
import { canMortgageProperty, canUnmortgageProperty } from '../engine/mortgage';
import { getOwnedColorGroups, getPlayerProperties } from '../engine/property';
import type { AIDifficulty, GameState } from '../types/game';
import {
  COLOR_GROUP_STRATEGIC_SCORE,
  getDesiredCashReserve,
  getGameStage,
  getOpponentMaxRentThreat,
} from './aiValuation';

export function decideJailAction(
  state: GameState,
  playerId: string,
  difficulty: AIDifficulty
): { actionType: 'JAIL_USE_CARD' | 'JAIL_PAY_BAIL' | 'JAIL_ROLL_DOUBLES'; thought: string } {
  const player = getPlayerById(state, playerId)!;
  const stage = getGameStage(state);
  const threat = getOpponentMaxRentThreat(state, playerId);

  // Late game with high opponent rent threat: staying in jail is actually protective!
  if (difficulty >= 3 && stage === 'late' && threat >= 450 && player.jailTurns < 2) {
    return {
      actionType: 'JAIL_ROLL_DOUBLES',
      thought: '棋盘上对手高租地块密集，留在监狱避险更划算，尝试掷对子即可。',
    };
  }

  // Early/mid game: want to get out and buy unowned properties
  if (player.getOutOfJailCards.length > 0 && (stage !== 'late' || threat < 350)) {
    return {
      actionType: 'JAIL_USE_CARD',
      thought: '使用出狱卡免费出狱，尽快争夺棋盘上的优质地块。',
    };
  }

  const reserve = getDesiredCashReserve(state, playerId, difficulty);
  if (
    player.cash >= JAIL_BAIL_AMOUNT + (difficulty >= 3 ? Math.min(100, reserve * 0.4) : 40) &&
    (stage === 'early' || (stage === 'mid' && threat < 300))
  ) {
    return {
      actionType: 'JAIL_PAY_BAIL',
      thought: '前期抢占空地更关键，缴纳 $50 保释金立刻行动。',
    };
  }

  return {
    actionType: 'JAIL_ROLL_DOUBLES',
    thought: '保留现金流动性，尝试掷出对子免费出狱。',
  };
}

export function pickBestBuildingToConstruct(
  state: GameState,
  playerId: string,
  difficulty: AIDifficulty
): { position: number; thought: string } | null {
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return null;

  const ownedGroups = getOwnedColorGroups(state, playerId);
  if (ownedGroups.length === 0) return null;

  const reserve = getDesiredCashReserve(state, playerId, difficulty);
  let best: { position: number; score: number; thought: string } | null = null;

  for (const group of ownedGroups) {
    const positions = COLOR_GROUP_POSITIONS[group];
    const groupPriority = COLOR_GROUP_STRATEGIC_SCORE[group];

    for (const pos of positions) {
      const check = canBuildOnProperty(state, playerId, pos);
      if (!check.ok) continue;

      const tile = getTileAt(pos);
      const prop = state.properties[pos];
      const cost = tile.houseCost ?? 100;

      // Keep minimum cash buffer (relaxed slightly if building 1st-3rd house on strong group)
      const effectiveReserve =
        prop.buildings < 3 && difficulty >= 3 ? Math.round(reserve * 0.65) : reserve;
      if (player.cash - cost < effectiveReserve) continue;

      // Level 5 expert strategy: intentionally hold at 4 houses when bank house supply is tight to starve opponents!
      if (
        difficulty === 5 &&
        prop.buildings === 4 &&
        state.rules.enableBuildingInventory &&
        state.bankHouses <= 6
      ) {
        continue;
      }

      const currentRent = tile.rentLevels ? tile.rentLevels[prop.buildings] : 0;
      const nextRent = tile.rentLevels ? tile.rentLevels[Math.min(5, prop.buildings + 1)] : 0;
      const rentGainPerDollar = (nextRent - currentRent) / Math.max(1, cost);

      // 3rd house gives the steepest rent jump in classic Monopoly
      const sweetSpotBonus = prop.buildings === 2 ? 1.35 : prop.buildings < 3 ? 1.15 : 0.9;
      const score = rentGainPerDollar * groupPriority * sweetSpotBonus;

      if (!best || score > best.score) {
        best = {
          position: pos,
          score,
          thought: `在「${tile.name}」追加建筑投资回报率极高，预计租金升至 $${nextRent}。`,
        };
      }
    }
  }

  return best ? { position: best.position, thought: best.thought } : null;
}

export function pickBestPropertyToUnmortgage(
  state: GameState,
  playerId: string,
  difficulty: AIDifficulty
): { position: number; thought: string } | null {
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return null;

  const reserve = getDesiredCashReserve(state, playerId, difficulty);
  const owned = getPlayerProperties(state, playerId).filter((p) => p.isMortgaged);
  if (owned.length === 0) return null;

  let best: { position: number; priority: number; thought: string } | null = null;
  for (const prop of owned) {
    const check = canUnmortgageProperty(state, playerId, prop.position);
    if (!check.ok) continue;
    if (player.cash - check.cost < reserve) continue;

    const tile = getTileAt(prop.position);
    let priority = tile.purchasePrice ?? 100;
    if (tile.type === 'property' && tile.colorGroup) {
      const groupCount = COLOR_GROUP_POSITIONS[tile.colorGroup].filter(
        (p) => state.properties[p]?.ownerId === playerId
      ).length;
      if (groupCount === COLOR_GROUP_POSITIONS[tile.colorGroup].length) {
        priority += 500;
      }
    }
    if (!best || priority > best.priority) {
      best = {
        position: prop.position,
        priority,
        thought: `现金充足，赎回「${tile.name}」恢复租金与开发资格。`,
      };
    }
  }

  return best ? { position: best.position, thought: best.thought } : null;
}

export function pickBestLiquidationForDebt(
  state: GameState,
  playerId: string
):
  | { type: 'MORTGAGE_PROPERTY'; position: number; thought: string }
  | { type: 'SELL_BUILDING'; position: number; thought: string }
  | null {
  const owned = getPlayerProperties(state, playerId);

  // Step 1: Try mortgaging non-monopoly / low-value unmortgaged properties first (preserves buildings!)
  const mortgageCandidates = owned
    .filter((p) => !p.isMortgaged && canMortgageProperty(state, playerId, p.position).ok)
    .map((p) => {
      const tile = getTileAt(p.position);
      const isMonopoly =
        tile.type === 'property' &&
        tile.colorGroup !== undefined &&
        COLOR_GROUP_POSITIONS[tile.colorGroup].every(
          (pos) => state.properties[pos]?.ownerId === playerId
        );
      return {
        position: p.position,
        name: tile.name,
        penalty: (isMonopoly ? 1000 : 0) + (tile.purchasePrice ?? 100),
      };
    })
    .sort((a, b) => a.penalty - b.penalty);

  if (mortgageCandidates.length > 0) {
    const pick = mortgageCandidates[0];
    return {
      type: 'MORTGAGE_PROPERTY',
      position: pick.position,
      thought: `为偿还欠款，优先抵押「${pick.name}」筹集流动资金。`,
    };
  }

  // Step 2: Sell buildings starting from lowest-priority color group
  const sellCandidates = owned
    .filter((p) => p.buildings > 0 && canSellBuildingOnProperty(state, playerId, p.position).ok)
    .map((p) => {
      const tile = getTileAt(p.position);
      const score = tile.colorGroup ? COLOR_GROUP_STRATEGIC_SCORE[tile.colorGroup] : 1;
      return { position: p.position, name: tile.name, score };
    })
    .sort((a, b) => a.score - b.score);

  if (sellCandidates.length > 0) {
    const pick = sellCandidates[0];
    return {
      type: 'SELL_BUILDING',
      position: pick.position,
      thought: `现金流告急，出售「${pick.name}」的建筑以清偿债务。`,
    };
  }

  return null;
}
