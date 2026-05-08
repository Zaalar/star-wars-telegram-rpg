import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { assertFound } from '../../common/http-errors';

export interface Planet {
  id: number;
  name: string;
  slug: string;
  travel_cost: number;
  travel_risk_chance: number;
  economy_modifiers: Record<string, number>;
}

@Injectable()
export class PlanetsService {
  constructor(private readonly db: DatabaseService) {}

  async list(): Promise<Planet[]> {
    const result = await this.db.query<Planet>(
      'select * from planets order by unlock_level asc, id asc',
    );
    return result.rows;
  }

  async getById(id: number): Promise<Planet> {
    const result = await this.db.query<Planet>('select * from planets where id = $1', [id]);
    return assertFound(result.rows[0], 'Planet not found');
  }
}
