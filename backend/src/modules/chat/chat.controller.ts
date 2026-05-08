import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { toChatMessageResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { ChatService } from './chat.service';
import { PostLocalMessageDto } from './dto/post-local-message.dto';

@Controller('chat')
@UseGuards(TelegramAuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get('local')
  async list(@CurrentUser() user: AuthenticatedUser) {
    const messages = await this.chat.listLocal(user);
    return messages.map(toChatMessageResponse);
  }

  @Post('local')
  async post(@CurrentUser() user: AuthenticatedUser, @Body() body: PostLocalMessageDto) {
    return toChatMessageResponse(await this.chat.postLocal(user, body.message));
  }
}
