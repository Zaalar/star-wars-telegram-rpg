import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class PazaakDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  bet?: number;

  @IsOptional()
  @IsIn(['start', 'status', 'stand', 'endTurn', 'draw', 'playSide', 'nextRound'])
  action?: 'start' | 'status' | 'stand' | 'endTurn' | 'draw' | 'playSide' | 'nextRound';

  @IsOptional()
  @IsInt()
  @Min(0)
  sideCardIndex?: number;

  @IsOptional()
  @IsIn(['npc', 'player'])
  opponentMode?: 'npc' | 'player';
}

export class SabaccDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  bet?: number;

  @IsOptional()
  @IsIn(['start', 'status', 'stand', 'drawSand', 'drawBlood', 'keepDraw', 'takeDraw', 'nextRound', 'useShiftToken'])
  action?: 'start' | 'status' | 'stand' | 'drawSand' | 'drawBlood' | 'keepDraw' | 'takeDraw' | 'nextRound' | 'useShiftToken';

  @IsOptional()
  @IsIn(['freeDraw', 'taxOpponent', 'refundChip'])
  shiftToken?: 'freeDraw' | 'taxOpponent' | 'refundChip';

  @IsOptional()
  @IsIn(['sand', 'blood'])
  suit?: 'sand' | 'blood';
}
