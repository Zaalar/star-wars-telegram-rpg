import { Controller, Get, Headers, UseGuards } from '@nestjs/common';
import { toUserResponse } from '../../common/api-mappers';
import { CurrentUser } from './current-user.decorator';
import { AuthenticatedUser } from './auth.types';
import { TelegramAuthGuard } from './telegram-auth.guard';

@Controller('auth')
export class AuthController {
  @Get('me')
  @UseGuards(TelegramAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return { user: toUserResponse(user) };
  }
}
