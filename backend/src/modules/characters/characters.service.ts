import { BadRequestException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { assertFound, assertValid } from '../../common/http-errors';
import { AuthenticatedUser } from '../auth/auth.types';
import { CreateCharacterDto } from './dto/create-character.dto';
import { Character } from './characters.types';
import {
  BASE_MAX_ENERGY,
  ENERGY_REGEN_AMOUNT,
  ENERGY_REGEN_SECONDS,
  MAX_STARTING_STAT,
  MIN_STARTING_STAT,
  STARTING_CREDITS,
  STARTING_STAT_POINTS,
  maxHpFromEndurance,
} from '../../common/game-rules';

@Injectable()
export class CharactersService {
  constructor(private readonly db: DatabaseService) {}

  async getMine(user: AuthenticatedUser): Promise<Character | null> {
    await this.regenerateEnergy(user.id);
    const result = await this.db.query<Character>(
      'select * from characters where user_id = $1',
      [user.id],
    );
    return result.rows[0] ?? null;
  }

  async requireMine(user: AuthenticatedUser): Promise<Character> {
    const character = await this.getMine(user);
    return assertFound(character ?? undefined, 'Персонаж ещё не создан');
  }

  async create(user: AuthenticatedUser, dto: CreateCharacterDto): Promise<Character> {
    this.validateCreateDto(dto);

    return this.db.transaction(async (client) => {
      const existing = await client.query<Character>(
        'select * from characters where user_id = $1',
        [user.id],
      );

      if (existing.rows[0]) {
        throw new BadRequestException('Для одного Telegram-аккаунта разрешён только один персонаж');
      }

      const planet = await client.query('select id from planets where id = $1', [dto.planetId]);
      assertFound(planet.rows[0], 'Стартовая планета не найдена');

      const maxHp = maxHpFromEndurance(dto.endurance);
      const created = await client.query<Character>(
        `
          insert into characters (
            user_id, name, planet_id, strength, endurance, luck, agility,
            max_hp, hp, max_energy, energy, credits
          )
          values ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9, $9, $10)
          returning *
        `,
        [
          user.id,
          dto.name.trim(),
          dto.planetId,
          dto.strength,
          dto.endurance,
          dto.luck,
          dto.agility,
          maxHp,
          BASE_MAX_ENERGY,
          STARTING_CREDITS,
        ],
      );

      return assertFound(created.rows[0], 'Персонаж не был создан');
    });
  }

  async addRewards(characterId: number, credits: number, exp: number, alignment: number): Promise<Character> {
    const result = await this.db.query<Character>(
      `
        update characters
        set
          credits = credits + $2,
          exp = exp + $3,
          alignment = alignment + $4,
          level = greatest(level, 1 + floor((exp + $3) / 1000)::int)
        where id = $1
        returning *
      `,
      [characterId, credits, exp, alignment],
    );

    return assertFound(result.rows[0], 'Персонаж не найден');
  }

  private async regenerateEnergy(userId: number): Promise<void> {
    await this.db.query(
      `
        with regen as (
          select
            id,
            least(
              max_energy - energy,
              floor(extract(epoch from (now() - energy_updated_at)) / $2)::int * $3
            ) as gained
          from characters
          where user_id = $1
            and energy < max_energy
        )
        update characters
        set
          energy = characters.energy + regen.gained,
          energy_updated_at =
            case
              when characters.energy + regen.gained >= characters.max_energy then now()
              else characters.energy_updated_at + ((regen.gained / $3) * $2) * interval '1 second'
            end
        from regen
        where characters.id = regen.id
          and regen.gained > 0
      `,
      [userId, ENERGY_REGEN_SECONDS, ENERGY_REGEN_AMOUNT],
    );
  }

  private validateCreateDto(dto: CreateCharacterDto): void {
    assertValid(Boolean(dto.name?.trim()), 'Имя персонажа обязательно');
    assertValid(dto.name.trim().length <= 32, 'Имя персонажа должно быть не длиннее 32 символов');

    const stats = [dto.strength, dto.endurance, dto.luck, dto.agility];
    assertValid(stats.every(Number.isInteger), 'Характеристики должны быть целыми числами');
    assertValid(stats.every((stat) => stat >= MIN_STARTING_STAT), 'Каждая характеристика должна быть не меньше 1');
    assertValid(stats.every((stat) => stat <= MAX_STARTING_STAT), `Каждая характеристика должна быть не больше ${MAX_STARTING_STAT}`);
    assertValid(
      stats.reduce((sum, stat) => sum + stat, 0) === STARTING_STAT_POINTS,
      `Сумма стартовых характеристик должна быть ${STARTING_STAT_POINTS}`,
    );
  }
}
