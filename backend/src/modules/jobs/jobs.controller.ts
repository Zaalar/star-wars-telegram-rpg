import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { toCharacterResponse, toJobResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { ExecuteJobDto } from './dto/execute-job.dto';
import { JobsService } from './jobs.service';

@Controller('jobs')
@UseGuards(TelegramAuthGuard)
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    const jobs = await this.jobs.listForCurrentPlanet(user);
    return jobs.map(toJobResponse);
  }

  @Post('execute')
  async execute(@CurrentUser() user: AuthenticatedUser, @Body() body: ExecuteJobDto) {
    const result = await this.jobs.execute(user, body.jobId);
    return {
      ...result,
      job: toJobResponse(result.job),
      character: toCharacterResponse(result.character),
    };
  }
}
