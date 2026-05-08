import { Module } from '@nestjs/common';
import { CharactersModule } from '../characters/characters.module';
import { CombatController } from './combat.controller';
import { CombatService } from './combat.service';

@Module({
  imports: [CharactersModule],
  controllers: [CombatController],
  providers: [CombatService],
})
export class CombatModule {}
