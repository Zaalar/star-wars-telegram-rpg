export const STARTING_STAT_POINTS = 20;
export const MIN_STARTING_STAT = 1;
export const MAX_STARTING_STAT = 15;

export const STARTING_CREDITS = 250;
export const BASE_MAX_ENERGY = 100;
export const ENERGY_REGEN_SECONDS = 360;
export const ENERGY_REGEN_AMOUNT = 1;

export const BASE_HP = 80;
export const HP_PER_ENDURANCE = 10;

export const EXP_PER_LEVEL = 1000;

export const JOB_LUCKY_BONUS_MAX_CHANCE = 30;
export const JOB_LUCKY_BONUS_CHANCE_PER_LUCK = 2;
export const JOB_LUCKY_BONUS_MIN = 10;
export const JOB_LUCKY_BONUS_MAX = 35;

export const PVP_MAX_ROUNDS = 12;
export const PVP_STEAL_PERCENT = 0.1;
export const PVP_STEAL_MIN = 20;
export const PVP_STEAL_MAX = 75;

export type StatBonusKey = 'attack' | 'armor' | 'strength' | 'endurance' | 'luck' | 'agility' | 'hp' | 'energy';
export type StatBonuses = Partial<Record<StatBonusKey, number>>;

export function maxHpFromEndurance(endurance: number): number {
  return BASE_HP + endurance * HP_PER_ENDURANCE;
}

export function levelFromExp(exp: number): number {
  return Math.max(1, 1 + Math.floor(exp / EXP_PER_LEVEL));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function pvpStolenCredits(defenderCredits: number): number {
  if (defenderCredits <= 0) {
    return 0;
  }

  const scaled = Math.floor(defenderCredits * PVP_STEAL_PERCENT);
  return Math.min(defenderCredits, clamp(scaled, PVP_STEAL_MIN, PVP_STEAL_MAX));
}

export function normalizeStatBonuses(raw: unknown): StatBonuses {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const allowedKeys: StatBonusKey[] = ['attack', 'armor', 'strength', 'endurance', 'luck', 'agility', 'hp', 'energy'];
  const bonuses: StatBonuses = {};

  for (const key of allowedKeys) {
    const value = (raw as Record<string, unknown>)[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      bonuses[key] = Math.trunc(value);
    }
  }

  return bonuses;
}
