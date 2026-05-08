import { IsInt, IsNotEmpty, IsString, Length, Max, Min } from 'class-validator';

export class CreateCharacterDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 32)
  name!: string;

  @IsInt()
  @Min(1)
  planetId!: number;

  @IsInt()
  @Min(1)
  @Max(15)
  strength!: number;

  @IsInt()
  @Min(1)
  @Max(15)
  endurance!: number;

  @IsInt()
  @Min(1)
  @Max(15)
  luck!: number;

  @IsInt()
  @Min(1)
  @Max(15)
  agility!: number;
}
