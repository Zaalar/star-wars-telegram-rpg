import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class PostLocalMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(280)
  message!: string;
}
