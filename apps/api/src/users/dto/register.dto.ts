import { IsEmail, IsIn, MinLength } from 'class-validator';
import {
  REGISTERABLE_ROLES,
  type RegisterableRole,
} from '@scoutbook/types';

/** Legacy users DTO — prefer auth/dto/register.dto.ts. */
export class RegisterDto {
  @IsEmail()
  email!: string;

  @MinLength(8)
  password!: string;

  @IsIn([...REGISTERABLE_ROLES])
  role!: RegisterableRole;
}
