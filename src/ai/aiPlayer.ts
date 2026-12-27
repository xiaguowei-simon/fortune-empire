import type { GameAction } from '../engine/gameEngine';
import { getCurrentAuctionBidderId } from '../engine/auction';
import { getCurrentPlayer, getPlayerById } from '../engine/gameState';
import { defaultRng, type RngProvider } from '../engine/rng';
import type { AIDifficulty, GameState } from '../types/game';
import { decideAuctionBid, decidePropertyPurchase } from './aiDecision';
import {
  decideJailAction,
  pickBestBuildingToConstruct,
  pickBestLiquidationForDebt,
  pickBestPropertyToUnmortgage,
} from './aiStrategy';
import { evaluateIncomingTradeForAI, findProactiveTradeForAI } from './aiTrade';

export interface AIDecisionResult {
  action: GameAction;
  thought: string;
}

/**
 * Determine which AI player (if any) needs to act in the current state.
 */
export function getActiveAIActorId(state: GameState): string | null {
  if (state.phase === 'game_over') return null;

  if (state.phase === 'determine_order') {
    // Only auto-roll order if all players are AI; otherwise let human click "掷骰决定先手"
    const allAI = state.players.every((p) => p.isAI);
    return allAI ? state.players[0].id : null;
  }

  if (state.phase === 'auction' && state.auction) {
    const bidderId = getCurrentAuctionBidderId(state);
    if (!bidderId) return null;
    const bidder = getPlayerById(state, bidderId);
    return bidder?.isAI ? bidder.id : null;
  }

  if (state.phase === 'trade_negotiation' && state.activeTrade) {
    const recipient = getPlayerById(state, state.activeTrade.toPlayerId);
    return recipient?.isAI ? recipient.id : null;
  }

  if (state.phase === 'debt_resolution' && state.pendingDebt) {
    const debtor = getPlayerById(state, state.pendingDebt.debtorId);
    return debtor?.isAI ? debtor.id : null;
  }

  const current = getCurrentPlayer(state);
  return current?.isAI && !current.isBankrupt ? current.id : null;
}

// Track recently attempted trade turns in-memory so AI doesn't loop proposing trades on the same turn
const lastTradeAttemptByGame = new Map<string, number>();

export function computeNextAIAction(
  state: GameState,
  actorId: string,
  rng: RngProvider = defaultRng
): AIDecisionResult {
  const player = getPlayerById(state, actorId);
  const difficulty: AIDifficulty = player?.aiDifficulty ?? 3;

  switch (state.phase) {
    case 'determine_order':
      return { action: { type: 'ROLL_FOR_ORDER' }, thought: '掷骰决定本局先后顺序。' };

    case 'jail_decision': {
      const dec = decideJailAction(state, actorId, difficulty);
      return { action: { type: dec.actionType }, thought: dec.thought };
    }

    case 'turn_start':
    case 'extra_roll': {
      // Before rolling, high-level AI may build houses if cash is rich
      if (difficulty >= 3) {
        const buildPick = pickBestBuildingToConstruct(state, actorId, difficulty);
        if (buildPick) {
          return {
            action: { type: 'BUILD_HOUSE', playerId: actorId, position: buildPick.position },
            thought: buildPick.thought,
          };
        }
      }
      return {
        action: { type: 'ROLL_DICE' },
        thought: state.phase === 'extra_roll' ? '掷出对子获得额外机会，继续前进！' : '掷骰子推进本回合。',
      };
    }

    case 'purchase_decision': {
      const pos = state.pendingPurchasePosition;
      if (pos === null) {
        return { action: { type: 'END_TURN' }, thought: '进入回合结算。' };
      }
      const dec = decidePropertyPurchase(state, actorId, pos, difficulty, rng);
      return {
        action: dec.buy ? { type: 'BUY_PROPERTY' } : { type: 'DECLINE_PROPERTY' },
        thought: dec.thought,
      };
    }

    case 'auction': {
      const dec = decideAuctionBid(state, actorId, difficulty, rng);
      if (dec.bidAmount !== null) {
        return {
          action: { type: 'AUCTION_BID', playerId: actorId, amount: dec.bidAmount },
          thought: dec.thought,
        };
      }
      return {
        action: { type: 'AUCTION_PASS', playerId: actorId },
        thought: dec.thought,
      };
    }

    case 'card_event':
      return {
        action: { type: 'RESOLVE_CARD' },
        thought: `执行卡牌「${state.activeCard?.title ?? '事件'}」效果。`,
      };

    case 'trade_negotiation': {
      if (!state.activeTrade) {
        return { action: { type: 'END_TURN' }, thought: '交易已结束。' };
      }
      const evalTrade = evaluateIncomingTradeForAI(state, state.activeTrade, difficulty);
      return {
        action: evalTrade.accept
          ? { type: 'ACCEPT_TRADE' }
          : { type: 'REJECT_TRADE', reason: evalTrade.reason },
        thought: evalTrade.reason,
      };
    }

    case 'debt_resolution': {
      const debt = state.pendingDebt;
      if (!debt || !player) {
        return { action: { type: 'END_TURN' }, thought: '债务已处理。' };
      }
      if (player.cash >= debt.amount) {
        return {
          action: { type: 'SETTLE_DEBT' },
          thought: `已筹齐 $${debt.amount}，立即清偿欠款！`,
        };
      }
      const liq = pickBestLiquidationForDebt(state, actorId);
      if (liq) {
        return {
          action:
            liq.type === 'MORTGAGE_PROPERTY'
              ? { type: 'MORTGAGE_PROPERTY', playerId: actorId, position: liq.position }
              : { type: 'SELL_BUILDING', playerId: actorId, position: liq.position },
          thought: liq.thought,
        };
      }
      return {
        action: { type: 'DECLARE_BANKRUPTCY', playerId: actorId },
        thought: '名下资产已全部变现仍无力偿债，被迫宣告破产。',
      };
    }

    case 'turn_end': {
      // 1. Unmortgage valuable properties if cash allows
      const unmortgagePick = pickBestPropertyToUnmortgage(state, actorId, difficulty);
      if (unmortgagePick) {
        return {
          action: { type: 'UNMORTGAGE_PROPERTY', playerId: actorId, position: unmortgagePick.position },
          thought: unmortgagePick.thought,
        };
      }

      // 2. Build houses/hotels on complete color groups
      const buildPick = pickBestBuildingToConstruct(state, actorId, difficulty);
      if (buildPick) {
        return {
          action: { type: 'BUILD_HOUSE', playerId: actorId, position: buildPick.position },
          thought: buildPick.thought,
        };
      }

      // 3. Proactive trade proposal (at most once every 3 turns per AI to avoid spam)
      const tradeKey = `${state.id}:${actorId}`;
      const lastAttemptTurn = lastTradeAttemptByGame.get(tradeKey) ?? -10;
      if (state.turnNumber - lastAttemptTurn >= 3) {
        const tradePick = findProactiveTradeForAI(state, actorId, difficulty);
        if (tradePick) {
          lastTradeAttemptByGame.set(tradeKey, state.turnNumber);
          return {
            action: { type: 'PROPOSE_TRADE', offer: tradePick.offer },
            thought: tradePick.thought,
          };
        }
      }

      return {
        action: { type: 'END_TURN' },
        thought: '本回合经营完成，移交行动权。',
      };
    }

    default:
      return { action: { type: 'END_TURN' }, thought: '结束本回合。' };
  }
}
