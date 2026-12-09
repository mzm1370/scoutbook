import { ApiProperty } from '@nestjs/swagger';
import { AI_PROVIDERS, type AiProvider } from '@scoutbook/types';

export class AiConnectionResponseDto {
  @ApiProperty({ example: true })
  configured!: boolean;

  @ApiProperty({ enum: AI_PROVIDERS, example: 'XAI' })
  provider!: AiProvider;

  @ApiProperty({ example: true })
  hasKey!: boolean;

  @ApiProperty({ nullable: true, example: 'abcd' })
  apiKeyLastFour!: string | null;

  @ApiProperty({ nullable: true, example: '2026-12-07T12:00:00.000Z' })
  updatedAt!: string | null;
}
