export type TileType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'chance'
  | 'community'
  | 'tax'
  | 'jail'
  | 'free_parking'
  | 'go_to_jail';

export type ColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export type TokenType =
  | 'car'
  | 'sailboat'
  | 'castle'
  | 'diamond'
  | 'crown'
  | 'airplane'
  | 'lighthouse'
  | 'coin';

export type AIDifficulty = 1 | 2 | 3 | 4 | 5;

export type GamePhase =
  | 'game_setup'
  | 'determine_order'
  | 'turn_start'
  | 'jail_decision'
  | 'rolling'
  | 'moving'
  | 'resolving_tile'
  | 'purchase_decision'
  | 'auction'
  | 'card_event'
  | 'rent_payment'
  | 'tax_payment'
  | 'asset_management'
  | 'trade_negotiation'
  | 'debt_resolution'
  | 'bankruptcy'
  | 'extra_roll'
  | 'turn_end'
  | 'game_over';

export interface BoardTile {
  id: string;
  name: string;
  shortName: string;
  type: TileType;
  position: number;
  colorGroup?: ColorGroup;
  purchasePrice?: number;
  baseRent?: number;
  /** [base, 1 house, 2 houses, 3 houses, 4 houses, hotel] */
  rentLevels?: [number, number, number, number, number, number];
  houseCost?: number;
  mortgageValue?: number;
  taxAmount?: number;
  description: string;
}

export interface PropertyState {
  tileId: string;
  position: number;
  ownerId: string | null;
  /** 0..4 houses, 5 means 1 hotel */
  buildings: number;
  isMortgaged: boolean;
}

export interface PlayerStats {
  totalIncome: number;
  totalExpense: number;
  rentCollected: number;
  rentPaid: number;
  propertiesBought: number;
  tradesCompleted: number;
  housesBuilt: number;
  hotelsBuilt: number;
  jailVisits: number;
  turnsPlayed: number;
}

export interface Player {
  id: string;
  name: string;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  token: TokenType;
  color: string;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  getOutOfJailCards: Array<'chance' | 'community'>;
  isBankrupt: boolean;
  bankruptOrder?: number;
  stats: PlayerStats;
}

export interface GameRulesConfig {
  mode: 'classic' | 'casual';
  startingCash: number;
  goSalary: number;
  landOnGoBonus: number;
  enableTrading: boolean;
  enableAuctions: boolean;
  enableBuildingInventory: boolean;
  enableJailRules: boolean;
  freeParkingJackpot: boolean;
  mortgageInterestRate: number;
  quickMode: boolean;
  maxRounds: number | null;
  showBeginnerHints: boolean;
  enableSound: boolean;
  enableAnimations: boolean;
}

export type CardDeckType = 'chance' | 'community';

export type CardEffectType =
  | 'gain_cash'
  | 'pay_cash'
  | 'move_to'
  | 'move_nearest_railroad'
  | 'move_nearest_utility'
  | 'move_back'
  | 'go_to_jail'
  | 'get_out_of_jail'
  | 'repairs'
  | 'pay_each_player'
  | 'collect_from_each_player';

export interface GameCard {
  id: string;
  deck: CardDeckType;
  title: string;
  description: string;
  effectType: CardEffectType;
  amount?: number;
  houseRepairCost?: number;
  hotelRepairCost?: number;
  target?: number;
  steps?: number;
  rentMultiplier?: number;
  retainable?: boolean;
}

export interface DiceRoll {
  die1: number;
  die2: number;
  total: number;
  isDoubles: boolean;
}

export interface PendingDebt {
  debtorId: string;
  creditorId: string | 'bank';
  amount: number;
  reason: string;
  tilePosition?: number;
  returnPhase: GamePhase;
}

export interface AuctionState {
  tilePosition: number;
  propertyId: string;
  currentBid: number;
  highestBidderId: string | null;
  activeBidderIds: string[];
  currentBidderIndex: number;
  passedPlayerIds: string[];
  minIncrement: number;
  history: Array<{ playerId: string; action: 'bid' | 'pass'; amount?: number }>;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offeredPropertyPositions: number[];
  requestedPropertyPositions: number[];
  offeredCash: number;
  requestedCash: number;
  offeredJailCards: number;
  requestedJailCards: number;
  status: 'pending' | 'accepted' | 'rejected' | 'countered';
  round: number;
  note?: string;
}

export interface LedgerEntry {
  id: string;
  turn: number;
  timestamp: number;
  from: string;
  to: string;
  amount: number;
  reason: string;
  tilePosition?: number;
}

export interface GameLogEntry {
  id: string;
  turn: number;
  timestamp: number;
  type: 'info' | 'move' | 'money' | 'property' | 'card' | 'trade' | 'auction' | 'jail' | 'ai' | 'bankruptcy';
  text: string;
  playerId?: string;
}

export interface NetWorthSnapshot {
  round: number;
  values: Record<string, number>;
}

export interface OrderRollEntry {
  playerId: string;
  roll: DiceRoll;
}

export interface GameState {
  version: number;
  id: string;
  startedAt: number;
  endedAt?: number;
  phase: GamePhase;
  previousPhase?: GamePhase;
  rules: GameRulesConfig;
  players: Player[];
  currentPlayerIndex: number;
  turnNumber: number;
  roundNumber: number;
  properties: Record<number, PropertyState>;
  bankHouses: number;
  bankHotels: number;
  freeParkingPool: number;
  chanceDeck: string[];
  communityDeck: string[];
  lastDice: DiceRoll | null;
  consecutiveDoubles: number;
  canRollAgain: boolean;
  /** For special card rent rules (e.g., 2x railroad or 10x utility) */
  specialRentModifier: { type: 'railroad_double' | 'utility_ten' } | null;
  activeCard: GameCard | null;
  cardChainDepth: number;
  pendingPurchasePosition: number | null;
  auction: AuctionState | null;
  pendingDebt: PendingDebt | null;
  activeTrade: TradeOffer | null;
  orderRolls: OrderRollEntry[];
  tiedOrderPlayerIds: string[];
  winnerId: string | null;
  endReason?: 'last_standing' | 'early_finish' | 'round_limit';
  aiThought: string | null;
  ledger: LedgerEntry[];
  logs: GameLogEntry[];
  netWorthHistory: NetWorthSnapshot[];
  /** Used for optional strategy training scenario metadata */
  scenarioTitle?: string;
  scenarioGoal?: string;
}

export interface PlayerSetupConfig {
  name: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  token: TokenType;
  color: string;
}

export interface SaveSlot {
  id: string;
  name: string;
  savedAt: number;
  isAuto: boolean;
  roundNumber: number;
  playerNames: string[];
  version: number;
  state: GameState;
}

export interface LifetimeStatistics {
  totalGames: number;
  wins: number;
  totalDurationMs: number;
  tokenUsage: Record<TokenType, number>;
  difficultyStats: Record<AIDifficulty, { played: number; won: number }>;
  highestNetWorth: number;
  recentGames: Array<{
    id: string;
    endedAt: number;
    winnerName: string;
    humanWon: boolean;
    rounds: number;
    durationMs: number;
    playerCount: number;
  }>;
}
