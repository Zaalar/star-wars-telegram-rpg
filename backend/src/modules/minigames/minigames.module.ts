import { Module } from '@nestjs/common';
import { CharactersModule } from '../characters/characters.module';
import { MinigamesController } from './minigames.controller';
import { MinigamesService } from './minigames.service';

@Module({
  imports: [CharactersModule],
  controllers: [MinigamesController],
  providers: [MinigamesService],
})
export class MinigamesModule {}
