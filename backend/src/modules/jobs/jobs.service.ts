import { BadRequestException, Injectable } from '@nestjs/common';
import { QueryResultRow } from 'pg';
import { chance, randomInt } from '../../common/random';
import { DatabaseService } from '../../database/database.service';
import { AuthenticatedUser } from '../auth/auth.types';
import { CharactersService } from '../characters/characters.service';
import { assertFound } from '../../common/http-errors';
import {
  JOB_LUCKY_BONUS_CHANCE_PER_LUCK,
  JOB_LUCKY_BONUS_MAX,
  JOB_LUCKY_BONUS_MAX_CHANCE,
  JOB_LUCKY_BONUS_MIN,
} from '../../common/game-rules';

interface Job extends QueryResultRow {
  id: number;
  planet_id: number;
  name: string;
  description: string;
  energy_cost: number;
  reward_min: number;
  reward_max: number;
  exp_reward: number;
  risk_chance: number;
  hp_risk_loss: number;
  alignment_delta: number;
}

@Injectable()
export class JobsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly characters: CharactersService,
  ) {}

  async listForCurrentPlanet(user: AuthenticatedUser): Promise<Job[]> {
    const character = await this.characters.requireMine(user);
    const result = await this.db.query<Job>(
      'select * from jobs where planet_id = $1 order by energy_cost asc, id asc',
      [character.planet_id],
    );
    return result.rows;
  }

  async execute(user: AuthenticatedUser, jobId: number) {
    const character = await this.characters.requireMine(user);

    return this.db.transaction(async (client) => {
      const jobResult = await client.query<Job>(
        'select * from jobs where id = $1 and planet_id = $2',
        [jobId, character.planet_id],
      );
      const job = assertFound(jobResult.rows[0], 'Работа не найдена на текущей планете');

      const locked = await client.query<{
        id: number;
        energy: number;
        hp: number;
        luck: number;
      }>('select id, energy, hp, luck from characters where id = $1 for update', [character.id]);
      const current = assertFound(locked.rows[0], 'Персонаж не найден');

      if (current.energy < job.energy_cost) {
        throw new BadRequestException('Недостаточно энергии');
      }

      const luckyChance = Math.min(JOB_LUCKY_BONUS_MAX_CHANCE, current.luck * JOB_LUCKY_BONUS_CHANCE_PER_LUCK);
      const luckyBonus = chance(luckyChance) ? randomInt(JOB_LUCKY_BONUS_MIN, JOB_LUCKY_BONUS_MAX) : 0;
      const credits = randomInt(job.reward_min, job.reward_max) + luckyBonus;
      const riskHappened = chance(job.risk_chance);
      const hpLoss = riskHappened ? job.hp_risk_loss : 0;

      const updated = await client.query(
        `
          update characters
          set
            energy = energy - $2,
            hp = greatest(0, hp - $3),
            credits = credits + $4,
            exp = exp + $5,
            alignment = alignment + $6,
            level = greatest(level, 1 + floor((exp + $5) / 1000)::int)
          where id = $1
          returning *
        `,
        [character.id, job.energy_cost, hpLoss, credits, job.exp_reward, job.alignment_delta],
      );

      return {
        job,
        rewards: {
          credits,
          exp: job.exp_reward,
          alignment: job.alignment_delta,
          luckyBonus,
          luckyChance,
        },
        risk: {
          happened: riskHappened,
          hpLoss,
        },
        character: updated.rows[0],
      };
    });
  }
}
