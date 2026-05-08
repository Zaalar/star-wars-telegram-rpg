import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { toBattleLogResponse, toCombatTargetResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { AttackDto } from './dto/attack.dto';
import { CombatService } from './combat.service';

@Controller('combat')
@UseGuards(TelegramAuthGuard)
export class CombatController {
  constructor(private readonly combat: CombatService) {}

  @Get('targets')
  async targets(@CurrentUser() user: AuthenticatedUser) {
    const targets = await this.combat.targets(user);
    return targets.map(toCombatTargetResponse);
  }

  @Post('attack')
  async attack(@CurrentUser() user: AuthenticatedUser, @Body() body: AttackDto) {
    return toBattleLogResponse(await this.combat.attack(user, body.defenderId));
  }

  @Get('logs')
  async logs(@CurrentUser() user: AuthenticatedUser) {
    const logs = await this.combat.logs(user);
    return logs.map(toBattleLogResponse);
  }
}
