import { getTileAt } from '../data/board';
import type { GameState } from '../types/game';
import { payToBank } from './finance';
import { appendLog, getActivePlayers, getPlayerById } from './gameState';

export function startAuction(state: GameState, tilePosition: number): { ok: boolean; error?: string } {
  const prop = state.properties[tilePosition];
  const tile = getTileAt(tilePosition);

  if (!prop || prop.ownerId !== null || tile.purchasePrice === undefined) {
    return { ok: false, error: '该地产无法发起拍卖' };
  }

  const activePlayers = getActivePlayers(state);
  if (activePlayers.length === 0) {
    return { ok: false, error: '没有可参与拍卖的玩家' };
  }

  // Order bidders starting with current player so everyone including the declining player can participate
  const orderedIds: string[] = [];
  for (let offset = 0; offset < state.players.length; offset += 1) {
    const idx = (state.currentPlayerIndex + offset) % state.players.length;
    const p = state.players[idx];
    if (!p.isBankrupt) {
      orderedIds.push(p.id);
    }
  }

  state.pendingPurchasePosition = null;
  state.auction = {
    tilePosition,
    propertyId: tile.id,
    currentBid: 0,
    highestBidderId: null,
    activeBidderIds: orderedIds,
    currentBidderIndex: 0,
    passedPlayerIds: [],
    minIncrement: 10,
    history: [],
  };
  state.phase = 'auction';

  appendLog(
    state,
    'auction',
    `「${tile.name}」（标价 $${tile.purchasePrice}）进入公开拍卖！所有未破产玩家均可出价。`
  );
  return { ok: true };
}

export function getCurrentAuctionBidderId(state: GameState): string | null {
  if (!state.auction || state.auction.activeBidderIds.length === 0) return null;
  const idx = state.auction.currentBidderIndex % state.auction.activeBidderIds.length;
  return state.auction.activeBidderIds[idx] ?? null;
}

export function getMinimumNextBid(state: GameState): number {
  if (!state.auction) return 10;
  return state.auction.highestBidderId === null
    ? 10
    : state.auction.currentBid + state.auction.minIncrement;
}

function finalizeAuction(state: GameState): void {
  const auction = state.auction;
  if (!auction) return;

  const tile = getTileAt(auction.tilePosition);
  const prop = state.properties[auction.tilePosition];

  if (auction.highestBidderId && auction.currentBid > 0) {
    const winner = getPlayerById(state, auction.highestBidderId);
    if (winner && !winner.isBankrupt && winner.cash >= auction.currentBid) {
      payToBank(state, winner.id, auction.currentBid, `拍卖竞得地产：${tile.name}`, {
        tilePosition: auction.tilePosition,
      });
      prop.ownerId = winner.id;
      prop.buildings = 0;
      prop.isMortgaged = false;
      winner.stats.propertiesBought += 1;
      appendLog(
        state,
        'auction',
        `拍卖成交！${winner.name} 以 $${auction.currentBid} 拍得「${tile.name}」。`,
        winner.id
      );
    } else {
      appendLog(state, 'auction', `「${tile.name}」拍卖因出价方资金异常流拍。`);
    }
  } else {
    appendLog(state, 'auction', `无人出价，「${tile.name}」流拍，仍归银行所有。`);
  }

  state.auction = null;
  state.phase = state.canRollAgain ? 'extra_roll' : 'turn_end';
}

export function placeAuctionBid(
  state: GameState,
  playerId: string,
  amount: number
): { ok: boolean; error?: string; finished?: boolean } {
  const auction = state.auction;
  if (state.phase !== 'auction' || !auction) {
    return { ok: false, error: '当前不在拍卖阶段' };
  }

  const expectedId = getCurrentAuctionBidderId(state);
  if (expectedId !== playerId) {
    return { ok: false, error: '尚未轮到该玩家出价' };
  }

  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) {
    return { ok: false, error: '无效竞拍者' };
  }

  const minBid = getMinimumNextBid(state);
  if (!Number.isFinite(amount) || amount < minBid) {
    return { ok: false, error: `出价不得低于 $${minBid}` };
  }
  if (amount > player.cash) {
    return { ok: false, error: `出价超过持有现金（$${player.cash}）` };
  }

  auction.currentBid = Math.floor(amount);
  auction.highestBidderId = player.id;
  auction.history.push({ playerId: player.id, action: 'bid', amount: auction.currentBid });

  appendLog(
    state,
    'auction',
    `${player.name} 出价 $${auction.currentBid} 竞拍「${getTileAt(auction.tilePosition).name}」。`,
    player.id
  );

  // If this player is the sole remaining active bidder, they win immediately
  if (auction.activeBidderIds.length <= 1) {
    finalizeAuction(state);
    return { ok: true, finished: true };
  }

  auction.currentBidderIndex = (auction.currentBidderIndex + 1) % auction.activeBidderIds.length;
  return { ok: true, finished: false };
}

export function passAuctionBid(
  state: GameState,
  playerId: string
): { ok: boolean; error?: string; finished?: boolean } {
  const auction = state.auction;
  if (state.phase !== 'auction' || !auction) {
    return { ok: false, error: '当前不在拍卖阶段' };
  }

  const expectedId = getCurrentAuctionBidderId(state);
  if (expectedId !== playerId) {
    return { ok: false, error: '尚未轮到该玩家表态' };
  }

  const player = getPlayerById(state, playerId);
  const idx = auction.activeBidderIds.indexOf(playerId);
  if (idx >= 0) {
    auction.activeBidderIds.splice(idx, 1);
  }
  if (!auction.passedPlayerIds.includes(playerId)) {
    auction.passedPlayerIds.push(playerId);
  }
  auction.history.push({ playerId, action: 'pass' });

  if (player) {
    appendLog(state, 'auction', `${player.name} 退出本轮竞拍。`, player.id);
  }

  // Case 1: Nobody left active
  if (auction.activeBidderIds.length === 0) {
    finalizeAuction(state);
    return { ok: true, finished: true };
  }

  // Case 2: Only 1 active bidder left and they are already the highest bidder -> immediate win
  if (
    auction.activeBidderIds.length === 1 &&
    auction.highestBidderId === auction.activeBidderIds[0]
  ) {
    finalizeAuction(state);
    return { ok: true, finished: true };
  }

  // Keep index valid after splicing
  auction.currentBidderIndex = idx % auction.activeBidderIds.length;
  return { ok: true, finished: false };
}
