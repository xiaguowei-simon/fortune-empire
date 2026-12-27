import {
  BOARD_SIZE,
  RAILROAD_POSITIONS,
  UTILITY_POSITIONS,
} from '../data/board';
import { CHANCE_CARDS } from '../data/chanceCards';
import { COMMUNITY_CARDS } from '../data/communityCards';
import type { CardDeckType, GameCard, GameState } from '../types/game';
import { createPendingDebt } from './bankruptcy';
import { collectFromBank, payToBank, transferBetweenPlayers } from './finance';
import { appendLog, getActivePlayers, getPlayerById } from './gameState';
import { sendPlayerToJail } from './jail';
import { movePlayerBySteps, movePlayerToPosition } from './movement';
import { getPlayerProperties } from './property';

const ALL_CARDS_MAP = new Map<string, GameCard>(
  [...CHANCE_CARDS, ...COMMUNITY_CARDS].map((card) => [card.id, card])
);

export function getCardById(cardId: string): GameCard | undefined {
  return ALL_CARDS_MAP.get(cardId);
}

export function drawCard(state: GameState, deckType: CardDeckType): GameCard | null {
  const deck = deckType === 'chance' ? state.chanceDeck : state.communityDeck;
  if (deck.length === 0) return null;

  const cardId = deck.shift()!;
  const card = getCardById(cardId);
  if (!card) return null;

  if (!card.retainable) {
    deck.push(cardId);
  }

  state.activeCard = card;
  state.phase = 'card_event';

  const current = state.players[state.currentPlayerIndex];
  appendLog(
    state,
    'card',
    `${current.name} 抽取了${deckType === 'chance' ? '机会卡' : '公益金卡'}「${card.title}」：${card.description}`,
    current.id
  );
  return card;
}

function findNextTarget(currentPos: number, targets: number[]): number {
  for (const t of targets) {
    if (t > currentPos) return t;
  }
  return targets[0];
}

export interface CardResolveOutcome {
  movedToTile: boolean;
  enteredDebt: boolean;
  sentToJail: boolean;
}

export function applyActiveCardEffect(state: GameState): CardResolveOutcome {
  const card = state.activeCard;
  const player = state.players[state.currentPlayerIndex];
  if (!card || !player || player.isBankrupt) {
    state.activeCard = null;
    state.phase = state.canRollAgain ? 'extra_roll' : 'turn_end';
    return { movedToTile: false, enteredDebt: false, sentToJail: false };
  }

  state.activeCard = null;
  const postPhase = state.canRollAgain ? 'extra_roll' : 'turn_end';

  switch (card.effectType) {
    case 'gain_cash': {
      const amount = card.amount ?? 0;
      collectFromBank(state, player.id, amount, `卡牌奖励：${card.title}`, player.position);
      appendLog(state, 'money', `${player.name} 获得 $${amount}。`, player.id);
      state.phase = postPhase;
      return { movedToTile: false, enteredDebt: false, sentToJail: false };
    }

    case 'pay_cash': {
      const amount = card.amount ?? 0;
      if (player.cash >= amount) {
        payToBank(state, player.id, amount, `卡牌费用：${card.title}`, {
          tilePosition: player.position,
          addToFreeParking: true,
        });
        appendLog(state, 'money', `${player.name} 支付 $${amount}。`, player.id);
        state.phase = postPhase;
        return { movedToTile: false, enteredDebt: false, sentToJail: false };
      }
      createPendingDebt(state, player.id, 'bank', amount, `卡牌费用：${card.title}`, postPhase, player.position);
      return { movedToTile: false, enteredDebt: true, sentToJail: false };
    }

    case 'get_out_of_jail': {
      player.getOutOfJailCards.push(card.deck);
      appendLog(state, 'card', `${player.name} 保留了一张出狱卡。`, player.id);
      state.phase = postPhase;
      return { movedToTile: false, enteredDebt: false, sentToJail: false };
    }

    case 'go_to_jail': {
      if (state.rules.enableJailRules) {
        sendPlayerToJail(state, player.id, `因卡牌「${card.title}」`);
        return { movedToTile: false, enteredDebt: false, sentToJail: true };
      }
      state.phase = postPhase;
      return { movedToTile: false, enteredDebt: false, sentToJail: false };
    }

    case 'move_to': {
      const target = card.target ?? 0;
      movePlayerToPosition(state, player.id, target, { collectGoSalary: true });
      state.phase = 'resolving_tile';
      return { movedToTile: true, enteredDebt: false, sentToJail: false };
    }

    case 'move_back': {
      const steps = card.steps ?? 3;
      const target = ((player.position - steps) % BOARD_SIZE + BOARD_SIZE) % BOARD_SIZE;
      movePlayerBySteps(state, player.id, -steps, { collectGoSalary: false });
      player.position = target;
      state.phase = 'resolving_tile';
      return { movedToTile: true, enteredDebt: false, sentToJail: false };
    }

    case 'move_nearest_railroad': {
      const target = findNextTarget(player.position, RAILROAD_POSITIONS);
      movePlayerToPosition(state, player.id, target, { collectGoSalary: true });
      if (card.rentMultiplier === 2) {
        state.specialRentModifier = { type: 'railroad_double' };
      }
      state.phase = 'resolving_tile';
      return { movedToTile: true, enteredDebt: false, sentToJail: false };
    }

    case 'move_nearest_utility': {
      const target = findNextTarget(player.position, UTILITY_POSITIONS);
      movePlayerToPosition(state, player.id, target, { collectGoSalary: true });
      if (card.rentMultiplier === 10) {
        state.specialRentModifier = { type: 'utility_ten' };
      }
      state.phase = 'resolving_tile';
      return { movedToTile: true, enteredDebt: false, sentToJail: false };
    }

    case 'repairs': {
      const props = getPlayerProperties(state, player.id);
      let houses = 0;
      let hotels = 0;
      for (const prop of props) {
        if (prop.buildings === 5) hotels += 1;
        else houses += prop.buildings;
      }
      const total =
        houses * (card.houseRepairCost ?? 25) + hotels * (card.hotelRepairCost ?? 100);
      if (total === 0) {
        appendLog(state, 'info', `${player.name} 名下暂无房屋或酒店，无需支付修缮费。`, player.id);
        state.phase = postPhase;
        return { movedToTile: false, enteredDebt: false, sentToJail: false };
      }
      if (player.cash >= total) {
        payToBank(
          state,
          player.id,
          total,
          `建筑修缮费（${houses} 栋房屋、${hotels} 座酒店）`,
          { tilePosition: player.position, addToFreeParking: true }
        );
        appendLog(
          state,
          'money',
          `${player.name} 缴纳建筑修缮费 $${total}（${houses} 房 / ${hotels} 酒店）。`,
          player.id
        );
        state.phase = postPhase;
        return { movedToTile: false, enteredDebt: false, sentToJail: false };
      }
      createPendingDebt(
        state,
        player.id,
        'bank',
        total,
        `建筑修缮费（${houses} 房 / ${hotels} 酒店）`,
        postPhase,
        player.position
      );
      return { movedToTile: false, enteredDebt: true, sentToJail: false };
    }

    case 'pay_each_player': {
      const eachAmount = card.amount ?? 50;
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      const totalNeeded = eachAmount * others.length;
      if (player.cash >= totalNeeded) {
        for (const other of others) {
          transferBetweenPlayers(state, player.id, other.id, eachAmount, `卡牌支付：${card.title}`);
        }
        appendLog(
          state,
          'money',
          `${player.name} 向每位对手支付 $${eachAmount}（共 $${totalNeeded}）。`,
          player.id
        );
        state.phase = postPhase;
        return { movedToTile: false, enteredDebt: false, sentToJail: false };
      }
      // Pay whoever is affordable first, then enter debt for the first unpaid opponent
      for (const other of others) {
        if (player.cash >= eachAmount) {
          transferBetweenPlayers(state, player.id, other.id, eachAmount, `卡牌支付：${card.title}`);
        } else {
          createPendingDebt(
            state,
            player.id,
            other.id,
            eachAmount,
            `卡牌支付给 ${other.name}：${card.title}`,
            postPhase,
            player.position
          );
          return { movedToTile: false, enteredDebt: true, sentToJail: false };
        }
      }
      state.phase = postPhase;
      return { movedToTile: false, enteredDebt: false, sentToJail: false };
    }

    case 'collect_from_each_player': {
      const eachAmount = card.amount ?? 10;
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      let collected = 0;
      for (const other of others) {
        const actual = Math.min(other.cash, eachAmount);
        if (actual > 0) {
          transferBetweenPlayers(state, other.id, player.id, actual, `卡牌收取：${card.title}`);
          collected += actual;
        }
      }
      const p = getPlayerById(state, player.id)!;
      appendLog(state, 'money', `${p.name} 从所有对手共收取礼金 $${collected}。`, p.id);
      state.phase = postPhase;
      return { movedToTile: false, enteredDebt: false, sentToJail: false };
    }
  }
}
