import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { toCharacterResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { CharactersService } from './characters.service';
import { CreateCharacterDto } from './dto/create-character.dto';

@Controller('characters')
@UseGuards(TelegramAuthGuard)
export class CharactersController {
  constructor(private readonly characters: CharactersService) {}

  @Get('me')
  async me(@CurrentUser() user: AuthenticatedUser) {
    return toCharacterResponse(await this.characters.getMine(user));
  }

  @Post()
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCharacterDto) {
    return toCharacterResponse(await this.characters.create(user, dto));
  }
}
