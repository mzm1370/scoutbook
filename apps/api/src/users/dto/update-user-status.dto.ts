import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  USER_ACCOUNT_STATUSES,
  type UserAccountStatus,
} from '@scoutbook/types';

export class UpdateUserStatusDto {
  @ApiProperty({ enum: USER_ACCOUNT_STATUSES })
  @IsIn(USER_ACCOUNT_STATUSES)
  status!: UserAccountStatus;
}
