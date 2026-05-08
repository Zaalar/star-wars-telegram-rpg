import { BadRequestException, Injectable } from '@nestjs/common';
import { randomInt, sample } from '../../common/random';
import { DatabaseService } from '../../database/database.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { CharactersService } from '../characters/characters.service';

type PazaakAction = 'start' | 'status' | 'stand' | 'endTurn' | 'draw' | 'playSide' | 'nextRound';
type SabaccAction = 'start' | 'status' | 'stand' | 'drawSand' | 'drawBlood' | 'keepDraw' | 'takeDraw' | 'nextRound' | 'useShiftToken';
type MinigameOutcome = 'win' | 'lose' | 'draw';
type SessionStatus = 'active' | 'finished';
type CharacterRecord = Record<string, any> | null;
type CardGame = 'pazaak' | 'sabacc';
type PazaakOpponentMode = 'npc' | 'player';
type SabaccSuit = 'sand' | 'blood';
type SabaccSpecial = 'sylop' | 'impostor';
type SabaccShiftToken = 'freeDraw' | 'taxOpponent' | 'refundChip';

interface SabaccCard {
  suit: SabaccSuit;
  value: number;
  special?: SabaccSpecial;
  dice?: [number, number];
  resolvedValue?: number;
}

interface SabaccHand {
  sand: SabaccCard;
  blood: SabaccCard;
}

interface CardSession {
  characterId: number;
  game: CardGame;
  bet: number;
  player: number[] | SabaccHand;
  npc: number[] | SabaccHand;
  pazaakSideHand?: number[];
  pazaakPlayedSideCards?: number[];
  pazaakNpcSideHand?: number[];
  pazaakNpcPlayedSideCards?: number[];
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
  pazaakOpponentMode?: PazaakOpponentMode;
  pazaakWaitingForOpponent?: boolean;
  pazaakPlayerIds?: number[];
  pazaakActiveCharacterId?: number;
  pazaakHands?: Record<string, number[]>;
  pazaakSideHands?: Record<string, number[]>;
  pazaakPlayedSideHands?: Record<string, number[]>;
  pazaakHasDrawnByCharacter?: Record<string, boolean>;
  pazaakBustSaveByCharacter?: Record<string, boolean>;
  pazaakStandsByCharacter?: Record<string, boolean>;
  pazaakPlayedSideThisTurnByCharacter?: Record<string, boolean>;
  pazaakWinsByCharacter?: Record<string, number>;
  sabaccTurn?: number;
  sabaccMaxTurns?: number;
  sabaccRound?: number;
  sabaccMaxRounds?: number;
  sabaccRoundWins?: {
    player: number;
    npc: number;
  };
  sabaccPlayerStock?: number;
  sabaccNpcStock?: number;
  sabaccStockPot?: number;
  sabaccShiftTokens?: Record<SabaccShiftToken, boolean>;
  sabaccPlayerStands?: boolean;
  sabaccNpcStands?: boolean;
  sabaccPendingDraw?: {
    suit: SabaccSuit;
    card: SabaccCard;
  } | undefined;
  sabaccRoundPending?: boolean;
  status: SessionStatus;
  outcome?: MinigameOutcome;
  creditDelta?: number;
  log: string[];
}

@Injectable()
export class MinigamesService {
  private readonly sessions = new Map<string, CardSession>();
  private waitingPazaakPlayerSession: CardSession | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly characters: CharactersService,
  ) {}

  async playPazaak(
    user: AuthenticatedUser,
    bet?: number,
    action: PazaakAction = 'start',
    sideCardIndex?: number,
    opponentMode: PazaakOpponentMode = 'npc',
  ) {
    const character = await this.characters.requireMine(user);
    const key = this.sessionKey(character.id, 'pazaak');

    if (action === 'start') {
      if (bet === undefined) {
        throw new BadRequestException('Ставка обязательна для начала партии');
      }
      await this.clearPazaakSessionForNewStart(character.id);
      if (opponentMode === 'player') {
        const session = await this.startPazaakPlayerSession(character.id, bet, character.credits);
        return this.pazaakResponse(session, await this.characters.requireMine(user));
      }
      const session = await this.startSession(character.id, 'pazaak', bet, character.credits, opponentMode);
      return this.pazaakResponse(session, await this.characters.requireMine(user));
    }

    const session = this.requireSession(key);
    if (action === 'status') {
      return this.pazaakResponse(session, character);
    }
    if (session.pazaakRoundPending) {
      if (action !== 'nextRound') {
        throw new BadRequestException('Раунд завершён. Перейди к следующему раунду.');
      }
      this.startNextPazaakRound(session);
      return this.pazaakResponse(session, character);
    }
    if (session.pazaakOpponentMode === 'player') {
      return this.playPazaakPlayerTurn(user, character, session, action, sideCardIndex);
    }
    if (action === 'draw') {
      if (session.pazaakPlayerStands) {
        throw new BadRequestException('Ты уже спасовал в этом раунде');
      }
      if (session.pazaakPlayerHasDrawn) {
        throw new BadRequestException('Карта уже выложена. Заверши ход или сыграй боковую карту.');
      }
      if (session.pazaakAwaitingBustSave) {
        throw new BadRequestException('Сначала сыграй боковую карту или заверши раунд с перебором.');
      }
      const playerCards = this.requirePazaakCards(session.player);
      playerCards.push(this.pazaakCard());
      session.pazaakPlayerHasDrawn = true;
      session.log.push(`Ты берёшь карту: ${playerCards.at(-1)}.`);

      if (this.sum(playerCards) > 20) {
        session.pazaakAwaitingBustSave = true;
        session.log.push('Перебор. Можно сыграть боковую карту, чтобы спасти раунд.');
        return this.pazaakResponse(session, character);
      }
      if (this.sum(playerCards) === 20) {
        session.pazaakPlayerStands = true;
        session.log.push('Ровно 20. Автоматический пас до конца раунда.');
        return this.endPazaakTurn(user, session, false);
      }

      session.log.push('Теперь можно сыграть боковую карту или завершить ход.');
      return this.pazaakResponse(session, character);
    }

    if (action === 'playSide') {
      if (session.pazaakPlayerStands) {
        throw new BadRequestException('После паса нельзя класть карты на стол');
      }
      if (!session.pazaakPlayerHasDrawn) {
        throw new BadRequestException('Сначала возьми карту из основной колоды');
      }
      if (session.pazaakPlayerPlayedSideThisTurn) {
        throw new BadRequestException('За один ход можно сыграть только одну боковую карту');
      }
      const playerCards = this.requirePazaakCards(session.player);
      const sideHand = session.pazaakSideHand ?? [];
      if (sideCardIndex === undefined || !Number.isInteger(sideCardIndex) || sideCardIndex < 0 || sideCardIndex >= sideHand.length) {
        throw new BadRequestException('Выбери боковую карту из руки');
      }
      if (playerCards.length >= 9) {
        throw new BadRequestException('На столе Pazaak больше нет свободных ячеек');
      }

      const [card] = sideHand.splice(sideCardIndex, 1);
      if (card === undefined) {
        throw new BadRequestException('Этой боковой карты уже нет в руке');
      }
      playerCards.push(card);
      session.pazaakPlayerHasDrawn = true;
      session.pazaakPlayerPlayedSideThisTurn = true;
      session.pazaakPlayedSideCards = [...(session.pazaakPlayedSideCards ?? []), card];
      session.log.push(`Ты кладёшь боковую карту: ${this.pazaakCardLabel(card)}.`);
      session.pazaakAwaitingBustSave = false;

      if (this.sum(playerCards) > 20) {
        session.pazaakAwaitingBustSave = true;
        session.log.push('Сумма всё ещё выше 20. Заверши ход, чтобы засчитать перебор.');
      }
      if (this.sum(playerCards) === 20) {
        session.pazaakPlayerStands = true;
        session.log.push('Ровно 20. Автоматический пас до конца раунда.');
        return this.endPazaakTurn(user, session, false);
      }
      return this.pazaakResponse(session, character);
    }

    if ((action === 'stand' || action === 'endTurn') && !session.pazaakPlayerHasDrawn) {
      throw new BadRequestException('Сначала возьми карту из основной колоды');
    }
    return this.endPazaakTurn(user, session, action === 'stand');
  }

  async playSabacc(
    user: AuthenticatedUser,
    bet?: number,
    action: SabaccAction = 'start',
    shiftToken?: SabaccShiftToken,
    suit?: SabaccSuit,
  ) {
    const character = await this.characters.requireMine(user);
    const key = this.sessionKey(character.id, 'sabacc');

    if (action === 'start') {
      if (bet === undefined) {
        throw new BadRequestException('Ставка обязательна для начала партии');
      }
      const session = await this.startSession(character.id, 'sabacc', bet, character.credits);
      return this.sabaccResponse(session, await this.characters.requireMine(user));
    }

    const session = this.requireSession(key);
    if (action === 'status') {
      return this.sabaccResponse(session, character);
    }
    if (session.sabaccRoundPending) {
      if (action !== 'nextRound') {
        throw new BadRequestException('Раунд завершён. Перейди к следующему раунду.');
      }
      this.startNextSabaccRound(session);
      return this.sabaccResponse(session, character);
    }
    if (session.sabaccPendingDraw && action !== 'keepDraw' && action !== 'takeDraw') {
      throw new BadRequestException('Сначала выбери: оставить текущую карту или взять новую.');
    }
    if (action === 'keepDraw' || action === 'takeDraw') {
      return this.resolveSabaccPendingDraw(user, session, action === 'takeDraw');
    }
    if (action === 'useShiftToken') {
      return this.useSabaccShiftToken(user, session, shiftToken, suit);
    }

    if (action === 'drawSand' || action === 'drawBlood') {
      if (session.sabaccPlayerStands) {
        throw new BadRequestException('Ты уже спасовал до вскрытия Sabacc');
      }
      const suit = action === 'drawSand' ? 'sand' : 'blood';
      this.spendSabaccStock(session, 'player');
      session.sabaccPendingDraw = { suit, card: this.sabaccCard(suit) };
      session.log.push(
        `Ты платишь 1 stock и тянешь ${this.sabaccSuitLabel(suit)}: ${this.sabaccCardLabel(session.sabaccPendingDraw.card)}. Выбери, оставить текущую или взять новую.`,
      );
      return this.sabaccResponse(session, character);
    }

    session.sabaccPlayerStands = true;
    session.sabaccPendingDraw = undefined;
    session.log.push('Ты пасуешь и ждёшь вскрытия.');
    while (!this.shouldFinishSabacc(session)) {
      this.sabaccNpcTick(session);
      this.advanceSabaccTurn(session);
    }
    return this.finishSabacc(user, session);
  }

  private validateBet(bet: number, credits: number) {
    if (!Number.isInteger(bet) || bet < 0) {
      throw new BadRequestException('Ставка должна быть целым числом не ниже нуля');
    }

    if (bet > credits) {
      throw new BadRequestException('Недостаточно кредитов для ставки');
    }
  }

  private async startSession(
    characterId: number,
    game: CardGame,
    bet: number,
    credits: number,
    pazaakOpponentMode: PazaakOpponentMode = 'npc',
  ): Promise<CardSession> {
    const key = this.sessionKey(characterId, game);
    const current = this.sessions.get(key);
    if (current?.status === 'active') {
      return current;
    }

    this.validateBet(bet, credits);
    await this.applyGambleResult(characterId, -bet);

    const session: CardSession = {
      characterId,
      game,
      bet,
      player: game === 'pazaak' ? [this.pazaakCard()] : this.sabaccHand(),
      npc: game === 'pazaak' ? [this.pazaakCard()] : this.sabaccHand(),
      status: 'active',
      creditDelta: -bet,
      log: [`Ставка внесена: ${bet} кредитов.`],
    };

    if (game === 'pazaak') {
      session.pazaakSideHand = this.pazaakSideHand();
      session.pazaakPlayedSideCards = [];
      session.pazaakNpcSideHand = this.pazaakSideHand();
      session.pazaakNpcPlayedSideCards = [];
      session.pazaakRound = 1;
      session.pazaakRoundWins = { player: 0, npc: 0 };
      session.pazaakAwaitingBustSave = false;
      session.pazaakPlayerHasDrawn = true;
      session.pazaakPlayerStands = false;
      session.pazaakNpcStands = false;
      session.pazaakPlayerPlayedSideThisTurn = false;
      session.pazaakRoundPending = false;
      session.pazaakOpponentMode = pazaakOpponentMode;
      session.log.push(
        pazaakOpponentMode === 'player'
          ? 'Раунд 1 начался против игрока. PvP-матчмейкинг будет подключён к этому режиму.'
          : 'Раунд 1 начался. Боковая рука выбрана на весь матч.',
      );
    }

    if (game === 'sabacc') {
      session.sabaccRound = 1;
      session.sabaccMaxRounds = 3;
      session.sabaccRoundWins = { player: 0, npc: 0 };
      session.sabaccPlayerStock = 8;
      session.sabaccNpcStock = 8;
      session.sabaccStockPot = 0;
      session.sabaccShiftTokens = {
        freeDraw: false,
        taxOpponent: false,
        refundChip: false,
      };
      session.sabaccTurn = 1;
      session.sabaccMaxTurns = 3;
      session.sabaccPlayerStands = false;
      session.sabaccNpcStands = false;
      session.log.push('Раунд 1 Sabacc начался: до трёх обменов перед вскрытием.');
    }

    this.sessions.set(key, session);
    return session;
  }

  private requireSession(key: string): CardSession {
    const session = this.sessions.get(key);
    if (!session || session.status !== 'active') {
      throw new BadRequestException('Нет активной партии. Сначала начни новую раздачу.');
    }
    return session;
  }

  private async clearPazaakSessionForNewStart(characterId: number) {
    const key = this.sessionKey(characterId, 'pazaak');
    const current = this.sessions.get(key);
    if (!current || current.status !== 'active') {
      return;
    }

    if (current.bet > 0) {
      await this.applyGambleResult(characterId, current.bet);
    }
    this.sessions.delete(key);
    if (this.waitingPazaakPlayerSession === current) {
      this.waitingPazaakPlayerSession = null;
    }
    current.log.push('Старая партия отменена из-за смены режима.');
  }

  private async startPazaakPlayerSession(characterId: number, bet: number, credits: number): Promise<CardSession> {
    const key = this.sessionKey(characterId, 'pazaak');
    const current = this.sessions.get(key);
    if (current?.status === 'active') {
      return current;
    }

    if (
      this.waitingPazaakPlayerSession
      && this.waitingPazaakPlayerSession.status === 'active'
      && this.waitingPazaakPlayerSession.characterId !== characterId
    ) {
      const session = this.waitingPazaakPlayerSession;
      if (session.bet !== bet) {
        throw new BadRequestException(`Ожидается игрок со ставкой ${session.bet}`);
      }
      this.validateBet(bet, credits);
      await this.applyGambleResult(characterId, -bet);
      const firstId = session.characterId;
      session.pazaakWaitingForOpponent = false;
      session.pazaakPlayerIds = [firstId, characterId];
      session.pazaakActiveCharacterId = firstId;
      session.pazaakHands = {
        ...(session.pazaakHands ?? { [String(firstId)]: this.requirePazaakCards(session.player) }),
        [String(characterId)]: [this.pazaakCard()],
      };
      session.pazaakSideHands = {
        ...(session.pazaakSideHands ?? { [String(firstId)]: session.pazaakSideHand ?? [] }),
        [String(characterId)]: this.pazaakSideHand(),
      };
      session.pazaakPlayedSideHands = {
        ...(session.pazaakPlayedSideHands ?? { [String(firstId)]: [] }),
        [String(characterId)]: [],
      };
      session.pazaakHasDrawnByCharacter = {
        ...(session.pazaakHasDrawnByCharacter ?? { [String(firstId)]: true }),
        [String(characterId)]: true,
      };
      session.pazaakPlayedSideThisTurnByCharacter = {
        ...(session.pazaakPlayedSideThisTurnByCharacter ?? { [String(firstId)]: false }),
        [String(characterId)]: false,
      };
      session.pazaakBustSaveByCharacter = {
        ...(session.pazaakBustSaveByCharacter ?? { [String(firstId)]: false }),
        [String(characterId)]: false,
      };
      session.pazaakStandsByCharacter = {
        ...(session.pazaakStandsByCharacter ?? { [String(firstId)]: false }),
        [String(characterId)]: false,
      };
      session.pazaakWinsByCharacter = {
        ...(session.pazaakWinsByCharacter ?? { [String(firstId)]: 0 }),
        [String(characterId)]: 0,
      };
      session.log.push('Второй игрок присоединился. Матч Pazaak начался.');
      this.sessions.set(key, session);
      this.waitingPazaakPlayerSession = null;
      return session;
    }

    this.validateBet(bet, credits);
    await this.applyGambleResult(characterId, -bet);
    const session: CardSession = {
      characterId,
      game: 'pazaak',
      bet,
      player: [this.pazaakCard()],
      npc: [],
      status: 'active',
      creditDelta: -bet,
      log: [`Ставка внесена: ${bet} кредитов. Ожидание второго игрока.`],
      pazaakSideHand: this.pazaakSideHand(),
      pazaakPlayedSideCards: [],
      pazaakRound: 1,
      pazaakRoundWins: { player: 0, npc: 0 },
      pazaakAwaitingBustSave: false,
      pazaakPlayerHasDrawn: true,
      pazaakPlayerStands: false,
      pazaakNpcStands: false,
      pazaakPlayerPlayedSideThisTurn: false,
      pazaakRoundPending: false,
      pazaakOpponentMode: 'player',
      pazaakWaitingForOpponent: true,
      pazaakPlayerIds: [characterId],
      pazaakActiveCharacterId: characterId,
      pazaakHands: { [String(characterId)]: [this.pazaakCard()] },
      pazaakSideHands: { [String(characterId)]: this.pazaakSideHand() },
      pazaakPlayedSideHands: { [String(characterId)]: [] },
      pazaakHasDrawnByCharacter: { [String(characterId)]: true },
      pazaakBustSaveByCharacter: { [String(characterId)]: false },
      pazaakStandsByCharacter: { [String(characterId)]: false },
      pazaakPlayedSideThisTurnByCharacter: { [String(characterId)]: false },
      pazaakWinsByCharacter: { [String(characterId)]: 0 },
    };
    session.player = session.pazaakHands?.[String(characterId)] ?? [];
    session.pazaakSideHand = session.pazaakSideHands?.[String(characterId)] ?? [];
    this.sessions.set(key, session);
    this.waitingPazaakPlayerSession = session;
    return session;
  }

  private async resolvePazaakRound(user: AuthenticatedUser, session: CardSession) {
    const playerCards = this.requirePazaakCards(session.player);
    const npcCards = this.requirePazaakCards(session.npc);
    while (
      !session.pazaakNpcStands
      && this.sum(npcCards) < 17
      && this.sum(playerCards) <= 20
      && session.pazaakOpponentMode !== 'player'
    ) {
      this.pazaakNpcTick(session);
    }

    const roundOutcome = this.pazaakRoundOutcome(playerCards, npcCards);
    const wins = session.pazaakRoundWins ?? { player: 0, npc: 0 };
    if (roundOutcome === 'win') {
      wins.player += 1;
      session.log.push(`Раунд ${session.pazaakRound ?? 1}: победа игрока.`);
    } else if (roundOutcome === 'lose') {
      wins.npc += 1;
      session.log.push(`Раунд ${session.pazaakRound ?? 1}: победа дилера.`);
    } else {
      session.log.push(`Раунд ${session.pazaakRound ?? 1}: ничья, очко не засчитано.`);
    }
    session.pazaakRoundWins = wins;
    session.pazaakAwaitingBustSave = false;
    session.pazaakPlayerHasDrawn = false;
    session.pazaakPlayerStands = false;
    session.pazaakNpcStands = false;
    session.pazaakPlayerPlayedSideThisTurn = false;
    session.pazaakRoundPending = true;

    if (wins.player >= 3 || wins.npc >= 3) {
      const outcome = wins.player >= 3 ? 'win' : 'lose';
      return this.finishSession(user, session, outcome, () => this.pazaakResponse(session, null));
    }

    return this.pazaakResponse(session, await this.characters.requireMine(user));
  }

  private async playPazaakPlayerTurn(
    user: AuthenticatedUser,
    character: Record<string, any>,
    session: CardSession,
    action: PazaakAction,
    sideCardIndex?: number,
  ) {
    if (session.pazaakWaitingForOpponent) {
      throw new BadRequestException('Ожидаем второго игрока.');
    }
    if (session.pazaakActiveCharacterId !== character.id) {
      throw new BadRequestException('Сейчас ход соперника.');
    }

    const characterKey = String(character.id);
    const hand = session.pazaakHands?.[characterKey];
    const sideHand = session.pazaakSideHands?.[characterKey] ?? [];
    if (!hand) {
      throw new BadRequestException('Ты не участвуешь в этой партии Pazaak');
    }

    if (action === 'draw') {
      if (session.pazaakStandsByCharacter?.[characterKey]) {
        throw new BadRequestException('Ты уже спасовал в этом раунде');
      }
      if (session.pazaakHasDrawnByCharacter?.[characterKey]) {
        throw new BadRequestException('Карта уже выложена. Заверши ход или сыграй боковую карту.');
      }
      if (session.pazaakBustSaveByCharacter?.[characterKey]) {
        throw new BadRequestException('Сначала сыграй боковую карту или заверши раунд с перебором.');
      }
      hand.push(this.pazaakCard());
      session.pazaakHasDrawnByCharacter = { ...(session.pazaakHasDrawnByCharacter ?? {}), [characterKey]: true };
      session.log.push(`Игрок ${character.id} берёт карту: ${hand.at(-1)}.`);
      if (this.sum(hand) > 20) {
        session.pazaakBustSaveByCharacter = { ...(session.pazaakBustSaveByCharacter ?? {}), [characterKey]: true };
        session.log.push('Перебор. Игрок может сыграть боковую карту, чтобы спасти раунд.');
      } else if (this.sum(hand) === 20) {
        session.pazaakStandsByCharacter = { ...(session.pazaakStandsByCharacter ?? {}), [characterKey]: true };
        session.log.push(`Игрок ${character.id} набирает 20 и автоматически пасует.`);
        return this.endPazaakPlayerMatchTurn(user, character, session, false);
      }
      return this.pazaakResponse(session, character);
    }

    if (action === 'playSide') {
      if (session.pazaakStandsByCharacter?.[characterKey]) {
        throw new BadRequestException('После паса нельзя класть карты на стол');
      }
      if (!session.pazaakHasDrawnByCharacter?.[characterKey]) {
        throw new BadRequestException('Сначала возьми карту из основной колоды');
      }
      if (session.pazaakPlayedSideThisTurnByCharacter?.[characterKey]) {
        throw new BadRequestException('За один ход можно сыграть только одну боковую карту');
      }
      if (sideCardIndex === undefined || !Number.isInteger(sideCardIndex) || sideCardIndex < 0 || sideCardIndex >= sideHand.length) {
        throw new BadRequestException('Выбери боковую карту из руки');
      }
      if (hand.length >= 9) {
        throw new BadRequestException('На столе Pazaak больше нет свободных ячеек');
      }
      const [card] = sideHand.splice(sideCardIndex, 1);
      if (card === undefined) {
        throw new BadRequestException('Этой боковой карты уже нет в руке');
      }
      hand.push(card);
      session.pazaakPlayedSideHands = {
        ...(session.pazaakPlayedSideHands ?? {}),
        [characterKey]: [...(session.pazaakPlayedSideHands?.[characterKey] ?? []), card],
      };
      session.pazaakHasDrawnByCharacter = { ...(session.pazaakHasDrawnByCharacter ?? {}), [characterKey]: true };
      session.pazaakPlayedSideThisTurnByCharacter = { ...(session.pazaakPlayedSideThisTurnByCharacter ?? {}), [characterKey]: true };
      session.pazaakBustSaveByCharacter = { ...(session.pazaakBustSaveByCharacter ?? {}), [characterKey]: this.sum(hand) > 20 };
      session.log.push(`Игрок ${character.id} кладёт боковую карту: ${this.pazaakCardLabel(card)}.`);
      if (this.sum(hand) === 20) {
        session.pazaakStandsByCharacter = { ...(session.pazaakStandsByCharacter ?? {}), [characterKey]: true };
        session.log.push(`Игрок ${character.id} набирает 20 и автоматически пасует.`);
        return this.endPazaakPlayerMatchTurn(user, character, session, false);
      }
      return this.pazaakResponse(session, character);
    }

    if ((action === 'stand' || action === 'endTurn') && !session.pazaakHasDrawnByCharacter?.[characterKey]) {
      throw new BadRequestException('Сначала возьми карту из основной колоды');
    }
    return this.endPazaakPlayerMatchTurn(user, character, session, action === 'stand');
  }

  private async endPazaakPlayerMatchTurn(
    user: AuthenticatedUser,
    character: Record<string, any>,
    session: CardSession,
    stand: boolean,
  ) {
    const characterKey = String(character.id);
    const hand = session.pazaakHands?.[characterKey] ?? [];
    if (stand) {
      session.pazaakStandsByCharacter = { ...(session.pazaakStandsByCharacter ?? {}), [characterKey]: true };
      session.log.push(`Игрок ${character.id} пасует.`);
    } else {
      session.log.push(`Игрок ${character.id} заканчивает ход.`);
    }
    if (this.sum(hand) > 20 || hand.length >= 9) {
      return this.resolvePazaakPlayerRound(user, session);
    }

    const opponentId = this.pazaakOpponentId(session, character.id);
    if (!opponentId) {
      throw new BadRequestException('Ожидаем второго игрока.');
    }
    if (session.pazaakStandsByCharacter?.[String(opponentId)]) {
      if (stand) {
        return this.resolvePazaakPlayerRound(user, session);
      }
      session.pazaakHasDrawnByCharacter = { ...(session.pazaakHasDrawnByCharacter ?? {}), [characterKey]: false };
      session.pazaakBustSaveByCharacter = { ...(session.pazaakBustSaveByCharacter ?? {}), [characterKey]: false };
      session.pazaakPlayedSideThisTurnByCharacter = { ...(session.pazaakPlayedSideThisTurnByCharacter ?? {}), [characterKey]: false };
      session.pazaakActiveCharacterId = character.id;
      this.pazaakAutoDrawForCharacter(session, character.id);
      if (this.shouldResolvePazaakPlayerRound(session)) {
        return this.resolvePazaakPlayerRound(user, session);
      }
      return this.pazaakResponse(session, character);
    }
    session.pazaakHasDrawnByCharacter = { ...(session.pazaakHasDrawnByCharacter ?? {}), [characterKey]: false };
    session.pazaakBustSaveByCharacter = { ...(session.pazaakBustSaveByCharacter ?? {}), [characterKey]: false };
    session.pazaakPlayedSideThisTurnByCharacter = { ...(session.pazaakPlayedSideThisTurnByCharacter ?? {}), [characterKey]: false };
    session.pazaakActiveCharacterId = opponentId;
    this.pazaakAutoDrawForCharacter(session, opponentId);
    if (this.shouldResolvePazaakPlayerRound(session)) {
      return this.resolvePazaakPlayerRound(user, session);
    }
    return this.pazaakResponse(session, character);
  }

  private async resolvePazaakPlayerRound(user: AuthenticatedUser, session: CardSession) {
    const ids = session.pazaakPlayerIds ?? [];
    const firstId = ids[0];
    const secondId = ids[1];
    if (!firstId || !secondId) {
      throw new BadRequestException('Недостаточно игроков для завершения раунда');
    }

    const firstHand = session.pazaakHands?.[String(firstId)] ?? [];
    const secondHand = session.pazaakHands?.[String(secondId)] ?? [];
    const outcome = this.pazaakRoundOutcome(firstHand, secondHand);
    const wins = session.pazaakWinsByCharacter ?? { [String(firstId)]: 0, [String(secondId)]: 0 };
    if (outcome === 'win') {
      wins[String(firstId)] = (wins[String(firstId)] ?? 0) + 1;
      session.log.push(`Раунд ${session.pazaakRound ?? 1}: победа игрока ${firstId}.`);
    } else if (outcome === 'lose') {
      wins[String(secondId)] = (wins[String(secondId)] ?? 0) + 1;
      session.log.push(`Раунд ${session.pazaakRound ?? 1}: победа игрока ${secondId}.`);
    } else {
      session.log.push(`Раунд ${session.pazaakRound ?? 1}: ничья, очко не засчитано.`);
    }
    session.pazaakWinsByCharacter = wins;

    const winnerId = (wins[String(firstId)] ?? 0) >= 3 ? firstId : (wins[String(secondId)] ?? 0) >= 3 ? secondId : null;
    if (winnerId) {
      const payout = session.bet * 2;
      if (payout > 0) {
        await this.applyGambleResult(winnerId, payout);
      }
      session.status = 'finished';
      session.outcome = 'win';
      session.creditDelta = session.bet;
      session.log.push(`Матч завершён. Победил игрок ${winnerId}.`);
      for (const id of ids) {
        this.sessions.delete(this.sessionKey(id, 'pazaak'));
      }
      if (this.waitingPazaakPlayerSession === session) {
        this.waitingPazaakPlayerSession = null;
      }
      const currentCharacter = await this.characters.requireMine(user);
      return { ...this.pazaakResponse(session, currentCharacter), character: currentCharacter };
    }

    session.pazaakRound = (session.pazaakRound ?? 1) + 1;
    session.pazaakHands = { [String(firstId)]: [this.pazaakCard()], [String(secondId)]: [this.pazaakCard()] };
    session.pazaakHasDrawnByCharacter = { [String(firstId)]: true, [String(secondId)]: true };
    session.pazaakBustSaveByCharacter = { [String(firstId)]: false, [String(secondId)]: false };
    session.pazaakStandsByCharacter = { [String(firstId)]: false, [String(secondId)]: false };
    session.pazaakPlayedSideThisTurnByCharacter = { [String(firstId)]: false, [String(secondId)]: false };
    session.pazaakActiveCharacterId = firstId;
    session.log.push(`Раунд ${session.pazaakRound} начался. Боковые карты не пополняются.`);
    return this.pazaakResponse(session, await this.characters.requireMine(user));
  }

  private async finishSabacc(user: AuthenticatedUser, session: CardSession) {
    const player = this.requireSabaccHand(session.player);
    const npc = this.requireSabaccHand(session.npc);
    this.resolveSabaccImpostors(player, 'твоей руке', session);
    this.resolveSabaccImpostors(npc, 'руке дилера', session);
    const roundOutcome = this.compareSabacc(player, npc);
    const wins = session.sabaccRoundWins ?? { player: 0, npc: 0 };
    this.applySabaccStockTax(session, roundOutcome);

    if (roundOutcome === 'win') {
      wins.player += 1;
      session.log.push(`Раунд ${session.sabaccRound ?? 1}: победа игрока.`);
    } else if (roundOutcome === 'lose') {
      wins.npc += 1;
      session.log.push(`Раунд ${session.sabaccRound ?? 1}: победа дилера.`);
    } else {
      session.log.push(`Раунд ${session.sabaccRound ?? 1}: ничья, очко не засчитано.`);
    }
    session.sabaccRoundWins = wins;

    if ((session.sabaccRound ?? 1) >= (session.sabaccMaxRounds ?? 3)) {
      const outcome = wins.player === wins.npc ? 'draw' : wins.player > wins.npc ? 'win' : 'lose';
      return this.finishSession(user, session, outcome, () => this.sabaccResponse(session, null));
    }

    session.sabaccRoundPending = true;
    session.sabaccPendingDraw = undefined;
    session.log.push('Раунд завершён. Подтверди переход к следующему раунду.');
    return this.sabaccResponse(session, await this.characters.requireMine(user));
  }

  private async finishSession(
    user: AuthenticatedUser,
    session: CardSession,
    outcome: MinigameOutcome,
    build: () => Record<string, unknown>,
  ) {
    const payout = outcome === 'win' ? session.bet * 2 : outcome === 'draw' ? session.bet : 0;
    if (payout > 0) {
      await this.applyGambleResult(session.characterId, payout);
    }

    session.status = 'finished';
    session.outcome = outcome;
    session.creditDelta = outcome === 'win' ? session.bet : outcome === 'draw' ? 0 : -session.bet;
    session.log.push(`Партия завершена: ${this.outcomeLabel(outcome)}.`);
    this.sessions.delete(this.sessionKey(session.characterId, session.game));

    return { ...build(), character: await this.characters.requireMine(user) };
  }

  private async applyGambleResult(characterId: number, creditDelta: number) {
    const result = await this.db.query(
      'update characters set credits = credits + $2 where id = $1 returning *',
      [characterId, creditDelta],
    );
    return result.rows[0];
  }

  private pazaakResponse(session: CardSession, character: CharacterRecord) {
    const perspectiveId = character?.id as number | undefined;
    const isPlayerMatch = session.pazaakOpponentMode === 'player';
    const opponentId = isPlayerMatch && perspectiveId ? this.pazaakOpponentId(session, perspectiveId) : undefined;
    const playerCards = isPlayerMatch && perspectiveId
      ? session.pazaakHands?.[String(perspectiveId)] ?? []
      : this.requirePazaakCards(session.player);
    const npcCards = isPlayerMatch && opponentId
      ? session.pazaakHands?.[String(opponentId)] ?? []
      : this.requirePazaakCards(session.npc);
    const playerWins = isPlayerMatch && perspectiveId
      ? session.pazaakWinsByCharacter?.[String(perspectiveId)] ?? 0
      : session.pazaakRoundWins?.player ?? 0;
    const npcWins = isPlayerMatch && opponentId
      ? session.pazaakWinsByCharacter?.[String(opponentId)] ?? 0
      : session.pazaakRoundWins?.npc ?? 0;
    const sideHand = isPlayerMatch && perspectiveId
      ? session.pazaakSideHands?.[String(perspectiveId)] ?? []
      : session.pazaakSideHand ?? [];
    const playedSideCards = isPlayerMatch && perspectiveId
      ? session.pazaakPlayedSideHands?.[String(perspectiveId)] ?? []
      : session.pazaakPlayedSideCards ?? [];
    const awaitingBustSave = isPlayerMatch && perspectiveId
      ? session.pazaakBustSaveByCharacter?.[String(perspectiveId)] ?? false
      : session.pazaakAwaitingBustSave ?? false;
    const playerHasDrawn = isPlayerMatch && perspectiveId
      ? session.pazaakHasDrawnByCharacter?.[String(perspectiveId)] ?? false
      : session.pazaakPlayerHasDrawn ?? false;
    const playerStands = isPlayerMatch && perspectiveId
      ? session.pazaakStandsByCharacter?.[String(perspectiveId)] ?? false
      : session.pazaakPlayerStands ?? false;
    const perspectiveOutcome = isPlayerMatch && perspectiveId && session.status === 'finished'
      ? (playerWins > npcWins ? 'win' : playerWins < npcWins ? 'lose' : 'draw')
      : session.outcome;
    return {
      game: 'pazaak',
      bet: session.bet,
      status: session.status,
      player: playerCards,
      npc: npcCards,
      playerScore: this.sum(playerCards),
      npcScore: this.sum(npcCards),
      pazaakSideHand: sideHand,
      pazaakPlayedSideCards: playedSideCards,
      pazaakRound: session.pazaakRound ?? 1,
      pazaakRoundWins: { player: playerWins, npc: npcWins },
      pazaakAwaitingBustSave: awaitingBustSave,
      pazaakPlayerHasDrawn: playerHasDrawn,
      pazaakPlayerStands: playerStands,
      pazaakPlayerPlayedSideThisTurn: isPlayerMatch && perspectiveId
        ? session.pazaakPlayedSideThisTurnByCharacter?.[String(perspectiveId)] ?? false
        : session.pazaakPlayerPlayedSideThisTurn ?? false,
      pazaakRoundPending: session.pazaakRoundPending ?? false,
      pazaakOpponentMode: session.pazaakOpponentMode ?? 'npc',
      pazaakWaitingForOpponent: session.pazaakWaitingForOpponent ?? false,
      pazaakIsMyTurn: isPlayerMatch && perspectiveId ? session.pazaakActiveCharacterId === perspectiveId : true,
      outcome: perspectiveOutcome,
      creditDelta: isPlayerMatch && perspectiveOutcome
        ? perspectiveOutcome === 'win' ? session.bet : perspectiveOutcome === 'draw' ? 0 : -session.bet
        : session.creditDelta,
      log: session.log,
      character,
    };
  }

  private sabaccResponse(session: CardSession, character: CharacterRecord) {
    return {
      game: 'sabacc',
      variant: 'kessel',
      bet: session.bet,
      status: session.status,
      player: session.player,
      npc: session.npc,
      playerScore: this.sabaccScore(this.requireSabaccHand(session.player)),
      npcScore: this.sabaccScore(this.requireSabaccHand(session.npc)),
      playerTotal: this.sabaccTotal(this.requireSabaccHand(session.player)),
      npcTotal: this.sabaccTotal(this.requireSabaccHand(session.npc)),
      sabaccRound: session.sabaccRound ?? 1,
      sabaccMaxRounds: session.sabaccMaxRounds ?? 3,
      sabaccRoundWins: session.sabaccRoundWins ?? { player: 0, npc: 0 },
      sabaccPlayerStock: session.sabaccPlayerStock ?? 8,
      sabaccNpcStock: session.sabaccNpcStock ?? 8,
      sabaccStockPot: session.sabaccStockPot ?? 0,
      sabaccShiftTokens: session.sabaccShiftTokens ?? { freeDraw: false, taxOpponent: false, refundChip: false },
      sabaccTurn: Math.min(session.sabaccTurn ?? 1, session.sabaccMaxTurns ?? 3),
      sabaccMaxTurns: session.sabaccMaxTurns ?? 3,
      sabaccPlayerStands: session.sabaccPlayerStands ?? false,
      sabaccNpcStands: session.sabaccNpcStands ?? false,
      sabaccPendingDraw: session.sabaccPendingDraw,
      sabaccRoundPending: session.sabaccRoundPending ?? false,
      outcome: session.outcome,
      creditDelta: session.creditDelta,
      log: session.log,
      character,
    };
  }

  private sessionKey(characterId: number, game: CardGame): string {
    return `${characterId}:${game}`;
  }

  private pazaakCard(): number {
    return randomInt(1, 10);
  }

  private pazaakSideHand(): number[] {
    const sideDeck = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
    return Array.from({ length: 4 }, () => sample(sideDeck));
  }

  private pazaakCardLabel(card: number): string {
    return card > 0 ? `+${card}` : String(card);
  }

  private playPazaakNpcSideCard(session: CardSession, predicate: (nextScore: number, card: number) => boolean): boolean {
    const npcCards = this.requirePazaakCards(session.npc);
    const npcSideHand = session.pazaakNpcSideHand ?? [];
    const currentScore = this.sum(npcCards);
    let bestIndex = -1;
    let bestScore = currentScore;

    for (let index = 0; index < npcSideHand.length; index += 1) {
      const card = npcSideHand[index];
      if (card === undefined) {
        continue;
      }
      const nextScore = currentScore + card;
      if (!predicate(nextScore, card)) {
        continue;
      }
      if (bestIndex === -1 || Math.abs(20 - nextScore) < Math.abs(20 - bestScore)) {
        bestIndex = index;
        bestScore = nextScore;
      }
    }

    if (bestIndex === -1 || npcCards.length >= 9) {
      return false;
    }

    const [card] = npcSideHand.splice(bestIndex, 1);
    if (card === undefined) {
      return false;
    }
    npcCards.push(card);
    session.pazaakNpcPlayedSideCards = [...(session.pazaakNpcPlayedSideCards ?? []), card];
    session.log.push(`Дилер кладёт боковую карту: ${this.pazaakCardLabel(card)}.`);
    return true;
  }

  private pazaakNpcTick(session: CardSession) {
    if (session.pazaakOpponentMode === 'player') {
      session.log.push('Режим против игрока выбран. Ожидается ход второго игрока.');
      return;
    }
    if (session.pazaakNpcStands) {
      return;
    }
    const npcCards = this.requirePazaakCards(session.npc);
    const playerCards = this.requirePazaakCards(session.player);
    let npcScore = this.sum(npcCards);
    const playerScore = this.sum(playerCards);

    if (npcScore > 20) {
      this.playPazaakNpcSideCard(session, (nextScore, card) => card < 0 && nextScore <= 20);
      npcScore = this.sum(npcCards);
      if (npcScore > 20) {
        session.pazaakNpcStands = true;
        session.log.push('Дилер не смог спасти перебор.');
      }
      return;
    }

    if (npcScore < 20 && playerScore <= 20) {
      const improved = this.playPazaakNpcSideCard(
        session,
        (nextScore, card) => card > 0 && nextScore <= 20 && (nextScore >= playerScore || nextScore === 20),
      );
      if (improved) {
        npcScore = this.sum(npcCards);
        if (npcScore >= 18 || npcScore >= playerScore) {
          session.pazaakNpcStands = true;
          session.log.push('Дилер пасует.');
          return;
        }
      }
    }

    if (npcScore < 17 || (playerScore <= 20 && npcScore < playerScore && npcScore < 20)) {
      npcCards.push(this.pazaakCard());
      session.log.push(`Дилер берёт карту: ${npcCards.at(-1)}.`);
      this.playPazaakNpcSideCard(session, (nextScore, card) => card < 0 && nextScore <= 20);
      if (this.sum(npcCards) >= 20) {
        session.pazaakNpcStands = true;
        session.log.push('Дилер пасует.');
      }
      return;
    }
    session.pazaakNpcStands = true;
    session.log.push('Дилер пасует.');
  }

  private shouldResolvePazaakRound(session: CardSession): boolean {
    const playerCards = this.requirePazaakCards(session.player);
    const npcCards = this.requirePazaakCards(session.npc);
    if (session.pazaakAwaitingBustSave) {
      return false;
    }
    return (this.sum(playerCards) >= 20 && session.pazaakPlayerStands)
      || this.sum(npcCards) >= 20
      || (session.pazaakPlayerStands && session.pazaakNpcStands)
      || playerCards.length >= 9
      || npcCards.length >= 9;
  }

  private shouldResolvePazaakPlayerRound(session: CardSession): boolean {
    const ids = session.pazaakPlayerIds ?? [];
    const first = ids[0] ? session.pazaakHands?.[String(ids[0])] ?? [] : [];
    const second = ids[1] ? session.pazaakHands?.[String(ids[1])] ?? [] : [];
    if (!first.length || !second.length) {
      return false;
    }
    if ((ids[0] && session.pazaakBustSaveByCharacter?.[String(ids[0])])
      || (ids[1] && session.pazaakBustSaveByCharacter?.[String(ids[1])])) {
      return false;
    }
    return this.sum(first) >= 20
      || this.sum(second) >= 20
      || ((session.pazaakStandsByCharacter?.[String(ids[0])] ?? false)
        && (session.pazaakStandsByCharacter?.[String(ids[1])] ?? false))
      || first.length >= 9
      || second.length >= 9;
  }

  private pazaakOpponentId(session: CardSession, characterId: number): number | undefined {
    return session.pazaakPlayerIds?.find((id) => id !== characterId);
  }

  private startNextPazaakRound(session: CardSession) {
    session.pazaakRound = (session.pazaakRound ?? 1) + 1;
    session.player = [this.pazaakCard()];
    session.npc = [this.pazaakCard()];
    session.pazaakAwaitingBustSave = false;
    session.pazaakPlayerHasDrawn = true;
    session.pazaakPlayerStands = false;
    session.pazaakNpcStands = false;
    session.pazaakPlayerPlayedSideThisTurn = false;
    session.pazaakRoundPending = false;
    session.log.push(`Раунд ${session.pazaakRound} начался. Боковые карты не пополняются.`);
  }

  private pazaakAutoDrawForPlayer(session: CardSession): void {
    if (
      session.status !== 'active'
      || session.pazaakOpponentMode === 'player'
      || session.pazaakPlayerStands
      || session.pazaakPlayerHasDrawn
      || session.pazaakAwaitingBustSave
    ) {
      return;
    }

    const playerCards = this.requirePazaakCards(session.player);
    if (playerCards.length >= 9) {
      return;
    }

    playerCards.push(this.pazaakCard());
    session.pazaakPlayerHasDrawn = true;
    session.log.push(`Ты берёшь карту: ${playerCards.at(-1)}.`);
    if (this.sum(playerCards) > 20) {
      session.pazaakAwaitingBustSave = true;
      session.log.push('Перебор. Можно сыграть боковую карту, чтобы спасти раунд.');
    } else if (this.sum(playerCards) === 20) {
      session.pazaakPlayerStands = true;
      session.log.push('Ровно 20. Автоматический пас до конца раунда.');
    } else {
      session.log.push('Теперь можно сыграть боковую карту, завершить ход или пасовать.');
    }
  }

  private pazaakAutoDrawForCharacter(session: CardSession, characterId: number): void {
    const key = String(characterId);
    if (
      session.status !== 'active'
      || session.pazaakOpponentMode !== 'player'
      || session.pazaakStandsByCharacter?.[key]
      || session.pazaakHasDrawnByCharacter?.[key]
      || session.pazaakBustSaveByCharacter?.[key]
    ) {
      return;
    }

    const hand = session.pazaakHands?.[key];
    if (!hand || hand.length >= 9) {
      return;
    }

    hand.push(this.pazaakCard());
    session.pazaakHasDrawnByCharacter = { ...(session.pazaakHasDrawnByCharacter ?? {}), [key]: true };
    session.log.push(`Игрок ${characterId} берёт карту: ${hand.at(-1)}.`);
    if (this.sum(hand) > 20) {
      session.pazaakBustSaveByCharacter = { ...(session.pazaakBustSaveByCharacter ?? {}), [key]: true };
      session.log.push('Перебор. Игрок может сыграть боковую карту, чтобы спасти раунд.');
    } else if (this.sum(hand) === 20) {
      session.pazaakStandsByCharacter = { ...(session.pazaakStandsByCharacter ?? {}), [key]: true };
      session.log.push(`Игрок ${characterId} набирает 20 и автоматически пасует.`);
    }
  }

  private async endPazaakTurn(user: AuthenticatedUser, session: CardSession, stand: boolean) {
    const playerCards = this.requirePazaakCards(session.player);
    if (stand) {
      session.pazaakPlayerStands = true;
      session.log.push('Ты пасуешь.');
    } else {
      session.log.push('Ты заканчиваешь ход.');
    }
    session.pazaakPlayerHasDrawn = false;

    if (this.sum(playerCards) > 20) {
      session.pazaakAwaitingBustSave = false;
      return this.resolvePazaakRound(user, session);
    }

    if (playerCards.length >= 9) {
      return this.resolvePazaakRound(user, session);
    }

    if (session.pazaakPlayerStands) {
      return this.resolvePazaakRound(user, session);
    }

    session.pazaakPlayerPlayedSideThisTurn = false;
    this.pazaakNpcTick(session);

    if (this.shouldResolvePazaakRound(session) || (session.pazaakPlayerStands && session.pazaakNpcStands)) {
      return this.resolvePazaakRound(user, session);
    }

    this.pazaakAutoDrawForPlayer(session);
    if (this.shouldResolvePazaakRound(session) || (session.pazaakPlayerStands && session.pazaakNpcStands)) {
      return this.resolvePazaakRound(user, session);
    }

    return this.pazaakResponse(session, await this.characters.requireMine(user));
  }

  private sum(cards: number[]): number {
    return cards.reduce((total, card) => total + card, 0);
  }

  private compareToTwenty(player: number, npc: number) {
    if (player > 20 && npc > 20) {
      return 'draw';
    }
    if (player > 20) {
      return 'lose';
    }
    if (npc > 20) {
      return 'win';
    }
    if (player === npc) {
      return 'draw';
    }
    return player > npc ? 'win' : 'lose';
  }

  private pazaakRoundOutcome(playerCards: number[], npcCards: number[]): MinigameOutcome {
    const playerScore = this.sum(playerCards);
    const npcScore = this.sum(npcCards);

    if (playerCards.length >= 9 && playerScore <= 20 && npcCards.length >= 9 && npcScore <= 20) {
      return 'draw';
    }
    if (playerCards.length >= 9 && playerScore <= 20) {
      return 'win';
    }
    if (npcCards.length >= 9 && npcScore <= 20) {
      return 'lose';
    }

    return this.compareToTwenty(playerScore, npcScore);
  }

  private sabaccHand(): SabaccHand {
    return {
      sand: this.sabaccCard('sand'),
      blood: this.sabaccCard('blood'),
    };
  }

  private sabaccCard(suit: SabaccSuit): SabaccCard {
    const roll = randomInt(1, 100);
    if (roll <= 8) {
      return { suit, value: 0, special: 'sylop' };
    }
    if (roll <= 14) {
      return { suit, value: 0, special: 'impostor' };
    }
    return { suit, value: randomInt(1, 6) };
  }

  private sabaccScore(hand: SabaccHand): number {
    const values = this.sabaccValues(hand);
    return Math.abs(values.sand - values.blood);
  }

  private sabaccTotal(hand: SabaccHand): number {
    const values = this.sabaccValues(hand);
    return values.sand + values.blood;
  }

  private sabaccValues(hand: SabaccHand) {
    let sand = this.sabaccCardValue(hand.sand);
    let blood = this.sabaccCardValue(hand.blood);

    if (hand.sand.special === 'sylop' && hand.blood.special === 'sylop') {
      return { sand: 0, blood: 0 };
    }
    if (hand.sand.special === 'sylop') {
      sand = blood;
    }
    if (hand.blood.special === 'sylop') {
      blood = sand;
    }

    return { sand, blood };
  }

  private compareSabacc(player: SabaccHand, npc: SabaccHand): MinigameOutcome {
    const playerPerfect = player.sand.special === 'sylop' && player.blood.special === 'sylop';
    const npcPerfect = npc.sand.special === 'sylop' && npc.blood.special === 'sylop';
    if (playerPerfect !== npcPerfect) {
      return playerPerfect ? 'win' : 'lose';
    }

    const playerScore = this.sabaccScore(player);
    const npcScore = this.sabaccScore(npc);
    if (playerScore !== npcScore) {
      return playerScore < npcScore ? 'win' : 'lose';
    }

    const playerTotal = this.sabaccTotal(player);
    const npcTotal = this.sabaccTotal(npc);
    if (playerTotal === npcTotal) {
      return 'draw';
    }

    return playerTotal < npcTotal ? 'win' : 'lose';
  }

  private sabaccNpcTick(session: CardSession) {
    if (session.sabaccNpcStands) {
      return;
    }

    const hand = this.requireSabaccHand(session.npc);
    const current = this.sabaccScore(hand);
    if ((session.sabaccNpcStock ?? 8) <= 0) {
      session.sabaccNpcStands = true;
      session.log.push('У дилера нет stock для обмена. Дилер пасует.');
      return;
    }
    if (current <= 1 && randomInt(1, 100) > 20) {
      session.sabaccNpcStands = true;
      session.log.push('Дилер пасует.');
      return;
    }

    const sandCandidate = { ...hand, sand: this.sabaccCard('sand') };
    const bloodCandidate = { ...hand, blood: this.sabaccCard('blood') };
    const best = this.sabaccScore(sandCandidate) <= this.sabaccScore(bloodCandidate)
      ? { suit: 'sand' as const, hand: sandCandidate }
      : { suit: 'blood' as const, hand: bloodCandidate };

    if (this.sabaccScore(best.hand) <= current || current > 2) {
      this.spendSabaccStock(session, 'npc');
      hand[best.suit] = best.hand[best.suit];
      session.log.push(`Дилер платит 1 stock и заменяет ${this.sabaccSuitLabel(best.suit)}.`);
    } else {
      session.sabaccNpcStands = true;
      session.log.push('Дилер пасует.');
    }
  }

  private advanceSabaccTurn(session: CardSession) {
    session.sabaccTurn = (session.sabaccTurn ?? 1) + 1;
  }

  private async resolveSabaccPendingDraw(
    user: AuthenticatedUser,
    session: CardSession,
    takeNewCard: boolean,
  ) {
    const pending = session.sabaccPendingDraw;
    if (!pending) {
      throw new BadRequestException('Нет карты для выбора.');
    }

    const hand = this.requireSabaccHand(session.player);
    if (takeNewCard) {
      hand[pending.suit] = pending.card;
      session.log.push(`Ты берёшь новую ${this.sabaccSuitLabel(pending.suit)}: ${this.sabaccCardLabel(pending.card)}.`);
    } else {
      session.log.push(`Ты оставляешь текущую ${this.sabaccSuitLabel(pending.suit)}. Новая карта сброшена.`);
    }
    session.sabaccPendingDraw = undefined;

    this.sabaccNpcTick(session);
    this.advanceSabaccTurn(session);
    if (this.shouldFinishSabacc(session)) {
      return this.finishSabacc(user, session);
    }

    return this.sabaccResponse(session, await this.characters.requireMine(user));
  }

  private async useSabaccShiftToken(
    user: AuthenticatedUser,
    session: CardSession,
    token?: SabaccShiftToken,
    suit?: SabaccSuit,
  ) {
    if (!token) {
      throw new BadRequestException('Выбери Shift Token');
    }
    if (session.sabaccPlayerStands) {
      throw new BadRequestException('После паса Shift Token использовать нельзя');
    }
    if (session.sabaccPendingDraw) {
      throw new BadRequestException('Сначала выбери, что делать с вытянутой картой');
    }

    const tokens = session.sabaccShiftTokens ?? {
      freeDraw: false,
      taxOpponent: false,
      refundChip: false,
    };
    if (tokens[token]) {
      throw new BadRequestException('Этот Shift Token уже использован в матче');
    }

    if (token === 'freeDraw') {
      if (!suit) {
        throw new BadRequestException('Выбери карту Песка или Крови для Free Draw');
      }
      const hand = this.requireSabaccHand(session.player);
      hand[suit] = this.sabaccCard(suit);
      tokens.freeDraw = true;
      session.sabaccShiftTokens = tokens;
      session.log.push(`Shift Token: бесплатная замена ${this.sabaccSuitLabel(suit)} без траты обмена.`);
      return this.sabaccResponse(session, await this.characters.requireMine(user));
    }

    if (token === 'taxOpponent') {
      tokens.taxOpponent = true;
      session.sabaccShiftTokens = tokens;
      session.sabaccNpcStock = Math.max(0, (session.sabaccNpcStock ?? 8) - 1);
      session.sabaccStockPot = (session.sabaccStockPot ?? 0) + 1;
      session.log.push('Shift Token: дилер платит 1 stock в банк.');
      return this.sabaccResponse(session, await this.characters.requireMine(user));
    }

    tokens.refundChip = true;
    session.sabaccShiftTokens = tokens;
    session.sabaccPlayerStock = Math.min(12, (session.sabaccPlayerStock ?? 8) + 1);
    session.sabaccStockPot = Math.max(0, (session.sabaccStockPot ?? 0) - 1);
    session.log.push('Shift Token: ты возвращаешь 1 stock из банка.');
    return this.sabaccResponse(session, await this.characters.requireMine(user));
  }

  private applySabaccStockTax(session: CardSession, roundOutcome: MinigameOutcome) {
    if (roundOutcome === 'draw') {
      return;
    }

    const playerScore = this.sabaccScore(this.requireSabaccHand(session.player));
    const npcScore = this.sabaccScore(this.requireSabaccHand(session.npc));
    const loserScore = roundOutcome === 'win' ? npcScore : playerScore;
    const tax = Math.max(1, Math.min(3, loserScore || 1));

    if (roundOutcome === 'win') {
      session.sabaccNpcStock = Math.max(0, (session.sabaccNpcStock ?? 8) - tax);
      session.log.push(`Дилер теряет ${tax} stock.`);
    } else {
      session.sabaccPlayerStock = Math.max(0, (session.sabaccPlayerStock ?? 8) - tax);
      session.log.push(`Ты теряешь ${tax} stock.`);
    }
    session.sabaccStockPot = (session.sabaccStockPot ?? 0) + tax;
  }

  private startNextSabaccRound(session: CardSession) {
    session.sabaccRound = (session.sabaccRound ?? 1) + 1;
    session.sabaccTurn = 1;
    session.sabaccPlayerStands = false;
    session.sabaccNpcStands = false;
    session.sabaccPendingDraw = undefined;
    session.sabaccRoundPending = false;
    session.player = this.sabaccHand();
    session.npc = this.sabaccHand();
    session.log.push(`Раунд ${session.sabaccRound} Sabacc начался. Ставка остаётся в матче.`);
  }

  private spendSabaccStock(session: CardSession, owner: 'player' | 'npc') {
    if (owner === 'player') {
      const stock = session.sabaccPlayerStock ?? 8;
      if (stock <= 0) {
        throw new BadRequestException('Нет stock для обмена карты');
      }
      session.sabaccPlayerStock = stock - 1;
    } else {
      const stock = session.sabaccNpcStock ?? 8;
      if (stock <= 0) {
        return;
      }
      session.sabaccNpcStock = stock - 1;
    }
    session.sabaccStockPot = (session.sabaccStockPot ?? 0) + 1;
  }

  private shouldFinishSabacc(session: CardSession): boolean {
    const turn = session.sabaccTurn ?? 1;
    const maxTurns = session.sabaccMaxTurns ?? 3;
    return turn > maxTurns || Boolean(session.sabaccPlayerStands && session.sabaccNpcStands);
  }

  private sabaccCardValue(card: SabaccCard): number {
    if (card.special === 'impostor') {
      return card.resolvedValue ?? 0;
    }
    return card.value;
  }

  private resolveSabaccImpostors(hand: SabaccHand, owner: string, session: CardSession) {
    for (const suit of ['sand', 'blood'] as const) {
      const card = hand[suit];
      if (card.special !== 'impostor' || card.resolvedValue) {
        continue;
      }

      const dice: [number, number] = [randomInt(1, 6), randomInt(1, 6)];
      const otherSuit = suit === 'sand' ? 'blood' : 'sand';
      const otherValue = this.sabaccCardValue(hand[otherSuit]);
      const best = dice[0] === otherValue || dice[1] === otherValue
        ? otherValue
        : this.chooseImpostorValue(dice, otherValue);
      card.dice = dice;
      card.resolvedValue = best;
      card.value = best;
      session.log.push(`Мошенник в ${owner}: кости ${dice[0]}/${dice[1]}, значение ${best}.`);
    }
  }

  private chooseImpostorValue(dice: [number, number], otherValue: number): number {
    const [first, second] = dice;
    return Math.abs(first - otherValue) <= Math.abs(second - otherValue) ? first : second;
  }

  private sabaccCardLabel(card: SabaccCard): string {
    if (card.special === 'sylop') {
      return `${this.sabaccSuitLabel(card.suit)} Силоп`;
    }
    if (card.special === 'impostor') {
      return card.resolvedValue
        ? `${this.sabaccSuitLabel(card.suit)} Мошенник(${card.resolvedValue})`
        : `${this.sabaccSuitLabel(card.suit)} Мошенник(?)`;
    }
    return `${this.sabaccSuitLabel(card.suit)} ${card.value}`;
  }

  private sabaccSuitLabel(suit: SabaccSuit): string {
    return suit === 'sand' ? 'Песок' : 'Кровь';
  }

  private outcomeLabel(outcome: MinigameOutcome): string {
    if (outcome === 'win') {
      return 'победа';
    }
    if (outcome === 'lose') {
      return 'поражение';
    }
    return 'ничья';
  }

  private requirePazaakCards(cards: number[] | SabaccHand): number[] {
    if (!Array.isArray(cards)) {
      throw new BadRequestException('Некорректное состояние стола Pazaak');
    }
    return cards;
  }

  private requireSabaccHand(hand: number[] | SabaccHand): SabaccHand {
    if (Array.isArray(hand)) {
      throw new BadRequestException('Некорректное состояние стола Sabacc');
    }
    return hand;
  }
}
