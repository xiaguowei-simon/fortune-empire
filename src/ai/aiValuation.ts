import { getTileAt } from '../data/board';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import { getActivePlayers, getPlayerById } from '../engine/gameState';
import {
  getOwnedRailroadCount,
  getOwnedUtilityCount,
  ownsFullColorGroup,
} from '../engine/property';
import { calculateRent } from '../engine/rent';
import type { AIDifficulty, ColorGroup, GameState } from '../types/game';

/**
 * Strategic ROI weights for each color group based on classic 40-tile
 * Markov landing probabilities (post-jail 6-8 spaces = Orange, Red)
 * and 3-house rent-to-cost efficiency.
 */
export const COLOR_GROUP_STRATEGIC_SCORE: Record<ColorGroup, number> = {
  orange: 1.38,
  red: 1.28,
  lightblue: 1.22,
  yellow: 1.18,
  pink: 1.14,
  darkblue: 1.12,
  green: 1.04,
  brown: 0.96,
};

export function getGameStage(state: GameState): 'early' | 'mid' | 'late' {
  const props = Object.values(state.properties);
  const owned = props.filter((p) => p.ownerId !== null).length;
  const developed = props.filter((p) => p.buildings > 0).length;
  if (developed >= 4 || state.roundNumber >= 18) return 'late';
  if (owned >= 16 || state.roundNumber >= 8) return 'mid';
  return 'early';
}

export function getOpponentMaxRentThreat(state: GameState, playerId: string): number {
  let maxRent = 0;
  let highRentCount = 0;
  for (const prop of Object.values(state.properties)) {
    if (!prop.ownerId || prop.ownerId === playerId || prop.isMortgaged) continue;
    const rent = calculateRent(state, prop.position, playerId, 7).amount;
    if (rent > maxRent) maxRent = rent;
    if (rent >= 200) highRentCount += 1;
  }
  return maxRent + highRentCount * 35;
}

export function getDesiredCashReserve(
  state: GameState,
  playerId: string,
  difficulty: AIDifficulty
): number {
  const stage = getGameStage(state);
  if (difficulty === 1) return stage === 'late' ? 120 : 60;
  if (difficulty === 2) return stage === 'early' ? 140 : stage === 'mid' ? 220 : 320;

  const threat = getOpponentMaxRentThreat(state, playerId);
  const baseReserve = stage === 'early' ? 150 : stage === 'mid' ? 260 : 420;
  const threatFactor = difficulty === 5 ? 0.65 : difficulty === 4 ? 0.55 : 0.4;
  return Math.round(Math.min(900, Math.max(baseReserve, threat * threatFactor)));
}

export function countGroupOwnership(
  state: GameState,
  colorGroup: ColorGroup,
  playerId: string
): { ownedByPlayer: number; ownedByOthers: number; unowned: number; total: number } {
  const positions = COLOR_GROUP_POSITIONS[colorGroup];
  let ownedByPlayer = 0;
  let ownedByOthers = 0;
  let unowned = 0;
  for (const pos of positions) {
    const owner = state.properties[pos]?.ownerId;
    if (owner === playerId) ownedByPlayer += 1;
    else if (owner === null) unowned += 1;
    else ownedByOthers += 1;
  }
  return { ownedByPlayer, ownedByOthers, unowned, total: positions.length };
}

export function wouldBlockOpponentMonopoly(
  state: GameState,
  position: number,
  buyerId: string
): boolean {
  const tile = getTileAt(position);
  if (tile.type !== 'property' || !tile.colorGroup) return false;
  const positions = COLOR_GROUP_POSITIONS[tile.colorGroup];
  const others = getActivePlayers(state).filter((p) => p.id !== buyerId);

  for (const opp of others) {
    const oppOwned = positions.filter(
      (pos) => pos !== position && state.properties[pos]?.ownerId === opp.id
    ).length;
    if (oppOwned === positions.length - 1) {
      return true;
    }
  }
  return false;
}

export function evaluatePropertyValue(
  state: GameState,
  position: number,
  playerId: string,
  difficulty: AIDifficulty
): { value: number; completesMonopoly: boolean; blocksMonopoly: boolean; reason: string } {
  const tile = getTileAt(position);
  const prop = state.properties[position];
  const basePrice = tile.purchasePrice ?? 100;
  let multiplier = 1.0;
  let completesMonopoly = false;
  let blocksMonopoly = false;
  let reason = `「${tile.name}」具备基础资产价值。`;

  if (tile.type === 'property' && tile.colorGroup) {
    const groupScore = COLOR_GROUP_STRATEGIC_SCORE[tile.colorGroup];
    if (difficulty >= 2) {
      multiplier *= 0.85 + (groupScore - 0.85) * (difficulty >= 4 ? 1.0 : 0.65);
    }

    const counts = countGroupOwnership(state, tile.colorGroup, playerId);
    const alreadyOwnedHere = prop?.ownerId === playerId;
    const ownedExcludingSelf = alreadyOwnedHere ? counts.ownedByPlayer - 1 : counts.ownedByPlayer;

    if (ownedExcludingSelf === counts.total - 1) {
      completesMonopoly = true;
      multiplier *= difficulty >= 4 ? 2.15 : difficulty === 3 ? 1.85 : 1.45;
      reason = `拿下「${tile.name}」即可形成完整颜色组垄断，大幅提升租金收益！`;
    } else if (ownedExcludingSelf >= 1 && counts.ownedByOthers === 0) {
      multiplier *= difficulty >= 3 ? 1.32 : 1.15;
      reason = `「${tile.name}」与现有同色地产呼应，有助后续凑齐开发组。`;
    } else if (counts.ownedByOthers > 0 && difficulty >= 4) {
      // Opponent holds another tile in the group: check if blocking monopoly
      if (wouldBlockOpponentMonopoly(state, position, playerId)) {
        blocksMonopoly = true;
        multiplier *= difficulty === 5 ? 1.65 : 1.45;
        reason = `必须拿下「${tile.name}」以阻止对手形成垄断！`;
      } else {
        multiplier *= 0.92;
      }
    }
  } else if (tile.type === 'railroad') {
    const owned = getOwnedRailroadCount(state, playerId);
    const alreadyOwnedHere = prop?.ownerId === playerId;
    const othersOwned = alreadyOwnedHere ? owned - 1 : owned;
    const railBonus = [1.05, 1.25, 1.48, 1.75][Math.min(othersOwned, 3)];
    multiplier *= difficulty >= 3 ? railBonus : 1.05;
    reason =
      othersOwned > 0
        ? `联运第 ${othersOwned + 1} 座车站，现金流稳定回报高。`
        : '车站前期租金稳定，具备长期现金流价值。';
  } else if (tile.type === 'utility') {
    const owned = getOwnedUtilityCount(state, playerId);
    const alreadyOwnedHere = prop?.ownerId === playerId;
    const hasOther = (alreadyOwnedHere ? owned - 1 : owned) >= 1;
    multiplier *= hasOther ? 1.22 : difficulty >= 4 ? 0.85 : 0.95;
    reason = hasOther ? '集齐双公用事业可触发 10 倍骰子租金。' : '公用事业前期性价比一般。';
  }

  // Discount if currently mortgaged
  if (prop?.isMortgaged) {
    const mortgageVal = tile.mortgageValue ?? Math.floor(basePrice / 2);
    const unmortgageFee = Math.ceil(mortgageVal * (1 + state.rules.mortgageInterestRate));
    const adjusted = Math.max(30, Math.round(basePrice * multiplier - unmortgageFee * 0.65));
    return { value: adjusted, completesMonopoly, blocksMonopoly, reason };
  }

  // Include building value if evaluating already owned built property
  const buildingBonus = (prop?.buildings ?? 0) * (tile.houseCost ?? 0);
  const player = getPlayerById(state, playerId);
  if (player && difficulty >= 4 && tile.type === 'property' && tile.colorGroup) {
    if (ownsFullColorGroup(state, playerId, tile.colorGroup)) {
      multiplier *= 1.35;
    }
  }

  return {
    value: Math.round(basePrice * multiplier + buildingBonus),
    completesMonopoly,
    blocksMonopoly,
    reason,
  };
}
