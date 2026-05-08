import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { CharactersModule } from './modules/characters/characters.module';
import { ChatModule } from './modules/chat/chat.module';
import { CombatModule } from './modules/combat/combat.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { MinigamesModule } from './modules/minigames/minigames.module';
import { PlanetsModule } from './modules/planets/planets.module';
import { ShopModule } from './modules/shop/shop.module';
import { TravelModule } from './modules/travel/travel.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    HealthModule,
    AuthModule,
    PlanetsModule,
    CharactersModule,
    JobsModule,
    ShopModule,
    TravelModule,
    CombatModule,
    MinigamesModule,
    ChatModule,
  ],
})
export class AppModule {}
