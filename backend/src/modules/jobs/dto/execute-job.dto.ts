import { IsInt, Min } from 'class-validator';

export class ExecuteJobDto {
  @IsInt()
  @Min(1)
  jobId!: number;
}
