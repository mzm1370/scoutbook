import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class UpsertAiConnectionDto {
  @ApiProperty({
    example: 'xai-...',
    minLength: 8,
    maxLength: 500,
    description: 'SpaceXSI (xAI) API key — never returned after save',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(500)
  apiKey!: string;
}
