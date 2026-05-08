import { Injectable } from '@nestjs/common';
import * as dotenv from 'dotenv';

dotenv.config();

@Injectable()
export class ConfigService {
  readonly port = Number(process.env.PORT ?? 3000);
  readonly databaseUrl = process.env.DATABASE_URL ?? '';
  readonly telegramBotToken = process.env.TELEGRAM_BOT_TOKEN ?? '';
  readonly devAuthEnabled = process.env.DEV_AUTH_ENABLED === 'true';

  requireDatabaseUrl(): string {
    if (!this.databaseUrl) {
      throw new Error('DATABASE_URL is required. Set it in backend/.env or the process environment.');
    }

    return this.databaseUrl;
  }
}
