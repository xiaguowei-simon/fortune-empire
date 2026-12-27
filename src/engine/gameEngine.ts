import { getTileAt } from '../data/board';
import type { DiceRoll, GameState, TradeOffer } from '../types/game';
import {
  passAuctionBid,
  placeAuctionBid,
  startAuction,
} from './auction';
import {
  createPendingDebt,
  declareBankruptcy,
  finishGameByNetWorth,
  settlePendingDebt,
} from './bankruptcy';
import { buildOnProperty, sellBuildingOnProperty } from './building';
import { applyActiveCardEffect, drawCard } from './cards';
import { claimFreeParkingPool, payToBank, transferBetweenPlayers } from './finance';
import {
  appendLog,
  cloneState,
  getCurrentPlayer,
  getPlayerById,
} from './gameState';
import {
  attemptRollOutOfJail,
  payBailToLeaveJail,
  sendPlayerToJail,
  useGetOutOfJailCard,
} from './jail';
import { mortgageProperty, unmortgageProperty } from './mortgage';
import { movePlayerBySteps, rollTwoDice } from './movement';
import { buyPropertyFromBank } from './property';
import { calculateRent } from './rent';
import { defaultRng, type RngProvider } from './rng';
import { executeTrade, proposeTrade, rejectTrade } from './trade';
import { advanceToNextTurn, rollForTurnOrder } from './turnManager';
import {
  canEndTurn,
  canInitiateTrade,
  canManageAssets,
  canRollInCurrentPhase,
} from './validation';

export type GameAction =
  | { type: 'ROLL_FOR_ORDER' }
  | { type: 'ROLL_DICE'; forcedRoll?: DiceRoll }
  | { type: 'BUY_PROPERTY' }
  | { type: 'DECLINE_PROPERTY' }
  | { type: 'AUCTION_BID'; playerId: string; amount: number }
  | { type: 'AUCTION_PASS'; playerId: string }
  | { type: 'RESOLVE_CARD' }
  | { type: 'JAIL_PAY_BAIL' }
  | { type: 'JAIL_USE_CARD' }
  | { type: 'JAIL_ROLL_DOUBLES'; forcedRoll?: DiceRoll }
  | { type: 'BUILD_HOUSE'; playerId: string; position: number }
  | { type: 'SELL_BUILDING'; playerId: string; position: number }
  | { type: 'MORTGAGE_PROPERTY'; playerId: string; position: number }
  | { type: 'UNMORTGAGE_PROPERTY'; playerId: string; position: number }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id' | 'status' | 'round'> }
  | { type: 'ACCEPT_TRADE' }
  | { type: 'REJECT_TRADE'; reason?: string }
  | { type: 'SETTLE_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY'; playerId: string }
  | { type: 'END_TURN' }
  | { type: 'FINISH_EARLY' }
  | { type: 'SET_AI_THOUGHT'; thought: string | null };

export interface DispatchResult {
  state: GameState;
  ok: boolean;
  error?: string;
}

const MAX_CARD_CHAIN_DEPTH = 3;

export function resolveCurrentTile(state: GameState): void {
  const player = getCurrentPlayer(state);
  if (!player || player.isBankrupt) {
    state.phase = 'turn_end';
    return;
  }

  const tile = getTileAt(player.position);
  const postPhase = state.canRollAgain ? 'extra_roll' : 'turn_end';

  switch (tile.type) {
    case 'go': {
      state.specialRentModifier = null;
      state.phase = postPhase;
      return;
    }

    case 'free_parking': {
      state.specialRentModifier = null;
      claimFreeParkingPool(state, player.id);
      state.phase = postPhase;
      return;
    }

    case 'jail': {
      state.specialRentModifier = null;
      appendLog(state, 'info', `${player.name} 路过监狱（只是探访）。`, player.id);
      state.phase = postPhase;
      return;
    }

    case 'go_to_jail': {
      state.specialRentModifier = null;
      if (state.rules.enableJailRules) {
        sendPlayerToJail(state, player.id, '停留在「前往监狱」格');
      } else {
        appendLog(state, 'info', '本局已关闭监狱规则，跳过入狱。', player.id);
        state.phase = postPhase;
      }
      return;
    }

    case 'tax': {
      state.specialRentModifier = null;
      const taxAmount = tile.taxAmount ?? 100;
      if (player.cash >= taxAmount) {
        payToBank(state, player.id, taxAmount, `缴纳${tile.name}`, {
          tilePosition: tile.position,
          addToFreeParking: true,
        });
        appendLog(state, 'money', `${player.name} 缴纳「${tile.name}」$${taxAmount}。`, player.id);
        state.phase = postPhase;
      } else {
        createPendingDebt(
          state,
          player.id,
          'bank',
          taxAmount,
          `缴纳${tile.name}`,
          postPhase,
          tile.position
        );
      }
      return;
    }

    case 'chance':
    case 'community': {
      state.specialRentModifier = null;
      if (state.cardChainDepth >= MAX_CARD_CHAIN_DEPTH) {
        appendLog(state, 'info', '为防止事件链无限循环，本次跳过连锁抽卡。', player.id);
        state.phase = postPhase;
        return;
      }
      state.cardChainDepth += 1;
      const drawn = drawCard(state, tile.type);
      if (!drawn) {
        state.phase = postPhase;
      }
      return;
    }

    case 'property':
    case 'railroad':
    case 'utility': {
      const prop = state.properties[tile.position];
      if (!prop || prop.ownerId === null) {
        state.specialRentModifier = null;
        const price = tile.purchasePrice ?? 0;
        if (player.cash >= price) {
          state.pendingPurchasePosition = tile.position;
          state.phase = 'purchase_decision';
        } else if (state.rules.enableAuctions) {
          appendLog(
            state,
            'auction',
            `${player.name} 现金不足 $${price} 购买「${tile.name}」，自动进入拍卖流程。`,
            player.id
          );
          startAuction(state, tile.position);
        } else {
          appendLog(
            state,
            'info',
            `${player.name} 现金不足购买「${tile.name}」（本局未开启拍卖）。`,
            player.id
          );
          state.phase = postPhase;
        }
        return;
      }

      if (prop.ownerId === player.id) {
        state.specialRentModifier = null;
        appendLog(state, 'info', `${player.name} 回到自有地产「${tile.name}」，无需支付租金。`, player.id);
        state.phase = postPhase;
        return;
      }

      if (prop.isMortgaged) {
        state.specialRentModifier = null;
        appendLog(state, 'info', `「${tile.name}」处于抵押状态，免收租金。`, player.id);
        state.phase = postPhase;
        return;
      }

      const rentInfo = calculateRent(state, tile.position, player.id);
      state.specialRentModifier = null;
      const owner = getPlayerById(state, prop.ownerId);

      if (rentInfo.amount <= 0 || !owner || owner.isBankrupt) {
        state.phase = postPhase;
        return;
      }

      if (player.cash >= rentInfo.amount) {
        transferBetweenPlayers(state, player.id, owner.id, rentInfo.amount, rentInfo.reason, {
          tilePosition: tile.position,
          isRent: true,
        });
        appendLog(
          state,
          'money',
          `${player.name} 向 ${owner.name} 支付租金 $${rentInfo.amount}（${rentInfo.reason}）。`,
          player.id
        );
        state.phase = postPhase;
      } else {
        createPendingDebt(
          state,
          player.id,
          owner.id,
          rentInfo.amount,
          rentInfo.reason,
          postPhase,
          tile.position
        );
      }
      return;
    }
  }
}

export function dispatchGameAction(
  prevState: GameState,
  action: GameAction,
  rng: RngProvider = defaultRng
): DispatchResult {
  const state = cloneState(prevState);

  switch (action.type) {
    case 'SET_AI_THOUGHT': {
      state.aiThought = action.thought;
      return { state, ok: true };
    }

    case 'ROLL_FOR_ORDER': {
      if (state.phase !== 'determine_order') {
        return { state: prevState, ok: false, error: '当前不在决定顺序阶段' };
      }
      rollForTurnOrder(state, rng);
      return { state, ok: true };
    }

    case 'ROLL_DICE': {
      const check = canRollInCurrentPhase(state);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };

      const player = getCurrentPlayer(state);
      const roll = action.forcedRoll ?? rollTwoDice(rng);
      state.lastDice = roll;
      state.cardChainDepth = 0;
      state.specialRentModifier = null;

      appendLog(
        state,
        'move',
        `${player.name} 掷出 ${roll.die1} + ${roll.die2} = ${roll.total}${roll.isDoubles ? '（对子！）' : ''}。`,
        player.id
      );

      if (roll.isDoubles) {
        state.consecutiveDoubles += 1;
        if (state.consecutiveDoubles >= 3 && state.rules.enableJailRules) {
          sendPlayerToJail(state, player.id, '连续三次掷出对子');
          return { state, ok: true };
        }
        state.canRollAgain = true;
      } else {
        state.consecutiveDoubles = 0;
        state.canRollAgain = false;
      }

      movePlayerBySteps(state, player.id, roll.total, { collectGoSalary: true });
      resolveCurrentTile(state);
      return { state, ok: true };
    }

    case 'BUY_PROPERTY': {
      if (state.phase !== 'purchase_decision' || state.pendingPurchasePosition === null) {
        return { state: prevState, ok: false, error: '当前没有待购买的地产' };
      }
      const player = getCurrentPlayer(state);
      const res = buyPropertyFromBank(state, player.id, state.pendingPurchasePosition);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };

      state.pendingPurchasePosition = null;
      state.phase = state.canRollAgain ? 'extra_roll' : 'turn_end';
      return { state, ok: true };
    }

    case 'DECLINE_PROPERTY': {
      if (state.phase !== 'purchase_decision' || state.pendingPurchasePosition === null) {
        return { state: prevState, ok: false, error: '当前没有待购买的地产' };
      }
      const pos = state.pendingPurchasePosition;
      const player = getCurrentPlayer(state);
      const tile = getTileAt(pos);
      state.pendingPurchasePosition = null;

      if (state.rules.enableAuctions) {
        appendLog(state, 'auction', `${player.name} 放弃原价购买「${tile.name}」，转入拍卖！`, player.id);
        startAuction(state, pos);
      } else {
        appendLog(state, 'info', `${player.name} 放弃购买「${tile.name}」。`, player.id);
        state.phase = state.canRollAgain ? 'extra_roll' : 'turn_end';
      }
      return { state, ok: true };
    }

    case 'AUCTION_BID': {
      const res = placeAuctionBid(state, action.playerId, action.amount);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'AUCTION_PASS': {
      const res = passAuctionBid(state, action.playerId);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'RESOLVE_CARD': {
      if (state.phase !== 'card_event' || !state.activeCard) {
        return { state: prevState, ok: false, error: '当前没有待结算的卡牌' };
      }
      const outcome = applyActiveCardEffect(state);
      if (outcome.movedToTile) {
        resolveCurrentTile(state);
      }
      return { state, ok: true };
    }

    case 'JAIL_PAY_BAIL': {
      if (state.phase !== 'jail_decision') {
        return { state: prevState, ok: false, error: '当前不在监狱决策阶段' };
      }
      const player = getCurrentPlayer(state);
      const res = payBailToLeaveJail(state, player.id);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'JAIL_USE_CARD': {
      if (state.phase !== 'jail_decision') {
        return { state: prevState, ok: false, error: '当前不在监狱决策阶段' };
      }
      const player = getCurrentPlayer(state);
      const res = useGetOutOfJailCard(state, player.id);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'JAIL_ROLL_DOUBLES': {
      if (state.phase !== 'jail_decision') {
        return { state: prevState, ok: false, error: '当前不在监狱决策阶段' };
      }
      const player = getCurrentPlayer(state);
      const customRng: RngProvider = action.forcedRoll
        ? (() => {
            const values = [(action.forcedRoll.die1 - 0.5) / 6, (action.forcedRoll.die2 - 0.5) / 6];
            let idx = 0;
            return { next: () => values[idx++] ?? 0.5 };
          })()
        : rng;

      const attempt = attemptRollOutOfJail(state, player.id, customRng);
      if (attempt.escaped && !attempt.needsDebtResolution) {
        movePlayerBySteps(state, player.id, attempt.roll.total, { collectGoSalary: true });
        resolveCurrentTile(state);
      } else if (attempt.escaped && attempt.needsDebtResolution) {
        // Move after debt is settled: remember lastDice so SETTLE_DEBT moves & resolves
        movePlayerBySteps(state, player.id, attempt.roll.total, { collectGoSalary: true });
      }
      return { state, ok: true };
    }

    case 'BUILD_HOUSE': {
      const check = canManageAssets(state, action.playerId);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };
      const res = buildOnProperty(state, action.playerId, action.position);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'SELL_BUILDING': {
      const check = canManageAssets(state, action.playerId);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };
      const res = sellBuildingOnProperty(state, action.playerId, action.position);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'MORTGAGE_PROPERTY': {
      const check = canManageAssets(state, action.playerId);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };
      const res = mortgageProperty(state, action.playerId, action.position);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'UNMORTGAGE_PROPERTY': {
      const check = canManageAssets(state, action.playerId);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };
      const res = unmortgageProperty(state, action.playerId, action.position);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'PROPOSE_TRADE': {
      const check = canInitiateTrade(state, action.offer.fromPlayerId);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };
      const res = proposeTrade(state, action.offer);
      if (!res.ok) return { state: prevState, ok: false, error: res.errors?.join('；') };
      return { state, ok: true };
    }

    case 'ACCEPT_TRADE': {
      if (state.phase !== 'trade_negotiation' || !state.activeTrade) {
        return { state: prevState, ok: false, error: '当前无进行中的交易提案' };
      }
      const res = executeTrade(state, state.activeTrade);
      if (!res.ok) return { state: prevState, ok: false, error: res.errors?.join('；') };
      return { state, ok: true };
    }

    case 'REJECT_TRADE': {
      if (state.phase !== 'trade_negotiation' || !state.activeTrade) {
        return { state: prevState, ok: false, error: '当前无进行中的交易提案' };
      }
      rejectTrade(state, action.reason);
      return { state, ok: true };
    }

    case 'SETTLE_DEBT': {
      if (state.phase !== 'debt_resolution' || !state.pendingDebt) {
        return { state: prevState, ok: false, error: '当前无待处理债务' };
      }
      const returnPhase = state.pendingDebt.returnPhase;
      const res = settlePendingDebt(state);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      if (returnPhase === 'resolving_tile') {
        resolveCurrentTile(state);
      }
      return { state, ok: true };
    }

    case 'DECLARE_BANKRUPTCY': {
      const res = declareBankruptcy(state, action.playerId);
      if (!res.ok) return { state: prevState, ok: false, error: res.error };
      return { state, ok: true };
    }

    case 'END_TURN': {
      const check = canEndTurn(state);
      if (!check.ok) return { state: prevState, ok: false, error: check.reason };
      advanceToNextTurn(state);
      return { state, ok: true };
    }

    case 'FINISH_EARLY': {
      finishGameByNetWorth(state, 'early_finish');
      return { state, ok: true };
    }
  }
}
