import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  AI_SUGGEST_SECTIONS,
  type AiSuggestSection,
} from '@scoutbook/types';

export class AiSuggestFieldsDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetProjectId!: number;

  @ApiProperty({ enum: AI_SUGGEST_SECTIONS })
  @IsIn(AI_SUGGEST_SECTIONS)
  section!: AiSuggestSection;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { title: '', problem: 'Need login' },
  })
  @IsObject()
  fields!: Record<string, string>;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  featureId?: number;

  @ApiPropertyOptional({ type: [Number], maxItems: 8 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @Type(() => Number)
  @IsInt({ each: true })
  referenceFeatureIds?: number[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  includeOtherProjects?: boolean;
}

export class AiSuggestReferenceDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  projectId!: number;

  @ApiProperty()
  title!: string;
}

export class AiSuggestFieldsResultDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  suggestions!: Record<string, string>;

  @ApiProperty({ type: [AiSuggestReferenceDto] })
  @ValidateNested({ each: true })
  @Type(() => AiSuggestReferenceDto)
  referencesUsed!: AiSuggestReferenceDto[];
}
