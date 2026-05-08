import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { toCharacterResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { PazaakDto, SabaccDto } from './dto/minigames.dto';
import { MinigamesService } from './minigames.service';

@Controller('minigames')
@UseGuards(TelegramAuthGuard)
export class MinigamesController {
  constructor(private readonly minigames: MinigamesService) {}

  @Post('pazaak')
  async pazaak(@CurrentUser() user: AuthenticatedUser, @Body() body: PazaakDto) {
    const result = await this.minigames.playPazaak(user, body.bet, body.action, body.sideCardIndex, body.opponentMode);
    return { ...result, character: toCharacterResponse(result.character) };
  }

  @Post('sabacc')
  async sabacc(@CurrentUser() user: AuthenticatedUser, @Body() body: SabaccDto) {
    const result = await this.minigames.playSabacc(user, body.bet, body.action, body.shiftToken, body.suit);
    return { ...result, character: toCharacterResponse(result.character) };
  }
}
