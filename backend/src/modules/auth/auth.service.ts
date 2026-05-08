import { Injectable, UnauthorizedException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { ConfigService } from '../../config/config.service';
import { AuthenticatedUser } from './auth.types';
import { parseAndVerifyTelegramInitData } from './telegram-init-data';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  async authenticate(initData: string | undefined, devTelegramId?: string): Promise<AuthenticatedUser> {
    const parsed = initData
      ? parseAndVerifyTelegramInitData(initData, this.config.telegramBotToken)
      : { ok: false as const, reason: 'x-telegram-init-data header is missing' };
    const devProfile = this.getDevProfile(devTelegramId);
    const resolvedProfile = parsed.ok ? parsed.profile : devProfile;
    const authFailureReason = parsed.ok ? 'Telegram initData was accepted' : parsed.reason;

    if (!resolvedProfile) {
      throw new UnauthorizedException(`${authFailureReason}. Valid Telegram initData is required.`);
    }

    const result = await this.db.query<{
      id: number;
      telegram_id: string;
      username: string | null;
    }>(
      `
        insert into users (telegram_id, username)
        values ($1, $2)
        on conflict (telegram_id)
        do update set username = excluded.username
        returning id, telegram_id, username
      `,
      [resolvedProfile.telegramId, resolvedProfile.username],
    );

    const user = result.rows[0];
    if (!user) {
      throw new UnauthorizedException('Unable to authenticate Telegram user');
    }

    return {
      id: user.id,
      telegramId: user.telegram_id,
      username: user.username,
    };
  }

  private getDevProfile(devTelegramId?: string) {
    if (!this.config.devAuthEnabled || !devTelegramId) {
      return null;
    }

    return {
      telegramId: devTelegramId,
      username: `dev_${devTelegramId}`,
    };
  }
}
