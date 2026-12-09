import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  ApplyProjectImportResult,
  AuthUser,
  ImportPreview,
} from '@scoutbook/types';
import { CheckPolicies } from '@api/auth/casl/check-policies.decorator.js';
import { CurrentUser } from '@api/auth/decorators/current-user.decorator.js';
import { PoliciesGuard } from '@api/auth/guards/policies.guard.js';
import { ApiFailureEnvelopeDto } from '@api/common/dto/error-response.dto.js';
import { AnalyzeProjectImportDto } from '@api/project-import/dto/analyze-project-import.dto.js';
import { ApplyProjectImportDto } from '@api/project-import/dto/apply-project-import.dto.js';
import { ProjectImportService } from '@api/project-import/project-import.service.js';

@ApiTags('project-import')
@ApiBearerAuth('access-token')
@Controller('project-import')
export class ProjectImportController {
  constructor(private readonly projectImportService: ProjectImportService) {}

  @Post('analyze')
  @ApiOperation({
    summary: 'Analyze a GitHub repo URL into an import preview (no DB write)',
  })
  @ApiOkResponse({ description: 'ImportPreview' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  analyze(@Body() dto: AnalyzeProjectImportDto): Promise<ImportPreview> {
    return this.projectImportService.analyze(dto.repoUrl);
  }

  @Post('apply')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('create', 'Feature'))
  @ApiOperation({
    summary: 'PO: create Feature + INVESTIGATING scouting from import preview',
  })
  @ApiOkResponse({ description: 'ApplyProjectImportResult' })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  @ApiForbiddenResponse({ type: ApiFailureEnvelopeDto })
  apply(
    @Body() dto: ApplyProjectImportDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ApplyProjectImportResult> {
    return this.projectImportService.apply(dto, user);
  }
}
