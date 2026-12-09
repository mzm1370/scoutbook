import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AiScoutingSuggestionDto {
  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  question!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  currentState!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  expected!: string;
}

export class AiApplyScoutingDto {
  @ApiProperty({ type: [AiScoutingSuggestionDto], maxItems: 5 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => AiScoutingSuggestionDto)
  suggestions!: AiScoutingSuggestionDto[];
}

export class AiSuggestScoutingResultDto {
  @ApiProperty({ type: [AiScoutingSuggestionDto] })
  suggestions!: AiScoutingSuggestionDto[];
}

export class AiApplyScoutingResultDto {
  @ApiProperty({ example: 2 })
  added!: number;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  rows!: unknown[];
}
