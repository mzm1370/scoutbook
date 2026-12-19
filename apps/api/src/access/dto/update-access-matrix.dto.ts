import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';
import type { AccessAbilityMatrix, AccessMenuMatrix } from '@scoutbook/types';

export class UpdateAccessMatrixDto {
  @ApiProperty({
    description: 'Role → menuKey → boolean matrix (RFC 0047)',
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  matrix!: AccessMenuMatrix;

  @ApiProperty({
    description: 'Role → feature ability → boolean matrix (RFC 0047)',
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  abilityMatrix!: AccessAbilityMatrix;
}
