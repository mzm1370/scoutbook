import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AnalyzeProjectImportDto {
  @ApiPropertyOptional({
    example: 'https://github.com/owner/repo',
    description: 'Single GitHub URL or owner/repo (compat). Prefer repoUrls.',
    maxLength: 300,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  repoUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 5,
    description: '1–5 similar GitHub repos as research inputs (RFC 0045)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MinLength(3, { each: true })
  @MaxLength(300, { each: true })
  repoUrls?: string[];
}
