import { BadRequestException, Injectable } from '@nestjs/common';
import { QueryResultRow } from 'pg';
import { assertFound, assertValid } from '../../common/http-errors';
import { normalizeStatBonuses } from '../../common/game-rules';
import { DatabaseService } from '../../database/database.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { CharactersService } from '../characters/characters.service';

interface Item extends QueryResultRow {
  id: number;
  name: string;
  type: 'weapon' | 'armor' | 'consumable';
  price: number;
  stat_bonuses: Record<string, number>;
  planet_id: number | null;
}

@Injectable()
export class ShopService {
  constructor(
    private readonly db: DatabaseService,
    private readonly characters: CharactersService,
  ) {}

  async list(user: AuthenticatedUser) {
    const character = await this.characters.requireMine(user);
    const result = await this.db.query<Item>(
      `
        select * from items
        where planet_id is null or planet_id = $1
        order by type, price asc
      `,
      [character.planet_id],
    );
    return result.rows;
  }

  async inventory(user: AuthenticatedUser) {
    const character = await this.characters.requireMine(user);
    const result = await this.db.query(
      `
        select inventory.id as inventory_id, inventory.is_equipped, inventory.equipped_slot, items.*
        from inventory
        join items on items.id = inventory.item_id
        where inventory.character_id = $1
        order by inventory.created_at desc
      `,
      [character.id],
    );
    return result.rows;
  }

  async buy(user: AuthenticatedUser, itemId: number) {
    const character = await this.characters.requireMine(user);

    return this.db.transaction(async (client) => {
      const itemResult = await client.query<Item>('select * from items where id = $1', [itemId]);
      const item = assertFound(itemResult.rows[0], 'Предмет не найден');
      assertValid(item.planet_id === null || item.planet_id === character.planet_id, 'Этот предмет здесь не продаётся');

      const locked = await client.query<{ credits: number }>(
        'select credits from characters where id = $1 for update',
        [character.id],
      );
      const current = assertFound(locked.rows[0], 'Персонаж не найден');
      if (current.credits < item.price) {
        throw new BadRequestException('Недостаточно кредитов');
      }

      await client.query('update characters set credits = credits - $2 where id = $1', [
        character.id,
        item.price,
      ]);
      const inventory = await client.query(
        'insert into inventory (character_id, item_id) values ($1, $2) returning *',
        [character.id, item.id],
      );

      return { item, inventory: inventory.rows[0] };
    });
  }

  async equip(user: AuthenticatedUser, inventoryId: number) {
    const character = await this.characters.requireMine(user);

    return this.db.transaction(async (client) => {
      const inventoryResult = await client.query<{
        inventory_id: number;
        item_id: number;
        type: string;
      }>(
        `
          select inventory.id as inventory_id, items.id as item_id, items.type
          from inventory
          join items on items.id = inventory.item_id
          where inventory.id = $1 and inventory.character_id = $2
        `,
        [inventoryId, character.id],
      );
      const inventory = assertFound(inventoryResult.rows[0], 'Предмет в инвентаре не найден');
      assertValid(inventory.type === 'weapon' || inventory.type === 'armor', 'Экипировать можно только оружие и броню');

      await client.query(
        'update inventory set is_equipped = false, equipped_slot = null where character_id = $1 and equipped_slot = $2',
        [character.id, inventory.type],
      );
      const equipped = await client.query(
        'update inventory set is_equipped = true, equipped_slot = $2 where id = $1 returning *',
        [inventory.inventory_id, inventory.type],
      );

      return equipped.rows[0];
    });
  }

  async useConsumable(user: AuthenticatedUser, inventoryId: number) {
    const character = await this.characters.requireMine(user);

    return this.db.transaction(async (client) => {
      const itemResult = await client.query<{
        inventory_id: number;
        stat_bonuses: Record<string, number>;
        type: string;
      }>(
        `
          select inventory.id as inventory_id, items.type, items.stat_bonuses
          from inventory
          join items on items.id = inventory.item_id
          where inventory.id = $1 and inventory.character_id = $2
          for update
        `,
        [inventoryId, character.id],
      );
      const item = assertFound(itemResult.rows[0], 'Расходник не найден');
      assertValid(item.type === 'consumable', 'Предмет не является расходником');

      const bonuses = normalizeStatBonuses(item.stat_bonuses);
      const energy = bonuses.energy ?? 0;
      const hp = bonuses.hp ?? 0;
      assertValid(energy > 0 || hp > 0, 'У расходника нет применимого эффекта');
      const updated = await client.query(
        `
          update characters
          set energy = least(max_energy, energy + $2), hp = least(max_hp, hp + $3)
          where id = $1
          returning *
        `,
        [character.id, energy, hp],
      );
      await client.query('delete from inventory where id = $1', [inventoryId]);

      return updated.rows[0];
    });
  }
}
