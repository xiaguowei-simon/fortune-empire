import { getTileAt, RAILROAD_POSITIONS, UTILITY_POSITIONS } from '../data/board';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import type { ColorGroup, GameState, PropertyState } from '../types/game';
import { payToBank } from './finance';
import { appendLog, getPlayerById } from './gameState';

export function getPlayerProperties(state: GameState, playerId: string): PropertyState[] {
  return Object.values(state.properties).filter((p) => p.ownerId === playerId);
}

export function ownsFullColorGroup(
  state: GameState,
  playerId: string,
  colorGroup: ColorGroup
): boolean {
  const positions = COLOR_GROUP_POSITIONS[colorGroup];
  if (!positions || positions.length === 0) return false;
  return positions.every((pos) => state.properties[pos]?.ownerId === playerId);
}

export function getOwnedColorGroups(state: GameState, playerId: string): ColorGroup[] {
  const groups: ColorGroup[] = [];
  for (const group of Object.keys(COLOR_GROUP_POSITIONS) as ColorGroup[]) {
    if (ownsFullColorGroup(state, playerId, group)) {
      groups.push(group);
    }
  }
  return groups;
}

export function colorGroupHasBuildings(state: GameState, colorGroup: ColorGroup): boolean {
  return COLOR_GROUP_POSITIONS[colorGroup].some(
    (pos) => (state.properties[pos]?.buildings ?? 0) > 0
  );
}

export function colorGroupHasMortgaged(state: GameState, colorGroup: ColorGroup): boolean {
  return COLOR_GROUP_POSITIONS[colorGroup].some(
    (pos) => state.properties[pos]?.isMortgaged === true
  );
}

export function getOwnedRailroadCount(state: GameState, playerId: string): number {
  return RAILROAD_POSITIONS.filter((pos) => state.properties[pos]?.ownerId === playerId).length;
}

export function getOwnedUtilityCount(state: GameState, playerId: string): number {
  return UTILITY_POSITIONS.filter((pos) => state.properties[pos]?.ownerId === playerId).length;
}

export function buyPropertyFromBank(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; error?: string } {
  const player = getPlayerById(state, playerId);
  const prop = state.properties[position];
  const tile = getTileAt(position);

  if (!player || player.isBankrupt) {
    return { ok: false, error: '无效玩家' };
  }
  if (!prop || tile.purchasePrice === undefined) {
    return { ok: false, error: '该格子不可购买' };
  }
  if (prop.ownerId !== null) {
    return { ok: false, error: '该地产已有所有者' };
  }
  if (player.cash < tile.purchasePrice) {
    return { ok: false, error: '现金不足，无法直接购买' };
  }

  const paid = payToBank(state, playerId, tile.purchasePrice, `购买地产：${tile.name}`, {
    tilePosition: position,
  });
  if (!paid) {
    return { ok: false, error: '扣款失败' };
  }

  prop.ownerId = playerId;
  prop.buildings = 0;
  prop.isMortgaged = false;
  player.stats.propertiesBought += 1;

  appendLog(
    state,
    'property',
    `${player.name} 以 $${tile.purchasePrice} 购入「${tile.name}」。`,
    player.id
  );
  return { ok: true };
}
