import { Injectable, Inject, forwardRef } from '@nestjs/common';
import {
  defineAbilitiesFor,
  type AppAbility,
  type UserRole,
} from '@scoutbook/types';
import { AccessService } from '@api/access/access.service.js';

@Injectable()
export class CaslAbilityFactory {
  constructor(
    @Inject(forwardRef(() => AccessService))
    private readonly accessService: AccessService,
  ) {}

  createForRole(role: UserRole): AppAbility {
    if (role === 'ADMIN') {
      return defineAbilitiesFor('ADMIN');
    }
    const matrix = this.accessService.getAbilityMatrixCached();
    return defineAbilitiesFor(role, matrix[role]);
  }
}
