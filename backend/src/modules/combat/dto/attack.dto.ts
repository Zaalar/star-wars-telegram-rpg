import { IsInt, Min } from 'class-validator';

export class AttackDto {
  @IsInt()
  @Min(1)
  defenderId!: number;
}
