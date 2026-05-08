import { Module } from '@nestjs/common';
import { CharactersModule } from '../characters/characters.module';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [CharactersModule],
  controllers: [JobsController],
  providers: [JobsService],
})
export class JobsModule {}
