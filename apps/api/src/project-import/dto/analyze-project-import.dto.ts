import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AnalyzeProjectImportDto {
  @ApiProperty({
    example: 'https://github.com/owner/repo',
    description: 'GitHub URL or owner/repo',
    maxLength: 300,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  repoUrl!: string;
}
