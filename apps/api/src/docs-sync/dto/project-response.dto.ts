import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { DocsSyncAuthMode } from '@scoutbook/types';

export class ProjectResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Storefront' })
  name!: string;

  @ApiProperty({ example: 'https://github.com/acme/app' })
  repoUrl!: string;

  @ApiProperty({ enum: ['PAT', 'GITHUB_APP'] })
  authMode!: DocsSyncAuthMode;

  @ApiProperty()
  hasToken!: boolean;

  @ApiPropertyOptional({ nullable: true })
  tokenLastFour!: string | null;

  @ApiPropertyOptional({ nullable: true })
  githubAppId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  githubInstallationId!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiPropertyOptional({ nullable: true })
  lastSyncAt!: string | null;

  @ApiPropertyOptional({ nullable: true })
  lastPrUrl!: string | null;
}
