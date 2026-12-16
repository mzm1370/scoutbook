import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '@scoutbook/types';
import { CheckPolicies } from '@api/auth/casl/check-policies.decorator.js';
import { CurrentUser } from '@api/auth/decorators/current-user.decorator.js';
import { PoliciesGuard } from '@api/auth/guards/policies.guard.js';
import { ApiFailureEnvelopeDto } from '@api/common/dto/error-response.dto.js';
import { BulkDeleteUsersDto } from '@api/users/dto/bulk-delete-users.dto.js';
import { ChangeUserPasswordDto } from '@api/users/dto/change-user-password.dto.js';
import { ListUsersQueryDto } from '@api/users/dto/list-users-query.dto.js';
import { UpdateManagedUserDto } from '@api/users/dto/update-managed-user.dto.js';
import { UpdateUserStatusDto } from '@api/users/dto/update-user-status.dto.js';
import { UsersService } from '@api/users/users.service.js';

@ApiTags('users')
@Controller('users')
@UseGuards(PoliciesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @CheckPolicies((ability) => ability.can('manage', 'User'))
  @ApiOperation({
    summary: 'Paginated users for Admin manage (RFC 0046)',
  })
  @ApiOkResponse({ description: 'PaginatedUsers' })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  list(@Query() query: ListUsersQueryDto) {
    return this.usersService.listManaged({
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Post('bulk-delete')
  @CheckPolicies((ability) => ability.can('manage', 'User'))
  @ApiOperation({ summary: 'Delete multiple users (RFC 0046)' })
  @ApiOkResponse({ description: 'BulkDeleteUsersResult' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  bulkDelete(
    @Body() dto: BulkDeleteUsersDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.usersService.bulkDelete(dto.ids, user.id);
  }

  @Patch(':id/status')
  @CheckPolicies((ability) => ability.can('manage', 'User'))
  @ApiOperation({ summary: 'Activate or deactivate a user (RFC 0046)' })
  @ApiOkResponse({ description: 'ManagedUser' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.updateStatus(id, dto.status);
  }

  @Patch(':id/password')
  @CheckPolicies((ability) => ability.can('manage', 'User'))
  @ApiOperation({
    summary:
      'Change user password with current, new, and confirm (RFC 0046)',
  })
  @ApiOkResponse({ description: 'ManagedUser' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  changePassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeUserPasswordDto,
  ) {
    return this.usersService.changePassword(id, {
      currentPassword: dto.currentPassword,
      newPassword: dto.newPassword,
      confirmPassword: dto.confirmPassword,
    });
  }

  @Patch(':id')
  @CheckPolicies((ability) => ability.can('manage', 'User'))
  @ApiOperation({
    summary: 'Edit user name, email, and role (RFC 0046)',
  })
  @ApiOkResponse({ description: 'ManagedUser' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateManagedUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.usersService.updateManaged(
      id,
      {
        name: dto.name,
        email: dto.email,
        role: dto.role,
      },
      user.id,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @CheckPolicies((ability) => ability.can('manage', 'User'))
  @ApiOperation({ summary: 'Delete a user (RFC 0046)' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.usersService.deleteManaged(id, user.id);
  }
}
