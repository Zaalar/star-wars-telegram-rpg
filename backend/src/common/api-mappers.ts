import { AuthenticatedUser } from '../modules/auth/auth.types';
import { Character } from '../modules/characters/characters.types';

type DbRecord = Record<string, any>;

export function toUserResponse(user: AuthenticatedUser) {
  return {
    id: user.id,
    telegramId: user.telegramId,
    username: user.username,
  };
}

export function toCharacterResponse(character: Character | DbRecord | null | undefined) {
  if (!character) {
    return null;
  }

  return {
    id: Number(character.id),
    userId: Number(character.user_id),
    planetId: Number(character.planet_id),
    name: character.name,
    level: character.level,
    exp: character.exp,
    energy: character.energy,
    maxEnergy: character.max_energy,
    hp: character.hp,
    maxHp: character.max_hp,
    credits: character.credits,
    premiumCurrency: character.premium_currency,
    alignment: character.alignment,
    strength: character.strength,
    endurance: character.endurance,
    luck: character.luck,
    agility: character.agility,
  };
}

export function toPlanetResponse(planet: DbRecord) {
  return {
    id: Number(planet.id),
    slug: planet.slug,
    name: planet.name,
    unlockLevel: planet.unlock_level,
    travelCost: planet.travel_cost,
    travelRiskChance: planet.travel_risk_chance,
    economyModifiers: planet.economy_modifiers ?? {},
  };
}

export function toJobResponse(job: DbRecord) {
  return {
    id: Number(job.id),
    planetId: Number(job.planet_id),
    name: job.name,
    description: job.description,
    energyCost: job.energy_cost,
    rewardMin: job.reward_min,
    rewardMax: job.reward_max,
    expReward: job.exp_reward,
    riskChance: job.risk_chance,
    hpRiskLoss: job.hp_risk_loss,
    alignmentDelta: job.alignment_delta,
  };
}

export function toItemResponse(item: DbRecord) {
  return {
    id: Number(item.id),
    planetId: item.planet_id === null || item.planet_id === undefined ? null : Number(item.planet_id),
    name: item.name,
    type: item.type,
    price: item.price,
    statBonuses: item.stat_bonuses ?? {},
  };
}

export function toInventoryItemResponse(item: DbRecord) {
  return {
    ...toItemResponse(item),
    inventoryId: Number(item.inventory_id ?? item.id),
    isEquipped: Boolean(item.is_equipped),
    equippedSlot: item.equipped_slot ?? null,
  };
}

export function toCombatTargetResponse(target: DbRecord) {
  return {
    id: Number(target.id),
    name: target.name,
    level: target.level,
    credits: target.credits,
    strength: target.strength,
    endurance: target.endurance,
    luck: target.luck,
    agility: target.agility,
  };
}

export function toBattleLogResponse(log: DbRecord) {
  const battleLog = log.battle_log ?? {};

  return {
    id: Number(log.id),
    attackerId: Number(log.attacker_id),
    defenderId: Number(log.defender_id),
    winnerId: Number(log.winner_id),
    stolenCredits: log.stolen_credits,
    battleLog,
    createdAt: log.created_at,
  };
}

export function toChatMessageResponse(message: DbRecord | null | undefined) {
  if (!message) {
    return null;
  }

  return {
    id: Number(message.id),
    planetId: Number(message.planet_id),
    characterId: Number(message.character_id),
    characterName: message.character_name,
    message: message.message,
    createdAt: message.created_at,
  };
}
