import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  DOCS_SYNC_AUTH_MODES,
  type DocsSyncAuthMode,
} from '@scoutbook/types';

export class CreateProjectDto {
  @ApiProperty({ example: 'Storefront', maxLength: 80 })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: 'https://github.com/acme/app' })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  repoUrl!: string;

  @ApiPropertyOptional({
    enum: DOCS_SYNC_AUTH_MODES,
    example: 'PAT',
  })
  @IsOptional()
  @IsIn(DOCS_SYNC_AUTH_MODES)
  authMode?: DocsSyncAuthMode;

  @ApiPropertyOptional({ description: 'PAT — required in PAT mode' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(500)
  token?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  githubAppId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  githubInstallationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(32)
  @MaxLength(16000)
  githubAppPrivateKey?: string;
}
