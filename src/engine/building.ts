import { getTileAt } from '../data/board';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import type { GameState } from '../types/game';
import { collectFromBank, payToBank } from './finance';
import { appendLog, getPlayerById } from './gameState';
import { colorGroupHasMortgaged, ownsFullColorGroup } from './property';

export function canBuildOnProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; reason?: string } {
  const player = getPlayerById(state, playerId);
  const prop = state.properties[position];
  const tile = getTileAt(position);

  if (!player || player.isBankrupt) return { ok: false, reason: '无效玩家' };
  if (!prop || tile.type !== 'property' || !tile.colorGroup || !tile.houseCost) {
    return { ok: false, reason: '该地块不可建造建筑' };
  }
  if (prop.ownerId !== playerId) return { ok: false, reason: '并非您拥有的地产' };
  if (!ownsFullColorGroup(state, playerId, tile.colorGroup)) {
    return { ok: false, reason: '需拥有完整颜色组才可开发' };
  }
  if (colorGroupHasMortgaged(state, tile.colorGroup)) {
    return { ok: false, reason: '同颜色组存在已抵押地产，请先赎回' };
  }
  if (prop.buildings >= 5) return { ok: false, reason: '已升级为最高级酒店' };
  if (player.cash < tile.houseCost) {
    return { ok: false, reason: `现金不足（需要 $${tile.houseCost}）` };
  }

  // Even building rule: target must be at the minimum level in its color group
  const groupPositions = COLOR_GROUP_POSITIONS[tile.colorGroup];
  const minLevel = Math.min(...groupPositions.map((pos) => state.properties[pos].buildings));
  if (prop.buildings > minLevel) {
    return { ok: false, reason: '须遵循均衡建设原则，请先升级同组建筑更少的地块' };
  }

  // Bank building inventory check
  if (state.rules.enableBuildingInventory) {
    if (prop.buildings === 4) {
      if (state.bankHotels <= 0) {
        return { ok: false, reason: '银行酒店库存不足（上限 12 座）' };
      }
    } else if (state.bankHouses <= 0) {
      return { ok: false, reason: '银行房屋库存不足（上限 32 栋）' };
    }
  }

  return { ok: true };
}

export function buildOnProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; error?: string } {
  const check = canBuildOnProperty(state, playerId, position);
  if (!check.ok) return { ok: false, error: check.reason };

  const player = getPlayerById(state, playerId)!;
  const prop = state.properties[position];
  const tile = getTileAt(position);
  const cost = tile.houseCost!;

  if (!payToBank(state, playerId, cost, `建造建筑：${tile.name}`, { tilePosition: position })) {
    return { ok: false, error: '现金不足' };
  }

  if (prop.buildings === 4) {
    // Upgrade 4 houses -> 1 hotel, returning 4 houses to bank
    prop.buildings = 5;
    if (state.rules.enableBuildingInventory) {
      state.bankHotels -= 1;
      state.bankHouses += 4;
    }
    player.stats.hotelsBuilt += 1;
    appendLog(
      state,
      'property',
      `${player.name} 在「${tile.name}」升级为 1 座酒店（花费 $${cost}）。`,
      player.id
    );
  } else {
    prop.buildings += 1;
    if (state.rules.enableBuildingInventory) {
      state.bankHouses -= 1;
    }
    player.stats.housesBuilt += 1;
    appendLog(
      state,
      'property',
      `${player.name} 在「${tile.name}」建造了第 ${prop.buildings} 栋房屋（花费 $${cost}）。`,
      player.id
    );
  }

  return { ok: true };
}

export function canSellBuildingOnProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; reason?: string; requiresBulkDowngrade?: boolean } {
  const player = getPlayerById(state, playerId);
  const prop = state.properties[position];
  const tile = getTileAt(position);

  if (!player || player.isBankrupt) return { ok: false, reason: '无效玩家' };
  if (!prop || tile.type !== 'property' || !tile.colorGroup || !tile.houseCost) {
    return { ok: false, reason: '该地块没有可出售建筑' };
  }
  if (prop.ownerId !== playerId) return { ok: false, reason: '并非您拥有的地产' };
  if (prop.buildings <= 0) return { ok: false, reason: '该地块没有建筑' };

  const groupPositions = COLOR_GROUP_POSITIONS[tile.colorGroup];
  const maxLevel = Math.max(...groupPositions.map((pos) => state.properties[pos].buildings));
  if (prop.buildings < maxLevel) {
    return { ok: false, reason: '须遵循均衡出售原则，请先出售同组建筑最多的地块' };
  }

  if (prop.buildings === 5 && state.rules.enableBuildingInventory && state.bankHouses < 4) {
    return {
      ok: true,
      requiresBulkDowngrade: true,
      reason: '银行房屋库存不足 4 栋，出售酒店将按库存直接降级并返还对应差额。',
    };
  }

  return { ok: true };
}

export function sellBuildingOnProperty(
  state: GameState,
  playerId: string,
  position: number
): { ok: boolean; refunded?: number; error?: string } {
  const check = canSellBuildingOnProperty(state, playerId, position);
  if (!check.ok) return { ok: false, error: check.reason };

  const player = getPlayerById(state, playerId)!;
  const prop = state.properties[position];
  const tile = getTileAt(position);
  const halfCost = Math.floor(tile.houseCost! / 2);

  if (prop.buildings === 5) {
    if (!state.rules.enableBuildingInventory || state.bankHouses >= 4) {
      prop.buildings = 4;
      if (state.rules.enableBuildingInventory) {
        state.bankHotels += 1;
        state.bankHouses -= 4;
      }
      collectFromBank(state, playerId, halfCost, `出售酒店：${tile.name}`, position);
      appendLog(
        state,
        'money',
        `${player.name} 出售了「${tile.name}」的酒店（降级为 4 栋房屋），获得 $${halfCost}。`,
        player.id
      );
      return { ok: true, refunded: halfCost };
    }

    // Bank does not have 4 houses: downgrade hotel to whatever bank houses are available (0..3) and refund the full difference
    const availableHouses = Math.max(0, Math.min(3, state.bankHouses));
    const levelsSold = 5 - availableHouses;
    const totalRefund = levelsSold * halfCost;
    prop.buildings = availableHouses;
    state.bankHotels += 1;
    state.bankHouses -= availableHouses;
    collectFromBank(
      state,
      playerId,
      totalRefund,
      `银行房屋不足，降级出售「${tile.name}」酒店至 ${availableHouses} 栋房屋`,
      position
    );
    appendLog(
      state,
      'money',
      `${player.name} 因房屋库存紧张将「${tile.name}」酒店直接降级为 ${availableHouses} 栋房屋，获得 $${totalRefund}。`,
      player.id
    );
    return { ok: true, refunded: totalRefund };
  }

  prop.buildings -= 1;
  if (state.rules.enableBuildingInventory) {
    state.bankHouses += 1;
  }
  collectFromBank(state, playerId, halfCost, `出售房屋：${tile.name}`, position);
  appendLog(
    state,
    'money',
    `${player.name} 出售了「${tile.name}」1 栋房屋，获得 $${halfCost}。`,
    player.id
  );
  return { ok: true, refunded: halfCost };
}
