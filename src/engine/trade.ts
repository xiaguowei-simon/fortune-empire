import { getTileAt } from '../data/board';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import type { ColorGroup, GameState, TradeOffer } from '../types/game';
import { payToBank, transferBetweenPlayers } from './finance';
import { appendLog, getPlayerById, nextUid } from './gameState';
import { getMortgageTransferInterest } from './mortgage';
import { colorGroupHasBuildings, ownsFullColorGroup } from './property';

export interface TradePreview {
  valid: boolean;
  errors: string[];
  fromCashDelta: number;
  toCashDelta: number;
  fromMortgageTransferFee: number;
  toMortgageTransferFee: number;
  fromNewMonopolies: ColorGroup[];
  toNewMonopolies: ColorGroup[];
  fromBrokenMonopolies: ColorGroup[];
  toBrokenMonopolies: ColorGroup[];
  mortgagedPositionsInvolved: number[];
}

export function previewTradeOffer(state: GameState, offer: TradeOffer): TradePreview {
  const errors: string[] = [];
  const from = getPlayerById(state, offer.fromPlayerId);
  const to = getPlayerById(state, offer.toPlayerId);

  if (!state.rules.enableTrading) {
    errors.push('当前对局规则已关闭玩家交易');
  }
  if (!from || !to || from.isBankrupt || to.isBankrupt) {
    errors.push('交易双方必须均为未破产玩家');
  }
  if (offer.fromPlayerId === offer.toPlayerId) {
    errors.push('不能与自己发起交易');
  }

  const offeredProps = [...new Set(offer.offeredPropertyPositions)];
  const requestedProps = [...new Set(offer.requestedPropertyPositions)];

  if (
    offeredProps.length === 0 &&
    requestedProps.length === 0 &&
    offer.offeredCash === 0 &&
    offer.requestedCash === 0 &&
    offer.offeredJailCards === 0 &&
    offer.requestedJailCards === 0
  ) {
    errors.push('交易内容不能为空');
  }

  if (offer.offeredCash < 0 || offer.requestedCash < 0) {
    errors.push('现金金额不能为负数');
  }

  const mortgagedPositionsInvolved: number[] = [];
  let toMortgageTransferFee = 0; // Fee paid by `to` for receiving mortgaged properties from `from`
  let fromMortgageTransferFee = 0; // Fee paid by `from` for receiving mortgaged properties from `to`

  for (const pos of offeredProps) {
    const prop = state.properties[pos];
    const tile = getTileAt(pos);
    if (!prop || prop.ownerId !== offer.fromPlayerId) {
      errors.push(`发起方并不拥有「${tile.name}」`);
      continue;
    }
    if (tile.type === 'property' && tile.colorGroup && colorGroupHasBuildings(state, tile.colorGroup)) {
      errors.push(`「${tile.name}」所属颜色组仍有建筑，须先出售建筑后再交易`);
    }
    if (prop.isMortgaged) {
      mortgagedPositionsInvolved.push(pos);
      toMortgageTransferFee += getMortgageTransferInterest(state, pos);
    }
  }

  for (const pos of requestedProps) {
    const prop = state.properties[pos];
    const tile = getTileAt(pos);
    if (!prop || prop.ownerId !== offer.toPlayerId) {
      errors.push(`对方并不拥有「${tile.name}」`);
      continue;
    }
    if (tile.type === 'property' && tile.colorGroup && colorGroupHasBuildings(state, tile.colorGroup)) {
      errors.push(`「${tile.name}」所属颜色组仍有建筑，须先出售建筑后再交易`);
    }
    if (prop.isMortgaged) {
      mortgagedPositionsInvolved.push(pos);
      fromMortgageTransferFee += getMortgageTransferInterest(state, pos);
    }
  }

  if (from && offer.offeredJailCards > from.getOutOfJailCards.length) {
    errors.push('发起方出狱卡数量不足');
  }
  if (to && offer.requestedJailCards > to.getOutOfJailCards.length) {
    errors.push('对方出狱卡数量不足');
  }

  const fromCashDelta = offer.requestedCash - offer.offeredCash - fromMortgageTransferFee;
  const toCashDelta = offer.offeredCash - offer.requestedCash - toMortgageTransferFee;

  if (from && from.cash + fromCashDelta < 0) {
    errors.push(`${from.name} 现金不足以完成此交易（含抵押过户息 $${fromMortgageTransferFee}）`);
  }
  if (to && to.cash + toCashDelta < 0) {
    errors.push(`${to.name} 现金不足以完成此交易（含抵押过户息 $${toMortgageTransferFee}）`);
  }

  // Compute monopolies before and after
  const fromNewMonopolies: ColorGroup[] = [];
  const toNewMonopolies: ColorGroup[] = [];
  const fromBrokenMonopolies: ColorGroup[] = [];
  const toBrokenMonopolies: ColorGroup[] = [];

  if (from && to) {
    for (const group of Object.keys(COLOR_GROUP_POSITIONS) as ColorGroup[]) {
      const positions = COLOR_GROUP_POSITIONS[group];
      const fromHad = ownsFullColorGroup(state, from.id, group);
      const toHad = ownsFullColorGroup(state, to.id, group);

      const ownerAfter = (pos: number): string | null => {
        if (offeredProps.includes(pos)) return to.id;
        if (requestedProps.includes(pos)) return from.id;
        return state.properties[pos]?.ownerId ?? null;
      };

      const fromHasAfter = positions.every((pos) => ownerAfter(pos) === from.id);
      const toHasAfter = positions.every((pos) => ownerAfter(pos) === to.id);

      if (!fromHad && fromHasAfter) fromNewMonopolies.push(group);
      if (fromHad && !fromHasAfter) fromBrokenMonopolies.push(group);
      if (!toHad && toHasAfter) toNewMonopolies.push(group);
      if (toHad && !toHasAfter) toBrokenMonopolies.push(group);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    fromCashDelta,
    toCashDelta,
    fromMortgageTransferFee,
    toMortgageTransferFee,
    fromNewMonopolies,
    toNewMonopolies,
    fromBrokenMonopolies,
    toBrokenMonopolies,
    mortgagedPositionsInvolved,
  };
}

export function proposeTrade(
  state: GameState,
  draft: Omit<TradeOffer, 'id' | 'status' | 'round'>
): { ok: boolean; offer?: TradeOffer; errors?: string[] } {
  const offer: TradeOffer = {
    ...draft,
    id: nextUid('trade'),
    status: 'pending',
    round: state.roundNumber,
  };

  const preview = previewTradeOffer(state, offer);
  if (!preview.valid) {
    return { ok: false, errors: preview.errors };
  }

  state.previousPhase = state.phase;
  state.activeTrade = offer;
  state.phase = 'trade_negotiation';

  const from = getPlayerById(state, offer.fromPlayerId)!;
  const to = getPlayerById(state, offer.toPlayerId)!;
  appendLog(state, 'trade', `${from.name} 向 ${to.name} 发起了资产交易提案。`, from.id);

  return { ok: true, offer };
}

export function executeTrade(state: GameState, offer: TradeOffer): { ok: boolean; errors?: string[] } {
  const preview = previewTradeOffer(state, offer);
  if (!preview.valid) {
    return { ok: false, errors: preview.errors };
  }

  const from = getPlayerById(state, offer.fromPlayerId)!;
  const to = getPlayerById(state, offer.toPlayerId)!;

  // Atomic transfer: cash first (net)
  if (offer.offeredCash > 0) {
    transferBetweenPlayers(state, from.id, to.id, offer.offeredCash, `与 ${to.name} 交易支付现金`);
  }
  if (offer.requestedCash > 0) {
    transferBetweenPlayers(state, to.id, from.id, offer.requestedCash, `与 ${from.name} 交易支付现金`);
  }

  // Properties
  for (const pos of offer.offeredPropertyPositions) {
    state.properties[pos].ownerId = to.id;
  }
  for (const pos of offer.requestedPropertyPositions) {
    state.properties[pos].ownerId = from.id;
  }

  // Classic mortgage transfer 10% interest fee (keeps mortgage active; recipient can unmortgage later at principal)
  if (preview.fromMortgageTransferFee > 0) {
    payToBank(state, from.id, preview.fromMortgageTransferFee, '受让已抵押地产支付过户利息', {
      addToFreeParking: false,
    });
  }
  if (preview.toMortgageTransferFee > 0) {
    payToBank(state, to.id, preview.toMortgageTransferFee, '受让已抵押地产支付过户利息', {
      addToFreeParking: false,
    });
  }

  // Jail cards
  for (let i = 0; i < offer.offeredJailCards; i += 1) {
    const card = from.getOutOfJailCards.shift();
    if (card) to.getOutOfJailCards.push(card);
  }
  for (let i = 0; i < offer.requestedJailCards; i += 1) {
    const card = to.getOutOfJailCards.shift();
    if (card) from.getOutOfJailCards.push(card);
  }

  from.stats.tradesCompleted += 1;
  to.stats.tradesCompleted += 1;

  offer.status = 'accepted';
  state.activeTrade = null;
  state.phase = state.previousPhase ?? 'turn_end';
  state.previousPhase = undefined;

  const fromItems = [
    ...offer.offeredPropertyPositions.map((p) => getTileAt(p).name),
    ...(offer.offeredCash > 0 ? [`$${offer.offeredCash}`] : []),
    ...(offer.offeredJailCards > 0 ? [`出狱卡×${offer.offeredJailCards}`] : []),
  ];
  const toItems = [
    ...offer.requestedPropertyPositions.map((p) => getTileAt(p).name),
    ...(offer.requestedCash > 0 ? [`$${offer.requestedCash}`] : []),
    ...(offer.requestedJailCards > 0 ? [`出狱卡×${offer.requestedJailCards}`] : []),
  ];

  appendLog(
    state,
    'trade',
    `交易达成！${from.name}（交付：${fromItems.join('、') || '无'}）⇄ ${to.name}（交付：${toItems.join('、') || '无'}）。`,
    from.id
  );
  return { ok: true };
}

export function rejectTrade(state: GameState, reason?: string): void {
  if (!state.activeTrade) return;
  const from = getPlayerById(state, state.activeTrade.fromPlayerId);
  const to = getPlayerById(state, state.activeTrade.toPlayerId);
  state.activeTrade.status = 'rejected';
  appendLog(
    state,
    'trade',
    `${to?.name ?? '对方'} 拒绝了 ${from?.name ?? '发起方'} 的交易提案${reason ? `（${reason}）` : ''}。`,
    to?.id
  );
  state.activeTrade = null;
  state.phase = state.previousPhase ?? 'turn_end';
  state.previousPhase = undefined;
}
