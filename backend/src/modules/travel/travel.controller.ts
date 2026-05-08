import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { toCharacterResponse, toPlanetResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { TravelDto } from './dto/travel.dto';
import { TravelService } from './travel.service';

@Controller('travel')
@UseGuards(TelegramAuthGuard)
export class TravelController {
  constructor(private readonly travelService: TravelService) {}

  @Post()
  async travel(@CurrentUser() user: AuthenticatedUser, @Body() body: TravelDto) {
    const result = await this.travelService.travel(user, body.planetId);
    return {
      ...result,
      destination: toPlanetResponse(result.destination),
      character: toCharacterResponse(result.character),
    };
  }
}
