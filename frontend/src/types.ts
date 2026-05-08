export type ScreenId = 'onboarding' | 'dashboard' | 'jobs' | 'shop' | 'inventory' | 'cantina' | 'pvp' | 'travel' | 'chat';
export type ShopTab = 'shop' | 'inventory' | 'equipment';
export type CantinaGame = 'pazaak' | 'sabacc';
export type PazaakOpponentMode = 'npc' | 'player';
export type SabaccOpponentMode = 'npc' | 'player';
export type LobbyIntent = 'create' | 'join';
export type PazaakAction = 'start' | 'status' | 'draw' | 'endTurn' | 'stand' | 'playSide' | 'nextRound';
export type SabaccShiftToken = 'freeDraw' | 'taxOpponent' | 'refundChip' | 'shieldTax' | 'peekTop' | 'rerollImpostor';
export type SabaccAction = 'start' | 'status' | 'stand' | 'drawSand' | 'drawBlood' | 'drawSandDiscard' | 'drawBloodDiscard' | 'keepDraw' | 'takeDraw' | 'nextRound' | 'useShiftToken' | 'cheatSwap';

export interface PassEvent {
  id: number;
  actorId: number;
  actorName: string;
}

export interface SabaccRoundSettlement {
  round?: number;
  winner?: 'player' | 'npc' | 'draw';
  winnerName?: string | null;
  loserName?: string | null;
  playerTax?: number;
  npcTax?: number;
  playerTaxReason?: string | null;
  npcTaxReason?: string | null;
  playerStockBefore?: number;
  playerStockAfter?: number;
  npcStockBefore?: number;
  npcStockAfter?: number;
  potAfter?: number;
}

export interface AuthenticatedUser {
  id: number;
  telegramId: string;
  username: string | null;
}

export interface Character {
  id: number;
  userId: number;
  planetId: number;
  name: string;
  level: number;
  exp: number;
  energy: number;
  maxEnergy: number;
  hp: number;
  maxHp: number;
  credits: number;
  premiumCurrency: number;
  alignment: number;
  strength: number;
  endurance: number;
  luck: number;
  agility: number;
}

export interface CreateCharacterPayload {
  name: string;
  planetId: number;
  strength: number;
  endurance: number;
  luck: number;
  agility: number;
}

export interface Planet {
  id: number;
  slug: string;
  name: string;
  unlockLevel: number;
  travelCost: number;
  travelRiskChance: number;
  economyModifiers: Record<string, number>;
}

export interface TravelRoute extends Planet {
  isCurrent: boolean;
  canTravel: boolean;
  lockedReason: 'current' | 'level' | 'credits' | null;
  effectiveRiskChance: number;
}

export interface Job {
  id: number;
  planetId: number;
  name: string;
  description: string;
  energyCost: number;
  rewardMin: number;
  rewardMax: number;
  expReward: number;
  riskChance: number;
  hpRiskLoss: number;
  alignmentDelta: number;
  effectiveRiskChance?: number;
  skill?: 'strength' | 'endurance' | 'luck' | 'agility';
  skillLabel?: string;
}

export interface JobResult {
  job: Job;
  rewards: {
    credits: number;
    baseCredits?: number;
    exp: number;
    alignment: number;
    luckyBonus: number;
    riskPenalty?: number;
  };
  risk: {
    happened: boolean;
    hpLoss: number;
    effectiveChance?: number;
    mitigatedBy?: string;
    narrative?: string;
  };
  character: Character;
}

export interface TravelResult {
  character: Character;
  planet: TravelRoute;
  risk: {
    happened: boolean;
    hpLoss: number;
    effectiveChance: number;
    event: string;
  };
}

export interface Item {
  id: number;
  planetId: number | null;
  name: string;
  type: 'weapon' | 'armor' | 'consumable';
  price: number;
  statBonuses: Record<string, number>;
}

export interface InventoryItem extends Item {
  inventoryId: number;
  quantity: number;
  isEquipped: boolean;
  equippedSlot: 'weapon' | 'armor' | null;
}

export interface CombatTarget {
  id: number;
  name: string;
  level: number;
  credits: number;
  strength: number;
  endurance: number;
  luck: number;
  agility: number;
}

export interface BattleEvent {
  round: number;
  actorId: number;
  targetId: number;
  action: 'strike' | 'counter';
  damage: number;
  targetHp: number;
}

export interface BattleLog {
  attacker: { id: number; name: string };
  defender: { id: number; name: string };
  winnerId: number;
  rounds: BattleEvent[];
  finalHp: Record<string, number>;
}

export interface CombatLog {
  id: number;
  attackerId: number;
  defenderId: number;
  winnerId: number;
  stolenCredits: number;
  battleLog: BattleLog;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  planetId: number;
  characterId: number;
  characterName?: string;
  message: string;
  createdAt: string;
}

export interface MinigameResult {
  game: 'pazaak' | 'sabacc';
  bet: number;
  status: 'active' | 'finished';
  outcome?: 'win' | 'lose' | 'draw';
  creditDelta: number;
  character: Character;
  player?: number[] | SabaccHand;
  npc?: number[] | SabaccHand;
  playerScore?: number;
  npcScore?: number;
  playerTotal?: number;
  npcTotal?: number;
  sabaccPlayerName?: string;
  sabaccNpcName?: string;
  sabaccTurn?: number;
  sabaccMaxTurns?: number;
  sabaccRound?: number;
  sabaccMaxRounds?: number | null;
  sabaccRoundWins?: {
    player: number;
    npc: number;
  };
  sabaccPlayerStock?: number;
  sabaccNpcStock?: number;
  sabaccStockPot?: number;
  sabaccRoundSettlement?: SabaccRoundSettlement | null;
  sabaccDiscards?: SabaccHand;
  sabaccShiftTokens?: Record<SabaccShiftToken, boolean>;
  sabaccPeek?: SabaccHand | null;
  sabaccNpcProfile?: string | null;
  sabaccCheatRisk?: number;
  sabaccPlayerStands?: boolean;
  sabaccNpcStands?: boolean;
  sabaccPendingDraw?: {
    suit: 'sand' | 'blood';
    card: SabaccCard;
  };
  sabaccRoundPending?: boolean;
  sabaccOpponentMode?: SabaccOpponentMode;
  sabaccWaitingForOpponent?: boolean;
  sabaccIsMyTurn?: boolean;
  sabaccSpectator?: boolean;
  sabaccHostCharacterId?: number | null;
  sabaccWinnerId?: number | null;
  sabaccForfeiterId?: number | null;
  sabaccWinnerName?: string | null;
  sabaccForfeiterName?: string | null;
  sabaccOpponentPassEvent?: PassEvent | null;
  pazaakSideHand?: number[];
  pazaakNpcSideHandCount?: number;
  pazaakPlayedSideCards?: number[];
  pazaakRound?: number;
  pazaakRoundWins?: {
    player: number;
    npc: number;
  };
  pazaakAwaitingBustSave?: boolean;
  pazaakPlayerHasDrawn?: boolean;
  pazaakPlayerStands?: boolean;
  pazaakNpcStands?: boolean;
  pazaakPlayerPlayedSideThisTurn?: boolean;
  pazaakRoundPending?: boolean;
  pazaakRoundReady?: boolean;
  pazaakOpponentMode?: PazaakOpponentMode;
  pazaakWaitingForOpponent?: boolean;
  pazaakIsMyTurn?: boolean;
  pazaakSpectator?: boolean;
  pazaakHostCharacterId?: number | null;
  pazaakWinnerId?: number | null;
  pazaakForfeiterId?: number | null;
  pazaakWinnerName?: string | null;
  pazaakForfeiterName?: string | null;
  pazaakOpponentPassEvent?: PassEvent | null;
  log?: string[];
}

export interface PazaakLobbyTable {
  id: string;
  bet: number;
  hostCharacterId: number;
  hostName: string;
  opponentName?: string | null;
  players: number;
  maxPlayers: number;
  isMine: boolean;
  state: 'waiting' | 'active';
  spectators: number;
  canWatch: boolean;
  isSpectating: boolean;
}

export type SabaccLobbyTable = PazaakLobbyTable;

export interface SabaccCard {
  suit: 'sand' | 'blood';
  value: number;
  special?: 'sylop' | 'impostor';
  dice?: [number, number];
  resolvedValue?: number;
}

export interface SabaccHand {
  sand: SabaccCard;
  blood: SabaccCard;
}
