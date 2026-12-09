import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AiConnection, AuthUser } from '@scoutbook/types';
import { CheckPolicies } from '@api/auth/casl/check-policies.decorator.js';
import { CurrentUser } from '@api/auth/decorators/current-user.decorator.js';
import { PoliciesGuard } from '@api/auth/guards/policies.guard.js';
import { AiService } from '@api/ai/ai.service.js';
import { AiConnectionResponseDto } from '@api/ai/dto/ai-connection-response.dto.js';
import { UpsertAiConnectionDto } from '@api/ai/dto/upsert-ai-connection.dto.js';
import { ApiFailureEnvelopeDto } from '@api/common/dto/error-response.dto.js';

@ApiTags('ai')
@ApiBearerAuth('access-token')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('connection')
  @ApiOperation({ summary: 'Get own AI API key connection status' })
  @ApiOkResponse({ type: AiConnectionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  getConnection(@CurrentUser() user: AuthUser): Promise<AiConnection> {
    return this.aiService.getConnection(user.id);
  }

  @Put('connection')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'AiConnection'))
  @ApiOperation({ summary: 'Upsert own encrypted SpaceXSI (xAI) API key' })
  @ApiOkResponse({ type: AiConnectionResponseDto })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  upsert(
    @Body() dto: UpsertAiConnectionDto,
    @CurrentUser() user: AuthUser,
  ): Promise<AiConnection> {
    return this.aiService.upsertConnection(user.id, dto);
  }

  @Delete('connection')
  @UseGuards(PoliciesGuard)
  @CheckPolicies((ability) => ability.can('manage', 'AiConnection'))
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete own AI API key' })
  @ApiOkResponse({ type: AiConnectionResponseDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  remove(@CurrentUser() user: AuthUser): Promise<AiConnection> {
    return this.aiService.deleteConnection(user.id);
  }
}
