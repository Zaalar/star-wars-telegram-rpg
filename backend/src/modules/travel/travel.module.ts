import { Module } from '@nestjs/common';
import { CharactersModule } from '../characters/characters.module';
import { TravelController } from './travel.controller';
import { TravelService } from './travel.service';

@Module({
  imports: [CharactersModule],
  controllers: [TravelController],
  providers: [TravelService],
})
export class TravelModule {}
