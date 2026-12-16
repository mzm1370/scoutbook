import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ProjectImportSuggestionDto {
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

export class ApplyProjectImportDto {
  @ApiProperty({ example: 1, description: 'Owning Project id (RFC 0043)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  projectId!: number;

  @ApiProperty({ example: 'https://github.com/owner/repo', maxLength: 300 })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  repoUrl!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  problem?: string;

  @ApiPropertyOptional({ enum: ['P1', 'P2', 'P3'] })
  @IsOptional()
  @IsIn(['P1', 'P2', 'P3'])
  riskTier?: 'P1' | 'P2' | 'P3';

  @ApiPropertyOptional({ enum: ['LIGHT', 'RFC'] })
  @IsOptional()
  @IsIn(['LIGHT', 'RFC'])
  processTrack?: 'LIGHT' | 'RFC';

  @ApiProperty({ type: [ProjectImportSuggestionDto], maxItems: 8 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ProjectImportSuggestionDto)
  suggestions!: ProjectImportSuggestionDto[];

  @ApiPropertyOptional({
    description: 'HITL stage drafts echoed back on Apply (RFC 0045)',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsOptional()
  stageDrafts?: {
    rfcSummary?: string;
    uxHappy?: string;
    testPlanNotes?: string;
    implementationSummary?: string;
  };
}
