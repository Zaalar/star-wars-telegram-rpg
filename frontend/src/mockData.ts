import type { Character, ChatMessage, CombatTarget, InventoryItem, Item, Job, Planet } from './types';

export const fallbackPlanets: Planet[] = [
  { id: 1, slug: 'tatooine', name: 'Татуин', unlockLevel: 1, travelCost: 0, travelRiskChance: 5, economyModifiers: {} },
  { id: 2, slug: 'nar-shaddaa', name: 'Нар-Шаддаа', unlockLevel: 7, travelCost: 180, travelRiskChance: 10, economyModifiers: {} },
  { id: 3, slug: 'coruscant', name: 'Корусант', unlockLevel: 7, travelCost: 320, travelRiskChance: 4, economyModifiers: {} },
];

export const fallbackCharacter: Character = {
  id: 1,
  userId: 1,
  planetId: 1,
  name: 'Реван',
  level: 7,
  exp: 6000,
  energy: 200,
  maxEnergy: 200,
  hp: 130,
  maxHp: 130,
  credits: 250,
  premiumCurrency: 0,
  alignment: 0,
  strength: 5,
  endurance: 5,
  luck: 5,
  agility: 5,
};

export const fallbackJobs: Job[] = [
  { id: 1, planetId: 1, name: 'Разбор металлолома', description: 'Обшарь обломки за пределами Мос-Айсли и найди рабочие детали.', energyCost: 24, rewardMin: 35, rewardMax: 65, expReward: 35, riskChance: 5, hpRiskLoss: 5, alignmentDelta: 0 },
  { id: 2, planetId: 1, name: 'Охрана влаговой фермы', description: 'Защити фермерский караван от налётчиков.', energyCost: 45, rewardMin: 90, rewardMax: 145, expReward: 80, riskChance: 15, hpRiskLoss: 15, alignmentDelta: 1 },
];

export const fallbackItems: Item[] = [
  { id: 1, planetId: null, name: 'Учебный виброклинок', type: 'weapon', price: 120, statBonuses: { attack: 4 } },
  { id: 2, planetId: null, name: 'Усиленная лётная куртка', type: 'armor', price: 140, statBonuses: { armor: 3 } },
  { id: 3, planetId: null, name: 'Аптечка', type: 'consumable', price: 60, statBonuses: { hp: 45 } },
  { id: 4, planetId: null, name: 'Энергетическая ячейка', type: 'consumable', price: 85, statBonuses: { energy: 25 } },
];

export const fallbackInventory: InventoryItem[] = [];

export const fallbackTargets: CombatTarget[] = [
  { id: 2, name: 'Дарт Мол', level: 2, credits: 90, strength: 7, endurance: 5, luck: 3, agility: 6 },
  { id: 3, name: 'HK-47', level: 3, credits: 140, strength: 5, endurance: 8, luck: 2, agility: 4 },
];

export const fallbackChat: ChatMessage[] = [
  { id: 1, planetId: 1, characterId: 2, characterName: 'Портовый проныра', message: 'Слышал, цены в космопорте снова подняли.', createdAt: new Date().toISOString() },
  { id: 2, planetId: 1, characterId: 3, characterName: 'Мира', message: 'Сегодня в кантине жаркий стол.', createdAt: new Date().toISOString() },
];
