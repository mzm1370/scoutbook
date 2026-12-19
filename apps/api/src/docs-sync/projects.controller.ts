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
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  AuthUser,
  DocsSyncResult,
  Project,
} from '@scoutbook/types';
import { CheckPolicies } from '@api/auth/casl/check-policies.decorator.js';
import { CurrentUser } from '@api/auth/decorators/current-user.decorator.js';
import { PoliciesGuard } from '@api/auth/guards/policies.guard.js';
import { ApiFailureEnvelopeDto } from '@api/common/dto/error-response.dto.js';
import { CreateProjectDto } from '@api/docs-sync/dto/create-project.dto.js';
import { DocsSyncResultResponseDto } from '@api/docs-sync/dto/docs-sync-response.dto.js';
import { ProjectResponseDto } from '@api/docs-sync/dto/project-response.dto.js';
import { UpdateProjectDto } from '@api/docs-sync/dto/update-project.dto.js';
import { AccessService } from '@api/access/access.service.js';
import { DocsSyncService } from '@api/docs-sync/docs-sync.service.js';

@ApiTags('projects')
@ApiBearerAuth('access-token')
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly docsSyncService: DocsSyncService,
    private readonly accessService: AccessService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List Projects (filtered by membership — RFC 0043 / 0048)',
  })
  @ApiOkResponse({ type: ProjectResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  async list(@CurrentUser() user: AuthUser): Promise<Project[]> {
    const projects = await this.docsSyncService.listProjects();
    return this.accessService.filterProjectsForUser(user, projects);
  }

  @Post()
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'Project'))
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create Project with GitHub credentials (PO)' })
  @ApiCreatedResponse({ type: ProjectResponseDto })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  create(
    @Body() dto: CreateProjectDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Project> {
    return this.docsSyncService.createProject(dto, user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get Project status (no secrets)' })
  @ApiOkResponse({ type: ProjectResponseDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  async get(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<Project> {
    await this.accessService.assertCanAccessProject(user, id);
    return this.docsSyncService.getProject(id);
  }

  @Patch(':id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'Project'))
  @ApiOperation({ summary: 'Update Project name and/or credentials (PO)' })
  @ApiOkResponse({ type: ProjectResponseDto })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Project> {
    return this.docsSyncService.updateProject(id, dto, user.id);
  }

  @Delete(':id')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'Project'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete Project (PO; blocked if Features remain)',
  })
  @ApiOkResponse({ type: ProjectResponseDto, isArray: true })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  async remove(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<Project[]> {
    await this.docsSyncService.deleteProject(id);
    return this.docsSyncService.listProjects();
  }

  @Post(':id/sync')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'Project'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sync this Project’s Feature docs to GitHub via PR (PO)',
  })
  @ApiOkResponse({ type: DocsSyncResultResponseDto })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  sync(@Param('id', ParseIntPipe) id: number): Promise<DocsSyncResult> {
    return this.docsSyncService.syncProject(id);
  }
}
