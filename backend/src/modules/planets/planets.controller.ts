import { Controller, Get, UseGuards } from '@nestjs/common';
import { toPlanetResponse } from '../../common/api-mappers';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { PlanetsService } from './planets.service';

@Controller('planets')
@UseGuards(TelegramAuthGuard)
export class PlanetsController {
  constructor(private readonly planets: PlanetsService) {}

  @Get()
  async list() {
    const planets = await this.planets.list();
    return planets.map(toPlanetResponse);
  }
}
