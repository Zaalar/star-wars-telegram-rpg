import { Module } from '@nestjs/common';
import { CharactersModule } from '../characters/characters.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [CharactersModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
