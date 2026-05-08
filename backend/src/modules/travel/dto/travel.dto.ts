import { IsInt, Min } from 'class-validator';

export class TravelDto {
  @IsInt()
  @Min(1)
  planetId!: number;
}
