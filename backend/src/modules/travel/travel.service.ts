import { BadRequestException, Injectable } from '@nestjs/common';
import { chance } from '../../common/random';
import { assertFound, assertValid } from '../../common/http-errors';
import { DatabaseService } from '../../database/database.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { CharactersService } from '../characters/characters.service';

@Injectable()
export class TravelService {
  constructor(
    private readonly db: DatabaseService,
    private readonly characters: CharactersService,
  ) {}

  async travel(user: AuthenticatedUser, planetId: number) {
    const character = await this.characters.requireMine(user);
    assertValid(character.planet_id !== planetId, 'Персонаж уже находится на этой планете');

    return this.db.transaction(async (client) => {
      const planetResult = await client.query<{
        id: number;
        name: string;
        travel_cost: number;
        travel_risk_chance: number;
        unlock_level: number;
      }>('select id, name, travel_cost, travel_risk_chance, unlock_level from planets where id = $1', [planetId]);
      const planet = assertFound(planetResult.rows[0], 'Планета назначения не найдена');
      assertValid(character.level >= planet.unlock_level, 'Уровень персонажа слишком низкий для этой планеты');

      const locked = await client.query<{ credits: number; hp: number }>(
        'select credits, hp from characters where id = $1 for update',
        [character.id],
      );
      const current = assertFound(locked.rows[0], 'Персонаж не найден');
      if (current.credits < planet.travel_cost) {
        throw new BadRequestException('Недостаточно кредитов для перелёта');
      }

      const riskHappened = chance(planet.travel_risk_chance);
      const hpLoss = riskHappened ? 10 : 0;
      const updated = await client.query(
        `
          update characters
          set planet_id = $2, credits = credits - $3, hp = greatest(0, hp - $4)
          where id = $1
          returning *
        `,
        [character.id, planet.id, planet.travel_cost, hpLoss],
      );

      return {
        destination: planet,
        cost: planet.travel_cost,
        risk: { happened: riskHappened, hpLoss },
        character: updated.rows[0],
      };
    });
  }
}
