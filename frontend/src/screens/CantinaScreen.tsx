import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { CantinaGame, LobbyIntent, MinigameResult, PazaakAction, PazaakLobbyTable, PazaakOpponentMode, SabaccAction, SabaccCard, SabaccHand, SabaccLobbyTable, SabaccOpponentMode, SabaccShiftToken } from '../types';
import { Button, Panel } from '../components/ui';
import { useI18n } from '../i18n';
import { audio } from '../audio';

type CantinaStage = 'lobby' | 'prep' | 'deck' | 'stake' | 'pvpLobby' | 'matchmaking' | 'table';

type PazaakDeckCardData = {
  value: number;
  type: 'positive' | 'negative' | 'special';
  display: string;
  count: number;
  description?: string;
};

const PAZAAK_DECK_STORAGE_KEY = 'swrpg:pazaakDeck';

function loadSavedPazaakDeck(): PazaakDeckCardData[] {
  try {
    const raw = window.localStorage.getItem(PAZAAK_DECK_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((card): card is PazaakDeckCardData =>
      card
      && typeof card.value === 'number'
      && ['positive', 'negative', 'special'].includes(card.type)
      && typeof card.display === 'string'
      && typeof card.count === 'number',
    ).slice(0, 10);
  } catch {
    return [];
  }
}

function isSabaccHand(cards: MinigameResult['player']): cards is SabaccHand {
  return Boolean(cards && !Array.isArray(cards));
}

function cardLabel(card: SabaccCard, t: (key: string) => string) {
  if (card.special === 'sylop') {
    return t('cantina.sylop');
  }
  if (card.special === 'impostor') {
    return card.resolvedValue ? `?${card.resolvedValue}` : '?';
  }
  return String(card.value);
}

function pazaakVariant(value: number | string): 'main' | 'plus' | 'minus' | 'flip' | 'gold' {
  if (typeof value === 'number' && value > 0) {
    return 'plus';
  }
  if (typeof value === 'number' && value < 0) {
    return 'minus';
  }
  return 'main';
}

function PazaakCard({
  value,
  variant = 'main',
  moving = false,
}: {
  value: number | string;
  variant?: 'main' | 'plus' | 'minus' | 'flip' | 'gold';
  moving?: boolean;
}) {
  const text = typeof value === 'number' ? String(value) : value;
  const top = variant === 'plus' ? '+' : variant === 'minus' ? '-' : variant === 'flip' ? '±' : variant === 'gold' ? '★' : '';
  return (
    <div className={`pazaak-card pazaak-card-${variant} ${moving ? 'pazaak-card-placed' : ''}`}>
      <div className="pazaak-card-top">{top}</div>
      <div className="pazaak-card-value">{text}</div>
      <div className="pazaak-card-bottom">{variant === 'main' ? '' : 'SD'}</div>
    </div>
  );
}

function PazaakTableCard({ value, moving = false, side = false }: { value: number; moving?: boolean; side?: boolean }) {
  const display = value > 100
    ? value === 400
      ? 'D'
      : value === 204
      ? '2&4'
      : value === 306
        ? '3&6'
        : `±${value - 100}`
    : side && value > 0
      ? `+${value}`
      : String(value);
  const variant = value >= 101 && value <= 106 ? 'flip' : value > 100 ? 'gold' : value < 0 ? 'minus' : 'plus';
  return <PazaakCard value={display} variant={variant} moving={moving} />;
}

function PazaakDeckCard({ card }: { card: PazaakDeckCardData }) {
  const variant = card.type === 'positive' ? 'plus' : card.type === 'negative' ? 'minus' : card.display.startsWith('±') ? 'flip' : 'gold';
  return <PazaakCard value={card.display} variant={variant} />;
}

function pazaakDeckCardCode(card: PazaakDeckCardData): number {
  if (card.type !== 'special') {
    return card.value;
  }
  if (card.display.startsWith('±')) {
    return 100 + Number.parseInt(card.display.slice(1), 10);
  }
  if (card.display === '2&4') {
    return 204;
  }
  if (card.display === '3&6') {
    return 306;
  }
  if (card.display === 'D') {
    return 400;
  }
  return 0;
}

function pazaakDeckForApi(cards: PazaakDeckCardData[]): number[] {
  return cards.map(pazaakDeckCardCode).filter((value) => value !== 0);
}

function PazaakWinDots({ wins }: { wins: number }) {
  return (
    <div className="pz-win-dots">
      {Array.from({ length: 3 }, (_, index) => <span className={index < wins ? 'won' : ''} key={index} />)}
    </div>
  );
}

function SabaccWinDots({ wins = 0 }: { wins?: number }) {
  return (
    <div className="sb-win-dots">
      {Array.from({ length: 3 }, (_, index) => <span className={index < wins ? 'won' : ''} key={index} />)}
    </div>
  );
}

function ShiftTokens({
  disabled = false,
  used = {},
  onUse,
}: {
  disabled?: boolean;
  used?: Partial<Record<SabaccShiftToken, boolean>>;
  onUse?: (token: SabaccShiftToken) => void;
}) {
  const tokens: Array<{ id: SabaccShiftToken; label: string }> = [
    { id: 'freeDraw', label: 'Свободный обмен' },
    { id: 'taxOpponent', label: 'Налог сопернику' },
    { id: 'refundChip', label: 'Возврат жетона' },
    { id: 'shieldTax', label: 'Щит от налога' },
    { id: 'peekTop', label: 'Скан колоды' },
    { id: 'rerollImpostor', label: 'Переброс Impostor' },
  ];
  return (
    <div className="sb-token-stack">
      {tokens.map((token, index) => (
        <button
          className={`sb-shift-token ${disabled || used[token.id] ? 'disabled' : ''}`}
          disabled={disabled || Boolean(used[token.id])}
          key={token.id}
          onClick={() => onUse?.(token.id)}
          type="button"
        >
          <span>{token.label}</span>
          {index + 1}
        </button>
      ))}
    </div>
  );
}

function SabaccPlayCard({
  card,
  hidden = false,
  fallbackSuit,
  selected = false,
  disabled = false,
  actionLabel,
  onClick,
}: {
  card: SabaccCard | null;
  hidden?: boolean;
  fallbackSuit: 'sand' | 'blood';
  selected?: boolean;
  disabled?: boolean;
  actionLabel?: string;
  onClick?: () => void;
}) {
  const className = (type: string) => `sb-card ${type}${onClick ? ' clickable' : ''}${selected ? ' selected' : ''}`;
  const content = (type: string, value: string | number) => (
    <>
      <span>{type === 'impostor' ? 'IMPOSTOR' : type.toUpperCase()}</span>
      <strong>{value}</strong>
      <em>{actionLabel ?? (type === 'impostor' ? '◇' : '◆')}</em>
    </>
  );

  if (hidden) {
    return (
      <div className="sb-card hidden">
        <span>SABACC</span>
        <strong>◆</strong>
        <em>LOCKED</em>
      </div>
    );
  }

  if (!card) {
    return <div className="sb-card empty" />;
  }

  const type = card.special === 'sylop' ? 'sylop' : card.special === 'impostor' ? 'impostor' : fallbackSuit;
  const value = card.special === 'sylop'
    ? 'SYLOP'
    : card.special === 'impostor'
      ? (card.resolvedValue ? `${card.dice?.[0] ?? '?'} / ${card.dice?.[1] ?? '?'} -> ${card.resolvedValue}` : '?')
      : card.value;
  if (onClick) {
    return (
      <button type="button" className={className(type)} onClick={onClick} disabled={disabled}>
        {content(type, value)}
      </button>
    );
  }

  return <div className={className(type)}>{content(type, value)}</div>;
}

function SabaccDrawPile({
  suit,
  discard,
  canDraw,
  canDrawClosed,
  busy,
  onDeck,
  onDiscard,
}: {
  suit: 'sand' | 'blood';
  discard: SabaccCard | null;
  canDraw: boolean;
  canDrawClosed: boolean;
  busy: boolean;
  onDeck: () => void;
  onDiscard: () => void;
}) {
  const title = suit === 'sand' ? 'Песок' : 'Кровь';
  return (
    <div className={`sb-draw-pile ${suit}`}>
      <span>{title}</span>
      <div className="sb-draw-cards">
        <button
          className={`sb-deck-card closed ${suit}`}
          disabled={busy || !canDrawClosed}
          onClick={onDeck}
          title="Закрытая колода: стоит 1 жетон"
          type="button"
        >
          <strong>?</strong>
          <em>1 жетон</em>
        </button>
        <SabaccPlayCard
          card={discard}
          fallbackSuit={suit}
          disabled={busy || !canDraw}
          actionLabel={canDraw ? 'Бесплатно' : undefined}
          onClick={onDiscard}
        />
      </div>
    </div>
  );
}

function SabaccRoundResultPanel({
  title,
  playerName,
  opponentName,
  playerHand,
  opponentHand,
  settlement,
  result,
}: {
  title: string;
  playerName: string;
  opponentName: string;
  playerHand: SabaccHand | null;
  opponentHand: SabaccHand | null;
  settlement: NonNullable<MinigameResult['sabaccRoundSettlement']>;
  result: 'win' | 'lose' | 'draw';
}) {
  const playerTax = settlement.playerTax ?? 0;
  const npcTax = settlement.npcTax ?? 0;
  const playerLost = playerTax > 0;
  const npcLost = npcTax > 0;
  return (
    <div className={`sabacc-round-result-panel ${result}`}>
      <div className="sabacc-result-title">
        <span>ROUND {settlement.round ?? 1} RESULT</span>
        <strong>{title}</strong>
      </div>
      <div className="sabacc-result-rows">
        <div className={`sabacc-result-row ${playerLost ? 'taxed' : 'winner'}`}>
          <b>1</b>
          <div className="sabacc-result-avatar player">R</div>
          <SabaccPlayCard card={playerHand?.sand ?? null} fallbackSuit="sand" />
          <SabaccPlayCard card={playerHand?.blood ?? null} fallbackSuit="blood" />
          <div className="sabacc-result-stock">
            <span>{playerName}</span>
            <strong>{settlement.playerStockAfter ?? 0}</strong>
            <em>{playerTax > 0 ? `-${playerTax} в банк · ${settlement.playerTaxReason ?? ''}` : 'сохранил жетоны'}</em>
            <i style={{ '--chip-count': Math.min(8, Math.max(1, playerTax || 1)) } as CSSProperties} />
          </div>
        </div>
        <div className={`sabacc-result-row ${npcLost ? 'taxed' : 'winner'}`}>
          <b>2</b>
          <div className="sabacc-result-avatar dealer">D</div>
          <SabaccPlayCard card={opponentHand?.sand ?? null} fallbackSuit="sand" />
          <SabaccPlayCard card={opponentHand?.blood ?? null} fallbackSuit="blood" />
          <div className="sabacc-result-stock">
            <span>{opponentName}</span>
            <strong>{settlement.npcStockAfter ?? 0}</strong>
            <em>{npcTax > 0 ? `-${npcTax} в банк · ${settlement.npcTaxReason ?? ''}` : 'сохранил жетоны'}</em>
            <i style={{ '--chip-count': Math.min(8, Math.max(1, npcTax || 1)) } as CSSProperties} />
          </div>
        </div>
      </div>
      <div className="sabacc-result-pot">
        <span>Банк</span>
        <strong>{settlement.potAfter ?? 0}</strong>
      </div>
    </div>
  );
}

export function CantinaScreen({
  result,
  onPazaak,
  onPazaakLobby,
  onSpectatePazaak,
  onLeavePazaakSpectate,
  onFinishPazaakMatch,
  onSurrenderMatch,
  onSabacc,
  onSabaccLobby,
  onSpectateSabacc,
  onLeaveSabaccSpectate,
  onFinishSabaccMatch,
  busyAction,
}: {
  result: MinigameResult | null;
  onPazaak: (action: PazaakAction, bet?: number, sideCardIndex?: number, opponentMode?: PazaakOpponentMode, sideDeck?: number[], sideCardSign?: 'plus' | 'minus', lobbyIntent?: LobbyIntent) => Promise<boolean>;
  onPazaakLobby: () => Promise<PazaakLobbyTable[]>;
  onSpectatePazaak: (hostCharacterId: number) => Promise<void>;
  onLeavePazaakSpectate: (hostCharacterId: number) => Promise<void>;
  onFinishPazaakMatch: () => Promise<void> | void;
  onSurrenderMatch: () => Promise<void> | void;
  onSabacc: (
    action: SabaccAction,
    bet?: number,
    shiftToken?: SabaccShiftToken,
    suit?: 'sand' | 'blood',
    opponentMode?: SabaccOpponentMode,
    lobbyIntent?: LobbyIntent,
  ) => Promise<boolean>;
  onSabaccLobby: () => Promise<SabaccLobbyTable[]>;
  onSpectateSabacc: (hostCharacterId: number) => Promise<void>;
  onLeaveSabaccSpectate: (hostCharacterId: number) => Promise<void>;
  onFinishSabaccMatch: () => Promise<void> | void;
  busyAction: string | null;
}) {
  const { t } = useI18n();
  const [game, setGame] = useState<CantinaGame>('pazaak');
  const [stage, setStage] = useState<CantinaStage>('lobby');
  const [bet, setBet] = useState(50);
  const [customBet, setCustomBet] = useState('50');
  const [turnTime, setTurnTime] = useState(45);
  const [matchSearchTime, setMatchSearchTime] = useState(60);
  const [deckCards, setDeckCards] = useState<PazaakDeckCardData[]>(loadSavedPazaakDeck);
  const [pazaakOpponentMode, setPazaakOpponentMode] = useState<PazaakOpponentMode>('npc');
  const [sabaccOpponentMode, setSabaccOpponentMode] = useState<SabaccOpponentMode>('npc');
  const [pazaakLobbyTables, setPazaakLobbyTables] = useState<PazaakLobbyTable[]>([]);
  const [sabaccLobbyTables, setSabaccLobbyTables] = useState<SabaccLobbyTable[]>([]);
  const [pazaakLobbyLoading, setPazaakLobbyLoading] = useState(false);
  const [sabaccLobbyLoading, setSabaccLobbyLoading] = useState(false);
  const [autoSkippedTurnKey, setAutoSkippedTurnKey] = useState<string | null>(null);
  const [flipSideCardIndex, setFlipSideCardIndex] = useState<number | null>(null);
  const activeResult = result?.game === game ? result : null;
  const isActive = activeResult?.status === 'active';
  const pazaakCards = Array.isArray(activeResult?.player) ? activeResult.player : [4, 7];
  const npcPazaakCards = Array.isArray(activeResult?.npc) ? activeResult.npc : [0, 0];
  const pazaakSideCards = activeResult?.pazaakSideHand ?? [];
  const pazaakOpponentSideCount = activeResult?.pazaakNpcSideHandCount ?? 0;
  const [animatedPazaakSlot, setAnimatedPazaakSlot] = useState<number | null>(null);
  const playerSabacc = isSabaccHand(activeResult?.player) ? activeResult.player : null;
  const npcSabacc = isSabaccHand(activeResult?.npc) ? activeResult.npc : null;
  const sabaccTurn = activeResult?.sabaccTurn ?? 1;
  const sabaccMaxTurns = activeResult?.sabaccMaxTurns ?? 3;
  const sabaccRound = activeResult?.sabaccRound ?? 1;
  const sabaccMaxRounds = activeResult?.sabaccMaxRounds ?? null;
  const sabaccRoundWins = activeResult?.sabaccRoundWins ?? { player: 0, npc: 0 };
  const sabaccShiftTokens = activeResult?.sabaccShiftTokens ?? { freeDraw: false, taxOpponent: false, refundChip: false, shieldTax: false, peekTop: false, rerollImpostor: false };
  const sabaccPlayerStock = activeResult?.sabaccPlayerStock ?? 8;
  const sabaccNpcStock = activeResult?.sabaccNpcStock ?? 8;
  const sabaccStockPot = activeResult?.sabaccStockPot ?? 0;
  const sabaccRoundSettlement = activeResult?.sabaccRoundSettlement;
  const sabaccPeek = activeResult?.sabaccPeek;
  const sabaccDiscards = activeResult?.sabaccDiscards;
  const sabaccPendingDraw = activeResult?.sabaccPendingDraw;
  const sabaccRoundPending = activeResult?.sabaccRoundPending ?? false;
  const targetLabel = game === 'pazaak' ? `${t('cantina.target')}: 20` : `${t('cantina.diff')}: 0`;
  const pazaakPlayerScore = activeResult?.playerScore ?? pazaakCards.reduce((sum, card) => sum + card, 0);
  const pazaakNpcScore = activeResult?.npcScore ?? npcPazaakCards.reduce((sum, card) => sum + card, 0);
  const pazaakRound = activeResult?.pazaakRound ?? 1;
  const pazaakRoundWins = activeResult?.pazaakRoundWins ?? { player: 0, npc: 0 };
  const pazaakPlayerHasDrawn = activeResult?.pazaakPlayerHasDrawn ?? false;
  const pazaakPlayerStands = activeResult?.pazaakPlayerStands ?? false;
  const pazaakNpcStands = activeResult?.pazaakNpcStands ?? false;
  const pazaakPlayerPlayedSideThisTurn = activeResult?.pazaakPlayerPlayedSideThisTurn ?? false;
  const pazaakRoundPending = activeResult?.pazaakRoundPending ?? false;
  const pazaakRoundReady = activeResult?.pazaakRoundReady ?? false;
  const pazaakIsSpectator = activeResult?.pazaakSpectator ?? false;
  const pazaakMatchFinished = game === 'pazaak' && activeResult?.status === 'finished';
  const pazaakRivalLabel = activeResult?.pazaakOpponentMode === 'player' || pazaakOpponentMode === 'player' ? 'Игрок' : t('pazaak.dealer');
  const pazaakCanAct = isActive && !pazaakIsSpectator && !pazaakRoundPending && !pazaakPlayerStands && !activeResult?.pazaakWaitingForOpponent && (activeResult?.pazaakIsMyTurn ?? true);
  const pazaakStatusMessage = pazaakIsSpectator
    ? 'Режим зрителя. Ты смотришь матч в прямом эфире.'
    : activeResult?.pazaakAwaitingBustSave
    ? t('pazaak.bustSave')
    : pazaakRoundPending
      ? pazaakRoundReady
        ? 'Ты готов к следующему раунду. Ждём подтверждение соперника.'
        : 'Раунд завершён. Оба игрока должны подтвердить следующий раунд.'
      : activeResult?.pazaakWaitingForOpponent
        ? 'Ожидание второго игрока с такой же ставкой.'
        : activeResult?.pazaakIsMyTurn === false
          ? 'Ход соперника. Дождись обновления после его действия.'
          : pazaakPlayerStands
            ? 'Пас принят. Карты на твой стол больше не кладутся.'
            : '';
  const sabaccIsSpectator = activeResult?.sabaccSpectator ?? false;
  const sabaccCanAct = isActive && !sabaccIsSpectator && !activeResult?.sabaccWaitingForOpponent && (activeResult?.sabaccIsMyTurn ?? true) && !activeResult?.sabaccPlayerStands && !sabaccRoundPending;
  const opponentHasPassed = Boolean(
    (game === 'pazaak' && pazaakNpcStands)
    || (game === 'sabacc' && activeResult?.sabaccNpcStands),
  );
  const sabaccReveal = activeResult?.status === 'finished' || sabaccRoundPending || sabaccIsSpectator;
  const playerSabaccScore = activeResult?.playerScore ?? 0;
  const npcSabaccScore = activeResult?.npcScore ?? 0;
  const playerSabaccTotal = activeResult?.playerTotal ?? 0;
  const npcSabaccTotal = activeResult?.npcTotal ?? 0;
  const sabaccPlayerLabel = sabaccIsSpectator ? activeResult?.sabaccPlayerName ?? 'Игрок 1' : t('pazaak.player');
  const sabaccOpponentLabel = activeResult?.sabaccOpponentMode === 'player' || sabaccOpponentMode === 'player'
    ? activeResult?.sabaccNpcName ?? 'Игрок 2'
    : t('pazaak.dealer');
  const lobbyTables = game === 'pazaak' ? pazaakLobbyTables : sabaccLobbyTables;
  const lobbyLoading = game === 'pazaak' ? pazaakLobbyLoading : sabaccLobbyLoading;
  const sabaccRoundResult = !sabaccRoundPending
    ? null
    : playerSabaccScore < npcSabaccScore
      ? 'win'
      : playerSabaccScore > npcSabaccScore
        ? 'lose'
        : playerSabaccTotal < npcSabaccTotal
          ? 'win'
          : playerSabaccTotal > npcSabaccTotal
            ? 'lose'
            : 'draw';
  const sabaccRoundResultTitle = sabaccIsSpectator
    ? sabaccRoundResult === 'win'
      ? `Раунд выиграл ${sabaccPlayerLabel}`
      : sabaccRoundResult === 'lose'
        ? `Раунд выиграл ${sabaccOpponentLabel}`
        : 'Раунд завершён ничьей'
    : sabaccRoundResult === 'win'
      ? 'Вы победили раунд'
      : sabaccRoundResult === 'lose'
        ? 'Вы проиграли раунд'
        : 'Раунд завершён ничьей';
  useEffect(() => {
    if (game !== 'pazaak' || !activeResult || !Array.isArray(activeResult.player)) {
      return;
    }

    const lastIndex = activeResult.player.length - 1;
    setAnimatedPazaakSlot(lastIndex);
    const timeout = window.setTimeout(() => setAnimatedPazaakSlot(null), 520);
    return () => window.clearTimeout(timeout);
  }, [activeResult?.log?.length, activeResult?.playerScore, game]);

  useEffect(() => {
    window.localStorage.setItem(PAZAAK_DECK_STORAGE_KEY, JSON.stringify(deckCards));
  }, [deckCards]);

  useEffect(() => {
    if (flipSideCardIndex !== null && !pazaakSideCards[flipSideCardIndex]) {
      setFlipSideCardIndex(null);
    }
  }, [flipSideCardIndex, pazaakSideCards]);

  useEffect(() => {
    if (stage !== 'table' || !isActive) {
      setTurnTime(45);
      setAutoSkippedTurnKey(null);
      return undefined;
    }

    setTurnTime(45);
    setAutoSkippedTurnKey(null);
    const interval = window.setInterval(() => {
      setTurnTime((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, isActive, activeResult?.log?.length, activeResult?.playerScore, activeResult?.npcScore]);

  useEffect(() => {
    if (game !== 'pazaak' || turnTime > 0 || !pazaakCanAct || Boolean(busyAction)) {
      return;
    }

    const turnKey = [
      activeResult?.pazaakRound ?? 1,
      activeResult?.playerScore ?? 0,
      activeResult?.npcScore ?? 0,
      activeResult?.log?.length ?? 0,
    ].join(':');
    if (autoSkippedTurnKey === turnKey) {
      return;
    }

    setAutoSkippedTurnKey(turnKey);
    void act('endTurn');
  }, [
    activeResult?.log?.length,
    activeResult?.npcScore,
    activeResult?.pazaakRound,
    activeResult?.playerScore,
    autoSkippedTurnKey,
    busyAction,
    game,
    pazaakCanAct,
    turnTime,
  ]);

  useEffect(() => {
    if (
      !['table', 'matchmaking'].includes(stage)
      || game !== 'pazaak'
      || activeResult?.pazaakOpponentMode !== 'player'
      || activeResult.status !== 'active'
      || activeResult.pazaakSpectator
      || (!activeResult.pazaakWaitingForOpponent && activeResult.pazaakIsMyTurn !== false)
    ) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      void onPazaak('status');
    }, 2000);
    return () => window.clearInterval(interval);
  }, [
    activeResult?.bet,
    activeResult?.pazaakIsMyTurn,
    activeResult?.pazaakOpponentMode,
    activeResult?.pazaakSpectator,
    activeResult?.pazaakWaitingForOpponent,
    activeResult?.status,
    game,
    onPazaak,
    stage,
  ]);

  useEffect(() => {
    if (stage !== 'matchmaking' || game !== 'pazaak' || pazaakOpponentMode !== 'player') {
      setMatchSearchTime(60);
      return undefined;
    }

    setMatchSearchTime(60);
    const interval = window.setInterval(() => {
      setMatchSearchTime((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [game, pazaakOpponentMode, stage]);

  useEffect(() => {
    if (
      ['matchmaking', 'pvpLobby'].includes(stage)
      && activeResult?.game === game
      && ((game === 'pazaak' && activeResult.pazaakOpponentMode === 'player' && !activeResult.pazaakWaitingForOpponent)
        || (game === 'sabacc' && activeResult.sabaccOpponentMode === 'player' && !activeResult.sabaccWaitingForOpponent))
      && activeResult.status === 'active'
    ) {
      void audio.play('cantina_match_found');
      setStage('table');
    }
  }, [activeResult?.game, activeResult?.pazaakOpponentMode, activeResult?.pazaakWaitingForOpponent, activeResult?.sabaccOpponentMode, activeResult?.sabaccWaitingForOpponent, activeResult?.status, game, stage]);

  useEffect(() => {
    if (stage === 'table' && game === 'sabacc' && activeResult?.sabaccSpectator && activeResult.status === 'finished') {
      setStage('pvpLobby');
      void audio.play('ui_success');
    }
  }, [activeResult?.sabaccSpectator, activeResult?.status, game, stage]);

  useEffect(() => {
    if (stage !== 'pvpLobby') {
      return undefined;
    }

    let cancelled = false;
    const load = async () => {
      if (game === 'pazaak') {
        setPazaakLobbyLoading(true);
      } else {
        setSabaccLobbyLoading(true);
      }
      const tables = game === 'pazaak' ? await onPazaakLobby() : await onSabaccLobby();
      if (!cancelled) {
        if (game === 'pazaak') {
          setPazaakLobbyTables(tables as PazaakLobbyTable[]);
          setPazaakLobbyLoading(false);
        } else {
          setSabaccLobbyTables(tables as SabaccLobbyTable[]);
          setSabaccLobbyLoading(false);
        }
      }
    };

    void load();
    const interval = window.setInterval(() => {
      void load();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [game, onPazaakLobby, onSabaccLobby, stage]);

  async function act(action: 'start' | 'draw' | 'endTurn' | 'stand' | 'drawSand' | 'drawBlood' | 'drawSandDiscard' | 'drawBloodDiscard' | 'playSide' | 'nextRound' | 'keepDraw' | 'takeDraw' | 'cheatSwap', sideCardIndex?: number, sideCardSign?: 'plus' | 'minus') {
    if (game === 'pazaak') {
      const pazaakAction: PazaakAction = action === 'drawSand' || action === 'drawBlood' || action === 'drawSandDiscard' || action === 'drawBloodDiscard' || action === 'keepDraw' || action === 'takeDraw' || action === 'cheatSwap'
        ? 'draw'
        : action;
      await onPazaak(
        pazaakAction,
        action === 'start' ? bet : undefined,
        sideCardIndex,
        action === 'start' ? pazaakOpponentMode : undefined,
        action === 'start' ? pazaakDeckForApi(deckCards) : undefined,
        sideCardSign,
      );
    } else {
      const sabaccAction = action === 'draw' || action === 'playSide' || action === 'endTurn' ? 'drawSand' : action;
      await onSabacc(sabaccAction, action === 'start' ? bet : undefined, undefined, undefined, action === 'start' ? sabaccOpponentMode : undefined);
    }
  }

  async function joinPazaakTable(tableBet: number) {
    setBet(tableBet);
    if (await onPazaak('start', tableBet, undefined, 'player', pazaakDeckForApi(deckCards), undefined, 'join')) {
      setStage('matchmaking');
    }
  }

  async function joinSabaccTable(tableBet: number) {
    setBet(tableBet);
    if (await onSabacc('start', tableBet, undefined, undefined, 'player', 'join')) {
      setStage('matchmaking');
    }
  }

  async function createPazaakTable() {
    if (await onPazaak('start', bet, undefined, 'player', pazaakDeckForApi(deckCards), undefined, 'create')) {
      setStage('pvpLobby');
    }
  }

  async function createSabaccTable() {
    if (await onSabacc('start', bet, undefined, undefined, 'player', 'create')) {
      setStage('pvpLobby');
    }
  }

  async function spectatePazaakTable(hostCharacterId: number) {
    await onSpectatePazaak(hostCharacterId);
    setStage('table');
  }

  async function spectateSabaccTable(hostCharacterId: number) {
    await onSpectateSabacc(hostCharacterId);
    setStage('table');
  }

  async function leaveSpectatorTable() {
    if (game === 'sabacc') {
      if (!activeResult?.sabaccHostCharacterId) {
        setStage('pvpLobby');
        return;
      }
      await onLeaveSabaccSpectate(activeResult.sabaccHostCharacterId);
      setStage('pvpLobby');
      return;
    }
    if (!activeResult?.pazaakHostCharacterId) {
      setStage('pvpLobby');
      return;
    }
    await onLeavePazaakSpectate(activeResult.pazaakHostCharacterId);
    setStage('pvpLobby');
  }

  async function finishPazaakTable() {
    await onFinishPazaakMatch();
    setStage('lobby');
  }

  async function finishSabaccTable() {
    await onFinishSabaccMatch();
    setStage('lobby');
  }

  async function playPazaakSideCard(card: number, index: number) {
    if (card >= 101 && card <= 106) {
      setFlipSideCardIndex((current) => current === index ? null : index);
      return;
    }
    setFlipSideCardIndex(null);
    await act('playSide', index);
  }

  async function playPazaakFlipSideCard(index: number, sign: 'plus' | 'minus') {
    setFlipSideCardIndex(null);
    await act('playSide', index, sign);
  }

  function pazaakFinishTitle() {
    if (!activeResult) {
      return '';
    }
    if (activeResult.pazaakForfeiterId) {
      return activeResult.pazaakSpectator
        ? `${activeResult.pazaakForfeiterName ?? 'Игрок'} сдался`
        : activeResult.outcome === 'win'
          ? 'Соперник сдался'
          : 'Ты сдался';
    }
    if (activeResult.outcome === 'draw') {
      return 'Матч завершён ничьей';
    }
    if (activeResult.pazaakSpectator) {
      return activeResult.pazaakWinnerName ? `Победил ${activeResult.pazaakWinnerName}` : 'Матч завершён';
    }
    return activeResult.outcome === 'win' ? 'Победа' : 'Поражение';
  }

  function pazaakFinishText() {
    if (!activeResult) {
      return '';
    }
    if (activeResult.pazaakSpectator) {
      return 'Просмотр завершён. Можно выйти к лобби.';
    }
    const credits = Math.abs(activeResult.creditDelta);
    if (activeResult.outcome === 'draw') {
      return 'Ставка возвращена.';
    }
    return activeResult.outcome === 'win'
      ? `Ты выиграл ${credits} кредитов.`
      : `Ты потерял ${credits} кредитов.`;
  }

  function sabaccFinishTitle() {
    if (!activeResult) {
      return '';
    }
    if (activeResult.sabaccForfeiterId) {
      return activeResult.sabaccSpectator
        ? `${activeResult.sabaccForfeiterName ?? 'Игрок'} сдался`
        : activeResult.outcome === 'win'
          ? 'Соперник сдался'
          : 'Ты сдался';
    }
    if (activeResult.outcome === 'draw') {
      return 'Sabacc завершён ничьей';
    }
    if (activeResult.sabaccSpectator) {
      return activeResult.sabaccWinnerName ? `Победил ${activeResult.sabaccWinnerName}` : 'Sabacc завершён';
    }
    return activeResult.outcome === 'win' ? 'Победа' : 'Поражение';
  }

  function sabaccFinishText() {
    if (!activeResult) {
      return '';
    }
    if (activeResult.sabaccSpectator) {
      return 'Просмотр завершён. Можно выйти к лобби.';
    }
    const credits = Math.abs(activeResult.creditDelta);
    if (activeResult.outcome === 'draw') {
      return 'Ставка возвращена.';
    }
    return activeResult.outcome === 'win'
      ? `Ты выиграл ${credits} кредитов.`
      : `Ты потерял ${credits} кредитов.`;
  }

  async function useShiftToken(token: SabaccShiftToken) {
    const suit = token === 'freeDraw'
      ? ((playerSabacc?.sand?.value ?? 0) >= (playerSabacc?.blood?.value ?? 0) ? 'sand' : 'blood')
      : undefined;
    await onSabacc('useShiftToken', undefined, token, suit);
  }

  function chooseGame(next: CantinaGame) {
    setGame(next);
    setStage('prep');
    void audio.play(next === 'pazaak' ? 'cantina_lobby_select' : 'cantina_enter');
  }

  function chooseStake(nextBet: number) {
    setBet(nextBet);
    setCustomBet(String(nextBet));
    void audio.play('cantina_bet_change');
  }

  function startStake(nextBet: number) {
    setBet(nextBet);
    setCustomBet(String(nextBet));
    void audio.play('cantina_bet_change');

    if ((game === 'pazaak' && pazaakOpponentMode === 'player') || (game === 'sabacc' && sabaccOpponentMode === 'player')) {
      setStage('pvpLobby');
      return;
    }

    setStage('matchmaking');
    window.setTimeout(async () => {
      void audio.play('cantina_match_found');
      let started = false;
      if (game === 'pazaak') {
        started = await onPazaak('start', nextBet, undefined, pazaakOpponentMode, pazaakDeckForApi(deckCards));
      } else {
        started = await onSabacc('start', nextBet);
      }
      if (started) {
        setStage('table');
      } else {
        setStage('stake');
      }
    }, 950);
  }

  function chooseCustomStake() {
    const parsed = Number.parseInt(customBet, 10);
    setBet(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
    void audio.play('cantina_bet_change');
  }

  function playCustomStake() {
    const parsed = Number.parseInt(customBet, 10);
    startStake(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
  }

  function backToLobby() {
    setStage('lobby');
    void audio.play('ui_back');
  }

  const prepCards = game === 'pazaak'
    ? [4, -2, 5, -1, 3, -4, 6, -6, 2, -3]
    : [1, 2, 3, 4, 5, 6];
  const pazaakPrepDeckSlots = Array.from({ length: 10 }, (_, index) => deckCards[index]);
  const pazaakDeckPool: PazaakDeckCardData[] = [
    { value: 1, type: 'positive', display: '+1', count: 4, description: 'Добавляет 1 к сумме твоего стола.' },
    { value: 2, type: 'positive', display: '+2', count: 4, description: 'Добавляет 2 к сумме твоего стола.' },
    { value: 3, type: 'positive', display: '+3', count: 4, description: 'Добавляет 3 к сумме твоего стола.' },
    { value: 4, type: 'positive', display: '+4', count: 4, description: 'Добавляет 4 к сумме твоего стола.' },
    { value: 5, type: 'positive', display: '+5', count: 4, description: 'Добавляет 5 к сумме твоего стола.' },
    { value: 6, type: 'positive', display: '+6', count: 4, description: 'Добавляет 6 к сумме твоего стола.' },
    { value: -1, type: 'negative', display: '-1', count: 4, description: 'Вычитает 1 из суммы твоего стола.' },
    { value: -2, type: 'negative', display: '-2', count: 4, description: 'Вычитает 2 из суммы твоего стола.' },
    { value: -3, type: 'negative', display: '-3', count: 4, description: 'Вычитает 3 из суммы твоего стола.' },
    { value: -4, type: 'negative', display: '-4', count: 4, description: 'Вычитает 4 из суммы твоего стола.' },
    { value: -5, type: 'negative', display: '-5', count: 4, description: 'Вычитает 5 из суммы твоего стола.' },
    { value: -6, type: 'negative', display: '-6', count: 4, description: 'Вычитает 6 из суммы твоего стола.' },
    { value: 0, type: 'special', display: '±1', count: 2, description: 'Плюс-минус карта: перед выкладкой выбери +1 или -1.' },
    { value: 0, type: 'special', display: '±2', count: 2, description: 'Плюс-минус карта: перед выкладкой выбери +2 или -2.' },
    { value: 0, type: 'special', display: '±3', count: 2, description: 'Плюс-минус карта: перед выкладкой выбери +3 или -3.' },
    { value: 0, type: 'special', display: '±4', count: 2, description: 'Плюс-минус карта: перед выкладкой выбери +4 или -4.' },
    { value: 0, type: 'special', display: '±5', count: 2, description: 'Плюс-минус карта: перед выкладкой выбери +5 или -5.' },
    { value: 0, type: 'special', display: '±6', count: 2, description: 'Плюс-минус карта: перед выкладкой выбери +6 или -6.' },
    { value: 0, type: 'special', display: '2&4', count: 1, description: 'Перевёртыш: меняет знак всех карт с номиналом 2 и 4 на твоём столе.' },
    { value: 0, type: 'special', display: '3&6', count: 1, description: 'Перевёртыш: меняет знак всех карт с номиналом 3 и 6 на твоём столе.' },
    { value: 0, type: 'special', display: 'D', count: 1, description: 'Дабл-карта: удваивает вклад последней числовой карты на твоём столе.' },
  ];

  function deckCardCount(card: PazaakDeckCardData) {
    return deckCards.filter((selected) => selected.display === card.display && selected.type === card.type).length;
  }

  function deckCardDescription(card: PazaakDeckCardData) {
    if (card.description) {
      return card.description;
    }
    return card.type === 'positive'
      ? `Добавляет ${card.value} к сумме твоего стола.`
      : card.type === 'negative'
        ? `Вычитает ${Math.abs(card.value)} из суммы твоего стола.`
        : 'Улучшенная золотая карта с особым эффектом.';
  }

  function addDeckCard(card: PazaakDeckCardData) {
    if (deckCards.length >= 10 || deckCardCount(card) >= card.count) {
      return;
    }
    setDeckCards((current) => current.length >= 10 ? current : [...current, card]);
    void audio.play('pazaak_deck_add');
  }

  function removeDeckCard(index: number) {
    setDeckCards((current) => current.filter((_, currentIndex) => currentIndex !== index));
    void audio.play('pazaak_deck_remove');
  }

  function clearDeck() {
    setDeckCards([]);
    void audio.play('ui_locked');
  }

  if (stage !== 'table') {
    return (
      <div>
        <div className="cantina-header">
          <div className="cantina-neon">{t('screen.cantina')}</div>
          <div className="muted">{t('cantina.subtitle')}</div>
        </div>

        {stage === 'lobby' && (
          <div className="cantina-flow">
            <button className="cantina-game-choice" onClick={() => chooseGame('pazaak')} type="button">
              <strong>Pazaak</strong>
              <span>{t('cantina.pazaakLobby')}</span>
            </button>
            <button className="cantina-game-choice" onClick={() => chooseGame('sabacc')} type="button">
              <strong>Sabacc</strong>
              <span>{t('cantina.sabaccLobby')}</span>
            </button>
          </div>
        )}

        {stage === 'prep' && (
          <Panel glow>
            <div className="cantina-flow-head">
              <button className="btn-back-mini" onClick={backToLobby} type="button">{t('common.back')}</button>
              <div>
                <div className="section-title" style={{ margin: 0 }}>{game === 'pazaak' ? 'Pazaak' : 'Sabacc'}</div>
                <div className="muted">{game === 'pazaak' ? t('cantina.prepareDeck') : t('cantina.prepareHand')}</div>
              </div>
            </div>
            <div className="cantina-prep-grid">
              {game === 'pazaak'
                ? pazaakPrepDeckSlots.map((card, index) => (
                  card
                    ? <PazaakDeckCard card={card} key={`${card.type}-${card.display}-${index}`} />
                    : <div className="pz-prep-empty-card" key={`empty-${index}`}>—</div>
                ))
                : prepCards.map((card, index) => (
                  <div className={`game-card ${index % 2 === 0 ? 'sand-card' : 'blood-card'}`} key={card}>{card}</div>
                ))}
            </div>
            {game === 'pazaak' && (
              <Button block variant="ghost" onClick={() => {
                setStage('deck');
                void audio.play('ui_open_modal');
              }}>{t('pazaak.deck')}</Button>
            )}
            <Button block onClick={() => {
              setStage('stake');
              void audio.play('ui_success');
            }}>{t('cantina.toStake')}</Button>
          </Panel>
        )}

        {stage === 'deck' && (
          <div className="pz-deck-builder">
            <div className="pz-deck-top">
              <button className="btn-back-mini" onClick={() => setStage('prep')} type="button">{t('common.back')}</button>
              <strong>{t('cantina.deckBuilder')}</strong>
              <span>{t('cantina.selected')}: <b>{deckCards.length}</b>/10</span>
            </div>

            <div className="pz-deck-body">
              <section>
                <div className="section-title">{t('cantina.availableCards')}</div>
                <div className="pz-available-grid">
                  {pazaakDeckPool.map((card) => {
                    const remaining = card.count - deckCardCount(card);
                    return (
                    <button
                      className="pz-deck-card-pick"
                      disabled={deckCards.length >= 10 || remaining <= 0}
                      key={`${card.type}-${card.display}`}
                      onClick={() => addDeckCard(card)}
                      title={deckCardDescription(card)}
                      type="button"
                    >
                      <PazaakDeckCard card={card} />
                      <span>{remaining}</span>
                      <em className="pz-card-tooltip">{deckCardDescription(card)}</em>
                    </button>
                    );
                  })}
                </div>
              </section>

              <div className="pz-deck-arrow">⇄</div>

              <section>
                <div className="section-title">{t('cantina.yourDeck')}</div>
                <div className="pz-deck-slots-grid">
                  {Array.from({ length: 10 }, (_, index) => {
                    const card = deckCards[index];
                    return (
                      <button
                        className={`pz-deck-slot ${card !== undefined ? 'has-card' : ''}`}
                        key={index}
                        onClick={() => removeDeckCard(index)}
                        title={card ? deckCardDescription(card) : undefined}
                        type="button"
                      >
                        {card !== undefined ? <PazaakDeckCard card={card} /> : <span className="pz-empty-slot">—</span>}
                        {card !== undefined ? <em className="pz-card-tooltip">{deckCardDescription(card)}</em> : null}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="pz-deck-bottom">
              <Button onClick={() => {
                setStage('stake');
                window.localStorage.setItem(PAZAAK_DECK_STORAGE_KEY, JSON.stringify(deckCards));
                void audio.play('pazaak_deck_save');
              }} disabled={deckCards.length !== 10}>{t('cantina.saveDeck')}</Button>
              <Button variant="ghost" onClick={clearDeck}>{t('cantina.clearDeck')}</Button>
            </div>
          </div>
        )}

        {stage === 'stake' && (
          <Panel glow>
            <div className="cantina-flow-head">
              <button className="btn-back-mini" onClick={() => setStage('prep')} type="button">{t('common.back')}</button>
              <div>
                <div className="section-title" style={{ margin: 0 }}>{t('cantina.chooseStake')}</div>
                <div className="muted">{t('cantina.chooseStakeHint')}</div>
              </div>
            </div>
            <div className="stake-grid">
              {[0, 10, 25, 50, 100, 250].map((value) => (
                <button className={value === bet ? 'active' : ''} key={value} onClick={() => chooseStake(value)} type="button">
                  {value === 0 ? t('cantina.noStake') : value}
                </button>
              ))}
            </div>
            {game === 'pazaak' ? (
              <div className="opponent-mode-row">
                <button className={pazaakOpponentMode === 'npc' ? 'active' : ''} onClick={() => setPazaakOpponentMode('npc')} type="button">
                  Бой с ИИ
                </button>
                <button className={pazaakOpponentMode === 'player' ? 'active' : ''} onClick={() => {
                  setPazaakOpponentMode('player');
                  setStage('pvpLobby');
                  void audio.play('ui_open_modal');
                }} type="button">
                  Бой с игроком
                </button>
              </div>
            ) : (
              <div className="opponent-mode-row">
                <button className={sabaccOpponentMode === 'npc' ? 'active' : ''} onClick={() => setSabaccOpponentMode('npc')} type="button">
                  Бой с ИИ
                </button>
                <button className={sabaccOpponentMode === 'player' ? 'active' : ''} onClick={() => {
                  setSabaccOpponentMode('player');
                  setStage('pvpLobby');
                  void audio.play('ui_open_modal');
                }} type="button">
                  Бой с игроком
                </button>
              </div>
            )}
            <div className="custom-stake-row">
              <input
                min={0}
                onChange={(event) => setCustomBet(event.target.value)}
                placeholder={t('cantina.customStake')}
                type="number"
                value={customBet}
              />
              <Button onClick={playCustomStake}>{t('cantina.playCustomStake')}</Button>
            </div>
          </Panel>
        )}

        {stage === 'pvpLobby' && (
          <Panel glow>
            <div className="cantina-flow-head">
              <button className="btn-back-mini" onClick={() => setStage('stake')} type="button">{t('common.back')}</button>
              <div>
                <div className="section-title" style={{ margin: 0 }}>{game === 'pazaak' ? 'Pazaak' : 'Sabacc'} PvP лобби</div>
                <div className="muted">Открытые столы и активные матчи, которые можно смотреть.</div>
              </div>
            </div>

            <div className="pvp-lobby-toolbar">
              <div>
                <span>Ставка для нового стола</span>
                <strong>{bet} {t('common.credits')}</strong>
              </div>
              <Button onClick={game === 'pazaak' ? createPazaakTable : createSabaccTable} disabled={Boolean(busyAction)}>
                Создать стол
              </Button>
            </div>

            <div className="pvp-lobby-list">
              {lobbyLoading && lobbyTables.length === 0 ? (
                <div className="pvp-lobby-empty"><span className="spinner" /> Сканируем кантину...</div>
              ) : lobbyTables.length > 0 ? (
                lobbyTables.map((table) => (
                  <div className="pvp-lobby-table" key={table.id}>
                    <div>
                      <strong>{table.state === 'active' && table.opponentName ? `${table.hostName} vs ${table.opponentName}` : table.hostName}</strong>
                      <span>
                        {table.state === 'active' ? 'Идёт матч' : 'Ожидает игрока'} · {table.players}/{table.maxPlayers} игрока · ставка {table.bet} · зрителей {table.spectators}
                      </span>
                    </div>
                    {table.state === 'active' ? (
                      <Button
                        onClick={() => game === 'pazaak' ? spectatePazaakTable(table.hostCharacterId) : spectateSabaccTable(table.hostCharacterId)}
                        disabled={Boolean(busyAction) || table.isMine || table.isSpectating || !table.canWatch}
                        variant={table.isMine || table.isSpectating ? 'ghost' : 'primary'}
                      >
                        {table.isMine ? 'Ты играешь' : table.isSpectating ? 'Смотришь' : 'Смотреть'}
                      </Button>
                    ) : (
                      <Button
                        onClick={() => game === 'pazaak' ? joinPazaakTable(table.bet) : joinSabaccTable(table.bet)}
                        disabled={Boolean(busyAction) || table.isMine}
                        variant={table.isMine ? 'ghost' : 'primary'}
                      >
                        {table.isMine ? 'Твой стол' : 'Войти'}
                      </Button>
                    )}
                  </div>
                ))
              ) : (
                <div className="pvp-lobby-empty">Открытых столов и матчей пока нет. Создай свой, и коллега увидит его в списке.</div>
              )}
            </div>

            <div className="custom-stake-row">
              <input
                min={0}
                onChange={(event) => setCustomBet(event.target.value)}
                placeholder={t('cantina.customStake')}
                type="number"
                value={customBet}
              />
              <Button onClick={chooseCustomStake}>Выбрать ставку</Button>
            </div>
          </Panel>
        )}

        {stage === 'matchmaking' && (
          <Panel glow>
            <div className="matchmaking-panel">
              <span className="spinner" />
              <strong>{game === 'pazaak' && pazaakOpponentMode === 'player' ? 'Поиск игрока' : t('cantina.matchmaking')}</strong>
              <span>{game === 'pazaak' ? `Pazaak · ${pazaakOpponentMode === 'player' ? 'игрок' : 'ИИ'}` : 'Sabacc'} · {bet} {t('common.credits')}</span>
              {game === 'pazaak' && pazaakOpponentMode === 'player' ? (
                <>
                  <em className="matchmaking-timer">{matchSearchTime}s</em>
                  <small>Ожидание второго игрока с такой же ставкой. Стол откроется автоматически.</small>
                </>
              ) : null}
            </div>
          </Panel>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="cantina-header">
        <div className="cantina-neon">{t('screen.cantina')}</div>
        <div className="muted">{t('cantina.subtitle')}</div>
      </div>

      <div className="locked-game-strip">
        <strong>{game === 'pazaak' ? 'Pazaak' : 'Sabacc'}</strong>
        <span>{t('cantina.gameLocked')}</span>
        <em>{turnTime}s</em>
      </div>

      {game === 'pazaak' ? (
        <div className={`pz-game ${pazaakMatchFinished ? 'pz-game-finished' : ''}`}>
          <div className="pz-top">
            <div className="pz-player">
              <PazaakWinDots wins={pazaakRoundWins.player} />
              <div className="pz-avatar player">R</div>
              <div className="pz-player-name">{t('pazaak.player')}</div>
            </div>

            <div className="pz-score">
              <div className={pazaakPlayerScore > 20 ? 'bust' : activeResult?.pazaakAwaitingBustSave ? 'warn' : ''}>
                <strong>{pazaakPlayerScore}</strong>
                <span>{t('pazaak.player')}</span>
              </div>
              <b>:</b>
              <div className={pazaakNpcScore > 20 ? 'bust' : ''}>
                <strong>{activeResult ? pazaakNpcScore : 0}</strong>
                <span>{pazaakRivalLabel}</span>
              </div>
            </div>

            <div className="pz-player right">
              <PazaakWinDots wins={pazaakRoundWins.npc} />
              <div className="pz-avatar dealer">D</div>
              <div className="pz-rival-hand">
                <div className="pz-player-name">
                  {pazaakRivalLabel}
                  {opponentHasPassed ? <span className="opponent-pass-badge">ПАС</span> : null}
                </div>
                <div className="pz-hidden-hand" aria-label={`Карт в руке соперника: ${pazaakOpponentSideCount}`}>
                  {Array.from({ length: pazaakOpponentSideCount }, (_, index) => (
                    <span className="pz-hidden-card" key={index} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pz-round-line">
            <span>{t('pazaak.round')} {pazaakRound}</span>
            <strong>{pazaakRoundWins.player}: {pazaakRoundWins.npc}</strong>
            <span>{t('pazaak.matchToThree')}</span>
          </div>
          <div className="pz-status-area">
            {pazaakStatusMessage ? <div className="pz-status-message">{pazaakStatusMessage}</div> : null}
          </div>

          {pazaakMatchFinished ? (
            <div className="pz-finish-panel">
              <strong>{pazaakFinishTitle()}</strong>
              <span>{pazaakFinishText()}</span>
              <Button onClick={() => void finishPazaakTable()} disabled={Boolean(busyAction)}>
                Завершить матч
              </Button>
            </div>
          ) : null}

          <div className="pz-board">
            <div className="pz-board-side">
              <div className="pz-grid">
                {Array.from({ length: 9 }, (_, index) => {
                  const card = pazaakCards[index];
                  return (
                    <div className={`pz-slot ${card ? 'active-turn' : ''}`} key={index}>
                      {card ? <PazaakTableCard value={card} moving={animatedPazaakSlot === index} /> : null}
                    </div>
                  );
                })}
              </div>
              <div className="pz-board-label">{t('pazaak.board')}</div>
            </div>

            <div className="pz-divider" />

            <div className="pz-board-side">
              <div className="pz-grid">
                {Array.from({ length: 9 }, (_, index) => {
                  const card = npcPazaakCards[index];
                  return (
                    <div className={`pz-slot ${card ? 'active-turn' : ''}`} key={index}>
                      {card ? <PazaakTableCard value={card} /> : null}
                    </div>
                  );
                })}
              </div>
              <div className="pz-board-label">{pazaakRivalLabel}</div>
            </div>
          </div>

          <div className="pz-bottom">
            <div className="pz-hand-area">
              <div className="pz-hand-label">{t('pazaak.sideDeck')} · {pazaakSideCards.length}/4</div>
              <div className="pz-hand-cards">
                {pazaakSideCards.map((card, index) => {
                  const isFlipCard = card >= 101 && card <= 106;
                  const isChooserOpen = flipSideCardIndex === index;
                  const isDisabled = Boolean(busyAction) || !pazaakCanAct || pazaakPlayerPlayedSideThisTurn;
                  return (
                    <div className="pz-side-card-wrap" key={`${card}-${index}`}>
                      <button
                        className={`pz-side-card-button ${isChooserOpen ? 'selected' : ''}`}
                        disabled={isDisabled}
                        onClick={() => void playPazaakSideCard(card, index)}
                        type="button"
                      >
                        <PazaakTableCard value={card} side />
                      </button>
                      {isFlipCard && isChooserOpen ? (
                        <div className="pz-side-signs" aria-label="Выбери знак плюс-минус карты">
                          <button
                            className="pz-sign-choice plus"
                            disabled={isDisabled}
                            onClick={() => void playPazaakFlipSideCard(index, 'plus')}
                            type="button"
                          >
                            +{card - 100}
                          </button>
                          <button
                            className="pz-sign-choice minus"
                            disabled={isDisabled}
                            onClick={() => void playPazaakFlipSideCard(index, 'minus')}
                            type="button"
                          >
                            -{card - 100}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {isActive && pazaakSideCards.length === 0 ? <span className="muted">{t('pazaak.noSideCards')}</span> : null}
              </div>
            </div>

            <div className="pz-actions">
              {pazaakIsSpectator && isActive ? (
                <Button variant="ghost" onClick={() => void leaveSpectatorTable()} disabled={Boolean(busyAction)}>
                  Выйти из просмотра
                </Button>
              ) : pazaakRoundPending ? (
                <>
                  <Button onClick={() => act('nextRound')} disabled={Boolean(busyAction) || pazaakIsSpectator || pazaakRoundReady}>
                    {pazaakRoundReady ? 'Ожидание соперника' : t('pazaak.nextRound')}
                  </Button>
                  {isActive && !pazaakIsSpectator ? (
                    <Button className="surrender-btn" variant="ghost" onClick={() => void onSurrenderMatch()} disabled={Boolean(busyAction)}>
                      Сдаться
                    </Button>
                  ) : null}
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => act('endTurn')} disabled={Boolean(busyAction) || !pazaakCanAct}>
                    {t('pazaak.endTurn')}
                  </Button>
                  <Button variant="ghost" onClick={() => act('stand')} disabled={Boolean(busyAction) || !pazaakCanAct}>
                    {t('pazaak.pass')}
                  </Button>
                  {isActive && !pazaakIsSpectator ? (
                    <Button className="surrender-btn" variant="ghost" onClick={() => void onSurrenderMatch()} disabled={Boolean(busyAction)}>
                      Сдаться
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {activeResult?.log ? (
            <div className="pz-log">
              {activeResult.log.slice(-3).map((line, index) => <span key={`${line}-${index}`}>{line}</span>)}
            </div>
          ) : null}
        </div>
      ) : (
        <div className={`sb-game ${activeResult?.status === 'finished' ? 'sb-game-finished' : ''}`}>
          {activeResult?.status === 'finished' ? (
            <div className="sabacc-finish-panel">
              <strong>{sabaccFinishTitle()}</strong>
              <span>{sabaccFinishText()}</span>
              <Button onClick={() => void finishSabaccTable()} disabled={Boolean(busyAction)}>
                Завершить матч
              </Button>
            </div>
          ) : null}
          <div className="sb-top">
            <div className="sb-player">
              <div className="sb-avatar player">R</div>
              <div>
                <div className="sb-name">{sabaccPlayerLabel}</div>
                <div className="sb-meta">
                  <SabaccWinDots wins={sabaccRoundWins.player} />
                  <span className="sb-chip" /> <b>{sabaccPlayerStock}</b>
                  <i>{bet} {t('common.credits')}</i>
                </div>
              </div>
            </div>

            <div className="sb-round-info">
              <strong>{sabaccMaxRounds ? `ROUND ${sabaccRound} / ${sabaccMaxRounds}` : `ROUND ${sabaccRound}`}</strong>
              <span>{t('sabacc.exchange')} {sabaccTurn} / {sabaccMaxTurns}</span>
              <em>{sabaccRoundPending ? 'ROUND END' : activeResult?.sabaccPlayerStands ? t('sabacc.youStood') : sabaccPendingDraw ? 'CHOOSE CARD' : 'DRAW PHASE'}</em>
              <small>STOCK POT {sabaccStockPot}</small>
              <b>{turnTime < 10 ? `00:0${turnTime}` : `00:${turnTime}`}</b>
            </div>
            {sabaccPeek ? (
              <div className="sb-peek-strip">
                <span>Скан</span>
                <b>Sand {sabaccPeek.sand.special === 'sylop' ? 'Sylop' : sabaccPeek.sand.resolvedValue ?? sabaccPeek.sand.value}</b>
                <b>Blood {sabaccPeek.blood.special === 'sylop' ? 'Sylop' : sabaccPeek.blood.resolvedValue ?? sabaccPeek.blood.value}</b>
              </div>
            ) : null}

            <div className="sb-player right">
              <div className="sb-avatar dealer">D</div>
              <div>
                <div className="sb-name">
                  {sabaccOpponentLabel}
                  {opponentHasPassed ? <span className="opponent-pass-badge">ПАС</span> : null}
                </div>
                <div className="sb-meta">
                  <SabaccWinDots wins={sabaccRoundWins.npc} />
                  <span className="sb-chip" /> <b>{sabaccNpcStock}</b>
                  <i>{bet} {t('common.credits')}</i>
                </div>
              </div>
            </div>
          </div>

          <div className="sb-table">
            <div className="sb-table-surface" />
            {sabaccRoundPending && sabaccRoundResult ? (
              sabaccRoundSettlement ? (
                <SabaccRoundResultPanel
                  title={sabaccRoundResultTitle}
                  playerName={sabaccPlayerLabel}
                  opponentName={sabaccOpponentLabel}
                  playerHand={playerSabacc}
                  opponentHand={npcSabacc}
                  settlement={sabaccRoundSettlement}
                  result={sabaccRoundResult}
                />
              ) : (
                <div className={`sabacc-round-banner ${sabaccRoundResult}`}>
                  <span>Раунд {sabaccRound}</span>
                  <strong>{sabaccRoundResultTitle}</strong>
                  <em>{playerSabaccScore} : {npcSabaccScore}</em>
                </div>
              )
            ) : null}

            <div className="sb-hand dealer">
              <SabaccPlayCard card={npcSabacc?.blood ?? null} fallbackSuit="blood" hidden={!sabaccReveal} />
              <SabaccPlayCard card={npcSabacc?.sand ?? null} fallbackSuit="sand" hidden={!sabaccReveal} />
            </div>

            <div className="sb-center">
              <div className="sb-diff">
                <strong>{playerSabaccScore}</strong>
                <span>{t('cantina.diff')}</span>
              </div>
              <div className="sb-target">
                <strong>0</strong>
                <span>TARGET</span>
              </div>
              <div className={`sb-diff ${sabaccReveal ? '' : 'hidden-state'}`}>
                <strong>{sabaccReveal ? npcSabaccScore : '?'}</strong>
                <span>{t('pazaak.dealer')}</span>
              </div>
            </div>

            <div className="sb-draw-row">
              <SabaccDrawPile
                suit="sand"
                discard={sabaccDiscards?.sand ?? null}
                canDraw={sabaccCanAct && !sabaccPendingDraw}
                canDrawClosed={sabaccCanAct && !sabaccPendingDraw && sabaccPlayerStock > 0}
                busy={Boolean(busyAction)}
                onDeck={() => act('drawSand')}
                onDiscard={() => act('drawSandDiscard')}
              />
              <SabaccDrawPile
                suit="blood"
                discard={sabaccDiscards?.blood ?? null}
                canDraw={sabaccCanAct && !sabaccPendingDraw}
                canDrawClosed={sabaccCanAct && !sabaccPendingDraw && sabaccPlayerStock > 0}
                busy={Boolean(busyAction)}
                onDeck={() => act('drawBlood')}
                onDiscard={() => act('drawBloodDiscard')}
              />
            </div>

            <div className="sb-tokens left">
              <div>Сдвиг</div>
              <ShiftTokens disabled={!sabaccCanAct || Boolean(busyAction)} used={sabaccShiftTokens} onUse={(token) => void useShiftToken(token)} />
            </div>
            <div className="sb-tokens right">
              <div>Сдвиг</div>
              <ShiftTokens disabled />
            </div>

            <div className="sb-hand player">
              <SabaccPlayCard
                card={playerSabacc?.sand ?? null}
                fallbackSuit="sand"
              />
              <SabaccPlayCard
                card={playerSabacc?.blood ?? null}
                fallbackSuit="blood"
              />
            </div>

          </div>

          {sabaccPendingDraw ? (
            <div className={`sabacc-choice-overlay ${sabaccPendingDraw.suit}`}>
              <div className="sabacc-choice-head">
                <span>{sabaccPendingDraw.suit === 'blood' ? 'Карта крови' : 'Карта песка'}</span>
                <strong>Выбери карту</strong>
              </div>
              <div className="sabacc-choice-cards">
                <div className="sabacc-choice-frame old">
                  <span>Текущая</span>
                  <SabaccPlayCard
                    card={playerSabacc?.[sabaccPendingDraw.suit] ?? null}
                    fallbackSuit={sabaccPendingDraw.suit}
                    actionLabel="Оставить"
                    onClick={() => act('keepDraw')}
                    disabled={Boolean(busyAction)}
                  />
                </div>
                <div className="sabacc-choice-vs">или</div>
                <div className="sabacc-choice-frame new">
                  <span>Новая</span>
                  <SabaccPlayCard
                    card={sabaccPendingDraw.card}
                    fallbackSuit={sabaccPendingDraw.suit}
                    selected
                    actionLabel="Взять"
                    onClick={() => act('takeDraw')}
                    disabled={Boolean(busyAction)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="sb-bottom">
            <div className="sb-actions">
              {sabaccIsSpectator && isActive ? (
                <Button variant="ghost" onClick={() => void leaveSpectatorTable()} disabled={Boolean(busyAction)}>
                  Выйти из просмотра
                </Button>
              ) : null}
              {sabaccRoundPending ? (
                <Button onClick={() => act('nextRound')} disabled={Boolean(busyAction)}>
                  Следующий раунд
                </Button>
              ) : null}
              <Button variant="ghost" onClick={() => act('stand')} disabled={Boolean(busyAction) || !sabaccCanAct || Boolean(sabaccPendingDraw)}>
                {t('cantina.stand')}
              </Button>
              <Button variant="ghost" onClick={() => act('cheatSwap')} disabled={Boolean(busyAction) || !sabaccCanAct || Boolean(sabaccPendingDraw)}>
                Мухлевать {activeResult?.sabaccCheatRisk ?? 35}%
              </Button>
              {isActive && !sabaccIsSpectator ? (
                <Button className="surrender-btn" variant="ghost" onClick={() => void onSurrenderMatch()} disabled={Boolean(busyAction)}>
                  Сдаться
                </Button>
              ) : null}
            </div>
            <div className="sb-log">
              {(activeResult?.log ?? ['Стол готов.']).slice(-3).map((line, index) => <span key={`${line}-${index}`}>{line}</span>)}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
