import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthenticatedUser } from './auth.types';

type RequestWithAuthHeaders = {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
};

@Injectable()
export class TelegramAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuthHeaders>();
    const initData = this.header(request, 'x-telegram-init-data');
    const devTelegramId = this.header(request, 'x-dev-telegram-id');

    request.user = await this.auth.authenticate(initData, devTelegramId);
    return true;
  }

  private header(request: RequestWithAuthHeaders, name: string): string | undefined {
    const value = request.headers[name];
    return Array.isArray(value) ? value[0] : value;
  }
}
