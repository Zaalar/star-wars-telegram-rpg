import type {
  Character,
  ChatMessage,
  CombatLog,
  CombatTarget,
  CreateCharacterPayload,
  InventoryItem,
  Item,
  Job,
  JobResult,
  MinigameResult,
  PazaakAction,
  PazaakLobbyTable,
  Planet,
  PazaakOpponentMode,
  SabaccOpponentMode,
  SabaccLobbyTable,
  SabaccAction,
  SabaccShiftToken,
  TravelRoute,
  TravelResult,
  LobbyIntent,
} from './types';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');
const devTelegramIdStorageKey = 'swrpg:devTelegramId';

function telegramInitData(): string | undefined {
  const webApp = window.Telegram?.WebApp;
  return webApp?.initData || undefined;
}

function authHeaders(): HeadersInit {
  const initData = telegramInitData();
  const devTelegramId = getDevTelegramId();

  if (initData) {
    return { 'x-telegram-init-data': initData };
  }

  if (devTelegramId) {
    return { 'x-dev-telegram-id': devTelegramId };
  }

  return {};
}

function getDevTelegramId(): string | undefined {
  if (!import.meta.env.DEV) {
    return import.meta.env.VITE_DEV_TELEGRAM_ID;
  }

  const query = new URLSearchParams(window.location.search);
  const queryDevId = query.get('devTelegramId');
  if (queryDevId) {
    window.localStorage.setItem(devTelegramIdStorageKey, queryDevId);
    return queryDevId;
  }

  const saved = window.localStorage.getItem(devTelegramIdStorageKey);
  if (saved) {
    return saved;
  }

  const generated = String(100000 + Math.floor(Math.random() * 900000000));
  window.localStorage.setItem(devTelegramIdStorageKey, generated);
  return generated;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...authHeaders(),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    const rawMessage = error.detail ?? error.message ?? response.statusText;
    const message = Array.isArray(rawMessage)
      ? rawMessage.map((item) => (typeof item === 'string' ? item : item?.msg ?? JSON.stringify(item))).join(', ')
      : String(rawMessage || response.statusText);
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

function surrenderOnUnload(game: 'pazaak' | 'sabacc') {
  void fetch(`${apiBaseUrl}/minigames/${game}/surrender`, {
    method: 'POST',
    keepalive: true,
    headers: {
      'content-type': 'application/json',
      ...authHeaders(),
    },
  }).catch(() => undefined);
}

export const api = {
  me: () => request<{ user: unknown }>('/auth/me'),
  planets: () => request<Planet[]>('/planets'),
  character: () => request<Character | null>('/characters/me'),
  createCharacter: (payload: CreateCharacterPayload) =>
    request<Character>('/characters', { method: 'POST', body: JSON.stringify(payload) }),
  jobs: () => request<Job[]>('/jobs'),
  executeJob: (jobId: number) =>
    request<JobResult>('/jobs/execute', { method: 'POST', body: JSON.stringify({ jobId }) }),
  shopItems: () => request<Item[]>('/shop/items'),
  inventory: () => request<InventoryItem[]>('/inventory'),
  buyItem: (itemId: number) =>
    request('/shop/buy', { method: 'POST', body: JSON.stringify({ itemId }) }),
  equipItem: (inventoryId: number) =>
    request('/inventory/equip', { method: 'POST', body: JSON.stringify({ inventoryId }) }),
  unequipItem: (inventoryId: number) =>
    request('/inventory/unequip', { method: 'POST', body: JSON.stringify({ inventoryId }) }),
  useItem: (inventoryId: number) =>
    request<Character>('/inventory/use', { method: 'POST', body: JSON.stringify({ inventoryId }) }),
  travelRoutes: () => request<TravelRoute[]>('/travel/routes'),
  travel: (planetId: number) =>
    request<TravelResult>('/travel', { method: 'POST', body: JSON.stringify({ planetId }) }),
  targets: () => request<CombatTarget[]>('/combat/targets'),
  attack: (defenderId: number) =>
    request<CombatLog>('/combat/attack', { method: 'POST', body: JSON.stringify({ defenderId }) }),
  combatLogs: () => request<CombatLog[]>('/combat/logs'),
  pazaakLobby: () => request<PazaakLobbyTable[]>('/minigames/pazaak/lobby'),
  spectatePazaak: (hostCharacterId: number) =>
    request<MinigameResult>(`/minigames/pazaak/spectate/${hostCharacterId}`, { method: 'POST' }),
  leavePazaakSpectate: (hostCharacterId: number) =>
    request<{ status: string }>(`/minigames/pazaak/spectate/leave/${hostCharacterId}`, { method: 'POST' }),
  surrenderPazaak: () => request<MinigameResult>('/minigames/pazaak/surrender', { method: 'POST' }),
  surrenderPazaakOnUnload: () => surrenderOnUnload('pazaak'),
  pazaak: (action: PazaakAction, bet?: number, sideCardIndex?: number, opponentMode?: PazaakOpponentMode, sideDeck?: number[], sideCardSign?: 'plus' | 'minus', lobbyIntent?: LobbyIntent) =>
    request<MinigameResult>('/minigames/pazaak', { method: 'POST', body: JSON.stringify({ bet, action, sideCardIndex, opponentMode, sideDeck, sideCardSign, lobbyIntent }) }),
  sabacc: (
    action: SabaccAction,
    bet?: number,
    shiftToken?: SabaccShiftToken,
    suit?: 'sand' | 'blood',
    opponentMode?: SabaccOpponentMode,
    lobbyIntent?: LobbyIntent,
  ) =>
    request<MinigameResult>('/minigames/sabacc', { method: 'POST', body: JSON.stringify({ bet, action, shiftToken, suit, opponentMode, lobbyIntent }) }),
  sabaccLobby: () => request<SabaccLobbyTable[]>('/minigames/sabacc/lobby'),
  spectateSabacc: (hostCharacterId: number) =>
    request<MinigameResult>(`/minigames/sabacc/spectate/${hostCharacterId}`, { method: 'POST' }),
  leaveSabaccSpectate: (hostCharacterId: number) =>
    request<{ status: string }>(`/minigames/sabacc/spectate/leave/${hostCharacterId}`, { method: 'POST' }),
  surrenderSabacc: () => request<MinigameResult>('/minigames/sabacc/surrender', { method: 'POST' }),
  surrenderSabaccOnUnload: () => surrenderOnUnload('sabacc'),
  chat: () => request<ChatMessage[]>('/chat/local'),
  sendChat: (message: string) =>
    request<ChatMessage>('/chat/local', { method: 'POST', body: JSON.stringify({ message }) }),
};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        ready?: () => void;
        expand?: () => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        BackButton?: {
          show: () => void;
          hide: () => void;
          onClick: (callback: () => void) => void;
          offClick: (callback: () => void) => void;
        };
        MainButton?: {
          show: () => void;
          hide: () => void;
          setText: (text: string) => void;
          enable: () => void;
          disable: () => void;
          showProgress: (leaveActive?: boolean) => void;
          hideProgress: () => void;
        };
      };
    };
  }
}
