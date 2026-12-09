import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, MaxLength, MinLength, Min } from 'class-validator';
import type { FeatureProcessTrack, RiskTier } from '@scoutbook/types';

export class CreateFeatureDto {
  @ApiProperty({ example: 1, description: 'Owning Project id (RFC 0043)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  projectId!: number;

  @ApiProperty({ example: 'GitHub Docs Sync', maxLength: 200 })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    example: 'Decisions never land in the target repo docs/ folder.',
    maxLength: 500,
    description: 'One or two short sentences — enough to start, deepen later.',
  })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  problem!: string;

  @ApiProperty({ enum: ['P1', 'P2', 'P3'], example: 'P2' })
  @IsIn(['P1', 'P2', 'P3'])
  riskTier!: RiskTier;

  @ApiProperty({
    enum: ['LIGHT', 'RFC'],
    example: 'RFC',
    description: 'Light = no written RFC; RFC = Accepted design doc required',
  })
  @IsIn(['LIGHT', 'RFC'])
  processTrack!: FeatureProcessTrack;
}
