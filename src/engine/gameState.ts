import { getTileAt } from '../data/board';
import { CHANCE_CARDS } from '../data/chanceCards';
import { COMMUNITY_CARDS } from '../data/communityCards';
import { createInitialPropertyStates } from '../data/properties';
import type {
  GameLogEntry,
  GameRulesConfig,
  GameState,
  Player,
  PlayerSetupConfig,
  PlayerStats,
  TokenType,
} from '../types/game';
import { defaultRng, type RngProvider, shuffleArray } from './rng';

export const GAME_STATE_VERSION = 1;
export const CLASSIC_BANK_HOUSES = 32;
export const CLASSIC_BANK_HOTELS = 12;

export const DEFAULT_CLASSIC_RULES: GameRulesConfig = {
  mode: 'classic',
  startingCash: 1500,
  goSalary: 200,
  landOnGoBonus: 0,
  enableTrading: true,
  enableAuctions: true,
  enableBuildingInventory: true,
  enableJailRules: true,
  freeParkingJackpot: false,
  mortgageInterestRate: 0.1,
  quickMode: false,
  maxRounds: null,
  showBeginnerHints: true,
  enableSound: true,
  enableAnimations: true,
};

export const DEFAULT_PLAYER_COLORS = [
  '#c93838',
  '#1f6feb',
  '#1e824c',
  '#d48806',
  '#7c3aed',
  '#0f766e',
];

export const ALL_TOKENS: Array<{ id: TokenType; label: string }> = [
  { id: 'car', label: '古典跑车' },
  { id: 'sailboat', label: '远洋帆船' },
  { id: 'castle', label: '翡翠城堡' },
  { id: 'diamond', label: '帝国钻石' },
  { id: 'crown', label: '黄金王冠' },
  { id: 'airplane', label: '云霄客机' },
  { id: 'lighthouse', label: '海港灯塔' },
  { id: 'coin', label: '荣誉金币' },
];

export function createEmptyStats(): PlayerStats {
  return {
    totalIncome: 0,
    totalExpense: 0,
    rentCollected: 0,
    rentPaid: 0,
    propertiesBought: 0,
    tradesCompleted: 0,
    housesBuilt: 0,
    hotelsBuilt: 0,
    jailVisits: 0,
    turnsPlayed: 0,
  };
}

let uidCounter = 1;
export function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

export function createGameState(
  playerConfigs: PlayerSetupConfig[],
  rulesOverride?: Partial<GameRulesConfig>,
  rng: RngProvider = defaultRng
): GameState {
  if (playerConfigs.length < 2 || playerConfigs.length > 6) {
    throw new Error('玩家数量必须在 2 到 6 人之间');
  }

  const rules: GameRulesConfig = {
    ...DEFAULT_CLASSIC_RULES,
    ...rulesOverride,
  };

  if (rules.quickMode && rulesOverride?.startingCash === undefined) {
    rules.startingCash = 1800;
  }

  const players: Player[] = playerConfigs.map((cfg, idx) => ({
    id: `p-${idx + 1}`,
    name: cfg.name.trim() || `玩家 ${idx + 1}`,
    isAI: cfg.isAI,
    aiDifficulty: cfg.isAI ? cfg.aiDifficulty : undefined,
    token: cfg.token,
    color: cfg.color || DEFAULT_PLAYER_COLORS[idx % DEFAULT_PLAYER_COLORS.length],
    cash: rules.startingCash,
    position: 0,
    inJail: false,
    jailTurns: 0,
    getOutOfJailCards: [],
    isBankrupt: false,
    stats: createEmptyStats(),
  }));

  const properties = createInitialPropertyStates();
  const chanceDeck = shuffleArray(
    CHANCE_CARDS.map((c) => c.id),
    rng
  );
  const communityDeck = shuffleArray(
    COMMUNITY_CARDS.map((c) => c.id),
    rng
  );

  const state: GameState = {
    version: GAME_STATE_VERSION,
    id: nextUid('game'),
    startedAt: Date.now(),
    phase: 'determine_order',
    rules,
    players,
    currentPlayerIndex: 0,
    turnNumber: 1,
    roundNumber: 1,
    properties,
    bankHouses: CLASSIC_BANK_HOUSES,
    bankHotels: CLASSIC_BANK_HOTELS,
    freeParkingPool: 0,
    chanceDeck,
    communityDeck,
    lastDice: null,
    consecutiveDoubles: 0,
    canRollAgain: false,
    specialRentModifier: null,
    activeCard: null,
    cardChainDepth: 0,
    pendingPurchasePosition: null,
    auction: null,
    pendingDebt: null,
    activeTrade: null,
    orderRolls: [],
    tiedOrderPlayerIds: players.map((p) => p.id),
    winnerId: null,
    aiThought: null,
    ledger: [],
    logs: [],
    netWorthHistory: [],
  };

  if (rules.quickMode) {
    // Quick mode deals 1 random affordable property to each player at start (deducting price)
    const starterPool = shuffleArray([1, 3, 5, 6, 8, 9, 11, 12, 13, 14, 15, 16], rng);
    players.forEach((p, idx) => {
      const pos = starterPool[idx];
      if (pos !== undefined) {
        const tile = getTileAt(pos);
        const price = tile.purchasePrice ?? 0;
        if (p.cash >= price) {
          p.cash -= price;
          p.stats.totalExpense += price;
          p.stats.propertiesBought += 1;
          state.properties[pos].ownerId = p.id;
        }
      }
    });
  }

  recordNetWorthSnapshot(state);
  appendLog(state, 'info', '欢迎来到《财富帝国 · Fortune Empire》！请先掷骰决定先后顺序。');
  return state;
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

export function getCurrentPlayer(state: GameState): Player {
  return state.players[state.currentPlayerIndex];
}

export function getPlayerById(state: GameState, playerId: string): Player | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getActivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.isBankrupt);
}

export function calculatePlayerNetWorth(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return 0;

  let total = player.cash;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = getTileAt(prop.position);
    const basePrice = tile.purchasePrice ?? 0;
    const mortgageVal = tile.mortgageValue ?? Math.floor(basePrice / 2);
    total += prop.isMortgaged ? mortgageVal : basePrice;
    if (prop.buildings > 0 && tile.houseCost) {
      total += prop.buildings * tile.houseCost;
    }
  }
  total += player.getOutOfJailCards.length * 50;
  return total;
}

export function calculatePlayerLiquidationValue(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.isBankrupt) return 0;

  let liquid = player.cash;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = getTileAt(prop.position);
    if (prop.buildings > 0 && tile.houseCost) {
      liquid += prop.buildings * Math.floor(tile.houseCost / 2);
    }
    if (!prop.isMortgaged) {
      liquid += tile.mortgageValue ?? Math.floor((tile.purchasePrice ?? 0) / 2);
    }
  }
  return liquid;
}

export function appendLog(
  state: GameState,
  type: GameLogEntry['type'],
  text: string,
  playerId?: string
): void {
  state.logs.unshift({
    id: nextUid('log'),
    turn: state.turnNumber,
    timestamp: Date.now(),
    type,
    text,
    playerId,
  });
  if (state.logs.length > 200) {
    state.logs.length = 200;
  }
}

export function recordNetWorthSnapshot(state: GameState): void {
  const values: Record<string, number> = {};
  for (const p of state.players) {
    values[p.id] = calculatePlayerNetWorth(state, p.id);
  }
  const existing = state.netWorthHistory.find((s) => s.round === state.roundNumber);
  if (existing) {
    existing.values = values;
  } else {
    state.netWorthHistory.push({ round: state.roundNumber, values });
  }
}
