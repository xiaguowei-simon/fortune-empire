import { describe, expect, it } from 'vitest';
import { JAIL_POSITION } from '../data/board';
import { dispatchGameAction } from '../engine/gameEngine';
import { createGameState } from '../engine/gameState';
import { createSeededRng } from '../engine/rng';
import type { PlayerSetupConfig } from '../types/game';

const PLAYERS: PlayerSetupConfig[] = [
  { name: 'P1', isAI: false, aiDifficulty: 3, token: 'crown', color: '#c93838' },
  { name: 'P2', isAI: false, aiDifficulty: 3, token: 'car', color: '#1f6feb' },
  { name: 'P3', isAI: false, aiDifficulty: 3, token: 'castle', color: '#1e824c' },
];

describe('Cards, Free Parking House Rule, Order Ties & Edge Cases', () => {
  it('re-rolls ties in determine_order until a unique first player is chosen', () => {
    // Sequence: P1=4(2+2), P2=4(2+2), P3=2(1+1) -> tie between P1 & P2 -> next round P1=6, P2=4 -> P1 wins
    const vals = [
      1 / 6, 1 / 6, // P1 -> 2+2=4
      1 / 6, 1 / 6, // P2 -> 2+2=4
      0 / 6, 0 / 6, // P3 -> 1+1=2
      2 / 6, 2 / 6, // P1 -> 3+3=6
      1 / 6, 1 / 6, // P2 -> 2+2=4
    ];
    let idx = 0;
    const fakeRng = { next: () => vals[idx++] ?? 0.5 };

    let s = createGameState(PLAYERS, undefined, createSeededRng(1));
    expect(s.phase).toBe('determine_order');

    s = dispatchGameAction(s, { type: 'ROLL_FOR_ORDER' }, fakeRng).state;
    expect(s.phase).toBe('determine_order');
    expect(s.tiedOrderPlayerIds).toEqual(['p-1', 'p-2']);

    s = dispatchGameAction(s, { type: 'ROLL_FOR_ORDER' }, fakeRng).state;
    expect(s.phase).toBe('turn_start');
    expect(s.players[0].id).toBe('p-1');
  });

  it('draws Chance & Community cards, handles move-back into Community tile without looping', () => {
    let s = createGameState(PLAYERS, undefined, createSeededRng(5));
    s.phase = 'turn_start';
    // Put Chance card 'chance-11' (move back 3 spaces) on top of chanceDeck
    s.chanceDeck = ['chance-11', ...s.chanceDeck.filter((id) => id !== 'chance-11')];
    // Put gain_cash card 'community-02' (+$200) on top of communityDeck
    s.communityDeck = ['community-02', ...s.communityDeck.filter((id) => id !== 'community-02')];

    // Move from 34 -> 36 (Chance)
    s.players[0].position = 34;
    s = dispatchGameAction(s, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    }).state;
    expect(s.phase).toBe('card_event');
    expect(s.activeCard?.id).toBe('chance-11');

    // Resolve move-back 3 -> lands on 33 (Community!) -> draws community-02
    s = dispatchGameAction(s, { type: 'RESOLVE_CARD' }).state;
    expect(s.players[0].position).toBe(33);
    expect(s.phase).toBe('card_event');
    expect(s.activeCard?.id).toBe('community-02');

    const beforeCash = s.players[0].cash;
    s = dispatchGameAction(s, { type: 'RESOLVE_CARD' }).state;
    expect(s.players[0].cash).toBe(beforeCash + 200);
    expect(s.phase).toBe('extra_roll');
  });

  it('handles hotel sale safely when bank has fewer than 4 houses', () => {
    let s = createGameState(PLAYERS, undefined, createSeededRng(8));
    s.phase = 'turn_end';
    s.properties[1].ownerId = 'p-1';
    s.properties[3].ownerId = 'p-1';
    s.properties[1].buildings = 5; // hotel
    s.properties[3].buildings = 4;
    s.bankHouses = 2; // fewer than 4 houses in bank
    s.bankHotels = 11;

    const cashBefore = s.players[0].cash;
    const res = dispatchGameAction(s, { type: 'SELL_BUILDING', playerId: 'p-1', position: 1 });
    expect(res.ok).toBe(true);
    expect(res.state.properties[1].buildings).toBe(2); // downgraded to available 2 houses
    expect(res.state.bankHouses).toBe(0);
    expect(res.state.bankHotels).toBe(12);
    // Refunded 3 levels * $25 = $75
    expect(res.state.players[0].cash).toBe(cashBefore + 75);
  });

  it('supports Free Parking Jackpot only when optional house rule is enabled', () => {
    // Classic default: Free Parking pays nothing
    let classic = createGameState(PLAYERS, { freeParkingJackpot: false }, createSeededRng(9));
    classic.phase = 'turn_start';
    classic.players[0].position = 2;
    classic = dispatchGameAction(classic, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    }).state; // pos 4 tax $200
    expect(classic.freeParkingPool).toBe(0);

    // Casual with jackpot: tax fills pool and landing on 20 claims it
    let casual = createGameState(PLAYERS, { mode: 'casual', freeParkingJackpot: true }, createSeededRng(9));
    casual.phase = 'turn_start';
    casual.players[0].position = 2;
    casual = dispatchGameAction(casual, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    }).state; // pos 4 tax $200
    expect(casual.freeParkingPool).toBe(200);

    casual.players[0].position = 18;
    const before = casual.players[0].cash;
    casual = dispatchGameAction(casual, {
      type: 'ROLL_DICE',
      forcedRoll: { die1: 1, die2: 1, total: 2, isDoubles: true },
    }).state; // pos 20 Free Parking
    expect(casual.freeParkingPool).toBe(0);
    expect(casual.players[0].cash).toBe(before + 200);
  });

  it('releases unmortgaged properties back to bank on bankruptcy to bank', () => {
    let s = createGameState(PLAYERS, undefined, createSeededRng(10));
    s.phase = 'debt_resolution';
    s.players[0].cash = 10;
    s.properties[5].ownerId = 'p-1';
    s.properties[5].isMortgaged = true;
    s.players[0].getOutOfJailCards = ['community'];
    s.pendingDebt = {
      debtorId: 'p-1',
      creditorId: 'bank',
      amount: 200,
      reason: '所得税',
      returnPhase: 'turn_end',
    };

    const deckBefore = s.communityDeck.length;
    s = dispatchGameAction(s, { type: 'DECLARE_BANKRUPTCY', playerId: 'p-1' }).state;
    expect(s.players[0].isBankrupt).toBe(true);
    expect(s.properties[5].ownerId).toBeNull();
    expect(s.properties[5].isMortgaged).toBe(false);
    expect(s.communityDeck.length).toBe(deckBefore + 1);
    expect(s.phase).toBe('turn_end');
    expect(JAIL_POSITION).toBe(10);
  });
});
