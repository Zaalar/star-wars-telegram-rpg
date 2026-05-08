import { BadRequestException, Injectable } from '@nestjs/common';
import { QueryResultRow } from 'pg';
import { randomInt } from '../../common/random';
import { assertFound, assertValid } from '../../common/http-errors';
import { DatabaseService } from '../../database/database.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { CharactersService } from '../characters/characters.service';
import { PVP_MAX_ROUNDS, pvpStolenCredits } from '../../common/game-rules';

interface Combatant extends QueryResultRow {
  id: number;
  name: string;
  user_id: number;
  planet_id: number;
  level: number;
  hp: number;
  max_hp: number;
  credits: number;
  strength: number;
  endurance: number;
  luck: number;
  agility: number;
  attack_bonus: number;
  armor_bonus: number;
  strength_bonus: number;
  endurance_bonus: number;
  luck_bonus: number;
  agility_bonus: number;
}

@Injectable()
export class CombatService {
  constructor(
    private readonly db: DatabaseService,
    private readonly characters: CharactersService,
  ) {}

  async targets(user: AuthenticatedUser) {
    const character = await this.characters.requireMine(user);
    const result = await this.db.query(
      `
        select id, name, level, credits, strength, endurance, luck, agility
        from characters
        where planet_id = $1 and id <> $2
        order by level asc, id asc
        limit 25
      `,
      [character.planet_id, character.id],
    );
    return result.rows;
  }

  async attack(user: AuthenticatedUser, defenderId: number) {
    const attackerBase = await this.characters.requireMine(user);
    assertValid(attackerBase.id !== defenderId, 'Персонаж не может атаковать самого себя');

    return this.db.transaction(async (client) => {
      const attacker = assertFound(
        (await this.loadCombatant(client, attackerBase.id)).rows[0],
        'Атакующий не найден',
      );
      const defender = assertFound(
        (await this.loadCombatant(client, defenderId)).rows[0],
        'Защитник не найден',
      );

      assertValid(attacker.planet_id === defender.planet_id, 'Цель находится на другой планете');
      if (attacker.hp <= 0) {
        throw new BadRequestException('Перед боем нужно восстановить здоровье');
      }

      const battle = this.resolveBattle(attacker, defender);
      const stolenCredits = battle.winnerId === attacker.id ? pvpStolenCredits(defender.credits) : 0;

      if (stolenCredits > 0) {
        await client.query('update characters set credits = credits + $2 where id = $1', [
          attacker.id,
          stolenCredits,
        ]);
        await client.query('update characters set credits = credits - $2 where id = $1', [
          defender.id,
          stolenCredits,
        ]);
      }

      const log = await client.query(
        `
          insert into combat_logs (
            attacker_id, defender_id, winner_id, stolen_credits, battle_log
          )
          values ($1, $2, $3, $4, $5)
          returning *
        `,
        [attacker.id, defender.id, battle.winnerId, stolenCredits, JSON.stringify(battle)],
      );

      return {
        ...log.rows[0],
        battle_log: battle,
      };
    });
  }

  async logs(user: AuthenticatedUser) {
    const character = await this.characters.requireMine(user);
    const result = await this.db.query(
      `
        select *
        from combat_logs
        where attacker_id = $1 or defender_id = $1
        order by created_at desc
        limit 25
      `,
      [character.id],
    );
    return result.rows;
  }

  private loadCombatant(client: { query: DatabaseService['query'] }, id: number) {
    return client.query<Combatant>(
      `
        select
          locked_character.*,
          coalesce((
            select sum(coalesce((items.stat_bonuses->>'attack')::int, 0))
            from inventory
            join items on items.id = inventory.item_id
            where inventory.character_id = locked_character.id
              and inventory.is_equipped = true
          ), 0) as attack_bonus,
          coalesce((
            select sum(coalesce((items.stat_bonuses->>'armor')::int, 0))
            from inventory
            join items on items.id = inventory.item_id
            where inventory.character_id = locked_character.id
              and inventory.is_equipped = true
          ), 0) as armor_bonus
          ,
          coalesce((
            select sum(coalesce((items.stat_bonuses->>'strength')::int, 0))
            from inventory
            join items on items.id = inventory.item_id
            where inventory.character_id = locked_character.id
              and inventory.is_equipped = true
          ), 0) as strength_bonus,
          coalesce((
            select sum(coalesce((items.stat_bonuses->>'endurance')::int, 0))
            from inventory
            join items on items.id = inventory.item_id
            where inventory.character_id = locked_character.id
              and inventory.is_equipped = true
          ), 0) as endurance_bonus,
          coalesce((
            select sum(coalesce((items.stat_bonuses->>'luck')::int, 0))
            from inventory
            join items on items.id = inventory.item_id
            where inventory.character_id = locked_character.id
              and inventory.is_equipped = true
          ), 0) as luck_bonus,
          coalesce((
            select sum(coalesce((items.stat_bonuses->>'agility')::int, 0))
            from inventory
            join items on items.id = inventory.item_id
            where inventory.character_id = locked_character.id
              and inventory.is_equipped = true
          ), 0) as agility_bonus
        from (
          select *
          from characters
          where id = $1
          for update
        ) as locked_character
      `,
      [id],
    );
  }

  private resolveBattle(attacker: Combatant, defender: Combatant) {
    let attackerHp = attacker.max_hp + (attacker.endurance + attacker.endurance_bonus) * 5;
    let defenderHp = defender.max_hp + (defender.endurance + defender.endurance_bonus) * 5;
    const rounds = [];

    for (let round = 1; round <= PVP_MAX_ROUNDS && attackerHp > 0 && defenderHp > 0; round += 1) {
      const attackerDamage = this.damage(attacker, defender);
      defenderHp = Math.max(0, defenderHp - attackerDamage);
      rounds.push({
        round,
        actorId: attacker.id,
        targetId: defender.id,
        action: 'strike',
        damage: attackerDamage,
        targetHp: defenderHp,
      });

      if (defenderHp <= 0) {
        break;
      }

      const defenderDamage = this.damage(defender, attacker);
      attackerHp = Math.max(0, attackerHp - defenderDamage);
      rounds.push({
        round,
        actorId: defender.id,
        targetId: attacker.id,
        action: 'counter',
        damage: defenderDamage,
        targetHp: attackerHp,
      });
    }

    const winnerId = defenderHp <= 0 || attackerHp >= defenderHp ? attacker.id : defender.id;

    return {
      attacker: { id: attacker.id, name: attacker.name },
      defender: { id: defender.id, name: defender.name },
      winnerId,
      rounds,
      finalHp: {
        [attacker.id]: attackerHp,
        [defender.id]: defenderHp,
      },
    };
  }

  private damage(actor: Combatant, target: Combatant): number {
    const strength = actor.strength + actor.strength_bonus;
    const agility = actor.agility + actor.agility_bonus;
    const luck = actor.luck + actor.luck_bonus;
    const endurance = target.endurance + target.endurance_bonus;
    const offense = strength * 2 + agility + actor.attack_bonus;
    const defense = endurance + target.armor_bonus;
    const crit = randomInt(1, 100) <= luck * 2 ? 1.75 : 1;
    return Math.max(1, Math.round((offense + randomInt(3, 12) - defense) * crit));
  }
}
