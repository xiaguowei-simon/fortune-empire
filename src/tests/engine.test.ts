import { describe, expect, it } from 'vitest';
import { computeNextAIAction, getActiveAIActorId } from '../ai/aiPlayer';
import { evaluateIncomingTradeForAI } from '../ai/aiTrade';
import { BOARD_TILES, JAIL_POSITION } from '../data/board';
import { CHANCE_CARDS } from '../data/chanceCards';
import { COMMUNITY_CARDS } from '../data/communityCards';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import { TUTORIAL_LESSONS } from '../data/tutorials';
import { dispatchGameAction } from '../engine/gameEngine';
import { createGameState } from '../engine/gameState';
import { movePlayerBySteps } from '../engine/movement';
import { calculateRent } from '../engine/rent';
import { createSeededRng, rollDie } from '../engine/rng';
import { exportSaveToJson, importSaveFromJson } from '../storage/saveManager';
import type { PlayerSetupConfig } from '../types/game';

const TWO_HUMANS: PlayerSetupConfig[] = [
  { name: 'Alice', isAI: false, aiDifficulty: 3, token: 'crown', color: '#c93838' },
  { name: 'Bob', isAI: false, aiDifficulty: 3, token: 'car', color: '#1f6feb' },
];

function startReadyState(seed = 42, players = TWO_HUMANS) {
  const rng = createSeededRng(seed);
  const state = createGameState(players, undefined, rng);
  state.phase = 'turn_start';
  state.currentPlayerIndex = 0;
  return state;
}

describe('Fortune Empire — Board & Card Data Integrity', () => {
  it('has exactly 40 tiles with classic group counts', () => {
    expect(BOARD_TILES).toHaveLength(40);
    expect(BOARD_TILES.map((t) => t.position)).toEqual(
      Array.from({ length: 40 }, (_, i) => i)
    );

    const byType = (type: string) => BOARD_TILES.filter((t) => t.type === type);
    expect(byType('property')).toHaveLength(22);
    expect(byType('railroad')).toHaveLength(4);
    expect(byType('utility')).toHaveLength(2);
    expect(byType('chance')).toHaveLength(3);
    expect(byType('community')).toHaveLength(3);
    expect(byType('tax')).toHaveLength(2);
    expect(byType('go')).toHaveLength(1);
    expect(byType('jail')).toHaveLength(1);
    expect(byType('free_parking')).toHaveLength(1);
    expect(byType('go_to_jail')).toHaveLength(1);

    expect(COLOR_GROUP_POSITIONS.brown).toHaveLength(2);
    expect(COLOR_GROUP_POSITIONS.lightblue).toHaveLength(3);
    expect(COLOR_GROUP_POSITIONS.pink).toHaveLength(3);
    expect(COLOR_GROUP_POSITIONS.orange).toHaveLength(3);
    expect(COLOR_GROUP_POSITIONS.red).toHaveLength(3);
    expect(COLOR_GROUP_POSITIONS.yellow).toHaveLength(3);
    expect(COLOR_GROUP_POSITIONS.green).toHaveLength(3);
    expect(COLOR_GROUP_POSITIONS.darkblue).toHaveLength(2);
  });

  it('has at least 16 Chance and 16 Community cards and 12 interactive tutorial lessons', () => {
    expect(CHANCE_CARDS.length).toBeGreaterThanOrEqual(16);
    expect(COMMUNITY_CARDS.length).toBeGreaterThanOrEqual(16);
    expect(TUTORIAL_LESSONS).toHaveLength(12);
  });

  it('rolls dice strictly within 1..6', () => {
    const rng = createSeededRng(999);
    for (let i = 0; i < 500; i += 1) {
      const v = rollDie(rng);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
  });
});

describe('Movement, GO Salary, Doubles & Jail Rules', () => {
  it('pays GO salary exactly once when passing or landing on GO', () => {
    const s1 = startReadyState(1);
    s1.players[0].position = 37;
    const before1 = s1.players[0].cash;
    movePlayerBySteps(s1, 'p-1', 3); // lands directly on GO (0)
    expect(s1.players[0].position).toBe(0);
    expect(s1.players[0].cash).toBe(before1 + 200);

    const s2 = startReadyState(2);
    s2.players[0].position = 38;
    const before2 = s2.players[0].cash;
    movePlayerBySteps(s2, 'p-1', 5); // passes GO -> pos 3
    expect(s2.players[0].position).toBe(3);
    expect(s2.players[0].cash).toBe(before2 + 200);
  });

  it('grants extra roll on doubles and sends to jail on 3rd consecutive double without 3rd move', () => {
    let s = startReadyState(3);
    // Double 1: 1+1 -> pos 2 (Community), skip by landing on pos 20 via setup
    s.players[0].position = 18;
    let res = dispatchGameAction(s, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    });
    expect(res.ok).toBe(true);
    s = res.state;
    expect(s.players[0].position).toBe(20); // Free Parking
    expect(s.phase).toBe('extra_roll');
    expect(s.consecutiveDoubles).toBe(1);

    // Double 2: land on pos 20 -> set pos 8 + roll 1+1 -> pos 10 (just visiting)
    s.players[0].position = 8;
    res = dispatchGameAction(s, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    });
    s = res.state;
    expect(s.players[0].position).toBe(10);
    expect(s.players[0].inJail).toBe(false);
    expect(s.phase).toBe('extra_roll');

    // Double 3: straight to jail! No 3rd move, turn ends
    res = dispatchGameAction(s, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 3, die2: 3, total: 6, isDoubles: true },
    });
    s = res.state;
    expect(s.players[0].inJail).toBe(true);
    expect(s.players[0].position).toBe(JAIL_POSITION);
    expect(s.phase).toBe('turn_end');
    expect(s.canRollAgain).toBe(false);
  });

  it('handles jail bail, jail card return, doubles escape without extra roll, and 3rd failed roll forced bail', () => {
    // 1. Escape with doubles does NOT grant extra roll
    let s = startReadyState(10);
    s.players[0].inJail = true;
    s.players[0].position = JAIL_POSITION;
    s.phase = 'jail_decision';
    let res = dispatchGameAction(s, {
      type: 'JAIL_ROLL_DOUBLES',
      forcedRoll: { die1: 5, die2: 5, total: 10, isDoubles: true },
    });
    s = res.state;
    expect(s.players[0].inJail).toBe(false);
    expect(s.players[0].position).toBe(20);
    expect(s.canRollAgain).toBe(false);
    expect(s.phase).toBe('turn_end');

    // 2. Use Get Out of Jail card returns it to deck
    let s2 = startReadyState(11);
    s2.players[0].inJail = true;
    s2.players[0].getOutOfJailCards = ['chance'];
    s2.phase = 'jail_decision';
    const deckLenBefore = s2.chanceDeck.length;
    s2 = dispatchGameAction(s2, { type: 'JAIL_USE_CARD' }).state;
    expect(s2.players[0].inJail).toBe(false);
    expect(s2.players[0].getOutOfJailCards).toHaveLength(0);
    expect(s2.chanceDeck.length).toBe(deckLenBefore + 1);

    // 3. 3rd failed roll forces $50 bail and moves
    let s3 = startReadyState(12);
    s3.players[0].inJail = true;
    s3.players[0].position = JAIL_POSITION;
    s3.players[0].jailTurns = 2;
    s3.phase = 'jail_decision';
    const cashBefore = s3.players[0].cash;
    s3 = dispatchGameAction(s3, {
      type: 'JAIL_ROLL_DOUBLES',
      forcedRoll: { die1: 4, die2: 6, total: 10, isDoubles: false },
    }).state;
    expect(s3.players[0].inJail).toBe(false);
    expect(s3.players[0].cash).toBe(cashBefore - 50);
    expect(s3.players[0].position).toBe(20);
  });
});

describe('Purchase, Auction, Rent, Railroads & Utilities', () => {
  it('supports property purchase and auction including all-pass without deadlock', () => {
    let s = startReadyState(20);
    // Move to pos 1 (Pine Street, $60)
    s = dispatchGameAction(s, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 0, total: 1, isDoubles: false },
    }).state;
    expect(s.phase).toBe('purchase_decision');

    // Decline -> starts auction
    s = dispatchGameAction(s, { type: 'DECLINE_PROPERTY' }).state;
    expect(s.phase).toBe('auction');

    // Both pass -> property stays unowned and phase finishes cleanly
    s = dispatchGameAction(s, { type: 'AUCTION_PASS', playerId: 'p-1' }).state;
    s = dispatchGameAction(s, { type: 'AUCTION_PASS', playerId: 'p-2' }).state;
    expect(s.auction).toBeNull();
    expect(s.properties[1].ownerId).toBeNull();
    expect(s.phase).toBe('turn_end');

    // Now test winning auction when cash < price (auto-auction)
    let s2 = startReadyState(21);
    s2.players[0].cash = 50; // Cannot afford $60 Pine Street
    s2 = dispatchGameAction(s2, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 0, total: 1, isDoubles: false },
    }).state;
    expect(s2.phase).toBe('auction');
    s2 = dispatchGameAction(s2, { type: 'AUCTION_BID', playerId: 'p-1', amount: 40 }).state;
    s2 = dispatchGameAction(s2, { type: 'AUCTION_PASS', playerId: 'p-2' }).state;
    expect(s2.properties[1].ownerId).toBe('p-1');
    expect(s2.players[0].cash).toBe(10);
  });

  it('calculates monopoly 2x rent, railroad rent 25/50/100/200, utility rent, and 0 on mortgaged', () => {
    const s = startReadyState(22);
    // Single brown tile (pos 1, base rent $2)
    s.properties[1].ownerId = 'p-2';
    expect(calculateRent(s, 1, 'p-1').amount).toBe(2);

    // Complete brown monopoly -> 2x base rent ($4)
    s.properties[3].ownerId = 'p-2';
    expect(calculateRent(s, 1, 'p-1').amount).toBe(4);

    // Mortgaged property charges 0 rent
    s.properties[1].isMortgaged = true;
    expect(calculateRent(s, 1, 'p-1').amount).toBe(0);

    // Railroads: 1 -> 25, 2 -> 50, 3 -> 100, 4 -> 200
    s.properties[5].ownerId = 'p-2';
    expect(calculateRent(s, 5, 'p-1').amount).toBe(25);
    s.properties[15].ownerId = 'p-2';
    expect(calculateRent(s, 5, 'p-1').amount).toBe(50);
    s.properties[25].ownerId = 'p-2';
    expect(calculateRent(s, 5, 'p-1').amount).toBe(100);
    s.properties[35].ownerId = 'p-2';
    expect(calculateRent(s, 5, 'p-1').amount).toBe(200);

    // Special 2x railroad modifier from Chance card
    s.specialRentModifier = { type: 'railroad_double' };
    expect(calculateRent(s, 5, 'p-1').amount).toBe(400);
    s.specialRentModifier = null;

    // Utilities: 1 -> dice*4, 2 -> dice*10
    s.properties[12].ownerId = 'p-2';
    expect(calculateRent(s, 12, 'p-1', 8).amount).toBe(32);
    s.properties[28].ownerId = 'p-2';
    expect(calculateRent(s, 12, 'p-1', 8).amount).toBe(80);
  });
});

describe('Buildings, Inventory, Mortgage & Trading', () => {
  it('enforces even building, hotel upgrade returning 4 houses, and bank inventory limit', () => {
    let s = startReadyState(30);
    s.properties[1].ownerId = 'p-1';
    s.properties[3].ownerId = 'p-1';
    s.players[0].cash = 2000;

    // Build 1 on pos 1 -> ok
    let res = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 1 });
    expect(res.ok).toBe(true);
    s = res.state;
    expect(s.bankHouses).toBe(31);

    // Build 2nd on pos 1 before pos 3 has 1 -> rejected (even build rule)
    res = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 1 });
    expect(res.ok).toBe(false);

    // Build evenly up to 4 houses each
    s = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 3 }).state;
    for (let lvl = 2; lvl <= 4; lvl += 1) {
      s = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 1 }).state;
      s = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 3 }).state;
    }
    expect(s.properties[1].buildings).toBe(4);
    expect(s.bankHouses).toBe(24); // 32 - 8

    // Upgrade pos 1 to hotel -> returns 4 houses, takes 1 hotel
    s = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 1 }).state;
    expect(s.properties[1].buildings).toBe(5);
    expect(s.bankHouses).toBe(28);
    expect(s.bankHotels).toBe(11);

    // Bank inventory exhaustion blocks building
    s.bankHouses = 0;
    s.properties[6].ownerId = 'p-1';
    s.properties[8].ownerId = 'p-1';
    s.properties[9].ownerId = 'p-1';
    const blocked = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 6 });
    expect(blocked.ok).toBe(false);
  });

  it('handles mortgage & 10% interest unmortgage and prevents mortgaging built groups', () => {
    let s = startReadyState(31);
    s.properties[1].ownerId = 'p-1';
    s.properties[3].ownerId = 'p-1';
    s = dispatchGameAction(s, { type: 'BUILD_HOUSE', playerId: 'p-1', position: 1 }).state;

    // Cannot mortgage pos 3 while pos 1 has a building
    expect(dispatchGameAction(s, { type: 'MORTGAGE_PROPERTY', playerId: 'p-1', position: 3 }).ok).toBe(false);

    // Sell building, then mortgage pos 3 (+$30), then unmortgage (-$33)
    s = dispatchGameAction(s, { type: 'SELL_BUILDING', playerId: 'p-1', position: 1 }).state;
    const cashBeforeMort = s.players[0].cash;
    s = dispatchGameAction(s, { type: 'MORTGAGE_PROPERTY', playerId: 'p-1', position: 3 }).state;
    expect(s.properties[3].isMortgaged).toBe(true);
    expect(s.players[0].cash).toBe(cashBeforeMort + 30);

    s = dispatchGameAction(s, { type: 'UNMORTGAGE_PROPERTY', playerId: 'p-1', position: 3 }).state;
    expect(s.properties[3].isMortgaged).toBe(false);
    expect(s.players[0].cash).toBe(cashBeforeMort - 3); // 10% interest = $3
  });

  it('executes atomic trades forming monopolies and AI rejects unfair monopoly-giving trades', () => {
    let s = startReadyState(32);
    s.properties[16].ownerId = 'p-1';
    s.properties[18].ownerId = 'p-1';
    s.properties[19].ownerId = 'p-2';
    s.properties[1].ownerId = 'p-1';

    // AI (level 4) rejects lowball offer that gives human an orange monopoly
    const unfairEval = evaluateIncomingTradeForAI(
      s,
      {
        id: 't1',
        fromPlayerId: 'p-1',
        toPlayerId: 'p-2',
        offeredPropertyPositions: [1],
        requestedPropertyPositions: [19],
        offeredCash: 20,
        requestedCash: 0,
        offeredJailCards: 0,
        requestedJailCards: 0,
        status: 'pending',
        round: 5,
      },
      4
    );
    expect(unfairEval.accept).toBe(false);

    // Valid trade execution between two players
    s = dispatchGameAction(s, {
      type: 'PROPOSE_TRADE',
      offer: {
        fromPlayerId: 'p-1',
        toPlayerId: 'p-2',
        offeredPropertyPositions: [1],
        requestedPropertyPositions: [19],
        offeredCash: 150,
        requestedCash: 0,
        offeredJailCards: 0,
        requestedJailCards: 0,
      },
    }).state;
    expect(s.phase).toBe('trade_negotiation');
    s = dispatchGameAction(s, { type: 'ACCEPT_TRADE' }).state;
    expect(s.properties[19].ownerId).toBe('p-1');
    expect(s.properties[1].ownerId).toBe('p-2');
    expect(s.players[0].stats.tradesCompleted).toBe(1);
  });
});

describe('Cards, Debt Resolution, Bankruptcy, Save/Restore & AI Stress Test', () => {
  it('handles cash==0 edge case, debt liquidation, and bankruptcy victory', () => {
    let s = startReadyState(40);
    s.players[0].cash = 0;
    s.properties[6].ownerId = 'p-1'; // mortgage $50
    s.properties[39].ownerId = 'p-2'; // Financial Center, base rent $50
    s.players[0].position = 37;

    // Land on pos 39 with $0 cash -> enters debt_resolution
    s = dispatchGameAction(s, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    }).state;
    expect(s.phase).toBe('debt_resolution');
    expect(s.pendingDebt?.amount).toBe(50);

    // Mortgage pos 6 to get $50 and settle debt!
    s = dispatchGameAction(s, { type: 'MORTGAGE_PROPERTY', playerId: 'p-1', position: 6 }).state;
    expect(s.players[0].cash).toBe(50);
    s = dispatchGameAction(s, { type: 'SETTLE_DEBT' }).state;
    expect(s.pendingDebt).toBeNull();
    expect(s.players[0].cash).toBe(0);

    // Now test bankruptcy to opponent -> last standing wins
    s.pendingDebt = {
      debtorId: 'p-1',
      creditorId: 'p-2',
      amount: 500,
      reason: '巨额租金',
      returnPhase: 'turn_end',
    };
    s.phase = 'debt_resolution';
    s = dispatchGameAction(s, { type: 'DECLARE_BANKRUPTCY', playerId: 'p-1' }).state;
    expect(s.players[0].isBankrupt).toBe(true);
    expect(s.properties[6].ownerId).toBe('p-2');
    expect(s.phase).toBe('game_over');
    expect(s.winnerId).toBe('p-2');
  });

  it('exports and imports save JSON safely and rejects corrupted saves', () => {
    const s = startReadyState(50);
    const json = exportSaveToJson(s);
    const loaded = importSaveFromJson(json);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.id).toBe(s.id);
      expect(loaded.state.players).toHaveLength(2);
    }

    const bad = importSaveFromJson('{"version": 999, "players": []}');
    expect(bad.ok).toBe(false);
  });

  it('runs a 4-AI multi-difficulty stress match for 400 steps without deadlocks, negative cash, or illegal moves', () => {
    const rng = createSeededRng(20261227);
    let s = createGameState(
      [
        { name: 'AI-1', isAI: true, aiDifficulty: 1, token: 'car', color: '#c93838' },
        { name: 'AI-2', isAI: true, aiDifficulty: 3, token: 'sailboat', color: '#1f6feb' },
        { name: 'AI-3', isAI: true, aiDifficulty: 4, token: 'castle', color: '#1e824c' },
        { name: 'AI-4', isAI: true, aiDifficulty: 5, token: 'crown', color: '#d48806' },
      ],
      { maxRounds: 25 },
      rng
    );

    let steps = 0;
    while (s.phase !== 'game_over' && steps < 600) {
      const actorId = getActiveAIActorId(s);
      expect(actorId).not.toBeNull();
      const decision = computeNextAIAction(s, actorId!, rng);
      const res = dispatchGameAction(s, decision.action, rng);
      expect(res.ok).toBe(true);
      s = res.state;

      // Invariants: no negative cash, bank inventory non-negative, bankrupt player never current actor
      for (const p of s.players) {
        expect(p.cash).toBeGreaterThanOrEqual(0);
      }
      expect(s.bankHouses).toBeGreaterThanOrEqual(0);
      expect(s.bankHotels).toBeGreaterThanOrEqual(0);
      if (s.phase !== 'game_over') {
        expect(s.players[s.currentPlayerIndex].isBankrupt).toBe(false);
      }
      steps += 1;
    }

    expect(steps).toBeGreaterThan(20);
  });
});
