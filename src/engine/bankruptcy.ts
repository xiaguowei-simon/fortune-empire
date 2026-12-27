import { getTileAt } from '../data/board';
import type { GamePhase, GameState, Player } from '../types/game';
import { payToBank, transferBetweenPlayers } from './finance';
import {
  appendLog,
  calculatePlayerNetWorth,
  getActivePlayers,
  getPlayerById,
  recordNetWorthSnapshot,
} from './gameState';
import { getPlayerProperties } from './property';

export function createPendingDebt(
  state: GameState,
  debtorId: string,
  creditorId: string | 'bank',
  amount: number,
  reason: string,
  returnPhase: GamePhase,
  tilePosition?: number
): void {
  state.pendingDebt = {
    debtorId,
    creditorId,
    amount,
    reason,
    tilePosition,
    returnPhase,
  };
  state.phase = 'debt_resolution';

  const debtor = getPlayerById(state, debtorId);
  appendLog(
    state,
    'money',
    `${debtor?.name ?? '玩家'} 现金不足以支付 $${amount}（${reason}），请出售建筑、抵押地产或发起交易筹资，否则宣告破产。`,
    debtorId
  );
}

export function settlePendingDebt(state: GameState): { ok: boolean; error?: string } {
  const debt = state.pendingDebt;
  if (!debt) return { ok: false, error: '当前无待处理债务' };

  const debtor = getPlayerById(state, debt.debtorId);
  if (!debtor || debtor.isBankrupt) return { ok: false, error: '无效债务人' };
  if (debtor.cash < debt.amount) {
    return {
      ok: false,
      error: `现金仍不足（当前 $${debtor.cash}，需支付 $${debt.amount}）`,
    };
  }

  if (debt.creditorId === 'bank') {
    payToBank(state, debtor.id, debt.amount, debt.reason, {
      tilePosition: debt.tilePosition,
      addToFreeParking: true,
    });
    appendLog(state, 'money', `${debtor.name} 筹措资金并清偿了银行欠款 $${debt.amount}。`, debtor.id);
  } else {
    const creditor = getPlayerById(state, debt.creditorId);
    transferBetweenPlayers(state, debtor.id, debt.creditorId, debt.amount, debt.reason, {
      tilePosition: debt.tilePosition,
      isRent: debt.reason.includes('租金') || debt.reason.includes('停留'),
    });
    appendLog(
      state,
      'money',
      `${debtor.name} 筹措资金并向 ${creditor?.name ?? '债权人'} 支付了 $${debt.amount}。`,
      debtor.id
    );
  }

  const nextPhase = debt.returnPhase;
  state.pendingDebt = null;
  state.phase = nextPhase;
  return { ok: true };
}

export function declareBankruptcy(state: GameState, playerId: string): { ok: boolean; error?: string } {
  const debtor = getPlayerById(state, playerId);
  if (!debtor || debtor.isBankrupt) {
    return { ok: false, error: '该玩家已经破产或不存在' };
  }

  const debt = state.pendingDebt?.debtorId === playerId ? state.pendingDebt : null;
  const creditorId = debt?.creditorId ?? 'bank';

  const ownedProps = getPlayerProperties(state, playerId);

  // Liquidate any remaining buildings to bank first
  for (const prop of ownedProps) {
    if (prop.buildings > 0) {
      const tile = getTileAt(prop.position);
      const halfCost = Math.floor((tile.houseCost ?? 0) / 2);
      const refund = prop.buildings * halfCost;
      if (state.rules.enableBuildingInventory) {
        if (prop.buildings === 5) {
          state.bankHotels += 1;
        } else {
          state.bankHouses += prop.buildings;
        }
      }
      prop.buildings = 0;
      debtor.cash += refund;
    }
  }

  const alreadyBankruptCount = state.players.filter((p) => p.isBankrupt).length;
  debtor.bankruptOrder = alreadyBankruptCount + 1;

  if (creditorId !== 'bank') {
    const creditor = getPlayerById(state, creditorId);
    if (creditor && !creditor.isBankrupt) {
      // Transfer all cash
      if (debtor.cash > 0) {
        transferBetweenPlayers(state, debtor.id, creditor.id, debtor.cash, '破产清算移交全部现金');
      }
      // Transfer all properties (keeping mortgage status)
      for (const prop of ownedProps) {
        prop.ownerId = creditor.id;
      }
      // Transfer jail cards
      while (debtor.getOutOfJailCards.length > 0) {
        const c = debtor.getOutOfJailCards.shift()!;
        creditor.getOutOfJailCards.push(c);
      }
      appendLog(
        state,
        'bankruptcy',
        `${debtor.name} 无力偿还债务，向 ${creditor.name} 宣告破产！名下 ${ownedProps.length} 处资产全部移交。`,
        debtor.id
      );
    }
  } else {
    // Bankrupt to bank: all cash to bank, all properties return unmortgaged and unowned
    if (debtor.cash > 0) {
      payToBank(state, debtor.id, debtor.cash, '破产清算上交银行');
    }
    for (const prop of ownedProps) {
      prop.ownerId = null;
      prop.buildings = 0;
      prop.isMortgaged = false;
    }
    while (debtor.getOutOfJailCards.length > 0) {
      const deck = debtor.getOutOfJailCards.shift()!;
      if (deck === 'chance') state.chanceDeck.push('chance-13');
      else state.communityDeck.push('community-05');
    }
    appendLog(
      state,
      'bankruptcy',
      `${debtor.name} 无力偿还银行债务宣告破产！名下 ${ownedProps.length} 处地产已全部回收归还银行。`,
      debtor.id
    );
  }

  debtor.cash = 0;
  debtor.isBankrupt = true;
  debtor.inJail = false;
  debtor.jailTurns = 0;
  state.pendingDebt = null;
  state.canRollAgain = false;
  state.consecutiveDoubles = 0;

  recordNetWorthSnapshot(state);

  const remaining = getActivePlayers(state);
  if (remaining.length <= 1) {
    state.winnerId = remaining[0]?.id ?? null;
    state.endReason = 'last_standing';
    state.endedAt = Date.now();
    state.phase = 'game_over';
    appendLog(
      state,
      'info',
      `游戏结束！${remaining[0]?.name ?? '胜者'} 成为最后屹立不倒的财富大亨！`,
      remaining[0]?.id
    );
  } else {
    state.phase = 'turn_end';
  }

  return { ok: true };
}

export interface PlayerRankingEntry {
  rank: number;
  player: Player;
  netWorth: number;
  propertyCount: number;
  buildingCount: number;
}

export function getPlayerRankings(state: GameState): PlayerRankingEntry[] {
  const entries = state.players.map((player) => {
    const props = getPlayerProperties(state, player.id);
    const buildingCount = props.reduce((acc, p) => acc + p.buildings, 0);
    return {
      player,
      netWorth: calculatePlayerNetWorth(state, player.id),
      propertyCount: props.length,
      buildingCount,
    };
  });

  entries.sort((a, b) => {
    if (a.player.isBankrupt !== b.player.isBankrupt) {
      return a.player.isBankrupt ? 1 : -1;
    }
    if (a.player.isBankrupt && b.player.isBankrupt) {
      return (b.player.bankruptOrder ?? 0) - (a.player.bankruptOrder ?? 0);
    }
    if (b.netWorth !== a.netWorth) return b.netWorth - a.netWorth;
    return b.player.cash - a.player.cash;
  });

  return entries.map((e, idx) => ({ rank: idx + 1, ...e }));
}

export function finishGameByNetWorth(
  state: GameState,
  reason: 'early_finish' | 'round_limit' = 'early_finish'
): void {
  recordNetWorthSnapshot(state);
  const rankings = getPlayerRankings(state);
  const top = rankings[0];
  state.winnerId = top?.player.id ?? null;
  state.endReason = reason;
  state.endedAt = Date.now();
  state.phase = 'game_over';
  state.pendingDebt = null;
  state.auction = null;
  state.activeTrade = null;
  appendLog(
    state,
    'info',
    `${reason === 'round_limit' ? '已达回合上限' : '对局提前结算'}！按总资产排名，${top?.player.name ?? '胜者'}（总资产 $${top?.netWorth ?? 0}）夺得胜利！`,
    top?.player.id
  );
}
