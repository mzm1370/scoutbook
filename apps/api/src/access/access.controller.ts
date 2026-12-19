import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '@scoutbook/types';
import { AccessService } from '@api/access/access.service.js';
import { UpdateAccessMatrixDto } from '@api/access/dto/update-access-matrix.dto.js';
import { UpdateAccessProjectDto } from '@api/access/dto/update-access-project.dto.js';
import { CheckPolicies } from '@api/auth/casl/check-policies.decorator.js';
import { CurrentUser } from '@api/auth/decorators/current-user.decorator.js';
import { PoliciesGuard } from '@api/auth/guards/policies.guard.js';
import { ApiFailureEnvelopeDto } from '@api/common/dto/error-response.dto.js';

@ApiTags('access')
@ApiBearerAuth('access-token')
@Controller('access')
export class AccessController {
  constructor(private readonly accessService: AccessService) {}

  @Get('menus')
  @ApiOperation({
    summary: 'Sidebar menus allowed for the current user (RFC 0047)',
  })
  @ApiOkResponse({ description: 'AccessMenusResponse' })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  menus(@CurrentUser() user: AuthUser) {
    return this.accessService.menusForUser(user.role);
  }

  @Get('matrix')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'AccessPolicy'))
  @ApiOperation({ summary: 'Full Access menu matrix (ADMIN — RFC 0047)' })
  @ApiOkResponse({ description: 'AccessMatrixResponse' })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  getMatrix() {
    return this.accessService.getMatrix();
  }

  @Put('matrix')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'AccessPolicy'))
  @ApiOperation({ summary: 'Replace Access menu matrix (ADMIN — RFC 0047)' })
  @ApiOkResponse({ description: 'AccessMatrixResponse' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  updateMatrix(@Body() dto: UpdateAccessMatrixDto) {
    return this.accessService.updateMatrix(dto.matrix, dto.abilityMatrix);
  }

  @Get('projects')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'AccessPolicy'))
  @ApiOperation({
    summary: 'User → project access matrix (ADMIN — RFC 0048)',
  })
  @ApiOkResponse({ description: 'AccessProjectMatrixResponse' })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  getProjectMatrix() {
    return this.accessService.getProjectMatrix();
  }

  @Put('projects')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'AccessPolicy'))
  @ApiOperation({
    summary: 'Set allowed projects for one user (ADMIN — RFC 0048)',
  })
  @ApiOkResponse({ description: 'AccessProjectMatrixResponse' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  updateUserProjects(@Body() dto: UpdateAccessProjectDto) {
    return this.accessService.updateUserProjects(dto.userId, dto.projectIds);
  }
}
