import { getTileAt } from '../data/board';
import { getMinimumNextBid } from '../engine/auction';
import { getPlayerById } from '../engine/gameState';
import { defaultRng, type RngProvider } from '../engine/rng';
import type { AIDifficulty, GameState } from '../types/game';
import {
  evaluatePropertyValue,
  getDesiredCashReserve,
  getGameStage,
} from './aiValuation';

export function decidePropertyPurchase(
  state: GameState,
  playerId: string,
  position: number,
  difficulty: AIDifficulty,
  rng: RngProvider = defaultRng
): { buy: boolean; thought: string } {
  const player = getPlayerById(state, playerId)!;
  const tile = getTileAt(position);
  const price = tile.purchasePrice ?? 0;

  if (player.cash < price) {
    return { buy: false, thought: `现金不足 $${price}，无法购入「${tile.name}」。` };
  }

  const evalRes = evaluatePropertyValue(state, position, playerId, difficulty);
  const reserve = getDesiredCashReserve(state, playerId, difficulty);
  const cashAfter = player.cash - price;
  const stage = getGameStage(state);

  // Level 1 novice: simple + slightly random
  if (difficulty === 1) {
    const buy = cashAfter >= 50 && rng.next() > 0.22;
    return {
      buy,
      thought: buy
        ? `手头现金够用，先买下「${tile.name}」试试看。`
        : `这次先保留一点现金，暂时放弃「${tile.name}」。`,
    };
  }

  // Always buy if completing or blocking a monopoly and cash stays non-negative
  if (evalRes.completesMonopoly) {
    return { buy: true, thought: evalRes.reason };
  }
  if (evalRes.blocksMonopoly && difficulty >= 3 && cashAfter >= 30) {
    return { buy: true, thought: evalRes.reason };
  }

  // Early game expansion: generally buy good properties if cash buffer is acceptable
  if (stage === 'early' && cashAfter >= Math.round(reserve * 0.45) && evalRes.value >= price * 0.85) {
    return { buy: true, thought: evalRes.reason };
  }

  // Mid/Late game: preserve liquidity unless value strongly beats price
  if (cashAfter >= reserve && evalRes.value >= price * 0.95) {
    return { buy: true, thought: evalRes.reason };
  }

  if (cashAfter < reserve * 0.5 && !evalRes.completesMonopoly && !evalRes.blocksMonopoly) {
    return {
      buy: false,
      thought: `购买「${tile.name}」后现金仅剩 $${cashAfter}，为了防止资金链断裂暂不直接购买。`,
    };
  }

  const shouldBuy = evalRes.value >= price * (difficulty >= 4 ? 1.0 : 0.95);
  return {
    buy: shouldBuy,
    thought: shouldBuy
      ? evalRes.reason
      : `「${tile.name}」当前战略性价比不高，转入拍卖观望。`,
  };
}

export function decideAuctionBid(
  state: GameState,
  playerId: string,
  difficulty: AIDifficulty,
  rng: RngProvider = defaultRng
): { bidAmount: number | null; thought: string } {
  const auction = state.auction;
  if (!auction) return { bidAmount: null, thought: '当前无拍卖。' };

  const player = getPlayerById(state, playerId)!;
  const minBid = getMinimumNextBid(state);
  const tile = getTileAt(auction.tilePosition);

  if (player.cash < minBid) {
    return {
      bidAmount: null,
      thought: `当前现金不足（仅剩 $${player.cash}），暂时不参与竞拍。`,
    };
  }

  const evalRes = evaluatePropertyValue(state, auction.tilePosition, playerId, difficulty);
  const reserve = getDesiredCashReserve(state, playerId, difficulty);

  // Max willingness to pay
  const strategicCap =
    evalRes.completesMonopoly || evalRes.blocksMonopoly
      ? Math.min(player.cash, Math.round(evalRes.value * (difficulty >= 4 ? 1.1 : 1.0)))
      : Math.min(
          Math.max(0, player.cash - Math.round(reserve * (difficulty >= 4 ? 0.65 : 0.35))),
          Math.round(evalRes.value * (difficulty === 1 ? 0.85 + rng.next() * 0.3 : 0.98))
        );

  if (minBid > strategicCap) {
    return {
      bidAmount: null,
      thought: `「${tile.name}」叫价已高于我的心理估值（上限 $${Math.max(0, strategicCap)}），退出竞拍。`,
    };
  }

  // Bid cleanly by minimum increment (or a small jump at high difficulty to intimidate)
  const jump =
    difficulty >= 4 && strategicCap - minBid >= 40 && rng.next() > 0.6 ? 20 : 0;
  const bid = Math.min(player.cash, Math.min(strategicCap, minBid + jump));

  return {
    bidAmount: Math.max(minBid, Math.floor(bid / 10) * 10 || minBid),
    thought: evalRes.completesMonopoly
      ? `志在必得！出价 $${bid} 争夺「${tile.name}」完成垄断。`
      : `价格仍在合理区间，出价 $${bid} 竞拍「${tile.name}」。`,
  };
}
