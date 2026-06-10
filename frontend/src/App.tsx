import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api';
import {
  fallbackCharacter,
  fallbackChat,
  fallbackInventory,
  fallbackItems,
  fallbackJobs,
  fallbackPlanets,
  fallbackTargets,
} from './mockData';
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
  PazaakOpponentMode,
  Planet,
  SabaccAction,
  SabaccLobbyTable,
  SabaccOpponentMode,
  SabaccShiftToken,
  ScreenId,
  TravelResult,
  TravelRoute,
  LobbyIntent,
} from './types';
import { Button } from './components/ui';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { JobsScreen } from './screens/JobsScreen';
import { ShopScreen } from './screens/ShopScreen';
import { InventoryScreen, type InventoryCategory } from './screens/InventoryScreen';
import { CantinaScreen } from './screens/CantinaScreen';
import { PvPScreen } from './screens/PvPScreen';
import { TravelScreen } from './screens/TravelScreen';
import { ChatScreen } from './screens/ChatScreen';
import { useI18n } from './i18n';
import { audio } from './audio';

const titles: Record<ScreenId, string> = {
  onboarding: 'screen.onboarding',
  dashboard: 'screen.dashboard',
  jobs: 'screen.jobs',
  shop: 'screen.shop',
  inventory: 'screen.inventory',
  cantina: 'screen.cantina',
  pvp: 'screen.pvp',
  travel: 'screen.travel',
  chat: 'screen.chat',
};

const hubNodes: Array<{ id: ScreenId; label: string; className: string; icon: string }> = [
  { id: 'jobs', label: 'Работа', className: 'hub-node-jobs', icon: 'tool' },
  { id: 'cantina', label: 'Кантина', className: 'hub-node-cantina', icon: 'cards' },
  { id: 'shop', label: 'Магазин', className: 'hub-node-shop', icon: 'box' },
  { id: 'pvp', label: 'Арена', className: 'hub-node-pvp pulse', icon: 'target' },
  { id: 'travel', label: 'Порт', className: 'hub-node-travel', icon: 'ship' },
  { id: 'inventory', label: 'Склад', className: 'hub-node-inventory', icon: 'bag' },
  { id: 'chat', label: 'Комлинк', className: 'hub-node-chat', icon: 'chat' },
  { id: 'dashboard', label: 'Профиль', className: 'hub-node-profile', icon: 'user' },
];

const planetVisuals: Record<string, { background: string; accent: string; accentRgb: string }> = {
  tatooine: { background: '/locations/tatooine.png', accent: '#ffb800', accentRgb: '255, 184, 0' },
  'nar-shaddaa': { background: '/locations/nar-shaddaa.png', accent: '#ff4fd8', accentRgb: '255, 79, 216' },
  coruscant: { background: '/locations/coruscant.png', accent: '#83d8ff', accentRgb: '131, 216, 255' },
};

function HubIcon({ type }: { type: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (type === 'tool') {
    return <svg viewBox="0 0 24 24"><path {...common} d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z" /></svg>;
  }
  if (type === 'cards') {
    return <svg viewBox="0 0 24 24"><rect {...common} x="5" y="3" width="10" height="14" rx="2" /><rect {...common} x="9" y="7" width="10" height="14" rx="2" /><path {...common} d="M12 12h4M12 16h2" /></svg>;
  }
  if (type === 'box') {
    return <svg viewBox="0 0 24 24"><path {...common} d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path {...common} d="M3.3 7 12 12l8.7-5M12 22V12" /></svg>;
  }
  if (type === 'target') {
    return <svg viewBox="0 0 24 24"><circle {...common} cx="12" cy="12" r="9" /><circle {...common} cx="12" cy="12" r="5" /><circle {...common} cx="12" cy="12" r="1.5" /><path {...common} d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>;
  }
  if (type === 'ship') {
    return <svg viewBox="0 0 24 24"><path {...common} d="M12 15 9 12a22 22 0 0 1 2-4A13 13 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2z" /><path {...common} d="M9 12H4s.5-3 2-4 5 0 5 0M12 15v5s3-.5 4-2 0-5 0-5M5 19l-3 3" /></svg>;
  }
  if (type === 'bag') {
    return <svg viewBox="0 0 24 24"><path {...common} d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path {...common} d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;
  }
  if (type === 'chat') {
    return <svg viewBox="0 0 24 24"><path {...common} d="M21 12a8 8 0 0 1-8 8 9 9 0 0 1-4-.9L3 21l1.9-5.7A8.5 8.5 0 1 1 21 12z" /></svg>;
  }
  return <svg viewBox="0 0 24 24"><path {...common} d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle {...common} cx="12" cy="7" r="4" /></svg>;
}

export function App() {
  const { lang, t, toggleLang } = useI18n();
  const [screen, setScreen] = useState<ScreenId>('dashboard');
  const [previousScreen, setPreviousScreen] = useState<ScreenId>('dashboard');
  const [character, setCharacter] = useState<Character | null>(null);
  const [planets, setPlanets] = useState<Planet[]>(fallbackPlanets);
  const [travelRoutes, setTravelRoutes] = useState<TravelRoute[]>([]);
  const [jobs, setJobs] = useState<Job[]>(fallbackJobs);
  const [items, setItems] = useState<Item[]>(fallbackItems);
  const [inventory, setInventory] = useState<InventoryItem[]>(fallbackInventory);
  const [targets, setTargets] = useState<CombatTarget[]>(fallbackTargets);
  const [chat, setChat] = useState<ChatMessage[]>(fallbackChat);
  const [battle, setBattle] = useState<CombatLog | null>(null);
  const [gameResult, setGameResult] = useState<MinigameResult | null>(null);
  const [lastJobResult, setLastJobResult] = useState<JobResult | null>(null);
  const [lastTravelResult, setLastTravelResult] = useState<TravelResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>('boot');
  const [offline, setOffline] = useState(false);
  const [hubChatDraft, setHubChatDraft] = useState('');
  const [surrenderPromptOpen, setSurrenderPromptOpen] = useState(false);
  const [inventoryInitialCategory, setInventoryInitialCategory] = useState<InventoryCategory>('weapons');

  const currentPlanetRecord = useMemo(
    () => planets.find((planet) => planet.id === character?.planetId) ?? planets[0],
    [character?.planetId, planets, t],
  );
  const currentPlanet = currentPlanetRecord?.name ?? t('common.unknown');
  const currentPlanetSlug = currentPlanetRecord?.slug ?? 'tatooine';
  const currentPlanetVisual = planetVisuals[currentPlanetSlug] ?? planetVisuals.tatooine;
  const hubLocationStyle = {
    '--hub-location-bg': `url(${currentPlanetVisual.background})`,
    '--hub-location-accent': currentPlanetVisual.accent,
    '--hub-location-accent-rgb': currentPlanetVisual.accentRgb,
  } as CSSProperties;
  const expMax = character ? Math.max(1000, character.level * 1000) : 1000;
  const expPercent = character ? Math.min(100, Math.round((character.exp / expMax) * 100)) : 0;
  const hpPercent = character ? Math.min(100, Math.round((character.hp / character.maxHp) * 100)) : 0;
  const energyPercent = character ? Math.min(100, Math.round((character.energy / character.maxEnergy) * 100)) : 0;

  function applyMinigameResult(result: MinigameResult) {
    setGameResult(result);
    setCharacter(result.character);

    if (result.status === 'finished') {
      setToast(`${t(`outcome.${result.outcome}`)}: ${result.creditDelta} ${t('common.credits')}.`);
    }
  }

  useEffect(() => {
    const webApp = window.Telegram?.WebApp;
    webApp?.ready?.();
    webApp?.expand?.();
    webApp?.setHeaderColor?.('#0B0E14');
    webApp?.setBackgroundColor?.('#0B0E14');
  }, []);

  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    const backButton = window.Telegram?.WebApp?.BackButton;
    if (!backButton) {
      return undefined;
    }

    const handleBack = () => navigate(previousScreen);
    if (screen === 'pvp' || screen === 'chat') {
      backButton.show();
      backButton.onClick(handleBack);
    } else {
      backButton.hide();
    }

    return () => backButton.offClick(handleBack);
  }, [previousScreen, screen]);

  useEffect(() => {
    const mainButton = window.Telegram?.WebApp?.MainButton;
    if (!mainButton) {
      return;
    }

    if (busyAction) {
      mainButton.setText(t('common.processing'));
      mainButton.disable();
      mainButton.showProgress(false);
      mainButton.show();
    } else {
      mainButton.hideProgress();
      mainButton.hide();
    }
  }, [busyAction, t]);

  useEffect(() => {
    void bootstrap();
  }, []);

  useEffect(() => {
    if (!character || (screen !== 'jobs' && screen !== 'travel')) {
      return;
    }
    void refreshGameData();
  }, [character?.id, character?.planetId, screen]);

  useEffect(() => {
    if (!character) {
      return undefined;
    }

    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      socket.emit('join_pazaak', { characterId: character.id });
      socket.emit('join_sabacc', { characterId: character.id });
    });
    socket.on('pazaak:update', (result: MinigameResult) => {
      applyMinigameResult(result);
    });
    socket.on('sabacc:update', (result: MinigameResult) => {
      applyMinigameResult(result);
    });

    return () => {
      socket.disconnect();
    };
  }, [character?.id, t]);

  useEffect(() => {
    if (!toast) {
      return undefined;
    }
    const timeout = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (
      screen !== 'cantina'
      || gameResult?.game !== 'sabacc'
      || gameResult.status !== 'active'
      || gameResult.sabaccOpponentMode !== 'player'
      || gameResult.sabaccSpectator
    ) {
      return undefined;
    }

    let cancelled = false;
    const refreshSabaccStatus = async () => {
      try {
        const result = await api.sabacc('status');
        if (!cancelled && result.game === 'sabacc') {
          applyMinigameResult(result);
        }
      } catch (error) {
        console.warn(error);
      }
    };

    const interval = window.setInterval(refreshSabaccStatus, 1800);
    void refreshSabaccStatus();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [gameResult?.game, gameResult?.sabaccOpponentMode, gameResult?.sabaccSpectator, gameResult?.status, screen]);

  async function bootstrap() {
    setBusyAction('boot');
    try {
      const [loadedPlanets, loadedCharacter] = await Promise.all([
        api.planets(),
        api.character(),
      ]);
      setOffline(false);
      setPlanets(loadedPlanets.length ? loadedPlanets : fallbackPlanets);
      setCharacter(loadedCharacter);
      setScreen(loadedCharacter ? 'dashboard' : 'onboarding');

      if (loadedCharacter) {
        await refreshGameData();
      }
    } catch (error) {
      console.warn(error);
      setOffline(true);
      setCharacter(fallbackCharacter);
      setTravelRoutes(fallbackPlanets.map((planet) => ({
        ...planet,
        isCurrent: planet.id === fallbackCharacter.planetId,
        canTravel: planet.id !== fallbackCharacter.planetId && fallbackCharacter.level >= planet.unlockLevel && fallbackCharacter.credits >= planet.travelCost,
        lockedReason: planet.id === fallbackCharacter.planetId ? 'current' : fallbackCharacter.level < planet.unlockLevel ? 'level' : fallbackCharacter.credits < planet.travelCost ? 'credits' : null,
        effectiveRiskChance: planet.travelRiskChance,
      })));
      setScreen('dashboard');
      setToast(t('toast.demo'));
    } finally {
      setBusyAction(null);
    }
  }

  async function refreshGameData() {
    try {
      const [loadedJobs, loadedItems, loadedInventory, loadedTargets, loadedChat, loadedRoutes] = await Promise.all([
        api.jobs(),
        api.shopItems(),
        api.inventory(),
        api.targets(),
        api.chat(),
        api.travelRoutes(),
      ]);
      setJobs(loadedJobs);
      setItems(loadedItems);
      setInventory(loadedInventory);
      setTargets(loadedTargets);
      setChat(loadedChat);
      setTravelRoutes(loadedRoutes);
    } catch (error) {
      console.warn(error);
    }
  }

  function navigate(next: ScreenId, inventoryCategory: InventoryCategory = 'weapons') {
    setError(null);
    setSurrenderPromptOpen(false);
    if (next === 'inventory') {
      setInventoryInitialCategory(inventoryCategory);
    }
    setPreviousScreen(screen);
    setScreen(next);
    void audio.play(next === 'dashboard' ? 'ui_back' : 'ui_open_modal');
  }

  function activePazaakMatch() {
    return Boolean(
      screen === 'cantina'
      && gameResult?.game === 'pazaak'
      && gameResult.status === 'active'
      && !gameResult.pazaakSpectator,
    );
  }

  function activeSabaccMatch() {
    return Boolean(
      screen === 'cantina'
      && gameResult?.game === 'sabacc'
      && gameResult.status === 'active'
      && !gameResult.sabaccSpectator,
    );
  }

  useEffect(() => {
    const handlePageHide = () => {
      if (activePazaakMatch()) {
        api.surrenderPazaakOnUnload();
      } else if (activeSabaccMatch()) {
        api.surrenderSabaccOnUnload();
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [
    screen,
    gameResult?.game,
    gameResult?.status,
    gameResult?.pazaakSpectator,
    gameResult?.sabaccSpectator,
  ]);

  async function closeCurrentModal() {
    if (activePazaakMatch() || activeSabaccMatch()) {
      setSurrenderPromptOpen(true);
      void audio.play('ui_error');
      return;
    }
    if (
      screen === 'cantina'
      && gameResult?.game === 'pazaak'
      && gameResult.status === 'active'
      && gameResult.pazaakSpectator
      && gameResult.pazaakHostCharacterId
    ) {
      await leavePazaakSpectate(gameResult.pazaakHostCharacterId);
      return;
    }
    if (
      screen === 'cantina'
      && gameResult?.game === 'sabacc'
      && gameResult.status === 'active'
      && gameResult.sabaccSpectator
      && gameResult.sabaccHostCharacterId
    ) {
      await leaveSabaccSpectate(gameResult.sabaccHostCharacterId);
      return;
    }
    navigate('dashboard');
  }

  async function runAction(label: string, action: () => Promise<void>) {
    setBusyAction(label);
    setError(null);
    try {
      await action();
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : t('common.unknownError');
      setError(message);
      setToast(message);
      void audio.play('ui_error');
      return false;
    } finally {
      setBusyAction(null);
    }
  }

  async function createCharacter(payload: CreateCharacterPayload) {
    await runAction('create-character', async () => {
      const created = await api.createCharacter(payload);
      setCharacter(created);
      setToast(t('toast.characterCreated'));
      navigate('dashboard');
      await refreshGameData();
    });
  }

  async function executeJob(jobId: number) {
    await runAction(`job-${jobId}`, async () => {
      const result = await api.executeJob(jobId);
      setCharacter(result.character);
      setLastJobResult(result);
      setToast(`${t('toast.jobComplete')}: +${result.rewards.credits} ${t('common.credits')}, +${result.rewards.exp} ${t('common.exp')}.`);
      setTravelRoutes(await api.travelRoutes());
      void audio.play('job_complete');
      void audio.play('credits_gain');
    });
  }

  async function buyItem(itemId: number) {
    await runAction(`buy-${itemId}`, async () => {
      await api.buyItem(itemId);
      setToast(t('toast.itemPurchased'));
      const [nextInventory, nextCharacter] = await Promise.all([api.inventory(), api.character()]);
      setInventory(nextInventory);
      setCharacter(nextCharacter);
      void audio.play('shop_buy');
    });
  }

  async function equipItem(inventoryId: number) {
    await runAction(`equip-${inventoryId}`, async () => {
      await api.equipItem(inventoryId);
      setInventory(await api.inventory());
      setToast(t('toast.itemEquipped'));
      void audio.play('item_equip');
    });
  }

  async function unequipItem(inventoryId: number) {
    await runAction(`unequip-${inventoryId}`, async () => {
      await api.unequipItem(inventoryId);
      setInventory(await api.inventory());
      setToast(t('inventory.itemUnequipped'));
      void audio.play('item_equip');
    });
  }

  async function useItem(inventoryId: number) {
    await runAction(`use-${inventoryId}`, async () => {
      const updated = await api.useItem(inventoryId);
      setCharacter(updated);
      setInventory(await api.inventory());
      setToast(t('toast.consumableUsed'));
    });
  }

  async function travel(planetId: number) {
    await runAction(`travel-${planetId}`, async () => {
      const result = await api.travel(planetId);
      setCharacter(result.character);
      setLastTravelResult(result);
      setToast(`${t('toast.travelComplete')}: ${result.planet.name}`);
      await refreshGameData();
      void audio.play('travel_arrive');
    });
  }

  async function attack(targetId: number) {
    await runAction(`attack-${targetId}`, async () => {
      const result = await api.attack(targetId);
      setBattle(result);
      setToast(result.winnerId === character?.id ? t('toast.victory') : t('toast.defeat'));
      void audio.play(result.winnerId === character?.id ? 'ui_success' : 'ui_error');
    });
  }

  async function pazaak(action: PazaakAction, bet?: number, sideCardIndex?: number, opponentMode?: PazaakOpponentMode, sideDeck?: number[], sideCardSign?: 'plus' | 'minus', lobbyIntent?: LobbyIntent) {
    return runAction('pazaak', async () => {
      const result = await api.pazaak(action, bet, sideCardIndex, opponentMode, sideDeck, sideCardSign, lobbyIntent);
      setGameResult(result);
      setCharacter(result.character);
      if (action === 'draw') {
        void audio.play('pazaak_card_draw');
      } else if (action === 'playSide') {
        void audio.play('pazaak_side_card');
      } else if (action === 'stand') {
        void audio.play('pazaak_stand');
      }
      if (result.pazaakAwaitingBustSave) {
        void audio.play('pazaak_bust_warning');
      }
      if (result.status === 'finished') {
        setToast(`${t(`outcome.${result.outcome}`)}: ${result.creditDelta} ${t('common.credits')}.`);
        void audio.play(result.outcome === 'win' ? 'pazaak_match_win' : result.outcome === 'lose' ? 'pazaak_match_loss' : 'ui_success');
      }
    });
  }

  async function loadPazaakLobby(): Promise<PazaakLobbyTable[]> {
    try {
      return await api.pazaakLobby();
    } catch (error) {
      console.warn(error);
      return [];
    }
  }

  async function spectatePazaak(hostCharacterId: number) {
    await runAction('pazaak-spectate', async () => {
      const result = await api.spectatePazaak(hostCharacterId);
      setGameResult(result);
      setCharacter(result.character);
      void audio.play('ui_open_modal');
    });
  }

  async function leavePazaakSpectate(hostCharacterId: number) {
    await runAction('pazaak-leave-spectate', async () => {
      await api.leavePazaakSpectate(hostCharacterId);
      setGameResult(null);
      setToast('Просмотр матча завершён.');
      navigate('dashboard');
    });
  }

  async function finishPazaakMatch() {
    setGameResult(null);
    navigate('dashboard');
  }

  async function surrenderPazaakAndExit() {
    await runAction('pazaak-surrender', async () => {
      const result = await api.surrenderPazaak();
      setGameResult(result);
      setCharacter(result.character);
      setSurrenderPromptOpen(false);
      setToast('Ты сдался. Матч завершён поражением.');
      navigate('dashboard');
    });
  }

  async function surrenderCantinaAndExit() {
    if (gameResult?.game === 'sabacc') {
      await runAction('sabacc-surrender', async () => {
        const result = await api.surrenderSabacc();
        setGameResult(result);
        setCharacter(result.character);
        setSurrenderPromptOpen(false);
        setToast('Ты сдался. Матч завершён поражением.');
        navigate('dashboard');
      });
      return;
    }
    await surrenderPazaakAndExit();
  }

  async function sabacc(
    action: SabaccAction,
    bet?: number,
    shiftToken?: SabaccShiftToken,
    suit?: 'sand' | 'blood',
    opponentMode?: SabaccOpponentMode,
    lobbyIntent?: LobbyIntent,
  ) {
    return runAction('sabacc', async () => {
      const result = await api.sabacc(action, bet, shiftToken, suit, opponentMode, lobbyIntent);
      setGameResult(result);
      setCharacter(result.character);
      if (action === 'drawSand') {
        void audio.play('sabacc_draw_sand');
      } else if (action === 'drawBlood') {
        void audio.play('sabacc_draw_blood');
      } else if (action === 'takeDraw' || action === 'keepDraw') {
        void audio.play('sabacc_chip_move');
      } else if (action === 'stand') {
        void audio.play('sabacc_stand');
      } else if (action === 'useShiftToken') {
        void audio.play('sabacc_shift_token_use');
      }
      if (result.status === 'finished') {
        setToast(`${t(`outcome.${result.outcome}`)}: ${result.creditDelta} ${t('common.credits')}.`);
        void audio.play('sabacc_card_reveal');
        void audio.play(result.outcome === 'win' ? 'sabacc_match_win' : result.outcome === 'lose' ? 'sabacc_match_loss' : 'ui_success');
      }
    });
  }

  async function loadSabaccLobby(): Promise<SabaccLobbyTable[]> {
    try {
      return await api.sabaccLobby();
    } catch (error) {
      console.warn(error);
      return [];
    }
  }

  async function spectateSabacc(hostCharacterId: number) {
    await runAction('sabacc-spectate', async () => {
      const result = await api.spectateSabacc(hostCharacterId);
      setGameResult(result);
      setCharacter(result.character);
      void audio.play('ui_open_modal');
    });
  }

  async function leaveSabaccSpectate(hostCharacterId: number) {
    await runAction('sabacc-leave-spectate', async () => {
      await api.leaveSabaccSpectate(hostCharacterId);
      setGameResult(null);
      setToast('Просмотр Sabacc завершён.');
      navigate('dashboard');
    });
  }

  async function finishSabaccMatch() {
    setGameResult(null);
    navigate('dashboard');
  }

  async function sendChat(message: string) {
    await runAction('chat-send', async () => {
      const sent = await api.sendChat(message);
      setChat((current) => [...current, sent]);
      void audio.play('chat_message');
    });
  }

  async function sendHubChat() {
    const message = hubChatDraft.trim();
    if (!message) {
      return;
    }
    setHubChatDraft('');
    await sendChat(message);
  }

  function renderScreenContent() {
    if (screen === 'dashboard') {
      return character ? <DashboardScreen character={character} onNavigate={(next) => navigate(next)} /> : null;
    }
    if (character && screen === 'jobs') {
      return <JobsScreen jobs={jobs} energy={character.energy} planetName={currentPlanet} lastResult={lastJobResult} onWork={executeJob} busyAction={busyAction} />;
    }
    if (character && screen === 'shop') {
      return (
        <ShopScreen
          credits={character.credits}
          items={items}
          onBuy={buyItem}
          busyAction={busyAction}
        />
      );
    }
    if (screen === 'inventory') {
      return (
        <InventoryScreen
          inventory={inventory}
          onEquip={equipItem}
          onUnequip={unequipItem}
          onUse={useItem}
          busyAction={busyAction}
          initialCategory={inventoryInitialCategory}
        />
      );
    }
    if (screen === 'cantina') {
      return (
        <CantinaScreen
          result={gameResult}
          onPazaak={pazaak}
          onPazaakLobby={loadPazaakLobby}
          onSpectatePazaak={spectatePazaak}
          onLeavePazaakSpectate={leavePazaakSpectate}
          onFinishPazaakMatch={finishPazaakMatch}
          onSurrenderMatch={surrenderCantinaAndExit}
          onSabacc={sabacc}
          onSabaccLobby={loadSabaccLobby}
          onSpectateSabacc={spectateSabacc}
          onLeaveSabaccSpectate={leaveSabaccSpectate}
          onFinishSabaccMatch={finishSabaccMatch}
          busyAction={busyAction}
        />
      );
    }
    if (character && screen === 'pvp') {
      return <PvPScreen character={character} targets={targets} battle={battle} onAttack={attack} busyAction={busyAction} />;
    }
    if (character && screen === 'travel') {
      return <TravelScreen character={character} routes={travelRoutes.length ? travelRoutes : planets.map((planet) => ({
        ...planet,
        isCurrent: planet.id === character.planetId,
        canTravel: planet.id !== character.planetId && character.level >= planet.unlockLevel && character.credits >= planet.travelCost,
        lockedReason: planet.id === character.planetId ? 'current' : character.level < planet.unlockLevel ? 'level' : character.credits < planet.travelCost ? 'credits' : null,
        effectiveRiskChance: planet.travelRiskChance,
      }))} onTravel={travel} busyAction={busyAction} lastResult={lastTravelResult} />;
    }
    if (screen === 'chat') {
      return <ChatScreen planetName={currentPlanet} messages={chat} onSend={sendChat} sending={busyAction === 'chat-send'} />;
    }
    return null;
  }

  const modalOpen = character && screen !== 'dashboard';

  return (
    <div className="app-shell">
      <div className="fx-layer star-layer" />
      <div className="fx-layer grid-layer" />
      <div className="fx-layer crt-layer" />

      {screen === 'onboarding' || !character ? (
        <>
          <header className="app-header">
            <h1 className="header-title">{t(titles[screen])}</h1>
            <button className="lang-toggle" onClick={toggleLang} aria-label="Switch language">
              {lang === 'ru' ? 'RU' : 'EN'}
            </button>
          </header>
          <main className="app-main">
            {offline && <div className="tag gold-tag" style={{ marginBottom: 12 }}>{t('demo.mode')}</div>}
            {error && (
              <div className="error-panel" role="alert">
                <strong>{t('error.title')}</strong>
                <span>{error}</span>
              </div>
            )}
            {busyAction === 'boot' && (
              <div className="loading-panel">
                <span className="spinner" />
                <span>{t('loading.datapad')}</span>
              </div>
            )}
            <OnboardingScreen planets={planets} onCreate={createCharacter} busy={busyAction === 'create-character'} />
          </main>
        </>
      ) : (
        <div className="hub-shell">
          <header className="hub-topbar">
            <div className="hub-top-left">
              <div className="hub-avatar">{character.name.slice(0, 2).toUpperCase()}</div>
              <div className="hub-player-name">{character.name}</div>
              <div className="hub-level">LV.{character.level}</div>
            </div>
            <div className="hub-top-center">
              <span>{t('dashboard.profile')}</span>
              <div className="hub-xp-bar"><div style={{ width: `${expPercent}%` }} /></div>
              <small>{character.exp}/{expMax}</small>
            </div>
            <div className="hub-top-right">
              {offline && <span className="hub-demo">{t('demo.mode')}</span>}
              <span className="hub-currency credits">{character.credits.toLocaleString('ru-RU')} кр</span>
              <span className="hub-currency premium">{character.premiumCurrency}</span>
              <button className="hub-plus" type="button">+</button>
              <button className="hub-lang" onClick={toggleLang} type="button">{lang === 'ru' ? 'RU' : 'EN'}</button>
            </div>
          </header>

          <main className={`hub-map hub-map-${currentPlanetSlug}`} style={hubLocationStyle}>
            <div className="hub-platform" />
            <div className="hub-structure s1" />
            <div className="hub-structure s2" />
            <div className="hub-structure s3" />
            <div className="hub-structure s4" />
            <svg className="hub-connections" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M20 25 50 50 50 15M50 50 80 25M50 50 85 55M50 50 75 80M50 50 25 80M50 50 15 55" />
            </svg>
            {hubNodes.map((node) => (
              <button key={`${node.id}-${node.label}`} className={`hub-node ${node.className}`} onClick={() => navigate(node.id)} type="button">
                <span className="hub-node-icon"><HubIcon type={node.icon} /></span>
                <span className="hub-node-label">{node.label}</span>
              </button>
            ))}
            <div className="hub-map-hint">Выберите сектор для перехода</div>
          </main>

          <aside className="hub-sidebar">
            <div className="hub-planet-card">
              <div className="hub-planet-visual" style={hubLocationStyle} />
              <div>
                <div className="hub-planet-name">{currentPlanet}</div>
                <div className="hub-planet-sector">{currentPlanetRecord?.slug ?? 'outer-rim'}</div>
              </div>
            </div>
            <div className="hub-resources">
              <div className="hub-res-row hp"><span>HP</span><div><i style={{ width: `${hpPercent}%` }} /></div><b>{character.hp}</b></div>
              <div className="hub-res-row en"><span>EN</span><div><i style={{ width: `${energyPercent}%` }} /></div><b>{character.energy}</b></div>
              <div className="hub-res-row exp"><span>EXP</span><div><i style={{ width: `${expPercent}%` }} /></div><b>{character.exp}</b></div>
            </div>
            <div className="hub-quick-menu">
              <button onClick={() => navigate('dashboard')} type="button"><HubIcon type="user" />Профиль</button>
              <button onClick={() => navigate('inventory', 'weapons')} type="button"><HubIcon type="bag" />Инвентарь</button>
              <button onClick={() => navigate('inventory', 'equipment')} type="button"><HubIcon type="box" />Экипировка</button>
              <button onClick={() => navigate('dashboard')} type="button"><HubIcon type="target" />Силы</button>
              <button onClick={toggleLang} type="button"><HubIcon type="chat" />Язык: {lang === 'ru' ? 'RU' : 'EN'}</button>
            </div>
          </aside>

          <footer className="hub-bottom">
            <div className="hub-tabs">
              <button className={screen === 'dashboard' ? 'active' : ''} onClick={() => navigate('dashboard')} type="button">Карта</button>
              <button onClick={() => navigate('pvp')} type="button">Игроки</button>
              <button onClick={() => setToast('Помощь появится позже.')} type="button">Помощь</button>
            </div>
            <div className="hub-chat">
              <div className="hub-chat-messages">
                {chat.slice(-4).map((message) => (
                  <div className="hub-chat-row" key={message.id}>
                    <span>{message.characterName ?? 'System'}:</span>
                    <em>{message.message}</em>
                    <small>{new Date(message.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</small>
                  </div>
                ))}
              </div>
              <div className="hub-chat-input">
                <input
                  maxLength={160}
                  onChange={(event) => setHubChatDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      void sendHubChat();
                    }
                  }}
                  placeholder="Сообщение..."
                  value={hubChatDraft}
                />
                <button disabled={busyAction === 'chat-send'} onClick={() => void sendHubChat()} type="button">→</button>
              </div>
            </div>
            <div className="hub-online">
              <div><span>Онлайн</span><b>{targets.length + 1}</b></div>
              <p>{character.name}</p>
              {targets.slice(0, 3).map((target) => <p key={target.id}>{target.name}</p>)}
            </div>
          </footer>

          {modalOpen && (
            <div className="hub-modal-overlay" onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                void closeCurrentModal();
              }
            }}>
              <section className="hub-modal">
                <div className="hub-modal-header">
                  <h2>{t(titles[screen])}</h2>
                  <button onClick={() => void closeCurrentModal()} type="button">×</button>
                </div>
                <div className="hub-modal-body">
                  {error && (
                    <div className="error-panel" role="alert">
                      <strong>{t('error.title')}</strong>
                      <span>{error}</span>
                    </div>
                  )}
                  {renderScreenContent()}
                </div>
              </section>
              {surrenderPromptOpen ? (
                <div className="confirm-dialog" role="dialog" aria-modal="true">
                  <strong>Закрыть PvP-матч?</strong>
                  <span>Если выйти сейчас, это будет считаться сдачей и автоматическим поражением.</span>
                  <div>
                    <Button variant="ghost" onClick={() => setSurrenderPromptOpen(false)} disabled={Boolean(busyAction)}>
                      Остаться
                    </Button>
                    <Button onClick={() => void surrenderCantinaAndExit()} disabled={Boolean(busyAction)}>
                      Выйти и сдаться
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
